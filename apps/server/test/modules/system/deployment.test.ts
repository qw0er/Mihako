import { chmod, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { userCacheDir, userDataDir, userLogDir } from "platformdirs";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
	isSystemServiceCgroup,
	loadDeploymentConfig,
	parseDeploymentConfig,
} from "../../../src/modules/system/configuration/infrastructure/deployment.js";

let fixture: string;
beforeEach(async () => {
	fixture = await mkdtemp(join(tmpdir(), "mihako-config-"));
});

test.each([
	["0::/system.slice/mihako.service\n", true],
	["0::/system.slice/mihako.service/worker\n", true],
	[
		"0::/user.slice/user-1000.slice/user@1000.service/app.slice/mihako.service\n",
		false,
	],
	[
		"0::/system.slice/user.slice/user@1000.service/app.slice/mihako.service\n",
		false,
	],
	["0::/", false],
])("identifies system service cgroups: %s", (cgroup, expected) => {
	expect(isSystemServiceCgroup(cgroup)).toBe(expected);
});
afterEach(async () => {
	await rm(fixture, { recursive: true, force: true });
});

test("starts with defaults without application environment variables", () => {
	const cacheDir = userCacheDir(
		process.platform === "win32" ? "mihako-cache" : "mihako",
		false,
	);
	expect(parseDeploymentConfig({})).toEqual({
		allowDeviceHttp: false,
		host: "127.0.0.1",
		port: 3000,
		allowedHosts: [],
		dataDir: userDataDir("mihako", false),
		cacheDir,
		preparedMediaDir: join(userDataDir("mihako", false), "prepared-media"),
		processingDir: join(cacheDir, "media-processing"),
		artworkDir: join(cacheDir, "metadata-artwork"),
		logging: { level: "info", destination: "stdout" },
		mediaTools: { ffmpegPath: "ffmpeg", ffprobePath: "ffprobe" },
	});
});

test("allows an explicit data directory to override the platform default", () => {
	expect(
		parseDeploymentConfig({ MIHAKO_DATA_DIR: join(fixture, "custom") }).dataDir,
	).toBe(join(fixture, "custom"));
});

test.each([
	["https://Anime.Example.com/", "https://anime.example.com"],
	["https://anime.example.com:443", "https://anime.example.com"],
	["http://anime.example.com:8080", "http://anime.example.com:8080"],
])("normalizes public origin %s", (value, expected) => {
	expect(
		parseDeploymentConfig({ MIHAKO_PUBLIC_ORIGIN: value }).publicOrigin,
	).toBe(expected);
});

test.each([
	"anime.example.com",
	"ftp://anime.example.com",
	"https://user:pass@anime.example.com",
	"https://anime.example.com/path",
	"https://anime.example.com/../",
	"https://anime.example.com?x=1",
	"https://anime.example.com#fragment",
	" https://anime.example.com",
	"https://anime.example.com:99999",
])("rejects invalid public origin %s", (value) => {
	expect(() => parseDeploymentConfig({ MIHAKO_PUBLIC_ORIGIN: value })).toThrow(
		"MIHAKO_PUBLIC_ORIGIN",
	);
});

test("supports IPv6 loopback, port boundaries and file logging", () => {
	const config = parseDeploymentConfig({
		MIHAKO_HOST: "::1",
		MIHAKO_PORT: "65535",
		MIHAKO_LOG_LEVEL: "debug",
		MIHAKO_LOG_DESTINATION: "file",
		MIHAKO_LOG_PATH: join(fixture, "mihako.log"),
	});
	expect(config.host).toBe("::1");
	expect(config.port).toBe(65535);
	expect(config.logging).toEqual({
		level: "debug",
		destination: "file",
		path: join(fixture, "mihako.log"),
		rotation: { maxSizeBytes: 10485760, maxFiles: 7, interval: "1d" },
	});
	expect(parseDeploymentConfig({ MIHAKO_PORT: "1" }).port).toBe(1);
});

