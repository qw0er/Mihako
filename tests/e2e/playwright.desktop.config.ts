import { defineConfig } from "@playwright/test";
import webConfig from "./playwright.config.js";

export default defineConfig({
	...webConfig,
	testDir: "../../apps/desktop/test/e2e",
	outputDir: "../../.temp/playwright-desktop-results",
});
