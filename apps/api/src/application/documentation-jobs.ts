import { z } from "zod";
import {
  publicDocumentationCrawlSchema,
  knowledgeDocumentSchema,
} from "../../../../packages/navigation-core/contracts-organization";
import {
  crawlCheckpointSchema,
  crawlFinished,
  type CrawlCheckpoint,
} from "./documentation-crawl";
import {
  documentaryChunks,
  organizationSourceMetadata,
  type PublicDocumentationCrawler,
  type DocumentConverter,
} from "./organization";
import {
  JobHandlerFailure,
  type JobLease,
  type ExternalJobHandler,
} from "./job-contracts";
import type { ServiceRequestContext } from "../capabilities";

export const documentationJobStateSchema = z
  .object({
    input: publicDocumentationCrawlSchema,
    checkpoint: crawlCheckpointSchema,
    sourceIds: z.array(z.string().uuid()).max(8),
  })
  .strict();
export type DocumentationJobState = z.infer<typeof documentationJobStateSchema>;
export interface DocumentationJobStore {
  read(lease: JobLease): Promise<DocumentationJobState>;
  checkpoint(
    lease: JobLease,
    expected: number,
    state: CrawlCheckpoint,
    source?: {
      metadata: ReturnType<typeof organizationSourceMetadata>;
      chunks: string[];
    },
  ): Promise<DocumentationJobState>;
  finish(lease: JobLease, processed: number): Promise<boolean>;
}
export interface DocumentationRenderer {
  render(
    input: { url: string; html: string },
    signal: AbortSignal,
  ): Promise<string>;
}

/** External I/O never holds a SQL transaction. Every page commits under its current lease. */
export function createDocumentationJobHandler(
  store: DocumentationJobStore,
  crawler: PublicDocumentationCrawler,
  converter: DocumentConverter,
  renderer?: DocumentationRenderer,
): ExternalJobHandler {
  return {
    kind: "organization.documentation-crawl",
    version: 1,
    replaySafe: true,
    external: true,
    async execute(lease, signal) {
      if (!crawler.advance)
        throw new JobHandlerFailure("failed", "UNSUPPORTED_JOB");
      try {
        let state = await store.read(lease);
        while (!crawlFinished(state.checkpoint)) {
          signal.throwIfAborted();
          const step = await crawler.advance(
            state.input,
            state.checkpoint,
            signal,
          );
          signal.throwIfAborted();
          await store.read(lease);
          let source: Parameters<DocumentationJobStore["checkpoint"]>[3];
          if (step.page) {
            const context: ServiceRequestContext = {
              requestId: lease.id,
              signal,
              deadlineAt: Date.now() + 10000,
            };
            const extract = (html: string) =>
              converter.extract(
                {
                  format: "html",
                  base64: Buffer.from(html).toString("base64"),
                },
                context,
              );
            let text: string | undefined;
            try {
              text = await extract(step.page.html);
            } catch {
              signal.throwIfAborted();
              if (renderer) {
                await store.read(lease);
                const html = await renderer.render(step.page, signal);
                text = await extract(html);
              }
            }
            if (
              renderer &&
              text &&
              text.length < 120 &&
              /<script\b/i.test(step.page.html)
            ) {
              await store.read(lease);
              text = await extract(await renderer.render(step.page, signal));
            }
            if (text) {
              const document = knowledgeDocumentSchema.parse({
                schemaVersion: 1,
                title: step.page.title || "Documentation",
                origin: state.input.origin,
                sourceUrl: step.page.url,
                format: "html",
                text,
              });
              const chunks = documentaryChunks(text);
              source = {
                metadata: organizationSourceMetadata(document, chunks),
                chunks,
              };
            } else step.checkpoint.skipped++;
          }
          state = await store.checkpoint(
            lease,
            state.checkpoint.revision,
            step.checkpoint,
            source,
          );
        }
        signal.throwIfAborted();
        if (!state.sourceIds.length)
          throw new JobHandlerFailure("failed", "HANDLER_FAILED");
        await store.finish(lease, state.sourceIds.length);
      } catch (error) {
        if ((error as { code?: string })?.code === "42501")
          throw new JobHandlerFailure("failed", "AUTHORIZATION_REVOKED");
        throw error;
      }
    },
  };
}
