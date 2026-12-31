// Run after npm run build --workspace @mihako/website.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "@playwright/test";

const output = new URL("../../dist/", import.meta.url);
const base = "https://qw0er.github.io/Mihako/";

test("installation choices fit both layouts and link to published guide sections", async (context) => {
	const browser = await chromium.launch();
	context.after(() => browser.close());
	const page = await browser.newPage();
	await page.route("**/*", async (route) => {
		const url = route.request().url();
		if (!url.startsWith(base)) return route.abort();
		const path = new URL(url).pathname.slice("/Mihako/".length);
		const file = new URL(
			!path || path.endsWith("/") ? `${path}index.html` : path,
			output,
		);
		await route.fulfill({ path: file.pathname });
	});
	for (const path of ["", "download/", "zh-cn/", "zh-cn/download/"]) {
		await page.goto(base + path);
		const download = path.endsWith("download/");
		const choices = page.locator(
			download ? ".page-hero .hero-actions a" : "#deploy article",
		);
		assert.equal(await choices.count(), 2, path);
		for (const width of [375, 1280]) {
			await page.setViewportSize({ width, height: 800 });
			await page.evaluate(() => document.fonts.ready);
			assert.ok(
				await choices.evaluateAll((cards) =>
					cards.every(
						(card) =>
							card.scrollWidth <= card.clientWidth &&
							card.getBoundingClientRect().right <= innerWidth,
					),
				),
				path + width,
			);
		}
		const links = await page
			.locator(download ? ".page-hero a.btn" : "#deploy a")
			.evaluateAll((nodes) => nodes.map((a) => a.href));
		const packages = new URL(
			path.startsWith("zh-cn/") ? "zh-cn/download/" : "download/",
			base,
		);
		assert.deepEqual(links, [
			new URL("#desktop", packages).href,
			new URL("#self-host", packages).href,
		]);
		const guides = await page
			.locator(
				download ? '.section a[href*="/docs/"][href*="#"]' : ".guide-groups a",
			)
			.evaluateAll((nodes) => nodes.map((a) => a.href));
		assert.ok(
			guides.includes(
				new URL("docs/desktop/#local-vs-external-server", base).href,
			),
		);
		assert.ok(
			guides.includes(
				new URL("docs/deployment/#share-a-nas-library", base).href,
			),
		);
		if (!download) assert.equal(guides.length, 12);
		for (const link of new Set([...links, ...guides])) {
			assert.ok(link.startsWith(base), link);
			const url = new URL(link);
			assert.ok(url.hash, link);
			const html = await readFile(
				new URL(`${url.pathname.slice("/Mihako/".length)}index.html`, output),
				"utf8",
			);
			assert.ok(html.includes(`id="${url.hash.slice(1)}"`), link);
		}
	}

	await page.setViewportSize({ width: 375, height: 800 });
	for (const path of [
		"docs/",
		"docs/desktop/",
		"docs/deployment/",
		"docs/watching-automation/",
	]) {
		await page.goto(base + path);
		assert.ok(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= innerWidth,
			),
			path,
		);
		const references = await page
			.locator(".docs-prose a")
			.evaluateAll((nodes) => nodes.map((a) => a.href));
		for (const href of new Set(references)) {
			if (!href.startsWith(base)) continue;
			const url = new URL(href);
			const html = await readFile(
				new URL(`${url.pathname.slice("/Mihako/".length)}index.html`, output),
				"utf8",
			);
			if (url.hash) assert.ok(html.includes(`id="${url.hash.slice(1)}"`), href);
		}
	}
});
