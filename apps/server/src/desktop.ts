import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { startBackend } from "./app/bootstrap/start-backend.js";

/** The returned device token is for the desktop main process. */
export async function startDesktopBackend({
	dataDir,
	cacheDir,
}: {
	dataDir: string;
	cacheDir?: string;
}): Promise<{ origin: string; deviceToken: string; close(): Promise<void> }> {
	const deviceToken = randomBytes(32).toString("base64url");
	const backend = await startBackend({
		env: {
			PATH: process.env.PATH,
			PATHEXT: process.env.PATHEXT,
			MIHAKO_FFMPEG_PATH: process.env.MIHAKO_FFMPEG_PATH,
			MIHAKO_FFPROBE_PATH: process.env.MIHAKO_FFPROBE_PATH,
			MIHAKO_LOG_LEVEL: process.env.MIHAKO_LOG_LEVEL,
			MIHAKO_HOST: "127.0.0.1",
			MIHAKO_ALLOWED_HOSTS: "127.0.0.1",
			MIHAKO_DATA_DIR: dataDir,
			MIHAKO_CACHE_DIR: cacheDir,
			MIHAKO_LOG_DESTINATION: "both",
			MIHAKO_LOG_PATH: join(dataDir, "logs", "mihako.log"),
		},
		listenPort: 0,
		protectedStoragePaths: [join(dataDir, "..", "offline-cache")],
		localDeviceToken: deviceToken,
	});
	return { ...backend, deviceToken };
}
