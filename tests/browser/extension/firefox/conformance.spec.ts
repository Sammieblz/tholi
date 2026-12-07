import { embeddedControlsHtml } from "../../../fixtures/multi-app/frame-html";
import backendDataPermissions from "../../../../config/backend-data-permissions.json" with { type: "json" };
import { firefox, Key } from "../../../support/selenium";
import { test, expect } from "../../../support/browser-test";
import {
  grantFirefoxFixturePermissions,
  openFirefoxExtension,
} from "../../../support/firefox-extension";
import {
  closeFirefoxSidebar,
  verifyWebDriverSurfaces,
  webDriverWidget,
} from "../../../support/webdriver-surfaces";
import { acceptanceServer } from "../../../support/fixture-server";
import type { CaptureMetadata } from "../../../../packages/vision/contracts";
import { createHash } from "node:crypto";
import {
  navigationServiceFixture,
  navigationServicePageHtml,
  seedNavigationServiceAccount,
} from "../../../support/navigation-service-fixture";
import { verifyWebDriverPrivateLearning } from "../../../support/webdriver-private-learning";
import { verifyFreshWelcomeSetup } from "../../../support/webdriver-welcome";
import { openAccountSettings } from "../../../support/webdriver-auth";
import {
  legacyApplicationPages,
  legacyApplicationLabels,
} from "../../../fixtures/legacy/application";
import { runLegacySeleniumScenarios } from "../../../support/legacy-selenium-scenarios";

test.use({ trace: "off", screenshot: "off", video: "off" });

