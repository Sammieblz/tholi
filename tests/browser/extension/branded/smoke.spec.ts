import { test, expect } from "../../../support/browser-test";
import { openBrandedExtension } from "../../../support/branded-extension";
import { verifyWebDriverSurfaces } from "../../../support/webdriver-surfaces";
import { acceptanceServer } from "../../../support/fixture-server";
import { verifyFreshWelcomeSetup } from "../../../support/webdriver-welcome";
import { legacyApplicationPages, legacyApplicationLabels } from "../../../fixtures/legacy/application";
import { runLegacySeleniumScenarios } from "../../../support/legacy-selenium-scenarios";
for (const browser of ["chrome", "edge", "brave"] as const)
  test(
    browser +
      " loads the built Chromium target and verifies a website interaction",
    async ({}, info) => {
      const fixture = await acceptanceServer();
      let app: Awaited<ReturnType<typeof openBrandedExtension>> | undefined;
      try {
        app = await openBrandedExtension(browser, fixture.url, [], {
          nativeLifecycle: browser === "chrome",
        });
        if (browser === "chrome") await verifyFreshWelcomeSetup(app);
        const current = app;
        await info.attach("browser-runtime", {
          body: Buffer.from(
            JSON.stringify({
              name: browser,
              version: app.version,
              driverVersion: app.driverVersion,
              target: "chromium",
              platform: app.platform,
              runtimePlatform: app.runtimePlatform,
            }),
          ),
          contentType: "application/json",
        });
        expect((await app.start()).documentId).toBeTruthy();
        const goal = await app.goal("Show search");
        expect(goal.view.goalPlan.status).toBe("guiding");
        expect(
          goal.view.page.controls.find(
            (control: any) => control.id === goal.view.selectedControlId,
          )?.label,
        ).toBe("Search catalogue");
        await app.site(() => document.title);
        await app.driver.findElement({ css: 'input[type="search"]' }).click();
        await app.waitFor(
          () => current.view(),
          (view) => view.goalPlan?.status === "completed",
          "The actual browser focus must be verified",
        );
        expect(
          await app.site(() => document.activeElement?.getAttribute("type")),
        ).toBe("search");
        const surfaces = await verifyWebDriverSurfaces(app, "chromium");
        await info.attach("native-surfaces", {
          body: Buffer.from(JSON.stringify(surfaces)),
          contentType: "application/json",
        });
      } finally {
        await app?.close();
        await fixture.close();
      }
    },
  );

test("chrome legacy application perception keeps postbacks guarded and reloads grounded", async ({}, info) => {
  const fixture = await acceptanceServer(legacyApplicationPages);
  let app: Awaited<ReturnType<typeof openBrandedExtension>> | undefined;
  try {
    app = await openBrandedExtension("chrome", fixture.url, [], {
      nativeLifecycle: true,
    });
    await verifyFreshWelcomeSetup(app);
    const result = await runLegacySeleniumScenarios(app, fixture.url);
    expect(result.tableLabels).toContain(legacyApplicationLabels.widget);
    expect(result.tableLabels).toContain(legacyApplicationLabels.reload);
    expect(result.widgetExpanded).toBe("true");
    expect(result.reloadStatus).toBe("completed");
    expect(result.reloadTitle).toBe("Account settings");
    expect(result.postbackRisk).toBe("consequential");
    expect(result.postbackRiskReason).toBe("unknown-edit-effect");
    expect(result.postbackIssue).toBe("unknown-effect");
    expect(result.postbackCount).toBe(0);
    expect(result.frameLabels).toContain(legacyApplicationLabels.frame);
    expect(result.frameIds.some((frameId: number) => frameId > 0)).toBe(true);
    await info.attach("legacy-selenium-results", {
      body: Buffer.from(JSON.stringify(result)),
      contentType: "application/json",
    });
  } finally {
    await app?.close();
    await fixture.close();
  }
});
