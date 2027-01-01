import { setTimeout as delay } from "node:timers/promises";
import { expect } from "@playwright/test";
import { sampleName, test } from "../../../../tests/e2e/fixtures.mts";
import { signIn } from "../../../../tests/e2e/playback-helpers.mts";

test("shows password help on demand before signing in", async ({
	page,
	backend,
}) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.goto("/");
	const command = page.getByText(/docker compose logs --no-color backend/);
	await expect(command).toBeHidden();
	await page.getByText("First sign-in or forgot your password?").click();
	await expect(command).toBeVisible();
	await expect(page.getByText(/journalctl --user/)).toBeVisible();
	await expect(
		page.getByRole("link", { name: "Password reset instructions" }),
	).toHaveAttribute("href", /#resetting-the-password$/);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(320);
	await page.getByLabel("Password", { exact: true }).fill(backend.password);
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	await expect(page).toHaveURL((url) => url.pathname === "/");
});

test("opens playback history from the mobile Manage tab", async ({
	page,
	backend,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await signIn(page, "/", backend.password);

	const navigation = page.getByRole("navigation", {
		name: "Primary navigation",
	});
	const settings = navigation.getByRole("link", { name: "Settings" });
	await expect(settings).toBeVisible();
	// The four bottom tabs share the navigation landmark with the top-bar gear.
	await expect(navigation.getByRole("link")).toHaveCount(5);
	await expect(navigation.getByRole("link", { name: /history/i })).toHaveCount(
		0,
	);

	const manage = navigation.getByRole("link", { name: "Manage" });
	await manage.click();
	await page.getByRole("link", { name: "Playback history" }).click();
	await expect(page).toHaveURL(/\/history$/);
	await expect(
		page.getByRole("heading", { name: /^No playback history yet\./ }),
	).toBeVisible();
	await expect(
		page.getByRole("heading", {
			name: "Playback history",
			level: 1,
			exact: true,
		}),
	).toBeVisible();
	await expect(manage).toHaveAttribute("aria-current", "page");

	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(
		navigation.getByRole("link", { name: "History", exact: true }),
	).toHaveAttribute("aria-current", "page");
});

test("shows the destination before a slow directory listing arrives", async ({
	page,
	backend,
}, testInfo) => {
	await signIn(page, "/settings", backend.password);
	const { promise: shellObserved, resolve: releaseListing } =
		Promise.withResolvers<void>();
	await page.route(
		"**/api/directories/root",
		async (route) => {
			await Promise.all([delay(2_000), shellObserved]);
			await route.continue();
		},
		{ times: 1 },
	);

	const sample = page.getByRole("link", { name: sampleName, exact: true });
	const clickedAt = performance.now();
	let shellMs: number;
	try {
		await page.getByRole("link", { name: "Files", exact: true }).click();
		await expect(page).toHaveURL(/\/directories\/root$/);
		await expect(
			page.getByRole("status", { name: "Loading files…" }),
		).toBeVisible();
		await expect(sample).toHaveCount(0);
		shellMs = Math.round(performance.now() - clickedAt);
	} finally {
		releaseListing();
	}
	await expect(sample).toBeVisible();
	await testInfo.attach("directory navigation timings", {
		body: JSON.stringify({
			shellMs,
			listingMs: Math.round(performance.now() - clickedAt),
		}),
		contentType: "application/json",
	});
});
