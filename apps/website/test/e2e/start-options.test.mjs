// Run after npm run build --workspace @mihako/website.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const output = new URL("../../dist/", import.meta.url);
const base = "https://qw0er.github.io/Mihako/";

test("installation choices fit both layouts and link to published guide sections", async (context) => {
	const browser = await chromium.launch();
	context.after(() => browser.close());
	const page = await browser.newPage();
	await serveBuild(page);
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

async function serveBuild(page) {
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
}

// Parse only the install line. Never execute the download or start services.
function generate(command, home) {
	const installer = fileURLToPath(
		new URL("../../../../scripts/install.pyz", import.meta.url),
	);
	const line = command
		.replaceAll("\\\n", " ")
		.split("\n")
		.find((value) => value.startsWith("python3 "));
	assert.ok(line?.endsWith(" &&"));
	const argv = JSON.parse(
		execFileSync(
			"python3",
			[
				"-c",
				"import json,shlex,sys; print(json.dumps(shlex.split(sys.argv[1])))",
				line.slice(0, -3),
			],
			{ encoding: "utf8" },
		),
	);
	assert.deepEqual(argv.splice(0, 3), ["python3", "$installer", "install"]);
	const result = spawnSync(
		"python3",
		[
			installer,
			"install",
			"--generate-only",
			...argv.map((arg) =>
				arg === "$HOME/mihako" ? join(home, "mihako") : arg,
			),
		],
		{ encoding: "utf8", env: { ...process.env, HOME: home } },
	);
	assert.equal(result.status, 0, result.stderr);
	return result.stderr;
}

test("previews local, NAS, and proxy installations and rejects invalid configurations", async (context) => {
	const home = await mkdtemp(join(tmpdir(), "mihako-plan-"));
	context.after(() => rm(home, { recursive: true, force: true }));
	const browser = await chromium.launch();
	context.after(() => browser.close());
	const page = await browser.newPage();
	await page.addInitScript(() => {
		let text = "";
		Object.defineProperty(navigator, "clipboard", {
			value: {
				writeText: async (value) => {
					text = value;
				},
				readText: async () => text,
			},
		});
	});
	await serveBuild(page);
	await page.goto(`${base}download/`);
	assert.ok(
		(await page.locator("#logs").textContent()).includes(
			"grep -F 'Initial password:'",
		),
	);
	const control = (name) => page.locator(`[name="${name}"]`);
	const command = () => page.locator("#install-command").textContent();
	const invalid = async () => {
		assert.equal(await command(), "");
		assert.ok(await page.locator("#install-error").isVisible());
		assert.ok(await page.locator(".copy-btn").isHidden());
	};
	await page.locator("#installer").waitFor({ timeout: 4000 });
	const initial = await command();
	assert.match(generate(initial, home), /bind=127.0.0.1:3000/);
	await page.locator('[value="lan"]').check();
	await control("bind").fill("0.0.0.0");
	await invalid();
	await control("bind").fill("192.168.1.20");
	await page.locator('[value="host"]').check();
	const media = join(home, "Anime Collection");
	const extra = join(home, "Extra");
	await mkdir(media);
	await mkdir(extra);
	await control("media").fill("/bad'path");
	await invalid();
	await control("media").fill(media);
	await page.locator("#add-folder").click();
	await control("media").last().fill(`${media}/sub`);
	await invalid();
	await control("media").last().fill(extra);
	await control("qbit").check();
	await control("jackett").check();
	await page.locator("#installer summary").click();
	await control("directory").fill(join(home, "NAS setup"));
	await control("port").fill("6881");
	await invalid();
	await control("port").fill("4000");
	await control("qbit-port").fill("8081");
	await control("jackett-port").fill("9118");
	assert.match(
		await page.locator("#mappings").textContent(),
		/\/data\/extra\/1/,
	);
	const nas = await command();
	assert.match(nas, /--allow-device-http/);
	assert.match(nas, /--qbit-port 8081/);
	assert.match(nas, /--jackett-port 9118/);
	await page.locator(".copy-btn").click();
	await page.locator('[data-copied="true"]').waitFor({ timeout: 3000 });
	assert.equal(await page.evaluate(() => navigator.clipboard.readText()), nas);
	const plan = generate(nas, home);
	assert.match(plan, /bind=192.168.1.20:4000/);
	assert.match(plan, /qBittorrent=yes; Jackett=yes/);
	await page.locator("[data-remove]").click();
	await page.locator('[value="managed"]').check();
	await page.locator('[value="proxy"]').check();
	await control("origin").fill("https://example.org/path");
	await invalid();
	await control("origin").fill("https://anime.example.org/");
	await control("api").check();
	await control("qbit").uncheck();
	await control("jackett").uncheck();
	await control("directory").fill(join(home, "API"));
	await control("engine").selectOption("podman");
	await control("port").fill("80");
	await invalid();
	await control("port").fill("3000");
	assert.match(await command(), /--engine podman/);
	assert.ok(
		(await page.locator("#logs").textContent()).includes(
			"-g 'Initial password:' -n 1",
		),
	);
	assert.doesNotMatch(
		await command(),
		/--media|--qbit|--jackett|--bind|--allow-device-http/,
	);
	assert.ok(await page.locator("#web-next").isHidden());
	if (process.getuid?.() !== 0)
		assert.match(generate(await command(), home), /Web service: no/);
	await page.setViewportSize({ width: 375, height: 800 });
	await page.goto(`${base}zh-cn/download/`);
	await page.locator('[value="lan"]').check();
	assert.match(await page.locator("#install-error").textContent(), /请输入/);
	await control("bind").fill("10.0.0.8");
	assert.ok(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	);
	const fallback = await browser.newPage({ javaScriptEnabled: false });
	await serveBuild(fallback);
	await fallback.goto(`${base}download/`);
	assert.equal(
		await fallback.locator("#install-command").textContent(),
		initial,
	);
	assert.ok(await fallback.locator("#installer").isHidden());
});
