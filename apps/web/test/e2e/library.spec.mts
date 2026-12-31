import { expect } from "@playwright/test";
import { sampleName, test } from "../../../../tests/e2e/fixtures.mts";
import {
	signIn,
	startPlayback,
} from "../../../../tests/e2e/playback-helpers.mts";

test.use({ configured: false });

test("adds the first resource directory and plays a file after the automatic scan", async ({
	page,
	backend,
}) => {
	await signIn(page, "/", backend.password);
	await expect(
		page.getByRole("heading", { name: "Your library is empty" }),
	).toBeVisible();
	await expect(page.getByRole("button", { name: "Add folder" })).toHaveCount(0);
	await expect(
		page.locator(
			'section[aria-label="Your library is empty"] a[href="/discover"]',
		),
	).toBeVisible();
	await page.goto("/?scope=local&query=missing");
	await page
		.getByRole("button", { name: "Clear filters", exact: true })
		.last()
		.click();
	await page.getByRole("link", { name: "Resource directories" }).click();
	await page
		.getByLabel("New resource directory path")
		.fill(backend.mediaDirectory);
	await page
		.getByRole("button", { name: "Add directory", exact: true })
		.click();
	await page
		.getByRole("button", { name: "Save directories", exact: true })
		.click();
	await expect(page).toHaveURL(/\/directories\/root$/);
	const original = page.getByRole("link", { name: sampleName, exact: true });
	await original.click({ button: "right" });
	await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
	const confirmation = page.getByRole("dialog", { name: "Delete" });
	await expect(confirmation.getByText(sampleName)).toBeVisible();
	await confirmation.getByRole("button", { name: "Cancel" }).click();
	await original.press("Shift+F10");
	await expect(page.getByRole("menuitem", { name: "Move" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("menu")).toBeHidden();
	await expect(original).toBeFocused();
	await original.click();
	await startPlayback(page);
});
