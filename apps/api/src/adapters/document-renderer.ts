import { z } from "zod";
import { ORGANIZATION_LIMITS } from "../../../../packages/navigation-core/contracts-organization";
import { createAdapterHttp, checkAdapterHttpResponse } from "./adapter-http";
import type { DocumentationRenderer } from "../application/documentation-jobs";
import { randomUUID } from "node:crypto";

/** Only the explicitly configured internal renderer receives public documentation HTML. */
export function createDocumentationRendererAdapter(
  origin: string,
): DocumentationRenderer {
  if (
    origin !== "http://document-renderer:8798" &&
    !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin)
  )
    throw Error("Invalid document renderer origin.");
  if (Number(new URL(origin).port) > 65535)
    throw Error("Invalid document renderer port.");
  return {
    async render(input, signal) {
      const failure = () => Error("DOCUMENT_RENDERING_UNAVAILABLE");
      const http = createAdapterHttp(
        { requestId: randomUUID(), signal, deadlineAt: Date.now() + 10000 },
        10000,
        failure,
      );
      try {
        const response = await http.within(() =>
          fetch(new URL("/render", origin), {
            method: "POST",
            redirect: "error",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(input),
            signal: http.signal,
          }),
        );
        checkAdapterHttpResponse(response, failure);
        const output = z
          .object({ html: z.string().max(ORGANIZATION_LIMITS.crawlPageBytes) })
          .strict()
          .parse(
            await http.json(
              response,
              ORGANIZATION_LIMITS.crawlPageBytes * 6 + 32,
            ),
          );
        if (Buffer.byteLength(output.html) > ORGANIZATION_LIMITS.crawlPageBytes)
          throw failure();
        return output.html;
      } finally {
        http.close();
      }
    },
  };
}
