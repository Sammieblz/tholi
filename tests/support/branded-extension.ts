import browserTools from "../../config/testing/browser-tools.json" with { type: "json" };
import type chromeTypes from "selenium-webdriver/chrome.js";
import type edgeTypes from "selenium-webdriver/edge.js";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  installedBrowserBinary,
  nativeBrowserScale,
  resolveBrowserTools,
} from "./browser-tools";
import {
  attachWebDriverExtension,
  seleniumBidi,
  setNativeViewport,
} from "./webdriver-extension";
import {
  assertFixtureUrl,
  fixtureOnlySeleniumNetwork,
} from "./selenium-network";
import { permissionVariant } from "./permission-variant";
import { waitForWelcomeInstallation } from "./webdriver-welcome";
import { Builder, By, until, chrome, edge } from "./selenium";

export async function openBrandedExtension(
  name: "chrome" | "edge" | "brave",
  url: string,
  fixturePermissions: string[] = [],
  fixture: { nativeLifecycle?: boolean } = {},
) {
  assertFixtureUrl(url);
  const options = name === "edge" ? new edge.Options() : new chrome.Options();
  const nativeLifecycle =
    name === "chrome" &&
    (fixture.nativeLifecycle || process.env.THOLI_BROWSER_GROUP === "identity");
  options.addArguments(
    "--headless=new",
    "--enable-unsafe-extension-debugging",
    "--remote-debugging-pipe",
  );
  const scale = nativeBrowserScale();
  if (scale !== undefined)
    options.addArguments(`--force-device-scale-factor=${scale}`);
  options.set("webSocketUrl", true);
  const builder = new Builder().forBrowser(
    name === "edge" ? "MicrosoftEdge" : "chrome",
  );
  if (name === "chrome") {
    const paths = resolveBrowserTools({
      browser: "chrome",
      binary: installedBrowserBinary("chrome"),
      skipDriverInPath: true,
    });
    (options as chromeTypes.Options).setChromeBinaryPath(paths.browserPath);
    builder.setChromeService(new chrome.ServiceBuilder(paths.driverPath));
  }
  if (name === "brave") {
    const binary =
      process.env.THOLI_BRAVE_BINARY ||
      resolve(
        "output/browser-tools/brave",
        browserTools.brave.version,
        "brave.exe",
      );
    if (!existsSync(binary))
      throw Error(
        "Brave is required for branded verification. Set THOLI_BRAVE_BINARY or fetch the pinned portable browser.",
      );
    (options as chromeTypes.Options).setChromeBinaryPath(binary);
    // Hosted runners put Chrome's driver on PATH. Resolve Brave's own engine
    // instead, which can be a different Chromium major from installed Chrome.
    const paths = resolveBrowserTools({
      browser: "chrome",
      binary,
      skipDriverInPath: true,
    });
    builder.setChromeService(new chrome.ServiceBuilder(paths.driverPath));
  }
  if (name === "edge") builder.setEdgeOptions(options as edgeTypes.Options);
  else builder.setChromeOptions(options as chromeTypes.Options);
  const driver = await builder.build();
  try {
    if (scale !== undefined)
      await setNativeViewport(driver, { width: 1280, height: 900 });
    await driver.manage().setTimeouts({ script: 35000, pageLoad: 30000 });
    const installed = await (
      driver as typeof driver & {
        installWebExtension(path: string): Promise<{ id: string }>;
      }
    ).installWebExtension(await permissionVariant(fixturePermissions));
    await driver.get(url);
    const website = await driver.getWindowHandle();
    await driver.switchTo().newWindow("tab");
    const panel = await driver.getWindowHandle();
    await driver.get("chrome-extension://" + installed.id + "/sidepanel.html");
    const application = await driver.wait(
      until.elementLocated(By.css(".tholi-app")),
      10000,
    );
    if (nativeLifecycle)
      await driver.wait(until.elementIsVisible(application), 10_000);
    const tabId = await driver.executeAsyncScript<number>(function (
      url: string,
      done: (value: number) => void,
    ) {
      const api = (globalThis as any).browser || (globalThis as any).chrome;
      api.tabs
        .query({})
        .then((tabs: any[]) =>
          done(tabs.find((tab) => tab.url === url)?.id ?? -1),
        );
    }, url);
    if (tabId < 0) throw Error("Branded fixture tab missing");
    if (nativeLifecycle) {
      // The mapper can pause the browser-owned auth popup and restarted worker.
      // Keep the real browser flow and use classic execution after installation.
      // https://github.com/GoogleChromeLabs/chromium-bidi/blob/main/src/bidiMapper/BidiServer.ts
      const reply = await (
        await seleniumBidi(driver)
      ).send({
        method: "goog:cdp.sendCommand",
        params: {
          method: "Target.setAutoAttach",
          params: {
            autoAttach: false,
            waitForDebuggerOnStart: false,
            flatten: true,
          },
        },
      });
      if (reply.error)
        throw Error("The native Chrome debugger attachment policy failed.");
    }
    const app = await attachWebDriverExtension(
      driver,
      website,
      panel,
      tabId,
      url,
      await fixtureOnlySeleniumNetwork(driver, [website, panel]),
      undefined,
      nativeLifecycle ? "classic" : "bidi",
    );
    await waitForWelcomeInstallation(app);
    return app;
  } catch (error) {
    await driver.quit().catch(() => {});
    throw error;
  }
}
