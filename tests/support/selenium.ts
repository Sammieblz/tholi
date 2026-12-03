import { createRequire } from "node:module";
import type chromeModule from "selenium-webdriver/chrome.js";
import type edgeModule from "selenium-webdriver/edge.js";
import type firefoxModule from "selenium-webdriver/firefox.js";

// Selenium's Builder checks browser options and services with instanceof.
// Load every runtime class through one CommonJS graph so Playwright's ESM test
// loader cannot create constructor copies that fail those checks.
const seleniumRequire = createRequire(import.meta.url);
export const chrome = seleniumRequire(
  "selenium-webdriver/chrome",
) as typeof chromeModule;
export const edge = seleniumRequire(
  "selenium-webdriver/edge",
) as typeof edgeModule;
export const firefox = seleniumRequire(
  "selenium-webdriver/firefox",
) as typeof firefoxModule;
const selenium = seleniumRequire(
  "selenium-webdriver",
) as typeof import("selenium-webdriver");

export const { Builder, By, Key, error, until } = selenium;
export type By = import("selenium-webdriver").By;
