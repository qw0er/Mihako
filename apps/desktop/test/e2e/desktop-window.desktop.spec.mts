import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import type { DesktopBridge } from "../../src/ipc/desktop.js";
import { backgroundTestWindows, launchDesktop } from "./launch-desktop.mjs";

async function launchWindowTest(profile: string) {
	const desktop = await launchDesktop(profile);
	let closed = false;
	desktop.once("close", () => {
		closed = true;
	});
	return {
		desktop,
		async close() {
			if (!closed) await desktop.close();
		},
	};
}

async function openDesktopSettings(page: Page) {
	await page
		.getByRole("navigation", { name: "Primary navigation" })
		.getByRole("link", { name: "Settings", exact: true })
		.click();
	await page.getByRole("link", { name: "Desktop", exact: true }).click();
}

function windowPreferences(page: Page) {
	return {
		tray: page.getByRole("switch", { name: "Show the tray icon" }),
		background: page.getByRole("switch", {
			name: "Keep running after closing the window",
		}),
	};
}

test("keeps the tray visible in background mode and can reopen or quit from it", async () => {
	const { desktop, close } = await launchWindowTest(
		test.info().outputPath("profile"),
	);
	try {
		const page = await desktop.firstWindow();
		const window = await desktop.browserWindow(page);
		const expectBackgroundWindow = async () => {
			if (!backgroundTestWindows) return;
			expect(
				await window.evaluate((nativeWindow) => ({
					focused: nativeWindow.isFocused(),
					opacity: nativeWindow.getOpacity(),
				})),
			).toEqual({ focused: false, opacity: 0 });
			if (process.platform === "darwin") {
				expect(await desktop.evaluate(({ app }) => app.isActive())).toBe(false);
			}
		};
		await expectBackgroundWindow();
		await openDesktopSettings(page);
		const { tray, background } = windowPreferences(page);
		if (await background.isChecked()) await background.click();
		await expect(background).not.toBeChecked();
		await expect(tray).not.toBeChecked();
		const trayMenu = await desktop.evaluateHandle(({ Tray }) => {
			const setContextMenu = Tray.prototype.setContextMenu;
			let currentTray: Electron.Tray;
			let currentMenu: Electron.Menu | null;
			Tray.prototype.setContextMenu = function (menu) {
				currentTray = this;
				currentMenu = menu;
				setContextMenu.call(this, menu);
			};
			return () => ({ tray: currentTray, menu: currentMenu });
		});
		const clickTrayItem = (label: string) =>
			trayMenu.evaluate((getCurrentTray, label) => {
				const { tray, menu } = getCurrentTray();
				const item = menu?.items.find((item) => item.label === label);
				if (!item || tray.isDestroyed())
					throw new Error(`Missing tray action: ${label}`);
				item.click();
			}, label);
		await background.click();
		await expect(background).toBeChecked();
		await expect(tray).toBeChecked();
		await expect(tray).toBeDisabled();

		await page
			.getByRole("link", { name: "Library", exact: true })
			.first()
			.click();
		await openDesktopSettings(page);
		await expect(background).toBeChecked();
		await expect(tray).toBeChecked();
		await expect(tray).toBeDisabled();
		await expect(page.getByRole("button", { name: "Quit Mihako" })).toHaveCount(
			0,
		);
		const health = await page.evaluate(async () => {
			const { origin } = await (
				window as Window & { desktop: DesktopBridge }
			).desktop.getServerConnection();
			return `${origin}/api/health`;
		});
		await window.evaluate((nativeWindow) => nativeWindow.close());
		await expect
			.poll(() => window.evaluate((nativeWindow) => nativeWindow.isVisible()))
			.toBe(false);
		expect((await fetch(health)).ok).toBe(true);

		await clickTrayItem("Open Mihako");
		await expect
			.poll(() => window.evaluate((nativeWindow) => nativeWindow.isVisible()))
			.toBe(true);
		await expectBackgroundWindow();

		await Promise.all([
			desktop.waitForEvent("close"),
			clickTrayItem("Quit Mihako"),
		]);
		await expect
			.poll(() =>
				fetch(health).then(
					() => true,
					() => false,
				),
			)
			.toBe(false);
	} finally {
		await close();
	}
});

test("quits when closing the window with the tray enabled and background operation disabled", async () => {
	const { desktop, close } = await launchWindowTest(
		test.info().outputPath("profile"),
	);
	try {
		const page = await desktop.firstWindow();
		await openDesktopSettings(page);
		const { tray, background } = windowPreferences(page);
		if (await background.isChecked()) await background.click();
		await tray.click();
		await expect(tray).toBeChecked();
		await background.click();
		await expect(background).toBeChecked();
		await expect(tray).toBeDisabled();
		await background.click();
		await expect(tray).toBeEnabled();
		await expect(tray).toBeChecked();
		await expect(background).not.toBeChecked();
		const window = await desktop.browserWindow(page);
		await Promise.all([
			desktop.waitForEvent("close"),
			window.evaluate((nativeWindow) => nativeWindow.close()),
		]);
	} finally {
		await close();
	}
});

test("cancels then adds a folder from the empty library and scans it", async () => {
	const folder = test.info().outputPath("Media folder");
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, "sample.mp4"), "fixture");
	const { desktop, close } = await launchWindowTest(
		test.info().outputPath("profile"),
	);
	try {
		const page = await desktop.firstWindow();
		await desktop.evaluate(({ dialog }, folder) => {
			let first = true;
			dialog.showOpenDialog = async () => {
				const canceled = first;
				first = false;
				return { canceled, filePaths: canceled ? [] : [folder] };
			};
		}, folder);
		const server = page.getByRole("link", {
			name: "Connect to an existing server",
		});
		await server.click();
		await expect(page.locator("#server-origin")).toHaveValue("");
		await page.getByRole("button", { name: "Cancel", exact: true }).click();
		await expect(server).toBeVisible();
		const add = page.getByRole("button", { name: "Add folder" });
		await add.click();
		await expect(add).toBeEnabled();
		await add.click();
		await expect(
			page.getByRole("link", { name: "sample.mp4", exact: true }),
		).toBeVisible();
		await page.getByRole("link", { name: "Library", exact: true }).click();
		await expect(
			page.getByRole("heading", {
				name: "Play files directly or review unmatched files.",
			}),
		).toBeVisible();
		await expect(add).toHaveCount(0);
		await expect(server).toHaveCount(0);
	} finally {
		await close();
	}
});
