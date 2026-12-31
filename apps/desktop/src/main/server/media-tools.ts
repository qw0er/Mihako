import { existsSync } from "node:fs";
import { join } from "node:path";

export function backendEnvironment(
	resources: string,
	env: NodeJS.ProcessEnv,
	platform: NodeJS.Platform = process.platform,
) {
	const result = { ...env };
	for (const tool of ["ffmpeg", "ffprobe"]) {
		const key = `MIHAKO_${tool.toUpperCase()}_PATH`;
		if (result[key] !== undefined) continue;
		const path = join(
			resources,
			"media-tools",
			platform === "win32" ? `${tool}.exe` : tool,
		);
		if (existsSync(path)) {
			result[key] = path;
			console.info("desktop.backend_bundled_tool", { tool });
		}
	}
	return result;
}
