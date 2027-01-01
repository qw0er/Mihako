import { expect } from "@playwright/test";
import { test } from "../../../../tests/e2e/fixtures.mts";
import { signIn } from "../../../../tests/e2e/playback-helpers.mts";

test("download setup distinguishes saved settings from verified access", async ({
	page,
	backend,
}) => {
	let configured = false;
	const writes: string[] = [];
	page.on("request", (req) => {
		if (req.url().includes("/api/acquisition/") && req.method() !== "GET")
			writes.push(req.url());
	});
	await page.route("**/api/acquisition/downloads/settings", (route) =>
		route.fulfill({
			json: configured
				? {
						roots: [{ scopeId: "root", name: "Anime" }],
						destination: {
							revision: "1",
							scopeId: "root",
							path: "/data/media",
							validated: true,
							visibilityVerified: false,
							connectionGeneration: "1",
						},
					}
				: { roots: [], destination: null },
		}),
	);
	await page.route("**/api/acquisition/sources/connector", (route) =>
		route.fulfill({
			json: {
				generation: "1",
				url: "http://jackett:9117",
				origin: "external",
				hasApiKey: true,
				error: null,
				ready: configured,
				providers: configured ? ["nyaa"] : [],
			},
		}),
	);
	await page.setViewportSize({ width: 375, height: 812 });
	await signIn(page, "/", backend.password);
	await page.goto("/settings?section=downloads");
	const summary = page.getByRole("region", { name: "Download setup" });
	await expect(summary.getByRole("link")).toHaveAttribute(
		"href",
		"/settings?section=library",
	);
	await expect(summary.getByText("Select sites")).toBeVisible();
	await summary.getByRole("button", { name: /Jackett/ }).click();
	await expect(page.locator("#download-sites")).toBeFocused();
	configured = true;
	await page
		.getByRole("button", { name: "Refresh status", exact: true })
		.click();
	await expect(summary.getByText("1 selected")).toBeVisible();
	await expect(
		summary.getByText(/File visibility not yet verified/),
	).toBeVisible();
	await summary.getByRole("button", { name: /\/data\/media/ }).click();
	await expect(page.locator("#download-target")).toBeFocused();
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(375);
	expect(writes).toEqual([]);
});

test("shows the latest qBittorrent check for the saved connection", async ({
	page,
	backend,
}) => {
	let available = false;
	await page.route("**/api/acquisition/qbittorrent", (route) =>
		route.fulfill({
			json: {
				generation: "one",
				state: "configured",
				url: "http://qbittorrent:8080",
				username: "admin",
				passwordConfigured: true,
			},
		}),
	);
	await page.route("**/api/acquisition/qbittorrent/check", (route) =>
		route.fulfill({
			json: {
				generation: "one",
				available,
				checkedAt: Date.now(),
				version: available ? "5.1" : null,
				code: null,
			},
		}),
	);
	await signIn(page, "/", backend.password);
	await page.goto("/settings?section=downloads");
	const summary = page.getByRole("region", { name: "Download setup" });
	await expect(summary.getByText("Configured", { exact: true })).toBeVisible();
	await summary.getByRole("button", { name: /qBittorrent/ }).click();
	const client = page.locator("#download-client");
	await expect(client).toBeFocused();
	await client
		.getByText("http://qbittorrent:8080", { exact: true })
		.first()
		.click();
	const check = client.getByRole("button", { name: "Test connection" });
	await check.click();
	await expect(summary.getByText("Connection test failed")).toBeVisible();
	available = true;
	await check.click();
	await expect(summary.getByText("Connection test passed")).toBeVisible();
});
