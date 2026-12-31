import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { prepareMediaTools } from "./package-media-tools.mjs";

const desktopDir = dirname(fileURLToPath(import.meta.url));
const rootDir = join(desktopDir, "../..");
const stagingDir = join(desktopDir, "dist/package");
const rootPackage = JSON.parse(
	await readFile(join(rootDir, "package.json"), "utf8"),
);
const require = createRequire(import.meta.url);
const electronVersion = require("electron/package.json").version;
const { dependencies: desktopDependencies } = JSON.parse(
	await readFile(join(desktopDir, "package.json"), "utf8"),
);
const desktopMainDependencies = {
	"better-sqlite3": desktopDependencies["better-sqlite3"],
	"drizzle-orm": desktopDependencies["drizzle-orm"],
	platformdirs: desktopDependencies.platformdirs,
};
const backendDir = join(rootDir, "apps/server");
const { dependencies: backendDependencies } = JSON.parse(
	await readFile(join(backendDir, "package.json"), "utf8"),
);
const { dependencies: identificationDependencies } = JSON.parse(
	await readFile(
		join(rootDir, "packages/anime-identification/package.json"),
		"utf8",
	),
);
const { dependencies: mediaToolsDependencies } = JSON.parse(
	await readFile(join(rootDir, "packages/media-tools/package.json"), "utf8"),
);
// Bundle workspace sources and ship their external dependencies, including the parser's WASM.
const backendRuntimeDependencies = {
	...backendDependencies,
	...identificationDependencies,
	...mediaToolsDependencies,
};
delete backendRuntimeDependencies["@mihako/contracts"];
delete backendRuntimeDependencies["@mihako/anime-identification"];
delete backendRuntimeDependencies["@mihako/media-tools"];

console.info("desktop.package.preparing", { stagingDir });
await rm(stagingDir, { recursive: true, force: true });
await mkdir(join(stagingDir, "dist/main"), { recursive: true });
await build({
	entryPoints: [join(desktopDir, "src/main/index.ts")],
	outfile: join(stagingDir, "dist/main/index.js"),
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node24",
	external: ["electron", ...Object.keys(desktopMainDependencies)],
});
// Preserve the relative locations used for SQLite migrations and build metadata.
await build({
	entryPoints: [join(backendDir, "src/desktop.ts")],
	outfile: join(stagingDir, "dist/backend/app/bootstrap/desktop.js"),
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node24",
	external: Object.keys(backendRuntimeDependencies),
});
await cp(join(backendDir, "migrations"), join(stagingDir, "dist/migrations"), {
	recursive: true,
});
await cp(
	join(desktopDir, "build-info.json"),
	join(stagingDir, "dist/backend/build-info.json"),
);
await cp(
	join(desktopDir, "backend-process.mjs"),
	join(stagingDir, "backend-process.mjs"),
);
await cp(join(desktopDir, "assets"), join(stagingDir, "assets"), {
	recursive: true,
});
await cp(join(desktopDir, "dist/preload"), join(stagingDir, "dist/preload"), {
	recursive: true,
});
await cp(join(desktopDir, "dist/renderer"), join(stagingDir, "dist/renderer"), {
	recursive: true,
});
await cp(
	join(desktopDir, "build-info.json"),
	join(stagingDir, "dist/build-info.json"),
);
// The icon masters are rendered from apps/web/public/favicon.svg. Keep the png
// for the Linux window icon and the pre-built icns/ico so electron-builder
// never needs its on-demand icon tool download during packaging.
for (const extension of ["png", "icns", "ico"]) {
	await cp(
		join(desktopDir, `assets/app-icon.${extension}`),
		join(stagingDir, `dist/icon.${extension}`),
	);
}
await cp(
	join(desktopDir, "assets/linux-icon.png"),
	join(stagingDir, "dist/linux-icon.png"),
);
const manifest = {
	name: "mihako-desktop",
	productName: "Mihako",
	desktopName: "app.mihako.desktop.desktop",
	version: rootPackage.version,
	description: "Mihako desktop client",
	author: { name: rootPackage.author, email: "m15517892713@gmail.com" },
	homepage: "https://github.com/qw0er/Mihako",
	license: rootPackage.license,
	type: "module",
	main: "dist/main/index.js",
	dependencies: {
		...backendRuntimeDependencies,
		...desktopMainDependencies,
	},
	build: {
		appId: "app.mihako.desktop",
		artifactName: `mihako-desktop-\${version}-\${arch}.\${ext}`,
		electronVersion,
		// better-sqlite3 ships Node-API prebuilds for the release targets.
		npmRebuild: false,
		directories: { output: join(desktopDir, "release") },
		files: [
			"dist/**/*",
			"!dist/icon.icns",
			"!dist/icon.ico",
			"!dist/linux-icon.png",
			"backend-process.mjs",
			"assets/**/*",
			"!assets/app-icon.*",
			"!assets/linux-icon.png",
		],
		asarUnpack: ["**/*.node", "**/node_modules/@img/**"],
		linux: {
			target: ["AppImage"],
			category: "AudioVideo",
			icon: "dist/linux-icon.png",
			syncDesktopName: true,
		},
		// Append to electron-builder's default desktop dependencies.
		deb: { fpm: ["-d", "ffmpeg"] },
		rpm: { fpm: ["-d", "/usr/bin/ffmpeg", "-d", "/usr/bin/ffprobe"] },
		win: { target: ["nsis"], icon: "dist/icon.ico" },
		mac: { target: ["dmg"], icon: "dist/icon.icns" },
	},
};
const args = process.argv.slice(2);
async function packageDesktop(build) {
	await writeFile(
		join(stagingDir, "package.json"),
		JSON.stringify({ ...manifest, build }, null, 2),
	);
	console.info("desktop.package.building", {
		platform: process.platform,
		bundledMediaTools: Boolean(build.extraResources),
	});
	execFileSync(
		process.execPath,
		[
			require.resolve("electron-builder/cli.js"),
			"--projectDir",
			stagingDir,
			...args,
		],
		{ stdio: "inherit" },
	);
}

// All targets in one builder invocation share the same unpacked resources.
// Split explicit --linux selections too, so a DEB-only build stays offline for FFmpeg.
if (process.platform === "linux") {
	const targets = [];
	for (let i = 0; i < args.length; ) {
		const arg = args[i];
		if (arg === "--linux" || arg === "-l") {
			args.splice(i, 1);
			while (args[i] && !args[i].startsWith("-"))
				targets.push(args.splice(i, 1)[0]);
		} else if (arg.startsWith("--linux=")) {
			targets.push(args.splice(i, 1)[0].slice("--linux=".length));
		} else i++;
	}
	if (!targets.length)
		targets.push(
			...(args.includes("--dir") ? ["dir"] : ["deb", "rpm", "AppImage"]),
		);
	const system = targets.filter((target) =>
		["deb", "rpm"].includes(target.split(":")[0]),
	);
	const bundled = targets.filter((target) => !system.includes(target));
	const linuxBuild = (target) => ({
		...manifest.build,
		linux: { ...manifest.build.linux, target },
	});
	if (system.length) await packageDesktop(linuxBuild(system));
	if (bundled.length)
		await packageDesktop({
			...linuxBuild(bundled),
			extraResources: [await prepareMediaTools(join(desktopDir, "dist"))],
		});
} else {
	await packageDesktop({
		...manifest.build,
		extraResources: [await prepareMediaTools(join(desktopDir, "dist"))],
	});
}
