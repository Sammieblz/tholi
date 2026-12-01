import { createServer, type IncomingMessage, type Server } from "node:http";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { createAdapterHttp, checkAdapterHttpResponse } from "./adapter-http";
import {
  ORGANIZATION_LIMITS,
  publicDocumentationCrawlSchema,
} from "../../../../packages/navigation-core/contracts-organization";
import type { PublicDocumentationCrawler } from "../application/organization";
import { isMainModule } from "../runtime";
import {
  createPublicDocumentationCrawler,
  createPublicDocumentationResourceFetcher,
} from "./public-documentation-crawler";
import {
  crawlCheckpointSchema,
  crawlStepSchema,
} from "../application/documentation-crawl";

const fetchedPageSchema = z
  .object({
    url: z.string().url().max(2048),
    title: z.string().max(120),
    html: z.string().max(ORGANIZATION_LIMITS.crawlPageBytes),
  })
  .strict();
const internalResultSchema = z
  .object({
    documents: z.array(fetchedPageSchema).max(ORGANIZATION_LIMITS.crawlPages),
    visited: z.number().int().min(0).max(ORGANIZATION_LIMITS.crawlSitemapUrls),
    skipped: z.number().int().min(0).max(ORGANIZATION_LIMITS.crawlSitemapUrls),
  })
  .strict()
  .superRefine((result, ctx) => {
    if (
      result.documents.some(
        (page) =>
          Buffer.byteLength(page.html, "utf8") >
          ORGANIZATION_LIMITS.crawlPageBytes,
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Fetched page exceeds its byte budget.",
      });
  });

function requestLimit(request: IncomingMessage, maxBytes: number) {
  return (async () => {
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const raw of request) {
      const chunk = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
      bytes += chunk.byteLength;
      if (bytes > maxBytes) throw Error("REQUEST_TOO_LARGE");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
  })();
}

function writeJson(
  response: import("node:http").ServerResponse,
  status: number,
  value: unknown,
) {
  response.statusCode = status;
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.end(JSON.stringify(value));
}

/** Internal-only service. It is the sole component with public network egress. */
export function createPublicDocumentationFetcherServer(
  crawler: PublicDocumentationCrawler = createPublicDocumentationCrawler(),
): Server {
  let active = false;
  const server = createServer(async (request, response) => {
    if (request.method === "GET" && request.url === "/health/ready") {
      writeJson(response, 200, { ready: true });
      return;
    }
    if (
      request.method !== "POST" ||
      !["/crawl", "/advance", "/resource"].includes(request.url || "")
    ) {
      writeJson(response, 404, { error: "NOT_FOUND" });
      return;
    }
    if (active) {
      writeJson(response, 429, { error: "BUSY" });
      return;
    }
    active = true;
    const controller = new AbortController();
    request.once("aborted", () => controller.abort());
    response.once("close", () => {
      if (!response.writableEnded) controller.abort();
    });
    try {
      const raw = JSON.parse(await requestLimit(request, 128 * 1024));
      const signal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(30_000),
      ]);
      let result: unknown;
      if (request.url === "/resource") {
        const { page, url } = z
          .object({
            page: z.string().url().max(2048),
            url: z.string().url().max(2048),
          })
          .strict()
          .parse(raw);
        result = await createPublicDocumentationResourceFetcher()(
          page,
          url,
          signal,
        );
      } else if (request.url === "/advance") {
        const { input, checkpoint } = z
          .object({
            input: publicDocumentationCrawlSchema,
            checkpoint: crawlCheckpointSchema,
          })
          .strict()
          .parse(raw);
        if (!crawler.advance) throw Error("CRAWL_UNAVAILABLE");
        result = crawlStepSchema.parse(
          await crawler.advance(input, checkpoint, signal),
        );
      } else
        result = internalResultSchema.parse(
          await crawler.crawl(
            publicDocumentationCrawlSchema.parse(raw),
            signal,
          ),
        );
      if (!response.destroyed) writeJson(response, 200, result);
    } catch {
      if (!response.destroyed)
        writeJson(response, 422, { error: "CRAWL_FAILED" });
    } finally {
      active = false;
    }
  });
  server.requestTimeout = 120_000;
  server.headersTimeout = 5000;
  server.keepAliveTimeout = 1000;
  return server;
}

/** API-side client; only the isolated fetcher can reach public destinations. */
export function createRemotePublicDocumentationCrawler(
  origin: string,
): PublicDocumentationCrawler {
  const call = async <T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    signal: AbortSignal,
    maxBytes: number,
  ) => {
    const failure = () => Error("PUBLIC_CRAWLER_UNAVAILABLE");
    const http = createAdapterHttp(
      { requestId: randomUUID(), signal, deadlineAt: Date.now() + 30000 },
      30000,
      failure,
    );
    try {
      const response = await http.within(() =>
        fetch(new URL(path, origin), {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json",
          },
          body: JSON.stringify(body),
          signal: http.signal,
          redirect: "error",
        }),
      );
      checkAdapterHttpResponse(response, failure);
      return schema.parse(await http.json(response, maxBytes));
    } finally {
      http.close();
    }
  };
  return {
    advance: (input, checkpoint, signal) =>
      call(
        "/advance",
        { input, checkpoint },
        crawlStepSchema,
        signal,
        2 * 1024 * 1024,
      ),
    crawl: (input, signal) =>
      call(
        "/crawl",
        input,
        internalResultSchema,
        signal,
        ORGANIZATION_LIMITS.crawlPages *
          ORGANIZATION_LIMITS.crawlPageBytes *
          4 +
          64 * 1024,
      ),
  };
}

if (isMainModule(import.meta.url)) {
  const server = createPublicDocumentationFetcherServer();
  server.listen(8797, "0.0.0.0");
  for (const signal of ["SIGTERM", "SIGINT"] as const)
    process.once(signal, () => server.close());
}