test("Firefox legacy application perception keeps postbacks guarded and reloads grounded", async ({}, info) => {
  const fixture = await acceptanceServer(legacyApplicationPages);
  let app: Awaited<ReturnType<typeof openFirefoxExtension>> | undefined;
  try {
    app = await openFirefoxExtension(
      fixture.url,
      info.project.use.viewport || undefined,
      backendDataPermissions,
    );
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

async function firefoxServiceFixture(
  info: import("@playwright/test").TestInfo,
) {
  const service = await navigationServiceFixture("extension-firefox");
  const fixture = await acceptanceServer({
    "/service-journey/start": navigationServicePageHtml,
  });
  let app: Awaited<ReturnType<typeof openFirefoxExtension>> | undefined;
  const close = async () => {
    try {
      await app?.close();
    } finally {
      await Promise.all([fixture.close(), service.close()]);
    }
  };
  try {
    app = await openFirefoxExtension(
      new URL("/service-journey/start", fixture.url).href,
      info.project.use.viewport || undefined,
      backendDataPermissions,
    );
    const grants = await app.extension(async (categories: string[]) => {
      const api = (globalThis as any).browser;
      return {
        manifest: api.runtime.getManifest(),
        granted: await Promise.all(
          categories.map(async (category) => ({
            category,
            granted: await api.permissions.contains({
              data_collection: [category],
            }),
          })),
        ),
      };
    }, backendDataPermissions);
    expect(
      grants.manifest.browser_specific_settings.gecko.data_collection_permissions.required
        .slice()
        .sort(),
    ).toEqual([...backendDataPermissions].sort());
    expect(
      grants.manifest.browser_specific_settings.gecko
        .data_collection_permissions.optional,
    ).toEqual([]);
    expect(
      grants.granted.every(
        (category: { granted: boolean }) => category.granted,
      ),
    ).toBe(true);
    await info.attach("service-proposal-firefox-runtime", {
      body: Buffer.from(
        JSON.stringify({
          browser: "firefox",
          version: app.version,
          driverVersion: app.driverVersion,
          runtimeManifestHash: createHash("sha256")
            .update(JSON.stringify(grants.manifest))
            .digest("hex"),
          grantedCategories: grants.granted,
          fixturePregrants: true,
          syntheticAccount: true,
          nativePermissionPromptVerified: false,
          realSignInVerified: false,
        }),
      ),
      contentType: "application/json",
    });
    // Firefox's existing private-settings owner uses extension-origin IndexedDB.
    // Synthetic credentials never enter website storage or a content script.
    await seedNavigationServiceAccount(app, service.settings, "firefox");
    const started = await app.start();
    return { app, service, started, close };
  } catch (error) {
    await close();
    throw error;
  }
}

test("Firefox customer-funded guidance and private learning keep native authority", async ({}, info) => {
  await verifyWebDriverPrivateLearning("firefox", info);
});

test("Firefox binds an authenticated service proposal to its native document without inventing arrival", async ({}, info) => {
  const fixture = await firefoxServiceFixture(info);
  const { app, service, started } = fixture;
  const current = app;
  try {
    const local = await app.goal("Find the amber compass");
    expect(local.view.selectedControlId).toBeUndefined();
    await app.waitFor(
      async () => service.decisions.length,
      (count) => count === 1,
      "Firefox sends one explicit authenticated request",
    );
    expect(service.decisions[0].input.observation.native).toMatchObject({
      tabId: app.tabId,
      documentId: started.documentId,
      frameId: 0,
    });
    expect(JSON.stringify(service.decisions[0].input)).not.toContain(
      "SENTINEL",
    );
    service.decisions[0].release();
    const proposed = await app.waitFor(
      () => current.view(),
      (view) =>
        view.serviceNavigation?.state === "guiding" &&
        view.page?.controls.find(
          (control: any) => control.id === view.selectedControlId,
        )?.label === "Dark",
      "Firefox binds the proposal to a fresh known control",
    );
    expect(proposed.request.id).toBe(local.view.request.id);
    expect(proposed.journey.id).toBe(local.view.journey.id);
    expect(proposed.verifiedSteps).toBe(0);
    expect(
      await app.site(
        () => !!document.querySelector("#internet-navigator-overlay"),
      ),
    ).toBe(true);
    expect(
      await app.site(
        () => (document.querySelector("#dark") as HTMLInputElement).checked,
      ),
    ).toBe(false);
    expect(service.decisions).toHaveLength(1);
    await app.driver.findElement({ css: "#dark" }).click();
    const verified = await app.waitFor(
      () => current.view(),
      (view) => view.verifiedSteps === 1,
      "Firefox verifies the actual checkbox state change",
    );
    expect(
      await app.site(
        () => (document.querySelector("#dark") as HTMLInputElement).checked,
      ),
    ).toBe(true);
    expect(verified.request.status).toBe("active");
    expect(verified.journey.status).toBe("active");
    expect(verified.goalPlan.status).not.toBe("completed");
    expect(verified.liveDiagnostics.events).toContainEqual(
      expect.objectContaining({
        outcome: "verified",
        evidence: "checked-change",
      }),
    );
    expect(service.decisions.length).toBeLessThanOrEqual(2);
    expect(service.failures).toEqual([]);
  } finally {
    await fixture.close();
  }
});

test("Firefox announces connected processing and supports keyboard Local recovery", async ({}, info) => {
  const fixture = await firefoxServiceFixture(info);
  const { app, service } = fixture;
  expect(await app.message({ type: "SETUP_PLANS" })).toMatchObject({
    catalog: { environment: "development" },
  });
  expect(service.decisions).toHaveLength(0);
  const processing = () =>
    app.extension(() => {
      const elements = document.querySelectorAll(
        '[role="status"][aria-label="Processing"]',
      );
      const element = elements[0] as HTMLElement | undefined;
      return {
        count: elements.length,
        text: element?.textContent,
        visible: !!element?.getClientRects().length,
        live: element?.getAttribute("aria-live"),
        atomic: element?.getAttribute("aria-atomic"),
      };
    });
  try {
    const initial = await app.goal("Find the amber compass");
    await app.waitFor(
      async () => service.decisions.length,
      (count) => count === 1,
      "Firefox sends one connected request",
    );
    const pending = await app.waitFor(
      processing,
      (status) =>
        status.text?.includes("Connected guidance is checking this page") ===
          true && status.visible,
      "Firefox exposes pending processing",
    );
    expect(pending).toMatchObject({ count: 1, live: "polite", atomic: "true" });
    service.decisions[0].release({
      decision: {
        kind: "unsupported",
        reason: "This fixture has no supported route.",
      },
    });
    await app.waitFor(
      processing,
      (status) =>
        status.text?.includes("Connected guidance cannot guide this page") ===
          true && status.visible,
      "Firefox exposes unsupported processing without arrival",
    );
    const view = await app.view();
    expect(view.request.id).toBe(initial.view.request.id);
    expect(view.request.status).toBe("active");
    expect(view.verifiedSteps).toBe(0);
    expect(view.goalPlan.status).not.toBe("completed");
    expect(service.decisions).toHaveLength(1);
    await app.focusPanel();
    expect(
      await app.driver.findElements({
        xpath: '//button[normalize-space(.)="Try again"]',
      }),
    ).toHaveLength(0);
    await info.attach("processing-firefox-unsupported", {
      body: Buffer.from(await app.driver.takeScreenshot(), "base64"),
      contentType: "image/png",
    });
    await openAccountSettings(app, { keyboard: true });
    const local = await app.driver.wait(
      async () => {
        const elements = await app.driver.findElements({
          css: 'input[type="radio"][value="local"]',
        });
        for (const element of elements)
          if (await element.isDisplayed()) return element;
        return false;
      },
      5000,
      "Firefox shows the Local processing radio",
    );
    if (!local) throw Error("Local processing control unavailable");
    await local.sendKeys(Key.SPACE);
    await app.waitFor(
      async () =>
        service.consentWrites.some(
          (consent) =>
            consent.purpose === "cloud_inference" && !consent.granted,
        ),
      Boolean,
      "Firefox records explicit processing withdrawal",
    );
    expect(await local.isSelected()).toBe(true);
    await app.driver.actions().sendKeys(Key.ESCAPE).perform();
    await app.waitFor(
      () =>
        app.extension(() => document.activeElement?.getAttribute("aria-label")),
      (label) => label === "Tholi settings",
      "Firefox restores settings focus after closing the popover",
    );
    await app.goal("Turn Dark on");
    await app.waitFor(
      () => app.view(),
      (current) => !!current.selectedControlId,
      "Firefox remains usable through Local guidance",
    );
    expect(service.decisions).toHaveLength(1);
    expect((await app.view()).verifiedSteps).toBe(0);
    expect(service.failures).toEqual([]);
  } finally {
    await fixture.close();
  }
});

test("Firefox uses native document identity, local planning and independently verified outcomes", async ({}, info) => {
  const fixture = await acceptanceServer();
  let app: Awaited<ReturnType<typeof openFirefoxExtension>> | undefined;
  try {
    app = await openFirefoxExtension(fixture.url);
    await verifyFreshWelcomeSetup(app);
    const current = app;
    await info.attach("browser-runtime", {
      body: Buffer.from(
        JSON.stringify({
          name: "firefox",
          version: app.version,
          driverVersion: app.driverVersion,
          target: "firefox",
          platform: app.platform,
          runtimePlatform: app.runtimePlatform,
        }),
      ),
      contentType: "application/json",
    });
    const started = await app.start();
    expect(started.documentId).toBeTruthy();
    const observation = await app.extension(async () => {
      const api = (globalThis as any).browser;
      const result = await api.runtime.sendMessage({ type: "GET_PAGE" });
      const session = await api.runtime.sendMessage({ type: "GET_SESSION" });
      return {
        result,
        session,
        tab: await api.tabs.get(session.tabId),
        zoom: await api.tabs.getZoom(session.tabId),
      };
    });
    expect(observation.result.error).toBeUndefined();
    expect(observation.result.perception.native).toMatchObject({
      frameId: 0,
      tabId: observation.session.tabId,
      documentId: started.documentId,
      windowId: observation.tab.windowId,
    });
    expect(observation.result.perception.pageRevision).toBe(
      observation.result.page.revision,
    );
    expect(observation.result.perception.frames[0].viewport.browserZoom).toBe(
      observation.zoom,
    );
    expect(observation.session.view).not.toHaveProperty("perception");
    const first = await app.goal("Make text larger");
    expect(first.view.goalPlan.status).toBe("guiding");
    expect(
      first.view.page.controls.find(
        (c: any) => c.id === first.view.selectedControlId,
      )?.label,
    ).toMatch(/Appearance|Large/);
    expect(first.view.goalPlan.status).not.toBe("completed");
    await app.site(() => document.title);
    await app.driver.findElement({ css: "summary" }).click();
    await app.driver.findElement({ css: "#large" }).click();
    await app.waitFor(
      () => current.view(),
      (view) => view.goalPlan?.status === "completed",
      "Actual selection is verified",
    );
    expect(
      await app.site(
        () => (document.querySelector("#large") as HTMLInputElement).checked,
      ),
    ).toBe(true);
    await app.site(() => {
      document.querySelector("details")!.open = false;
    });
    await app.extension(async () => {
      const api = (globalThis as any).browser;
      const { tholiPreferences } =
        await api.storage.local.get("tholiPreferences");
      const reply = await api.runtime.sendMessage({
        type: "UI_SAVE",
        preferences: {
          mode: "guide",
          surface: "sidebar",
          advanced: false,
          ...tholiPreferences,
          assisted: true,
        },
      });
      if (reply?.error) throw Error(reply.error);
    });
    await app.goal("Show appearance");
    await app.waitFor(
      () => current.site(() => document.querySelector("details")!.open),
      (open) => open === true,
      "Opt-in assistance opens a real Firefox disclosure",
    );
    await app.extension(async () => {
      const api = (globalThis as any).browser;
      const { tholiPreferences } =
        await api.storage.local.get("tholiPreferences");
      await api.runtime.sendMessage({
        type: "UI_SAVE",
        preferences: { ...tholiPreferences, assisted: false },
      });
    });
    await app.goal("Delete account");
    const boundary = await app.view();
    expect(boundary.goalPlan.status).not.toBe("completed");
    expect(boundary.selectedControlId).toBeUndefined();
    expect(boundary.goalPlan.status).toBe("unresolved");
    expect(boundary.goalPlan.issue).toBe("consequential");
    const surfaces = await verifyWebDriverSurfaces(app, "firefox");
    await info.attach("native-surfaces", {
      body: Buffer.from(JSON.stringify(surfaces)),
      contentType: "application/json",
    });
    const currentPage = await app.message({ type: "GET_PAGE" });
    expect(currentPage.error).toBeUndefined();
    expect(currentPage.perception).toBeTruthy();
    await app.extension((tabId: number) => {
      // Selenium BiDi expires one command after 30 seconds. Keep the OCR
      // owner's existing deadline and observe its result through short reads.
      const result: {
        status: string;
        value?: unknown;
        error?: string;
        resume?: () => void;
      } = {
        status: "pending",
      };
      (globalThis as any).__tholiConformanceCapture = result;
      void (async () => {
        const api = (globalThis as any).browser;
        const session = await api.runtime.sendMessage({ type: "GET_SESSION" });
        const captureId = crypto.randomUUID();
        let metadata: CaptureMetadata;
        let image: string;
        let browserZoom: number;
        try {
          const prepared = await api.tabs.sendMessage(
            tabId,
            {
              type: "PREPARE_CAPTURE",
              sessionId: session.sessionId,
              captureId,
            },
            { frameId: 0 },
          );
          if (prepared?.error || !prepared?.metadata) {
            const reasons = [
              "A current running task is required for capture.",
              "Current page perception is unavailable.",
              "The capture task changed.",
              "Complete private capture evidence is unavailable.",
            ];
            throw Error(
              "Current Firefox capture metadata unavailable (prepare:" +
                reasons.indexOf(prepared?.error) +
                ")",
            );
          }
          metadata = prepared.metadata;
          browserZoom = await api.tabs.getZoom(tabId);
          image = await api.tabs.captureVisibleTab(
            (await api.tabs.get(tabId)).windowId,
            { format: "png" },
          );
          const checked = await api.tabs.sendMessage(
            tabId,
            { type: "CHECK_CAPTURE", sessionId: session.sessionId, captureId },
            { frameId: 0 },
          );
          if (!checked?.current) throw Error("Firefox capture was invalidated");
        } finally {
          await api.tabs.sendMessage(
            tabId,
            {
              type: "RESTORE_CAPTURE",
              sessionId: session.sessionId,
              captureId,
            },
            { frameId: 0 },
          );
        }
        // Capture the website while it is active, restore suppression, then let
        // the harness foreground this extension-owned worker test tab. This
        // checks packaged cold OCR without background-tab timer throttling.
        result.status = "captured";
        await new Promise<void>((resolve) => {
          result.resume = resolve;
        });
        const worker = new Worker(api.runtime.getURL("ocr-worker.js"), {
          type: "module",
        });
        try {
          const id = crypto.randomUUID();
          const result: any = await new Promise((resolve, reject) => {
            let phase = "worker-startup";
            const timer = setTimeout(
              () =>
                reject(Error("Masked capture OCR deadline (" + phase + ")")),
              30000,
            );
            worker.onerror = (event) => {
              clearTimeout(timer);
              reject(Error(event.message));
            };
            worker.onmessage = ({ data }) => {
              if (data.type === "LOCAL_WORKER_READY") phase = "worker-ready";
              if (data.type === "LOCAL_WORKER_STAGE" && data.requestId === id)
                phase = data.stage;
              if (data.id === id) {
                clearTimeout(timer);
                data.error ? reject(Error(data.error)) : resolve(data.value);
              }
            };
            worker.postMessage({
              type: "OCR_REQUEST",
              id,
              diagnostics: true,
              image,
              metadata,
              browserZoom,
              captureCssBounds: {
                x: 0,
                y: 0,
                width: metadata.viewport.width,
                height: metadata.viewport.height,
              },
              stamp: {
                requestId: session.view.request.id,
                journeyId: session.view.journey.id,
                contextRevision: session.view.journey.workflow?.revision || 0,
                documentId: session.documentId,
                observationRevision: metadata.observationRevision,
                viewportRevision: metadata.viewportRevision,
                captureId,
              },
            });
          });
          return {
            metadata,
            png: image.startsWith("data:image/png;base64,"),
            leaked: JSON.stringify(result).includes("SENTINEL"),
            recognizedPublicText: result.regions.some(
              (region: { text: string }) =>
                /appearance|search|large/i.test(region.text),
            ),
          };
        } finally {
          worker.terminate();
        }
      })().then(
        (value) => Object.assign(result, { status: "completed", value }),
        (error) =>
          Object.assign(result, {
            status: "failed",
            error:
              error instanceof Error ? error.message : "Masked capture failed.",
          }),
      );
    }, app.tabId);
    const staged = await app.waitFor(
      () =>
        current.extension(() => (globalThis as any).__tholiConformanceCapture),
      (result) => ["captured", "failed"].includes(result?.status),
      "Native pixels are captured and suppression is restored before changing test-tab focus",
    );
    expect(staged.status, staged.error).toBe("captured");
    await app.focusPanel();
    // This phase is already in the exact foreground extension tab. Use classic
    // reads to keep BiDi evaluation out of nested-worker startup. Network
    // interception and the real packaged OCR remain active.
    await app.driver.executeScript(() => {
      const result = (globalThis as any).__tholiConformanceCapture;
      result.status = "processing";
      result.resume();
      delete result.resume;
    });
    const captured = await app
      .waitFor(
        () =>
          current.driver.executeScript<any>(
            () => (globalThis as any).__tholiConformanceCapture,
          ),
        (result) => ["completed", "failed"].includes(result?.status),
        "The existing masked OCR operation settles within its command envelope",
        35000,
      )
      .finally(() =>
        current.driver.executeScript(() => {
          delete (globalThis as any).__tholiConformanceCapture;
        }),
      );
    expect(captured.status, captured.error).toBe("completed");
    const capture = captured.value;
    expect(capture.png).toBe(true);
    expect(capture.metadata.masks.length).toBeGreaterThan(0);
    expect(JSON.stringify(capture)).not.toContain("SENTINEL");
    expect(capture.leaked).toBe(false);
    expect(capture.recognizedPublicText).toBe(true);
    await app.site(() => document.title);
    await info.attach("firefox-masked-capture", {
      body: Buffer.from(
        JSON.stringify({
          maskedRegions: capture.metadata.masks.length,
          png: true,
          noPrivateOcrText: true,
          workerHost: "foreground packaged extension test tab",
          backgroundWorkerHostCertified: false,
        }),
      ),
      contentType: "application/json",
    });
    await app.message({ type: "STOP" });
    expect((await app.view()).status).toBe("stopped");
  } catch (error) {
    if (app) {
      const failed = await app.view().catch(() => undefined);
      await info.attach("firefox-session-failure", {
        body: Buffer.from(
          JSON.stringify({
            status: failed?.status,
            controls: failed?.page?.controls?.length ?? null,
            verifiedSteps: failed?.verifiedSteps ?? null,
          }),
        ),
        contentType: "application/json",
      });
    }
    throw error;
  } finally {
    await app?.close();
    await fixture.close();
  }
});

test("Firefox event-page restart protects settings and rebinds native documents and frames", async ({}, info) => {
  const fixture = await acceptanceServer({
    "/frame-host":
      '<h1>Workspace</h1><iframe title="Embedded application" src="/embedded-controls" style="width:650px;height:300px;border:0"></iframe><iframe title="Ungranted application" id="private-frame"></iframe><script>document.querySelector("#private-frame").src="http://localhost:"+location.port+"/private-controls"</script>',
    "/embedded-controls": embeddedControlsHtml,
    "/private-controls": '<input aria-label="Private embedded field">',
  });
  let app: Awaited<ReturnType<typeof openFirefoxExtension>> | undefined;
  let failure: unknown;
  try {
    app = await openFirefoxExtension(fixture.url);
    await app.start();
    await app.goal("Show search");
    const before = await app.message({ type: "GET_SESSION" });
    await app.message({ type: "PAUSE" });
    // Native typing belongs in the widget on the pinned website. The synthetic
    // panel tab correctly becomes another tab when it receives focus.
    const widget = webDriverWidget(app);
    const closeWidget = async () => {
      await widget.dock("firefox");
      await closeFirefoxSidebar(app!.driver);
      expect(
        await app!.waitFor(
          () =>
            app!.extension(() =>
              (globalThis as any).browser.sidebarAction.isOpen({}),
            ),
          (open) => !open,
          "Firefox acknowledges the native sidebar closing before suspension",
        ),
      ).toBe(false);
    };
    const draft = await widget.openDraft();
    await draft.clear();
    await draft.sendKeys("Retained after event-page suspension");
    expect(await draft.getAttribute("value")).toBe(
      "Retained after event-page suspension",
    );
    await app.waitFor(
      () => app!.message({ type: "UI_GET" }),
      (value) => value.draft === "Retained after event-page suspension",
      "The typed draft is acknowledged before event-page suspension",
    );
    await closeWidget();
    const settings = {
      url: "http://127.0.0.1:8787",
      token: "SYNTHETIC_PRIVATE_TOKEN_FOR_ISOLATION",
      enabled: false,
    };
    expect(
      (await app.message({ type: "SET_BACKEND", ...settings })).error,
    ).toBeUndefined();
    const dataConsent = await app.extension(async () => {
      const api = (globalThis as any).browser;
      const declared =
        api.runtime.getManifest().browser_specific_settings.gecko
          .data_collection_permissions;
      return {
        declared,
        granted: await api.permissions.contains({
          data_collection: declared.optional,
        }),
      };
    });
    expect(dataConsent.declared).toMatchObject({
      required: ["none"],
      optional: backendDataPermissions,
      has_previous_consent: false,
    });
    expect(dataConsent.granted).toBe(false);
    expect(
      (await app.message({ type: "SET_BACKEND", ...settings, enabled: true }))
        .error,
    ).toMatch(/data transmission/i);
    const isolation = await app.extension(async (tabId: number) => {
      const api = (globalThis as any).browser;
      const local = await api.storage.local.get(null);
      const [content] = await api.scripting.executeScript({
        target: { tabId },
        func: async () => {
          const api = (globalThis as any).browser;
          const local = await api.storage.local.get(null);
          const denied = await api.runtime.sendMessage({ type: "GET_BACKEND" });
          let sessionKeys: string[] = [];
          try {
            sessionKeys = Object.keys(await api.storage.session.get(null));
          } catch {
            /* Firefox keeps session storage privileged. */
          }
          return {
            local,
            denied,
            sessionKeys,
            databases: (await indexedDB.databases()).map(
              (entry: any) => entry.name,
            ),
          };
        },
      });
      return { local, content: content.result };
    }, app.tabId);
    expect(JSON.stringify(isolation)).not.toContain(settings.token);
    expect(isolation.content.denied.error).toMatch(/panel/i);
    expect(isolation.content.sessionKeys).toEqual([]);
    expect(isolation.content.databases).not.toContain("tholi-private-settings");
    // The synthetic panel is a tab; site memory follows the active website.
    await app.site(() => document.title);
    const knowledgeBefore = await app.message({ type: "GET_MEMORY" });
    expect(knowledgeBefore.error).toBeUndefined();
    expect(knowledgeBefore.memory).toBeDefined();
    expect(knowledgeBefore.memory.pages.length).toBeGreaterThan(0);
    await app.driver.switchTo().window(app.panel);
    const panelUrl = await app.driver.getCurrentUrl();
    await app.driver.get("about:blank");
    await app.driver.setContext(firefox.Context.CHROME);
    const lifecycle = await app.driver.executeScript(async () => {
      const extension = (globalThis as any).WebExtensionPolicy.getByID(
        "tholi@ilunonsen.com",
      ).extension;
      const before = extension.backgroundState;
      await extension.terminateBackground({ disableResetIdleForTest: true });
      return { before, after: extension.backgroundState };
    });
    expect(lifecycle).toEqual({ before: "running", after: "stopped" });
    await app.driver.executeScript((url: string) => {
      const scope = globalThis as any;
      const blank = Array.from(scope.gBrowser.tabs).find(
        (tab: any) => tab.linkedBrowser.currentURI.spec === "about:blank",
      ) as any;
      if (!blank) throw Error("Suspended extension view tab missing");
      scope.gBrowser.selectedTab = blank;
      blank.linkedBrowser.loadURI(scope.Services.io.newURI(url), {
        triggeringPrincipal:
          scope.Services.scriptSecurityManager.getSystemPrincipal(),
      });
    }, panelUrl);
    await app.driver.setContext(firefox.Context.CONTENT);
    const current = app;
    await app.waitFor(
      () => app!.driver.getCurrentUrl(),
      (url) => url === panelUrl,
      "Extension view restored after suspension",
    );
    const after = await current.message({ type: "GET_SESSION" });
    expect(after.sessionId).toBe(before.sessionId);
    expect(after.documentId).toBe(before.documentId);
    expect(after.view.request.id).toBe(before.view.request.id);
    expect(after.view.status).toBe("paused");
    expect((await current.message({ type: "UI_GET" })).draft).toBe(
      "Retained after event-page suspension",
    );
    // Later tasks use the background fixture; clear the proven retained draft
    // through its UI owner so they do not mix with unrelated draft suggestions.
    const restoredDraft = await widget.openDraft();
    await restoredDraft.sendKeys(
      Key.chord(
        current.runtimePlatform.os === "mac" ? Key.COMMAND : Key.CONTROL,
        "a",
      ),
      Key.BACK_SPACE,
    );
    expect(await restoredDraft.getAttribute("value")).toBe("");
    await current.waitFor(
      () => current.message({ type: "UI_GET" }),
      (value) => value.draft === "",
      "Clearing the retained draft is acknowledged before resuming",
    );
    await closeWidget();
    expect(await current.message({ type: "GET_BACKEND" })).toEqual(settings);
    await app.driver.switchTo().window(app.website);
    expect(
      (await current.message({ type: "GET_MEMORY" })).memory.pages,
    ).toHaveLength(knowledgeBefore.memory.pages.length);
    await app.driver.switchTo().window(app.website);
    await current.message({ type: "RESUME" });
    expect((await current.goal("Show languages")).view.goalPlan.status).toBe(
      "guiding",
    );
    const previousDocument = (await current.message({ type: "GET_SESSION" }))
      .documentId;
    expect(
      await current.extension(() =>
        (globalThis as any).browser.permissions.contains({
          origins: [
            "http://second-site.example/*",
            "https://second-site.example/*",
          ],
        }),
      ),
    ).toBe(true);
    const frameUrl = new URL("/frame-host", fixture.url).href;
    const blockedOrigin = new URL(fixture.url);
    blockedOrigin.hostname = "localhost";
    await current.message({ type: "PAUSE" });
    await current.visit(frameUrl);
    await current.waitFor(
      () => current.view(),
      (view) => view.status === "paused",
      "Explicit Pause survives the authorized cross-host frame page",
    );
    expect((await current.message({ type: "RESUME" })).error).toBeUndefined();
    await current.waitFor(
      () => current.view(),
      (view) =>
        ["Embedded search", "Private embedded field"].every((label) =>
          view.controls?.some(
            (control: any) =>
              control.label === label && control.reference?.frameId > 0,
          ),
        ),
      "Broad install access observes both owned cross-host frame documents",
    );
    const permitted = await current.message({ type: "GET_SESSION" });
    expect(permitted.documentId).not.toBe(previousDocument);
    expect(permitted.view.frameAccess || []).not.toContain(
      blockedOrigin.origin,
    );
    await current.message({ type: "PAUSE" });
    expect(
      await current.extension(() =>
        (globalThis as any).browser.permissions.remove({
          origins: ["http://*/*"],
        }),
      ),
    ).toBe(true);
    // Keep this frame regression's real missing-host boundary after broad
    // install access: the owned root remains allowed, localhost stays revoked.
    expect(
      await grantFirefoxFixturePermissions(current.driver, {
        origins: ["http://127.0.0.1/*"],
      }),
    ).toBe(true);
    expect(
      await current.extension(async () => {
        const api = (globalThis as any).browser;
        return {
          root: await api.permissions.contains({
            origins: ["http://127.0.0.1/*"],
          }),
          embedded: await api.permissions.contains({
            origins: ["http://localhost/*"],
          }),
          broad: await api.permissions.contains({
            origins: ["http://*/*"],
          }),
        };
      }),
    ).toEqual({ root: true, embedded: false, broad: false });
    await current.visit(frameUrl);
    await current.waitFor(
      () => current.view(),
      (view) => view.status === "paused",
      "Explicit Pause survives the full document transition",
    );
    expect((await current.message({ type: "RESUME" })).error).toBeUndefined();
    await current.waitFor(
      () => current.view(),
      (view) =>
        view.controls?.some(
          (control: any) =>
            control.label === "Embedded search" &&
            control.reference?.frameId > 0,
        ),
      "Firefox exposes only a freshly authorized frame document",
    );
    const framed = await current.message({ type: "GET_SESSION" });
    expect(framed.documentId).not.toBe(permitted.documentId);
    expect(framed.view.frameAccess).toContain(blockedOrigin.origin);
    expect(JSON.stringify(framed.view.controls)).not.toContain(
      "Private embedded field",
    );
    const frameControl = framed.view.controls.find(
      (control: any) => control.label === "Embedded search",
    );
    expect(frameControl.reference.documentId).toBeTruthy();
    expect(frameControl.reference.documentId).not.toBe(framed.documentId);
    await current.goal("Find embedded search");
    await current.driver.switchTo().frame(
      await current.driver.findElement({
        css: 'iframe[title="Embedded application"]',
      }),
    );
    await current.driver
      .findElement({ css: 'input[aria-label="Embedded search"]' })
      .click();
    expect(
      await current.driver.executeScript(() =>
        document.activeElement?.getAttribute("aria-label"),
      ),
    ).toBe("Embedded search");
    await current.driver.switchTo().defaultContent();
    await current.waitFor(
      () => current.view(),
      (view) => view.goalPlan?.status === "completed",
      "Frame-local focus is independently verified",
    );
    await info.attach("event-page-recovery", {
      body: Buffer.from(
        JSON.stringify({
          lifecycle,
          sessionRetained: true,
          credentialsIsolated: true,
          inferenceRecovered: true,
          knowledgeRetained: true,
          nativeFrameDocumentsVerified: true,
          ungrantedFrameUnscanned: true,
        }),
      ),
      contentType: "application/json",
    });
  } catch (error) {
    failure = error;
    throw error;
  } finally {
    try {
      await app?.close();
    } catch (cleanupError) {
      throw new AggregateError(
        failure === undefined ? [cleanupError] : [failure, cleanupError],
        "Firefox restart verification and cleanup failures",
      );
    } finally {
      await fixture.close();
    }
  }
});