test.each([
	["MIHAKO_HOST", "127.invalid"],
	["MIHAKO_HOST", ""],
	["MIHAKO_PORT", "0"],
	["MIHAKO_PORT", "65536"],
	["MIHAKO_PORT", "3000.5"],
	["MIHAKO_PORT", "3e3"],
	["MIHAKO_PORT", "0xbb8"],
	["MIHAKO_PORT", "3000abc"],
	["MIHAKO_PORT", " 3000 "],
	["MIHAKO_PORT", ""],
	["MIHAKO_FRONTEND_DIR", "relative"],
	["MIHAKO_FRONTEND_DIR", ""],
	["MIHAKO_FRONTEND_DIR", "/tmp/\0"],
	["MIHAKO_DATA_DIR", "relative"],
	["MIHAKO_DATA_DIR", ""],
	["MIHAKO_DATA_DIR", "/tmp/\0"],
	["MIHAKO_INITIAL_RESOURCE_ROOTS", "relative"],
	["MIHAKO_INITIAL_RESOURCE_ROOTS", ""],
	["MIHAKO_INITIAL_RESOURCE_ROOTS", "/tmp/\0"],
	["MIHAKO_LOG_LEVEL", "verbose"],
	["MIHAKO_LOG_LEVEL", ""],
	["MIHAKO_LOG_DESTINATION", "stderr"],
	["MIHAKO_LOG_DESTINATION", ""],
	["MIHAKO_LOG_PATH", "/tmp/log"],
	["MIHAKO_FFMPEG_PATH", ""],
	["MIHAKO_FFMPEG_PATH", "relative/ffmpeg"],
	["MIHAKO_FFPROBE_PATH", "/tmp/\0"],
	["MIHAKO_FFPROBE_PATH", "ffprobe"],
])("rejects invalid %s=%s", (name, value) => {
	expect(() => parseDeploymentConfig({ [name]: value })).toThrow(name);
});

test.each(["", "relative.log", "/tmp/\0"])(
	"rejects invalid file log path %s",
	(MIHAKO_LOG_PATH) => {
		expect(() =>
			parseDeploymentConfig({
				MIHAKO_LOG_DESTINATION: "file",
				MIHAKO_LOG_PATH,
			}),
		).toThrow("MIHAKO_LOG_PATH");
	},
);

test.each(["file", "both"])(
	"uses the platform log directory for %s when no path is set",
	(destination) => {
		expect(
			parseDeploymentConfig({ MIHAKO_LOG_DESTINATION: destination }).logging,
		).toMatchObject({
			destination,
			path: join(userLogDir("mihako", false), "mihako.log"),
		});
	},
);

test("reports how to migrate the removed TOML entry point without reading it", async () => {
	await expect(
		loadDeploymentConfig({ MIHAKO_CONFIG: join(fixture, "missing.toml") }),
	).rejects.toThrow("Set MIHAKO_DATA_DIR to your existing data directory");
});

test("creates the configured data directory and retains existing settings", async () => {
	const env = { MIHAKO_DATA_DIR: join(fixture, "data") };
	const config = await loadDeploymentConfig(env);
	expect((await stat(config.dataDir)).isDirectory()).toBe(true);
	await writeFile(
		join(config.dataDir, "settings.json"),
		'{"resourceRoots":[]}',
	);
	expect(await loadDeploymentConfig(env)).toEqual(config);
	const { PersistentConfiguration } = await import(
		"../../../src/modules/system/configuration/infrastructure/persistent.js"
	);
	expect((await PersistentConfiguration.load(config.dataDir)).settings).toEqual(
		{
			resourceRoots: [],
		},
	);
});

test("rejects a dataDir occupied by a file", async () => {
	const MIHAKO_DATA_DIR = join(fixture, "data");
	await writeFile(MIHAKO_DATA_DIR, "occupied");
	await expect(loadDeploymentConfig({ MIHAKO_DATA_DIR })).rejects.toThrow(
		"Cannot prepare writable dataDir",
	);
});

test("validation fails before creating the dynamic directory", async () => {
	const MIHAKO_DATA_DIR = join(fixture, "data");
	await expect(
		loadDeploymentConfig({ MIHAKO_DATA_DIR, MIHAKO_PORT: "0" }),
	).rejects.toThrow("MIHAKO_PORT");
	await expect(stat(MIHAKO_DATA_DIR)).rejects.toMatchObject({
		code: "ENOENT",
	});
});

test.skipIf(process.getuid?.() === 0 || process.platform === "win32")(
	"rejects unwritable data directories",
	async () => {
		const env = { MIHAKO_DATA_DIR: join(fixture, "data") };
		const config = await loadDeploymentConfig(env);
		await chmod(config.dataDir, 0o500);
		try {
			await expect(loadDeploymentConfig(env)).rejects.toThrow(
				"Cannot prepare writable dataDir",
			);
		} finally {
			await chmod(config.dataDir, 0o700);
		}
	},
);

