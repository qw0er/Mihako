import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { backendEnvironment } from "../src/main/server/media-tools.js";

it.each(["linux", "darwin", "win32"] as const)(
	"selects packaged tools independently on %s",
	(platform) => {
		const resources = mkdtempSync(join(tmpdir(), "mihako tools "));
		onTestFinished(() => rmSync(resources, { recursive: true, force: true }));
		const env = { PATH: "system" };
		expect(backendEnvironment(resources, env, platform)).toEqual(env);
		const dir = join(resources, "media-tools");
		mkdirSync(dir);
		const suffix = platform === "win32" ? ".exe" : "";
		const ffmpeg = join(dir, `ffmpeg${suffix}`);
		const ffprobe = join(dir, `ffprobe${suffix}`);
		writeFileSync(ffmpeg, "");
		writeFileSync(ffprobe, "");
		expect(backendEnvironment(resources, env, platform)).toEqual({
			...env,
			MIHAKO_FFMPEG_PATH: ffmpeg,
			MIHAKO_FFPROBE_PATH: ffprobe,
		});
		expect(
			backendEnvironment(
				resources,
				{ ...env, MIHAKO_FFMPEG_PATH: "custom" },
				platform,
			),
		).toEqual({
			...env,
			MIHAKO_FFMPEG_PATH: "custom",
			MIHAKO_FFPROBE_PATH: ffprobe,
		});
		expect(env).toEqual({ PATH: "system" });
	},
);
