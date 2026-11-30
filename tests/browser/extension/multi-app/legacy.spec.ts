import { test, expect } from "../../../support/browser-test";
import { openNavigatorExtension } from "../../../support/navigator-extension";
import {
  legacyApplicationLabels,
  legacyApplicationPages,
  legacyApplicationPaths,
} from "../../../fixtures/legacy/application";

test("legacy widgets, WebForms postbacks, frames and full reloads keep current evidence boundaries", async () => {
  const app = await openNavigatorExtension();
  try {
    await app.context.route("**/legacy/**", (route) => {
      const pathname = new URL(route.request().url()).pathname;
      const body = legacyApplicationPages[pathname];
      return route.fulfill({
        status: body ? 200 : 404,
        contentType: "text/html; charset=utf-8",
        body: body || "Not found",
      });
    });
    await app.page.goto(`http://127.0.0.1:5173${legacyApplicationPaths.table}`);
    await app.start();
    let page = await app.panel.evaluate(
      async () => await chrome.runtime.sendMessage({ type: "GET_PAGE" }),
    );
    expect(page.page.controls.map((control: any) => control.label)).toContain(
      legacyApplicationLabels.widget,
    );
    await app.page.locator(".ui-button").click();
    await expect(app.page.locator(".ui-button")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await app.panel.evaluate(async (goal: string) => {
      const runtime = chrome.runtime;
      const current = await runtime.sendMessage({ type: "GET_PAGE" });
      await runtime.sendMessage({
        type: "SET_GOAL",
        goal,
        revision: current.page.revision,
      });
    }, legacyApplicationLabels.reload);
    await app.page.locator("#legacy-settings").click();
    await expect.poll(async () => (await app.view())?.goalPlan?.status).toBe(
      "completed",
    );

    await app.page.goto(
      `http://127.0.0.1:5173${legacyApplicationPaths.postback}`,
    );
    page = await app.panel.evaluate(
      async () => await chrome.runtime.sendMessage({ type: "GET_PAGE" }),
    );
    const postback = page.page.controls.find(
      (control: any) => control.label === legacyApplicationLabels.postback,
    );
    expect(postback).toMatchObject({
      risk: "consequential",
      riskReason: "unknown-edit-effect",
    });
    await app.panel.evaluate(
      async ({ revision, goal }: { revision: number; goal: string }) => {
        await chrome.runtime.sendMessage({ type: "SET_GOAL", revision, goal });
      },
      { revision: page.page.revision, goal: legacyApplicationLabels.postback },
    );
    await expect.poll(async () => (await app.view())?.goalPlan?.issue).toBe(
      "unknown-effect",
    );
    expect(
      await app.page.evaluate(() => (window as any).__legacyPostbackCount),
    ).toBe(0);

    await app.page.goto(
      `http://127.0.0.1:5173${legacyApplicationPaths.frameHost}`,
    );
    await expect
      .poll(async () => (await app.view())?.controls || [])
      .toContainEqual(
        expect.objectContaining({
          label: legacyApplicationLabels.frame,
          reference: expect.objectContaining({ frameId: expect.any(Number) }),
        }),
      );
  } finally {
    await app.close();
  }
});
