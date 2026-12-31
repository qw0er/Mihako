import { join } from "node:path";
import { _electron as electron } from "@playwright/test";
import { repository } from "../../../../tests/e2e/fixtures.mts";

const showTestWindows = process.env.MIHAKO_DESKTOP_E2E_SHOW === "1";
export const backgroundTestWindows =
	!showTestWindows &&
	(process.platform === "darwin" || process.platform === "win32");

export function launchDesktop(profile: string, args: string[] = []) {
	return electron.launch({
		args: [
			join(repository, "apps/desktop"),
			`--user-data-dir=${profile}`,
			"--lang=en-US",
			...args,
			// Xvfb provides X11 even when the host desktop runs Wayland.
			...(process.platform === "linux" && !showTestWindows
				? ["--ozone-platform=x11"]
				: []),
		],
		env: {
			...process.env,
			MIHAKO_DESKTOP_DEV: "0",
			MIHAKO_DESKTOP_E2E_BACKGROUND: backgroundTestWindows ? "1" : "0",
		},
	});
}
