import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { bm25, words } from "../../../../packages/nlp/retrieval";
import {
  ORGANIZATION_LIMITS,
  organizationWorkflowDraftSchema,
  organizationWorkflowActionSchema,
  organizationWorkflowSchema,
  organizationWorkflowPageSchema,
  organizationPublicationHistorySchema,
  pilotObservationSchema,
  publishedGuideQuerySchema,
  publishedGuideListSchema,
  publishedGuideStepSchema,
  organizationPolicyInputSchema,
  organizationPolicyRecordSchema,
  knowledgeDocumentSchema,
  knowledgeSourcePageSchema,
  knowledgeSourceSchema,
  knowledgeQuerySchema,
  documentaryRetrievalSchema,
  knowledgeFileImportSchema,
  knowledgeSourceExportSchema,
  publicDocumentationCrawlSchema,
  publicDocumentationCrawlResultSchema,
  documentationCrawlJobInputSchema,
  documentationCrawlJobSchema,
  type OrganizationWorkflow,
  type OrganizationWorkflowDraft,
  type OrganizationWorkflowAction,
  type DocumentaryBundle,
} from "../../../../packages/navigation-core/contracts-organization";
import type { ServiceRequestContext } from "../capabilities";
import type { IdentitySession } from "./identity-contracts";
import type { AuthorizationContextReader } from "./authorization-policy";
import type { CrawlCheckpoint, CrawlStep } from "./documentation-crawl";
import type { Job } from "../database/contracts";
import {
  AuthorizationError,
  withAuthorization,
  type AuthorizedRepositories,
} from "./authorization";

export interface OrganizationTransaction extends AuthorizationContextReader {
  getJob(id: string): Promise<Job | undefined>;
  enqueueJob(input: {
    id: string;
    kind: string;
    version: number;
    idempotencyKey: string;
    maxAttempts: number;
    replaySafe: boolean;
    recordReferences: { accountId: string };
  }): Promise<Job>;
  withOrganization<T>(
    work: (store: OrganizationStore) => Promise<T>,
  ): Promise<T>;
}
export interface OrganizationStore {
  createCrawl(
    id: string,
    input: z.infer<typeof publicDocumentationCrawlSchema>,
  ): Promise<void>;
  crawl(id: string): Promise<
    | {
        input: z.infer<typeof publicDocumentationCrawlSchema>;
        result: z.infer<typeof documentationCrawlJobSchema>;
      }
    | undefined
  >;
  recordObservation(
    id: string,
    input: z.infer<typeof pilotObservationSchema>,
  ): Promise<void>;
  policy(): Promise<z.infer<typeof organizationPolicyRecordSchema>>;
  setPolicy(
    input: z.infer<typeof organizationPolicyInputSchema>,
  ): Promise<z.infer<typeof organizationPolicyRecordSchema>>;
  workflows(publishedOnly: boolean): Promise<OrganizationWorkflow[]>;
  history(
    id: string,
  ): Promise<z.infer<typeof organizationPublicationHistorySchema>>;
  saveWorkflow(
    id: string,
    input: OrganizationWorkflowDraft,
  ): Promise<OrganizationWorkflow>;
  actWorkflow(
    id: string,
    input: OrganizationWorkflowAction,
  ): Promise<OrganizationWorkflow>;
  sources(): Promise<z.infer<typeof knowledgeSourceSchema>[]>;
  source(id: string): Promise<z.infer<typeof knowledgeSourceExportSchema>>;
  saveSource(
    input: z.infer<typeof knowledgeDocumentSchema>,
    chunks: string[],
  ): Promise<z.infer<typeof knowledgeSourceSchema>>;
  deleteSource(id: string, revision: string): Promise<void>;
  chunks(origin: string): Promise<DocumentaryBundle[]>;
}
export interface DocumentConverter {
  extract(
    input: Pick<z.infer<typeof knowledgeFileImportSchema>, "format" | "base64">,
    context: ServiceRequestContext,
  ): Promise<string>;
}
export interface PublicDocumentationCrawler {
  advance?(
    input: z.infer<typeof publicDocumentationCrawlSchema>,
    checkpoint: CrawlCheckpoint,
    signal: AbortSignal,
  ): Promise<CrawlStep>;
  crawl(
    input: z.infer<typeof publicDocumentationCrawlSchema>,
    signal: AbortSignal,
  ): Promise<{
    documents: { url: string; title: string; html: string }[];
    visited: number;
    skipped: number;
  }>;
}
type Principal = Pick<IdentitySession, "accountId">;
export function organizationDigest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
export function organizationSourceMetadata(
  input: z.infer<typeof knowledgeDocumentSchema>,
  chunks: string[],
) {
  return knowledgeSourceSchema.parse({
    id: randomUUID(),
    revision: "1",
    title: input.title,
    origin: input.origin,
    ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
    sha256: organizationDigest(chunks),
    observedAt: new Date().toISOString(),
    chunks: chunks.length,
  });
}

