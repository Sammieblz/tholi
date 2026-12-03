import { expect, it, vi } from "vitest";
import {
  createDocumentationJobHandler,
  type DocumentationJobState,
  type DocumentationJobStore,
} from "../../../apps/api/src/application/documentation-jobs";
import { initialCrawlCheckpoint } from "../../../apps/api/src/application/documentation-crawl";
import { createPublicDocumentationCrawler } from "../../../apps/api/src/adapters/public-documentation-crawler";
import type { JobLease } from "../../../apps/api/src/application/job-contracts";

it("renders an extraction fallback only once even when its result is short", async () => {
  const input = {
    schemaVersion: 1 as const,
    origin: "https://docs.example.test",
    url: "https://docs.example.test/docs/",
  };
  let state: DocumentationJobState = {
    input,
    checkpoint: initialCrawlCheckpoint(input.url),
    sourceIds: [],
  };
  const store: DocumentationJobStore = {
    async read() {
      return structuredClone(state);
    },
    async checkpoint(_lease, expected, checkpoint, source) {
      expect(expected).toBe(state.checkpoint.revision);
      state = {
        ...state,
        checkpoint,
        sourceIds: source ? [source.metadata.id] : [],
      };
      return structuredClone(state);
    },
    finish: vi.fn(async () => true),
  };
  const extract = vi
    .fn()
    .mockRejectedValueOnce(Error("NO_STATIC_CONTENT"))
    .mockResolvedValue("# Settings\n\nOpen account settings.");
  const render = vi.fn(async () => "<main>Open account settings.</main>");
  const handler = createDocumentationJobHandler(
    store,
    {
      async crawl() {
        throw Error("The durable job must advance its checkpoint.");
      },
      async advance() {
        return {
          checkpoint: {
            ...state.checkpoint,
            revision: 1,
            frontier: [],
            pages: 1,
            visited: [input.url],
          },
          page: {
            url: input.url,
            title: "Settings",
            html: '<script src="app.js"></script>',
          },
        };
      },
    },
    { extract },
    { render },
  );
  await handler.execute({} as JobLease, new AbortController().signal, 1000);
  expect(render).toHaveBeenCalledOnce();
  expect(extract).toHaveBeenCalledTimes(2);
  expect(state.sourceIds).toHaveLength(1);
  expect(store.finish).toHaveBeenCalledWith(expect.anything(), 1);
});

it("resumes a committed page after interruption and rechecks authorization before importing", async () => {
  const input = {
    schemaVersion: 1 as const,
    origin: "https://docs.example.test",
    url: "https://docs.example.test/docs/",
  };
  let state: DocumentationJobState = {
    input,
    checkpoint: initialCrawlCheckpoint(input.url),
    sourceIds: [],
  };
  let revoked = false,
    fail = true;
  const requested: string[] = [];
  const crawler = createPublicDocumentationCrawler(async (url) => {
    requested.push(url.pathname);
    if (url.pathname === "/robots.txt")
      return { status: 404, contentType: "text/plain", body: "" };
    if (url.pathname === "/sitemap.xml")
      return { status: 404, contentType: "application/xml", body: "" };
    if (url.pathname === "/docs/next" && fail) {
      fail = false;
      throw Error("INTERRUPTED");
    }
    return {
      status: 200,
      contentType: "text/html",
      body: '<main><h1>Repository setup</h1><a href="/docs/next">Next</a></main>',
    };
  });
  let checkpoints = 0,
    completed = 0;
  const store: DocumentationJobStore = {
    async read() {
      if (revoked) throw Object.assign(Error("revoked"), { code: "42501" });
      return structuredClone(state);
    },
    async checkpoint(_lease, expected, checkpoint, source) {
      expect(expected).toBe(state.checkpoint.revision);
      state = {
        ...state,
        checkpoint,
        sourceIds: [
          ...state.sourceIds,
          ...(source ? [source.metadata.id] : []),
        ],
      };
      if (++checkpoints === 1) throw Error("PROCESS_EXIT_AFTER_COMMIT");
      return structuredClone(state);
    },
    async finish(_lease, count) {
      completed = count;
      return true;
    },
  };
  const handler = createDocumentationJobHandler(store, crawler, {
    async extract() {
      return "# Repository setup\n\nReview repository visibility.";
    },
  });
  const lease = {} as JobLease,
    signal = new AbortController().signal;
  await expect(handler.execute(lease, signal, 1000)).rejects.toThrow(
    "PROCESS_EXIT_AFTER_COMMIT",
  );
  expect(state.checkpoint.visited).toContain(input.url);
  await handler.execute(lease, signal, 1000);
  expect(requested.filter((path) => path === "/docs/")).toHaveLength(1);
  expect(completed).toBe(1);
  revoked = true;
  await expect(handler.execute(lease, signal, 1000)).rejects.toMatchObject({
    code: "AUTHORIZATION_REVOKED",
  });
});
