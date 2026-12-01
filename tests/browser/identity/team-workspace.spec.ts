import { randomUUID } from "node:crypto";
import { test, expect } from "../../support/browser-test";
import { workflowGuides } from "../../../packages/navigation-core/guides";
import {
  DEFAULT_ORGANIZATION_POLICY,
  pilotObservationSchema,
} from "../../../packages/navigation-core/contracts-organization";
import {
  SERVICE_ACCOUNT_BINDING_HEADER,
  SERVICE_LIMITS,
  SERVICE_PROTOCOL,
} from "../../../packages/navigation-core/contracts-service";

test("a supervised team attempt stays unverified until an independent outcome is recorded", async ({
  page,
  baseURL,
}) => {
  const accountId = randomUUID(),
    workspaceId = randomUUID(),
    workflowId = randomUUID();
  const guide = workflowGuides.find(
    (entry) => entry.id === "github.repository.create",
  )!;
  const observed = {
    attempts: 0,
    viewed: 0,
    followed: 0,
    verified: 0,
    abandoned: 0,
    stale: 0,
  };
  const now = new Date().toISOString();
  const history = {
    revisions: [{ revision: "4", publishedAt: now, evidence: observed }],
  };
  let revoked = false;
  const importIds: string[] = [];
  let importReadFailed = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname.slice("/api/v1".length);
    const headers = {
      [SERVICE_ACCOUNT_BINDING_HEADER]: accountId,
      "access-control-allow-origin": baseURL!,
      "access-control-allow-credentials": "true",
      "access-control-allow-headers":
        request.headers()["access-control-request-headers"] || "*",
      "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
      "access-control-expose-headers": SERVICE_ACCOUNT_BINDING_HEADER,
    };
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    let body: unknown;
    if (path === "/account")
      body = {
        account: { id: accountId, workspaceId: accountId, revision: "1" },
        session: {
          id: accountId,
          clientId: "web",
          clientKind: "web",
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        },
        csrfToken: "x".repeat(43),
      };
    else if (path === "/capabilities")
      body = {
        protocol: SERVICE_PROTOCOL,
        version: 1,
        implementationVersion: "0.11.0",
        supportedVersions: [1],
        capabilities: [
          "organization-pilot",
          "organization-public-document-crawl",
        ],
        availability: {
          authentication: true,
          accountData: true,
          decisions: false,
          billing: false,
        },
        limits: SERVICE_LIMITS,
      };
    else if (path === "/workspaces")
      body = {
        items: [
          {
            id: workspaceId,
            ownerAccountId: accountId,
            kind: "organization",
            revision: "1",
          },
        ],
      };
    else if (path.endsWith("/policies"))
      body = {
        workspaceId,
        role: "owner",
        allowedActions: [
          "organization.read",
          "organization.write",
          "organization.publish",
          "organization.policy",
        ],
        consentPolicies: [],
      };
    else if (path.includes("/organization/")) {
      expect(request.headers()[SERVICE_ACCOUNT_BINDING_HEADER]).toBe(accountId);
      if (revoked) return route.fulfill({ status: 403, headers, json: {} });
      if (path.endsWith("/policy"))
        body = {
          revision: "1",
          policy: {
            ...DEFAULT_ORGANIZATION_POLICY,
            allowedOrigins: ["https://github.com"],
          },
        };
      else if (path.endsWith("/sources")) body = { items: [] };
      else if (path.includes("/crawl-jobs")) {
        if (request.method() === "POST") {
          const input = request.postDataJSON();
          importIds.push(input.id);
          body = {
            id: input.id,
            status: importIds.length === 1 ? "queued" : "failed",
            visited: 0,
            pages: 0,
            skipped: 0,
            sourceIds: [],
          };
        } else if (!importReadFailed) {
          importReadFailed = true;
          return route.fulfill({ status: 503, headers, json: {} });
        } else
          body = {
            id: importIds[0],
            status: "succeeded",
            visited: 1,
            pages: 1,
            skipped: 0,
            sourceIds: [randomUUID()],
          };
      } else if (path.endsWith("/workflows"))
        body = {
          items: [
            {
              schemaVersion: 1,
              id: workflowId,
              revision: "4",
              authorId: workspaceId,
              reviewerId: accountId,
              status: "published",
              origin: "https://github.com",
              guide,
              contentHash: "a".repeat(64),
              createdAt: now,
            },
          ],
        };
      else if (path.endsWith("/observations")) {
        const receipt = pilotObservationSchema.parse(request.postDataJSON());
        expect(receipt).toMatchObject({
          engagement: "followed",
          outcome: "unverified",
          revision: "4",
          staleTargetRejected: false,
        });
        observed.attempts++;
        observed.viewed++;
        observed.followed++;
        body = history;
      } else if (path.endsWith("/publications")) body = history;
    }
    return body
      ? route.fulfill({ headers, json: body })
      : route.fulfill({ status: 404, headers, json: {} });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/account/team");
  await page
    .getByRole("button", { name: "Essential only", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publication history and outcomes" })
    .click();
  await expect(
    page.getByText("No supervised attempts recorded."),
  ).toBeVisible();
  await page.getByText("Record a supervised attempt", { exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.getByLabel("Guide use").selectOption("followed");
  await page.getByRole("button", { name: "Save observation" }).click();
  await expect(page.getByText("Collecting outcome evidence.")).toBeVisible();
  await expect(
    page
      .locator("dt")
      .filter({ hasText: "Independently verified" })
      .locator("+ dd"),
  ).toHaveText("0");
  const importButton = page.getByRole("button", {
    name: "Check and import public pages",
  });
  await page
    .getByLabel("Public HTTPS documentation page")
    .fill("https://github.com/docs/");
  await importButton.click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Refresh workspace" }).click();
  await expect(page.getByText(/Import succeeded/)).toBeVisible();
  await expect(importButton).toBeEnabled();
  await importButton.click();
  await expect(page.getByText(/Import failed/)).toBeVisible();
  expect(importIds).toHaveLength(2);
  expect(importIds[0]).not.toBe(importIds[1]);
  await page
    .getByRole("button", { name: "Publication history and outcomes" })
    .click();
  await page.getByText("Record a supervised attempt", { exact: true }).click();
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["dark", "light"]) {
      if (
        (await page.locator("html").getAttribute("data-tholi-theme")) !== theme
      )
        await page
          .getByRole("button", { name: `Switch to ${theme} mode`, exact: true })
          .click();
      await expect(page.locator("html")).toHaveAttribute(
        "data-tholi-theme",
        theme,
      );
      await page.getByLabel("Guide use").focus();
      await page.keyboard.press("Tab");
      await expect(page.getByLabel("Observed outcome")).toBeFocused();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      ).toBe(true);
    }
  }
  revoked = true;
  await page.getByRole("button", { name: "Refresh workspace" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText(guide.purpose, { exact: true })).toHaveCount(0);
});