/** One bounded document splitter. It preserves order, citations and UTF-8 limits. */
export function documentaryChunks(text: string): string[] {
  if (Buffer.byteLength(text, "utf8") > ORGANIZATION_LIMITS.extractedBytes)
    throw new AuthorizationError(
      413,
      "INVALID_REQUEST",
      "The extracted document is too large.",
    );
  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  const similarity = (left: string, right: string) => {
    const frequencies = (value: string) => {
      const result = new Map<string, number>();
      for (const word of words(value))
        result.set(word, (result.get(word) || 0) + 1);
      return result;
    };
    const a = frequencies(left),
      b = frequencies(right);
    const norm = (vector: Map<string, number>) =>
      Math.sqrt(
        [...vector.values()].reduce((sum, value) => sum + value * value, 0),
      );
    const denominator = norm(a) * norm(b);
    return denominator
      ? [...a].reduce(
          (sum, [term, value]) => sum + value * (b.get(term) || 0),
          0,
        ) / denominator
      : 0;
  };
  // Paragraph/heading boundaries take precedence; very long paragraphs are split
  // by Unicode code point without breaking UTF-8 or allocating pairwise matrices.
  for (const paragraph of text.replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    const clean = paragraph
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
      .trim();
    if (!clean) continue;
    const cleanBytes = Buffer.byteLength(clean, "utf8");
    if (
      current &&
      currentBytes + 2 + cleanBytes <= ORGANIZATION_LIMITS.chunkBytes &&
      !/^#{1,6}\s/.test(clean) &&
      (/^#{1,6}\s[^\n]+$/.test(current) ||
        current.length < 80 ||
        similarity(current, clean) >= 0.2)
    ) {
      current += "\n\n" + clean;
      currentBytes += 2 + cleanBytes;
      continue;
    }
    if (current) {
      chunks.push(current);
      current = "";
      currentBytes = 0;
    }
    for (const point of clean) {
      const bytes = Buffer.byteLength(point, "utf8");
      if (currentBytes + bytes > ORGANIZATION_LIMITS.chunkBytes) {
        chunks.push(current);
        current = "";
        currentBytes = 0;
      }
      current += point;
      currentBytes += bytes;
    }
  }
  if (current) chunks.push(current);
  if (!chunks.length || chunks.length > ORGANIZATION_LIMITS.chunks)
    throw new AuthorizationError(
      413,
      "INVALID_REQUEST",
      "The document exceeds extraction limits.",
    );
  return chunks;
}

