import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	chmod,
	copyFile,
	mkdir,
	readFile,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { basename, join } from "node:path";
import assets from "./media-tools.json" with { type: "json" };

async function download(cache, { url, sha256 }) {
	const name = basename(new URL(url).pathname);
	const file = join(cache, `${sha256}-${name}`);
	const valid = (data) =>
		createHash("sha256").update(data).digest("hex") === sha256;
	const cached = await readFile(file).catch((error) => {
		if (error.code !== "ENOENT") throw error;
	});
	if (cached && valid(cached)) return file;
	console.info("desktop.package.downloading", { url });
	const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
	if (!response.ok)
		throw new Error(`Cannot download ${url}: ${response.status}`);
	const data = Buffer.from(await response.arrayBuffer());
	if (!valid(data)) throw new Error(`Checksum mismatch for ${url}`);
	await writeFile(file, data);
	return file;
}

const tools = ["ffmpeg", "ffprobe"];

async function extract(files, cache, output) {
	const [archive, probe] = await Promise.all(
		files.map((file) => download(cache, file)),
	);
	if (process.platform === "darwin") {
		for (const zip of [archive, probe])
			execFileSync("unzip", ["-q", zip, "-d", output]);
		await copyFile(
			await download(cache, assets.macLicense),
			join(output, "LICENSE"),
		);
	} else if (process.platform === "win32") {
		const root = basename(files[0].url, ".7z");
		execFileSync("7z.exe", [
			"e",
			"-y",
			`-o${output}`,
			archive,
			`${root}/LICENSE`,
			`${root}/README.txt`,
			...tools.map((tool) => `${root}/bin/${tool}.exe`),
		]);
	} else {
		const root = basename(files[0].url, ".tar.xz");
		execFileSync("tar", [
			"-xJf",
			archive,
			"-C",
			output,
			"--strip-components=1",
			`${root}/LICENSE.txt`,
			...tools.map((tool) => `${root}/bin/${tool}`),
		]);
		for (const tool of tools)
			await rename(join(output, "bin", tool), join(output, tool));
	}
}

export function validateMediaTool(tool, info) {
	const version = info.split(/\r?\n/)[0];
	const match = /^(ffmpeg|ffprobe) version n?9\.1[-\s]/.exec(version);
	if (match?.[1] !== tool || info.includes("--enable-nonfree")) {
		throw new Error(`Unexpected ${tool} build: ${version}`);
	}
	return version;
}

export async function prepareMediaTools(dist) {
	const platform = `${process.platform}-${process.arch}`;
	const files = assets[platform];
	if (!files) throw new Error(`No bundled FFmpeg build for ${platform}`);
	const cache = join(dist, "media-cache");
	const output = join(dist, "media-tools", platform);
	await mkdir(cache, { recursive: true });
	await rm(output, { recursive: true, force: true });
	await mkdir(output, { recursive: true });
	await extract(files, cache, output);
	for (const tool of tools) {
		const file = join(
			output,
			process.platform === "win32" ? `${tool}.exe` : tool,
		);
		if (process.platform !== "win32") await chmod(file, 0o755);
		const info = execFileSync(file, ["-version"], { encoding: "utf8" });
		const version = validateMediaTool(tool, info);
		console.info("desktop.package.media_tool", { platform, version });
	}
	await writeFile(join(output, "SOURCES.json"), JSON.stringify(files, null, 2));
	return { from: output, to: "media-tools" };
}