test("frontend hosting is opt-in through an absolute directory", () => {
	expect(parseDeploymentConfig({}).frontendDir).toBeUndefined();
	const frontendDir = join(fixture, "web");
	expect(
		parseDeploymentConfig({ MIHAKO_FRONTEND_DIR: frontendDir }).frontendDir,
	).toBe(frontendDir);
});

test("parses an optional initial resource root without filesystem effects", () => {
	const root = join(fixture, "not-created");
	expect(parseDeploymentConfig({}).initialResourceRoots).toBeUndefined();
	expect(
		parseDeploymentConfig({ MIHAKO_INITIAL_RESOURCE_ROOTS: root })
			.initialResourceRoots,
	).toEqual([root]);
});

test("supports both output and explicit rotation limits", () => {
	expect(
		parseDeploymentConfig({
			MIHAKO_LOG_DESTINATION: "both",
			MIHAKO_LOG_PATH: join(tmpdir(), "mihako.log"),
			MIHAKO_LOG_MAX_SIZE_BYTES: "1024",
			MIHAKO_LOG_MAX_FILES: "3",
			MIHAKO_LOG_ROTATE_INTERVAL: "1h",
		}).logging,
	).toEqual({
		level: "info",
		destination: "both",
		path: join(tmpdir(), "mihako.log"),
		rotation: { maxSizeBytes: 1024, maxFiles: 3, interval: "1h" },
	});
});
test.each([
	["MIHAKO_LOG_MAX_SIZE_BYTES", "0"],
	["MIHAKO_LOG_MAX_SIZE_BYTES", "9007199254740992"],
	["MIHAKO_LOG_MAX_FILES", "-1"],
	["MIHAKO_LOG_MAX_FILES", "1.5"],
	["MIHAKO_LOG_ROTATE_INTERVAL", "weekly"],
])("rejects invalid rotation option %s", (name, value) => {
	expect(() =>
		parseDeploymentConfig({
			MIHAKO_LOG_DESTINATION: "both",
			MIHAKO_LOG_PATH: join(tmpdir(), "log"),
			[name]: value,
		}),
	).toThrow(name);
});
test.each([
	"MIHAKO_LOG_MAX_SIZE_BYTES",
	"MIHAKO_LOG_MAX_FILES",
	"MIHAKO_LOG_ROTATE_INTERVAL",
])("rejects file-only option %s with stdout", (name) => {
	expect(() => parseDeploymentConfig({ [name]: "1" })).toThrow(name);
});

test.each(["0.0.0.0", "192.168.1.2", "::"])(
	"accepts listener IP %s",
	(host) => {
		expect(parseDeploymentConfig({ MIHAKO_HOST: host }).host).toBe(host);
	},
);

test("blank downloader deployment addresses stay unset and API hints are normalized", () => {
	const config = parseDeploymentConfig({
		MIHAKO_QBITTORRENT_API_URL: " ",
	});
	expect(config.qbittorrentApiUrl).toBeUndefined();
	expect(
		parseDeploymentConfig({
			MIHAKO_QBITTORRENT_API_URL: " http://qbittorrent:8080 ",
		}).qbittorrentApiUrl,
	).toBe("http://qbittorrent:8080/");
});

test.each([
	"/qbittorrent",
	"ftp://example.com",
	"https://user:secret@example.com",
	"http://example.com/?token=secret",
	"http://example.com/#fragment",
	"http://example.com/\\unsafe",
])("rejects unsafe API address hints without echoing input (%s)", (value) => {
	expect(() =>
		parseDeploymentConfig({ MIHAKO_QBITTORRENT_API_URL: value }),
	).toThrow(
		"MIHAKO_QBITTORRENT_API_URL must be an absolute HTTP(S) URL without credentials, query or fragment.",
	);
});

test("parses platform-separated resource roots and rejects empty or excessive entries", () => {
	const anime = join(tmpdir(), "anime");
	const movies = join(tmpdir(), "movies");
	expect(
		parseDeploymentConfig({
			MIHAKO_INITIAL_RESOURCE_ROOTS: ` ${anime} ${delimiter} ${movies} `,
		}).initialResourceRoots,
	).toEqual([anime, movies]);
	for (const value of [
		`${anime}${delimiter}`,
		`${delimiter}${anime}`,
		`${anime}${delimiter}${delimiter}${movies}`,
		'["/media"]',
		Array(65).fill(anime).join(delimiter),
	]) {
		expect(() =>
			parseDeploymentConfig({ MIHAKO_INITIAL_RESOURCE_ROOTS: value }),
		).toThrow();
	}
	expect(
		parseDeploymentConfig({ MIHAKO_INITIAL_RESOURCE_ROOT: "/ignored" })
			.initialResourceRoots,
	).toBeUndefined();
});