/** Organization content never enters actor-private saved-data DTOs or browser commands. */
export class OrganizationService {
  constructor(
    private repositories: AuthorizedRepositories<OrganizationTransaction>,
    private environment: "development" | "production" = "production",
    private converter?: DocumentConverter,
    private crawler?: PublicDocumentationCrawler,
  ) {}
  get importsAvailable() {
    return this.available && !!this.converter;
  }
  get available() {
    return this.environment === "development";
  }
  get publicCrawlingAvailable() {
    return this.available && !!this.converter && !!this.crawler;
  }
  async startCrawl(
    principal: Principal,
    workspaceId: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    const { id, input } = documentationCrawlJobInputSchema.parse(raw);
    if (!this.publicCrawlingAvailable)
      throw new AuthorizationError(
        503,
        "UNAVAILABLE",
        "Public documentation import is unavailable.",
      );
    return withAuthorization(
      this.repositories,
      principal,
      workspaceId,
      "organization.publish",
      (repository) =>
        repository.withOrganization(async (store) => {
          if (
            !(await store.policy()).policy.allowedOrigins.includes(input.origin)
          )
            throw new AuthorizationError(
              403,
              "FORBIDDEN",
              "Approve this application origin first.",
            );
          const existing = await store.crawl(id);
          if (existing) {
            if (
              organizationDigest(existing.input) !== organizationDigest(input)
            )
              throw new AuthorizationError(
                409,
                "CONFLICT",
                "This import identifier is already in use.",
              );
            return existing.result;
          }
          if (await repository.getJob(id))
            throw new AuthorizationError(
              409,
              "CONFLICT",
              "Start a new import with a new identifier.",
            );
          await repository.enqueueJob({
            id,
            kind: "organization.documentation-crawl",
            version: 1,
            idempotencyKey: "documentation:" + id,
            maxAttempts: 3,
            replaySafe: true,
            recordReferences: { accountId: principal.accountId },
          });
          await store.createCrawl(id, input);
          return (await store.crawl(id))!.result;
        }),
      context,
    );
  }
  crawlStatus(
    principal: Principal,
    workspaceId: string,
    id: string,
    context: ServiceRequestContext,
  ) {
    z.string().uuid().parse(id);
    return this.run(
      principal,
      workspaceId,
      "organization.read",
      context,
      async (store) => {
        const result = await store.crawl(id);
        if (!result)
          throw new AuthorizationError(
            404,
            "NOT_FOUND",
            "The documentation import is unavailable.",
          );
        if (
          !(await store.policy()).policy.allowedOrigins.includes(
            result.input.origin,
          )
        )
          throw new AuthorizationError(
            403,
            "FORBIDDEN",
            "This application origin is no longer approved.",
          );
        return result.result;
      },
    );
  }
  private run<T>(
    principal: Principal,
    workspaceId: string,
    action:
      | "organization.read"
      | "organization.write"
      | "organization.publish"
      | "organization.policy",
    context: ServiceRequestContext,
    work: (store: OrganizationStore) => Promise<T>,
  ) {
    if (!this.available)
      throw new AuthorizationError(
        503,
        "UNAVAILABLE",
        "Organization pilot services are unavailable in this deployment.",
      );
    return withAuthorization(
      this.repositories,
      principal,
      workspaceId,
      action,
      (repository) => repository.withOrganization(work),
      context,
    );
  }
  policy(
    principal: Principal,
    workspaceId: string,
    context: ServiceRequestContext,
  ) {
    return this.run(
      principal,
      workspaceId,
      "organization.read",
      context,
      async (s) => organizationPolicyRecordSchema.parse(await s.policy()),
    );
  }
  setPolicy(
    principal: Principal,
    workspaceId: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    const input = organizationPolicyInputSchema.parse(raw);
    return this.run(
      principal,
      workspaceId,
      "organization.policy",
      context,
      (s) => s.setPolicy(input),
    );
  }
  workflows(
    principal: Principal,
    workspaceId: string,
    publishedOnly: boolean,
    context: ServiceRequestContext,
  ) {
    return this.run(
      principal,
      workspaceId,
      "organization.read",
      context,
      async (s) =>
        organizationWorkflowPageSchema.parse({
          items: await s.workflows(publishedOnly),
        }),
    );
  }
  history(
    principal: Principal,
    workspaceId: string,
    id: string,
    context: ServiceRequestContext,
  ) {
    z.string().uuid().parse(id);
    return this.run(
      principal,
      workspaceId,
      "organization.read",
      context,
      async (store) =>
        organizationPublicationHistorySchema.parse(await store.history(id)),
    );
  }
  recordObservation(
    principal: Principal,
    workspaceId: string,
    id: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    z.string().uuid().parse(id);
    const observation = pilotObservationSchema.parse(raw);
    return this.run(
      principal,
      workspaceId,
      "organization.publish",
      context,
      async (store) => {
        await store.recordObservation(id, observation);
        return organizationPublicationHistorySchema.parse(
          await store.history(id),
        );
      },
    );
  }
  publishedGuide(
    principal: Principal,
    workspaceId: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    const { origin, selection } = publishedGuideQuerySchema.parse(raw);
    return this.run(
      principal,
      workspaceId,
      "organization.read",
      context,
      async (store) => {
        const guides = (await store.workflows(true)).filter(
          (guide) => guide.origin === origin,
        );
        if (!selection)
          return publishedGuideListSchema.parse({
            items: guides.map((guide) => ({
              id: guide.id,
              revision: guide.revision,
              title: guide.guide.purpose,
            })),
          });
        const published = guides.find(
          (guide) =>
            guide.id === selection.id && guide.revision === selection.revision,
        );
        const milestone = published?.guide.milestones[selection.index];
        if (!published || !milestone)
          throw new AuthorizationError(
            404,
            "NOT_FOUND",
            "Choose a currently published workflow.",
          );
        return publishedGuideStepSchema.parse({
          milestone,
          count: published.guide.milestones.length,
        });
      },
    );
  }
  saveWorkflow(
    principal: Principal,
    workspaceId: string,
    id: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    z.string().uuid().parse(id);
    const input = organizationWorkflowDraftSchema.parse(raw);
    return this.run(
      principal,
      workspaceId,
      "organization.write",
      context,
      async (s) =>
        organizationWorkflowSchema.parse(await s.saveWorkflow(id, input)),
    );
  }
  actWorkflow(
    principal: Principal,
    workspaceId: string,
    id: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    z.string().uuid().parse(id);
    const input = organizationWorkflowActionSchema.parse(raw);
    return this.run(
      principal,
      workspaceId,
      input.action === "submit" ? "organization.write" : "organization.publish",
      context,
      async (s) =>
        organizationWorkflowSchema.parse(await s.actWorkflow(id, input)),
    );
  }
  sources(
    principal: Principal,
    workspaceId: string,
    context: ServiceRequestContext,
  ) {
    return this.run(
      principal,
      workspaceId,
      "organization.read",
      context,
      async (s) =>
        knowledgeSourcePageSchema.parse({ items: await s.sources() }),
    );
  }
  source(
    principal: Principal,
    workspaceId: string,
    id: string,
    context: ServiceRequestContext,
  ) {
    z.string().uuid().parse(id);
    return this.run(
      principal,
      workspaceId,
      "organization.read",
      context,
      async (s) => knowledgeSourceExportSchema.parse(await s.source(id)),
    );
  }
  saveSource(
    principal: Principal,
    workspaceId: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    const input = knowledgeDocumentSchema.parse(raw),
      chunks = documentaryChunks(input.text);
    return this.run(
      principal,
      workspaceId,
      "organization.publish",
      context,
      async (s) => {
        if (!(await s.policy()).policy.allowedOrigins.includes(input.origin))
          throw new AuthorizationError(
            403,
            "FORBIDDEN",
            "Approve the application origin before importing its documentation.",
          );
        return knowledgeSourceSchema.parse(await s.saveSource(input, chunks));
      },
    );
  }
  async importFile(
    principal: Principal,
    workspaceId: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    if (!this.converter)
      throw new AuthorizationError(
        503,
        "UNAVAILABLE",
        "Document conversion is not configured.",
      );
    const input = knowledgeFileImportSchema.parse(raw),
      bytes = Buffer.from(input.base64, "base64");
    if (
      bytes.byteLength > ORGANIZATION_LIMITS.documentBytes ||
      bytes.toString("base64") !== input.base64
    )
      throw new AuthorizationError(
        413,
        "INVALID_REQUEST",
        "The document exceeds its import limit.",
      );
    await this.run(
      principal,
      workspaceId,
      "organization.publish",
      context,
      async (s) => {
        if (!(await s.policy()).policy.allowedOrigins.includes(input.origin))
          throw new AuthorizationError(
            403,
            "FORBIDDEN",
            "Approve the application origin before importing its documentation.",
          );
      },
    );
    // No SQL transaction is retained during conversion. Admission and policy are
    // checked again before the extracted content can become shared knowledge.
    const text = await this.converter.extract(
      { format: input.format, base64: input.base64 },
      context,
    );
    return this.saveSource(
      principal,
      workspaceId,
      {
        schemaVersion: 1,
        title: input.title,
        origin: input.origin,
        format: input.format,
        text,
      },
      context,
    );
  }
  async crawlPublicDocumentation(
    principal: Principal,
    workspaceId: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    const input = publicDocumentationCrawlSchema.parse(raw);
    if (!this.publicCrawlingAvailable || !this.converter || !this.crawler)
      throw new AuthorizationError(
        503,
        "UNAVAILABLE",
        "Public documentation import is not enabled in this deployment.",
      );
    await this.run(
      principal,
      workspaceId,
      "organization.publish",
      context,
      async (store) => {
        if (
          !(await store.policy()).policy.allowedOrigins.includes(input.origin)
        )
          throw new AuthorizationError(
            403,
            "FORBIDDEN",
            "Approve this application origin before importing its public documentation.",
          );
      },
    );
    let crawled: Awaited<ReturnType<PublicDocumentationCrawler["crawl"]>>;
    try {
      crawled = await this.crawler.crawl(input, context.signal);
    } catch {
      context.signal.throwIfAborted();
      throw new AuthorizationError(
        422,
        "INVALID_REQUEST",
        "The documentation site could not be imported safely. Check its robots rules and choose a public HTTPS documentation page.",
      );
    }
    if (
      crawled.documents.length > ORGANIZATION_LIMITS.crawlPages ||
      crawled.visited > ORGANIZATION_LIMITS.crawlSitemapUrls ||
      crawled.skipped > ORGANIZATION_LIMITS.crawlSitemapUrls
    )
      throw new AuthorizationError(
        502,
        "INTERNAL_ERROR",
        "The documentation site returned an invalid bounded crawl result.",
      );
    const sources: z.infer<typeof knowledgeSourceSchema>[] = [];
    let skipped = crawled.skipped;
    for (const page of crawled.documents) {
      context.signal.throwIfAborted();
      let pageUrl: URL;
      try {
        pageUrl = new URL(page.url);
        const seed = new URL(input.url);
        const slash = seed.pathname.lastIndexOf("/");
        const section = seed.pathname.endsWith("/")
          ? seed.pathname
          : /\.[a-z0-9]{1,8}$/i.test(seed.pathname)
            ? seed.pathname.slice(0, slash + 1) || "/"
            : seed.pathname + "/";
        if (
          pageUrl.protocol !== "https:" ||
          pageUrl.origin !== input.origin ||
          pageUrl.href !== page.url ||
          pageUrl.search ||
          pageUrl.hash ||
          !(
            pageUrl.pathname.startsWith(section) ||
            pageUrl.pathname === section.slice(0, -1)
          ) ||
          Buffer.byteLength(page.html, "utf8") >
            ORGANIZATION_LIMITS.crawlPageBytes ||
          page.title.length > 120
        ) {
          skipped++;
          continue;
        }
      } catch {
        skipped++;
        continue;
      }
      let text: string;
      try {
        text = await this.converter.extract(
          {
            format: "html",
            base64: Buffer.from(page.html, "utf8").toString("base64"),
          },
          context,
        );
        context.signal.throwIfAborted();
      } catch (error) {
        context.signal.throwIfAborted();
        skipped++;
        continue;
      }
      const document = knowledgeDocumentSchema.safeParse({
        schemaVersion: 1,
        title: page.title || pageUrl.pathname,
        origin: input.origin,
        sourceUrl: pageUrl.href,
        format: "html",
        text,
      });
      if (!document.success) {
        skipped++;
        continue;
      }
      sources.push(
        await this.saveSource(principal, workspaceId, document.data, context),
      );
    }
    if (!sources.length)
      throw new AuthorizationError(
        422,
        "INVALID_REQUEST",
        "No readable public documentation pages were found in that approved section.",
      );
    return publicDocumentationCrawlResultSchema.parse({
      schemaVersion: 1,
      visited: crawled.visited,
      skipped,
      sources,
    });
  }
  deleteSource(
    principal: Principal,
    workspaceId: string,
    id: string,
    revision: string,
    context: ServiceRequestContext,
  ) {
    z.string().uuid().parse(id);
    organizationWorkflowActionSchema.shape.expectedRevision.parse(revision);
    return this.run(
      principal,
      workspaceId,
      "organization.publish",
      context,
      (s) => s.deleteSource(id, revision),
    );
  }
  retrieve(
    principal: Principal,
    workspaceId: string,
    raw: unknown,
    context: ServiceRequestContext,
  ) {
    const input = knowledgeQuerySchema.parse(raw);
    return this.run(
      principal,
      workspaceId,
      "organization.read",
      context,
      async (s) => {
        const policy = await s.policy();
        if (!policy.policy.allowedOrigins.includes(input.origin))
          return documentaryRetrievalSchema.parse({
            schemaVersion: 1,
            snapshot: organizationDigest([]),
            bundles: [],
          });
        const candidates = await s.chunks(input.origin),
          scores = bm25(
            input.query,
            candidates.map((c) => c.text),
          );
        const bundles: DocumentaryBundle[] = [];
        for (const { bundle, score } of candidates
          .map((bundle, i) => ({ bundle, score: scores[i] }))
          .sort((a, b) => b.score - a.score)) {
          if (
            score <= 0 ||
            bundles.length === ORGANIZATION_LIMITS.retrievalBundles
          )
            break;
          if (
            Buffer.byteLength(JSON.stringify([...bundles, bundle])) <=
            ORGANIZATION_LIMITS.retrievalBytes - 200
          )
            bundles.push(bundle);
        }
        context.signal.throwIfAborted();
        return documentaryRetrievalSchema.parse({
          schemaVersion: 1,
          snapshot: organizationDigest([policy.revision, bundles]),
          bundles,
        });
      },
    );
  }
}
