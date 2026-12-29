import type { MetadataAiringResponse } from "@mihako/contracts/http";
import { expect } from "@playwright/test";
import {
	fixtureWork,
	fixtureWorkId,
	test,
} from "../../../../tests/e2e/fixtures.mts";
import { signIn } from "../../../../tests/e2e/playback-helpers.mts";

test.use({ media: "episodes" });
test("discovers external works and returns to the same page of posters", async ({
	page,
	backend,
}) => {
	await signIn(page, "/settings", backend.password);
	await page.goto("/discover?source=bangumi");
	const writes: string[] = [];
	page.on("request", (req) => {
		if (
			req.method() !== "GET" &&
			/\/api\/(tracking|acquisition|downloads|subscriptions)\//.test(req.url())
		)
			writes.push(req.url());
	});
	await expect(
		page.getByRole("heading", { name: "Discovery 1", exact: true }),
	).toBeVisible();
	await page.getByRole("button", { name: "Filters", exact: true }).click();
	await expect(
		page.getByRole("combobox", { name: "Format", exact: true }),
	).toHaveCount(0);
	await page
		.getByRole("combobox", { name: "Source", exact: true })
		.selectOption("anilist");
	await expect(
		page.getByRole("combobox", { name: "Format", exact: true }),
	).toBeVisible();
	await page
		.getByRole("combobox", { name: "Source", exact: true })
		.selectOption("bangumi");
	await page.getByLabel("Year", { exact: true }).fill("2025");
	await page.getByRole("button", { name: "Apply", exact: true }).click();
	await expect(page).toHaveURL(/year=2025/);
	await page.setViewportSize({ width: 375, height: 700 });
	await expect(page.getByRole("searchbox")).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Previous", exact: true }),
	).toBeDisabled();
	await page.getByRole("button", { name: "Next", exact: true }).click();
	await expect(page).toHaveURL(/page=2/);
	await expect(
		page.getByRole("heading", { name: "Discovery 1", exact: true }),
	).toHaveCount(0);
	const work = page.getByRole("link", { name: new RegExp(fixtureWork) });
	await expect(work).toHaveAttribute(
		"href",
		new RegExp(encodeURIComponent(`bangumi:anime:${fixtureWorkId}`)),
	);
	await page.route("**/api/metadata/*/airing?*", (route) =>
		route.fulfill({
			json: {
				snapshotId: "airing-fixture",
				fetchedAt: Date.now(),
				stale: false,
				refreshing: false,
				refreshError: null,
				data: {
					items: [{ id: "aired-2", episode: 2, airingAt: 1 }],
					page: 1,
					perPage: 25,
					hasNextPage: false,
				},
			} satisfies MetadataAiringResponse,
		}),
	);
	await work.click();
	await expect(
		page.getByRole("heading", { name: fixtureWork, exact: true }),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Subscribe", exact: true }),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Download episode 1", exact: true }),
	).toBeVisible();
	await page.getByRole("link", { name: "Back to Discover" }).click();
	await expect(page).toHaveURL(/year=2025/);
	await expect(work).toBeInViewport();
	await expect(page).toHaveURL(/page=2/);
	await page.getByRole("button", { name: "Previous", exact: true }).click();
	await expect(
		page.getByRole("heading", { name: "Discovery 1", exact: true }),
	).toBeVisible();
	await expect(page).not.toHaveURL(/page=2/);
	expect(writes).toEqual([]);
});

test("retries a failed discovery search and displays an empty page", async ({
	page,
	backend,
}) => {
	await signIn(page, "/settings", backend.password);
	await page.goto("/discover?source=bangumi");
	await expect(
		page.getByRole("heading", { name: "Discovery 1", exact: true }),
	).toBeVisible();
	let attempts = 0;
	await page.route("**/api/discovery/browse?*", (route) => {
		const params = new URL(route.request().url()).searchParams;
		if (params.get("q") !== "No matches") return route.continue();
		attempts++;
		return attempts === 1
			? route.fulfill({ status: 503, json: { code: "METADATA_UNAVAILABLE" } })
			: route.fulfill({
					json: {
						items: [],
						hasNext: false,
						stale: false,
						updatedAt: Date.now(),
						partial: false,
					},
				});
	});
	await expect(page.getByRole("searchbox")).toBeVisible();
	const search = page.getByRole("searchbox");
	await search.fill("No matches");
	await search.press("Enter");
	await page.getByRole("button", { name: "Retry", exact: true }).click();
	await expect(page.getByText("No anime found.")).toBeVisible();
	expect(attempts).toBe(2);
});

test("uses the highest loaded discovery page when the total is unknown", async ({
	page,
	backend,
}) => {
	await signIn(page, "/settings", backend.password);
	const requestedPages: number[] = [];
	await page.route("**/api/discovery/browse?*", (route) => {
		const params = new URL(route.request().url()).searchParams;
		const requestedPage = Number(params.get("page"));
		requestedPages.push(requestedPage);
		return route.fulfill({
			json: {
				items: [],
				hasNext: requestedPage < 3,
				stale: false,
				updatedAt: Date.now(),
				partial: false,
			},
		});
	});
	await page.goto("/discover?source=anilist");
	const pagination = page.getByRole("navigation", { name: "Pagination" });
	const next = pagination.getByRole("button", { name: "Next", exact: true });
	const jump = pagination.getByRole("textbox", { name: "Go to page" });
	const go = pagination.getByRole("button", { name: "Go", exact: true });
	await expect(next).toBeEnabled();
	await expect(pagination.getByText("1", { exact: true })).toBeVisible();
	await expect(jump).toHaveCount(0);
	await next.click();
	await expect(jump).toHaveValue("2");
	await expect(pagination.getByText("/ 2+", { exact: true })).toBeVisible();
	await next.click();
	await expect(jump).toHaveValue("3");
	await expect(pagination.getByText("/ 3", { exact: true })).toBeVisible();
	await expect(next).toBeDisabled();

	await jump.fill("1");
	await go.click();
	await expect(page).not.toHaveURL(/page=/);
	await expect(jump).toHaveValue("1");
	await expect(pagination.getByText("/ 3+", { exact: true })).toBeVisible();
	await expect(next).toBeEnabled();
	await jump.fill("99");
	await go.click();
	await expect(page).toHaveURL(/page=3/);
	expect(requestedPages).toEqual([1, 2, 3]);

	const search = page.getByRole("searchbox");
	await search.fill("Another search");
	await search.press("Enter");
	await expect(page).toHaveURL(/q=Another\+search/);
	await expect(next).toBeEnabled();
	await expect(pagination.getByText("1", { exact: true })).toBeVisible();
	await expect(jump).toHaveCount(0);
});
