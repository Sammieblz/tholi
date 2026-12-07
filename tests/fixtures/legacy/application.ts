/** Shared synthetic markup for Selenium and deterministic browser regressions. */
export const legacyApplicationPaths = Object.freeze({
  table: "/legacy/table",
  reloaded: "/legacy/reloaded",
  postback: "/legacy/postback",
  frameHost: "/legacy/frame-host",
  frameControls: "/legacy/frame-controls",
});

export const legacyApplicationLabels = Object.freeze({
  widget: "Reveal account details",
  reload: "Open account settings",
  postback: "Run the legacy postback",
  frame: "Search embedded records",
});

export const legacyApplicationPages: Record<string, string> = {
  [legacyApplicationPaths.table]: `<!doctype html><html><head><title>Legacy workspace</title></head><body>
    <main><h1>Customer directory</h1>
      <table><caption>Accounts</caption><thead><tr><th>Team</th><th>Action</th></tr></thead>
      <tbody><tr><td>Example team</td><td><a id="legacy-settings" href="${legacyApplicationPaths.reloaded}">${legacyApplicationLabels.reload}</a></td></tr></tbody></table>
      <div class="ui-button" role="button" tabindex="0" aria-controls="legacy-details" aria-expanded="false">${legacyApplicationLabels.widget}</div>
      <section id="legacy-details" hidden><h2>Account details</h2><p>Example account information.</p></section>
      <script>
        document.querySelector('.ui-button').addEventListener('click', function () {
          const details = document.querySelector('#legacy-details');
          details.hidden = !details.hidden;
          this.setAttribute('aria-expanded', String(!details.hidden));
        });
      </script>
    </main></body></html>`,
  [legacyApplicationPaths.reloaded]: `<!doctype html><html><head><title>Account settings</title></head><body><main><h1>Account settings</h1><p>Settings were loaded after a full page navigation.</p></main></body></html>`,
  [legacyApplicationPaths.postback]: `<!doctype html><html><head><title>Legacy postback form</title></head><body>
    <main><h1>Work item</h1><form method="post" action="/legacy/postback-result">
      <input type="hidden" name="__VIEWSTATE" value="synthetic">
      <a id="legacy-postback" href="javascript:__doPostBack('WorkItem$Submit','')">${legacyApplicationLabels.postback}</a>
    </form></main>
    <script>window.__legacyPostbackCount = 0; window.__doPostBack = () => { window.__legacyPostbackCount += 1; };</script>
  </body></html>`,
  [legacyApplicationPaths.frameHost]: `<!doctype html><html><head><title>Legacy embedded app</title></head><body><main><h1>Embedded application</h1><iframe title="Embedded records" src="${legacyApplicationPaths.frameControls}" style="width:700px;height:360px;border:0"></iframe></main></body></html>`,
  [legacyApplicationPaths.frameControls]: `<!doctype html><html><head><title>Legacy embedded records</title></head><body><main><h2>Records panel</h2><label>${legacyApplicationLabels.frame}<input type="search" aria-label="${legacyApplicationLabels.frame}"></label><button type="button">Find</button></main></body></html>`,
  "/legacy/postback-result": `<!doctype html><html><head><title>Unexpected postback</title></head><body><main><h1>Postback ran</h1></main></body></html>`,
};
