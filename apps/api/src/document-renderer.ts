import { createServer } from "node:http";
import { z } from "zod";
import { chromium, type Browser } from "playwright";
import { isMainModule } from "./runtime";
import { ORGANIZATION_LIMITS } from "../../../packages/navigation-core/contracts-organization";

const renderInput = z
  .object({
    url: z.string().url().max(2048),
    html: z.string().max(ORGANIZATION_LIMITS.crawlPageBytes),
  })
  .strict();

/** Runs inside a separate read-only container with no public network or account secrets. */
export async function renderDocumentation(
  input: z.infer<typeof renderInput>,
  signal: AbortSignal,
  resource: (
    page: string,
    url: string,
    signal: AbortSignal,
  ) => Promise<{ body: string; contentType: string }>,
) {
  const url = new URL(input.url);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    Buffer.byteLength(input.html) > ORGANIZATION_LIMITS.crawlPageBytes
  )
    throw Error("DOCUMENT_RENDERING_BLOCKED");
  let browser: Browser | undefined;
  const close = () => {
    void browser?.close();
  };
  signal.addEventListener("abort", close, { once: true });
  try {
    signal.throwIfAborted();
    browser = await chromium.launch({
      headless: true,
      timeout: 6000,
      args: [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-sync",
      ],
    });
    signal.throwIfAborted();
    const context = await browser.newContext({
      serviceWorkers: "block",
      acceptDownloads: false,
      viewport: { width: 1280, height: 800 },
      permissions: [],
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());
    let requests = 0,
      bytes = 0,
      initial = true;
    let resourceQueue = Promise.resolve();
    await context.route("**/*", async (route) => {
      const request = route.request();
      if (
        initial &&
        request.isNavigationRequest() &&
        request.url() === input.url
      ) {
        initial = false;
        return route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: input.html,
        });
      }
      if (
        signal.aborted ||
        request.method() !== "GET" ||
        !["script", "stylesheet"].includes(request.resourceType()) ||
        ++requests > 16
      )
        return route.abort("blockedbyclient");
      const destination = new URL(request.url());
      if (
        destination.protocol !== "https:" ||
        destination.origin !== url.origin ||
        destination.username ||
        destination.password ||
        destination.search ||
        destination.hash ||
        !/\.(?:m?js|css)$/i.test(destination.pathname)
      )
        return route.abort("blockedbyclient");
      try {
        const pending = resourceQueue.then(() =>
          resource(input.url, request.url(), signal),
        );
        resourceQueue = pending.then(
          () => undefined,
          () => undefined,
        );
        const result = await pending;
        bytes += Buffer.byteLength(result.body);
        if (bytes > 1024 * 1024) return route.abort("blockedbyclient");
        return route.fulfill({
          contentType: result.contentType,
          body: result.body,
        });
      } catch {
        return route.abort("blockedbyclient");
      }
    });
    const page = await context.newPage();
    page.on("dialog", (dialog) => {
      void dialog.dismiss();
    });
    await page.goto(input.url, { waitUntil: "load", timeout: 6000 });
    // A fixed settling window is bounded independently of page timers or network idleness.
    await page.waitForTimeout(250);
    signal.throwIfAborted();
    const html = await page.content();
    if (Buffer.byteLength(html) > ORGANIZATION_LIMITS.crawlPageBytes)
      throw Error("DOCUMENT_RENDERING_TOO_LARGE");
    return html;
  } finally {
    signal.removeEventListener("abort", close);
    await browser?.close();
  }
}

export function createDocumentRenderer() {
  let active = false;
  return createServer(async (request, response) => {
    response.setHeader("cache-control", "no-store");
    response.setHeader("content-type", "application/json");
    if (request.method === "GET" && request.url === "/health/ready") {
      response.end('{"ready":true}');
      return;
    }
    if (request.method !== "POST" || request.url !== "/render") {
      response.writeHead(404).end("{}");
      return;
    }
    if (active) {
      response.writeHead(429).end("{}");
      return;
    }
    active = true;
    const cancel = new AbortController(),
      signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(8000)]);
    response.once("close", () => {
      if (!response.writableEnded) cancel.abort();
    });
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > 2 * 1024 * 1024) throw Error("RENDER_INPUT_LIMIT");
        chunks.push(chunk);
      }
      const input = renderInput.parse(
        JSON.parse(Buffer.concat(chunks).toString("utf8")),
      );
      const html = await renderDocumentation(
        input,
        signal,
        async (page, url, signal) => {
          const result = await fetch(
            "http://public-doc-fetcher:8797/resource",
            {
              method: "POST",
              redirect: "error",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ page, url }),
              signal,
            },
          );
          if (!result.ok || !result.body)
            throw Error("RENDER_RESOURCE_BLOCKED");
          const reader = result.body.getReader(),
            chunks: Uint8Array[] = [];
          let size = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.length;
            if (size > ORGANIZATION_LIMITS.crawlPageBytes * 6 + 1024) {
              await reader.cancel();
              throw Error("RENDER_RESOURCE_LIMIT");
            }
            chunks.push(value);
          }
          return z
            .object({
              body: z.string().max(ORGANIZATION_LIMITS.crawlPageBytes),
              contentType: z.string().max(200),
            })
            .strict()
            .parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        },
      );
      response.end(JSON.stringify({ html }));
    } catch {
      if (!response.destroyed)
        response.writeHead(422).end('{"error":"DOCUMENT_RENDERING_FAILED"}');
    } finally {
      active = false;
    }
  });
}
if (isMainModule(import.meta.url)) {
  const server = createDocumentRenderer();
  server.requestTimeout = 12000;
  server.headersTimeout = 5000;
  server.listen(8798, "0.0.0.0");
  for (const signal of ["SIGTERM", "SIGINT"] as const)
    process.once(signal, () => server.close());
}