test("validates the optional bundled qBittorrent credential file path", () => {
	const path = join(fixture, "connection.json");
	expect(
		parseDeploymentConfig({
			MIHAKO_BUNDLED_QBITTORRENT_CONNECTION_FILE: path,
		}).bundledQbittorrentConnectionFile,
	).toBe(path);
	expect(() =>
		parseDeploymentConfig({
			MIHAKO_BUNDLED_QBITTORRENT_CONNECTION_FILE: "relative.json",
		}),
	).toThrow();
});

test("validates the optional bundled source credential file path without requiring the service", () => {
	const path = join(fixture, "ServerConfig.json");
	expect(
		parseDeploymentConfig({ MIHAKO_BUNDLED_JACKETT_CONFIG_FILE: path })
			.bundledJackettConfigFile,
	).toBe(path);
	expect(() =>
		parseDeploymentConfig({
			MIHAKO_BUNDLED_JACKETT_CONFIG_FILE: "relative.json",
		}),
	).toThrow();
});

test("explicit proxy networks parse without expanding the source-install default", () => {
	expect(parseDeploymentConfig({}).trustedProxies).toBeUndefined();
	expect(
		parseDeploymentConfig({
			MIHAKO_TRUSTED_PROXIES: "loopback, 10.89.0.0/24, ::1",
		}).trustedProxies,
	).toEqual(["loopback", "10.89.0.0/24", "::1"]);
});

test.each(["", "true", "*", "proxy.example.com", "10.0.0.1/99", "loopback,"])(
	"rejects invalid proxy trust configuration %s",
	(value) => {
		expect(() =>
			parseDeploymentConfig({ MIHAKO_TRUSTED_PROXIES: value }),
		).toThrow("MIHAKO_TRUSTED_PROXIES");
	},
);

test("Host allowlist is optional and accepts domain/IP names without ports", () => {
	expect(parseDeploymentConfig({}).allowedHosts).toEqual([]);
	expect(
		parseDeploymentConfig({ MIHAKO_ALLOWED_HOSTS: "" }).allowedHosts,
	).toEqual([]);
	expect(
		parseDeploymentConfig({
			MIHAKO_ALLOWED_HOSTS: "Anime.Example.com, 127.0.0.1, [::1]",
		}).allowedHosts,
	).toEqual(["anime.example.com", "127.0.0.1", "[::1]"]);
});
test.each([
	"*",
	"https://anime.example",
	"anime.example:80",
	"anime.example:8787",
	"anime.example/path",
	"anime.example,",
	"user@anime.example",
	"::1",
])("invalid Host allowlist %s is rejected", (value) => {
	expect(() => parseDeploymentConfig({ MIHAKO_ALLOWED_HOSTS: value })).toThrow(
		"MIHAKO_ALLOWED_HOSTS",
	);
});

test("configures executable overrides independently", () => {
	const ffmpegPath = join(tmpdir(), "tools", "ffmpeg");
	const ffprobePath = join(tmpdir(), "tools", "ffprobe");
	expect(
		parseDeploymentConfig({ MIHAKO_FFMPEG_PATH: ffmpegPath }).mediaTools,
	).toEqual({ ffmpegPath, ffprobePath: "ffprobe" });
	expect(
		parseDeploymentConfig({ MIHAKO_FFPROBE_PATH: ffprobePath }).mediaTools,
	).toEqual({ ffmpegPath: "ffmpeg", ffprobePath });
});

test("accepts a self-hosted Jikan v4 endpoint without embedded credentials", () => {
	expect(
		parseDeploymentConfig({
			MIHAKO_JIKAN_BASE_URL: "https://example.org/rest/v4/",
		}).jikanBaseUrl,
	).toBe("https://example.org/rest/v4");
	expect(() =>
		parseDeploymentConfig({
			MIHAKO_JIKAN_BASE_URL: "https://name:secret@example.org/",
		}),
	).toThrow("MIHAKO_JIKAN_BASE_URL");
});

test("requires an explicit remote device HTTP opt-in", () => {
	expect(
		parseDeploymentConfig({ MIHAKO_ALLOW_DEVICE_HTTP: "true" }).allowDeviceHttp,
	).toBe(true);
	expect(() =>
		parseDeploymentConfig({ MIHAKO_ALLOW_DEVICE_HTTP: "yes" }),
	).toThrow("MIHAKO_ALLOW_DEVICE_HTTP");
});
