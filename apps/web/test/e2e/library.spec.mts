import { mkdir, rmdir } from "node:fs/promises";
import { join } from "node:path";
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
	await expect(
		page.getByRole("link", { name: "Set up downloads", exact: true }),
	).toHaveAttribute("href", "/settings?section=downloads");
	await page.getByRole("button", { name: "Connect tracking account" }).click();
	await expect(page).toHaveURL(/settings\?section=account$/);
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
	await expect(
		page.getByRole("link", { name: "Needs review · 1" }),
	).toHaveAttribute("href", "/review");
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

test("distinguishes an empty folder from a missing mount and rechecks it", async ({
	page,
	backend,
}) => {
	const path = join(backend.directory, "empty-media");
	await mkdir(path);
	await signIn(page, "/", backend.password);
	await page.goto("/settings?section=library");
	await page.getByLabel("New resource directory path").fill(path);
	await page
		.getByRole("button", { name: "Add directory", exact: true })
		.click();
	await page
		.getByRole("button", { name: "Save directories", exact: true })
		.click();
	await expect(page).toHaveURL(/directories\/root$/);
	await page.goto("/");
	await expect(
		page.getByRole("heading", { name: "No supported videos found" }),
	).toBeVisible();
	await expect(page.getByText(/No entries found/).first()).toBeVisible();
	await expect(
		page.getByRole("link", { name: "Set up downloads" }),
	).toBeVisible();
	await rmdir(path);
	await page.reload();
	await expect(
		page.getByRole("link", { name: "Set up downloads" }),
	).toHaveCount(0);
	await expect(
		page.getByText(/empty-media was not found/).first(),
	).toBeVisible();
	await page.getByRole("link", { name: "Resource directories" }).click();
	await expect(
		page.getByText(/empty-media was not found/).first(),
	).toBeVisible();
	await mkdir(path);
	await page.getByRole("button", { name: "Check again" }).click();
	await expect(page.getByText(/empty-media was not found/)).toHaveCount(0);
});
