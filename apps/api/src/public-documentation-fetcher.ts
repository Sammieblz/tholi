import { createPublicDocumentationFetcherServer } from "./adapters/public-documentation-fetcher";
import { isMainModule } from "./runtime";

// Keep executable startup outside the shared adapter chunk. Its import.meta.url
// must describe this entrypoint when esbuild shares the adapter with the API.
if (isMainModule(import.meta.url)) {
  const server = createPublicDocumentationFetcherServer();
  server.listen(8797, "0.0.0.0");
  for (const signal of ["SIGTERM", "SIGINT"] as const)
    process.once(signal, () => server.close());
}
