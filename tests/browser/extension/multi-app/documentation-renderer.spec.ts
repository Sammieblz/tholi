import { test, expect } from "../../../support/browser-test";
import { renderDocumentation } from "../../../../apps/api/src/document-renderer";

test("public documentation rendering runs isolated scripts and refuses external data requests", async () => {
  const requests: string[] = [];
  const html = await renderDocumentation(
    {
      url: "https://docs.example.test/docs/start",
      html: `<main id="content">Loading</main><script src="/assets/article.js"></script>
    <script>fetch("https://other.example.test/private");fetch("http://169.254.169.254/latest/meta-data");
    fetch("/api/private",{method:"POST",body:"BLOCKED"});
    new WebSocket("wss://other.example.test/socket");</script>`,
    },
    AbortSignal.timeout(8000),
    async (_page, url) => {
      requests.push(url);
      return {
        contentType: "application/javascript",
        body: 'document.getElementById("content").textContent="Review repository visibility before creating the repository.";',
      };
    },
  );
  expect(html).toContain("Review repository visibility");
  expect(requests).toEqual(["https://docs.example.test/assets/article.js"]);
});
