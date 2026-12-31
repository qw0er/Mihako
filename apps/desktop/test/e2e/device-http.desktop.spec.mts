import { join } from "node:path";
import { expect } from "@playwright/test";
import { sampleName, test } from "../../../../tests/e2e/fixtures.mts";
import type { DesktopBridge } from "../../src/ipc/desktop.js";
import { launchDesktop } from "./launch-desktop.mjs";

test.use({ allowDeviceHttp: true, hostWeb: false });
test("asks before sending credentials to an HTTP hostname and remembers a successful connection", async ({
	backend,
}) => {
	const profile = join(backend.directory, "desktop");
	const origin = backend.origin.replace("127.0.0.1", "mihako.test");
	const launch = () =>
		launchDesktop(profile, [
			"--host-resolver-rules=MAP mihako.test 127.0.0.1",
			"--no-proxy-server",
		]);
	const desktop = await launch();
	try {
		const page = await desktop.firstWindow();
		await desktop.evaluate(({ dialog }) => {
			let count = 0;
			dialog.showMessageBox = async () => ({
				response: count++,
				checkboxChecked: false,
			});
		});
		await page.getByRole("link", { name: "Settings", exact: true }).click();
		await page.getByRole("link", { name: "Desktop", exact: true }).click();
		await page.locator("#settings-connection-kind").selectOption("external");
		await page.locator("#settings-server-address").fill(origin);
		await expect(page.getByText(/HTTP sends your password/)).toBeVisible();
		await page.locator("#settings-server-password").fill(backend.password);
		const connect = page.getByRole("button", { name: "Connect", exact: true });
		await connect.click();
		await expect(page.getByText(/HTTP connection cancelled/)).toBeVisible();
		await connect.click();
		await expect(
			page.getByText(`Connected to ${origin}.`, { exact: true }),
		).toBeVisible();
		await page.getByRole("link", { name: "Files", exact: true }).click();
		await expect(
			page.getByRole("link", { name: sampleName, exact: true }),
		).toBeVisible();
	} finally {
		await desktop.close();
	}
	const reopened = await launch();
	try {
		const page = await reopened.firstWindow();
		await page.waitForFunction(() => "desktop" in window);
		expect(
			await page.evaluate(async () =>
				(
					window as Window & { desktop: DesktopBridge }
				).desktop.getServerConnection(),
			),
		).toMatchObject({ kind: "external", origin });
	} finally {
		await reopened.close();
	}
});
