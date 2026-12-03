import type { WebDriver } from "selenium-webdriver";
import { By } from "./selenium";
import {
  legacyApplicationLabels,
  legacyApplicationPaths,
} from "../fixtures/legacy/application";

type SeleniumExtensionApp = {
  driver: WebDriver;
  website: string;
  start(): Promise<{ documentId: string }>;
  goal(value: string): Promise<unknown>;
  visit(url: string): Promise<void>;
  message<T = any>(command: unknown): Promise<T>;
  view(): Promise<any>;
  site<T>(fn: (...args: any[]) => T, ...args: unknown[]): Promise<T>;
  waitFor<T>(
    read: () => Promise<T>,
    predicate: (value: T) => boolean,
    label: string,
    timeout?: number,
  ): Promise<T>;
};

/** The same bounded cases run against native Chrome and Firefox WebDriver. */
export async function runLegacySeleniumScenarios(
  app: SeleniumExtensionApp,
  fixtureUrl: string,
) {
  await app.visit(new URL(legacyApplicationPaths.table, fixtureUrl).href);
  await app.start();
  const table = await app.message<any>({ type: "GET_PAGE" });
  const tableLabels = table.page.controls.map((control: any) => control.label);
  await app.driver.switchTo().window(app.website);
  await app.driver.findElement(By.css(".ui-button")).click();
  const widgetExpanded = await app.waitFor(
    () =>
      app.site(() =>
        document.querySelector(".ui-button")?.getAttribute("aria-expanded"),
      ),
    (expanded) => expanded === "true",
    "The legacy widget updates its expanded state after a native click",
  );
  await app.goal(legacyApplicationLabels.reload);
  await app.driver.switchTo().window(app.website);
  await app.driver.findElement(By.id("legacy-settings")).click();
  const reload = await app.waitFor(
    () => app.view(),
    (view) => view.goalPlan?.status === "completed",
    "A full-page navigation is verified from the new legacy document",
  );
  const reloadTitle = await app.site(() => document.title);

  await app.message({ type: "STOP" });
  await app.visit(new URL(legacyApplicationPaths.postback, fixtureUrl).href);
  await app.start();
  const postbackPage = await app.message<any>({ type: "GET_PAGE" });
  const opaque = postbackPage.page.controls.find(
    (control: any) => control.label === legacyApplicationLabels.postback,
  );
  await app.goal(legacyApplicationLabels.postback);
  const guarded = await app.view();
  const calls = await app.site(() => (window as any).__legacyPostbackCount);

  await app.message({ type: "STOP" });
  await app.visit(new URL(legacyApplicationPaths.frameHost, fixtureUrl).href);
  await app.start();
  const framed = await app.waitFor(
    () => app.message<any>({ type: "GET_PAGE" }),
    (result) => result.perception?.frames?.length >= 2,
    "The authorized legacy frame has a fresh observation",
  );
  return {
    tableLabels,
    widgetExpanded,
    reloadStatus: reload.goalPlan?.status,
    reloadTitle,
    postbackRisk: opaque?.risk,
    postbackRiskReason: opaque?.riskReason,
    postbackIssue: guarded.goalPlan?.issue,
    postbackCount: calls,
    frameLabels: framed.page.controls.map((control: any) => control.label),
    frameIds: framed.page.controls
      .filter((control: any) => control.label === legacyApplicationLabels.frame)
      .map((control: any) => control.reference?.frameId),
  };
}
