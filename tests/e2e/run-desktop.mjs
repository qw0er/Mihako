import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const playwright = require.resolve("@playwright/test/cli");
const args = [
	playwright,
	"test",
	"--config",
	"tests/e2e/playwright.desktop.config.ts",
	...process.argv.slice(2),
];
const useVirtualDisplay =
	process.platform === "linux" && process.env.MIHAKO_DESKTOP_E2E_SHOW !== "1";
const command = useVirtualDisplay ? "xvfb-run" : process.execPath;
const commandArgs = useVirtualDisplay
	? ["-a", process.execPath, ...args]
	: args;
const result = spawnSync(command, commandArgs, { stdio: "inherit" });

if (useVirtualDisplay && result.error?.code === "ENOENT") {
	console.error(
		"Install Xvfb and xauth for desktop E2E, or set MIHAKO_DESKTOP_E2E_SHOW=1 to use your desktop display.",
	);
} else if (result.error) {
	console.error("Could not start desktop E2E.", result.error);
}
process.exitCode = result.status ?? 1;
