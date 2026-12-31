import { expect, it } from "vitest";
import { validateMediaTool } from "../package-media-tools.mjs";

it.each([
	"9.1-full_build-www.gyan.dev",
	"9.1-https://www.martin-riedl.de",
	"n9.1-70-g8012bd6348-20261231",
])("accepts the pinned 9.1 build %s", (version) => {
	const banner = `ffprobe version ${version} Copyright`;
	expect(
		validateMediaTool("ffprobe", `${banner}\r\nconfiguration: --enable-gpl`),
	).toBe(banner);
});

it.each([
	"ffmpeg version 7.0.2-static",
	"ffmpeg version 9.10-full",
	"ffprobe version 9.1-full",
	"ffmpeg version 9.1-full\nconfiguration: --enable-nonfree",
])("rejects unexpected builds (%s)", (info) => {
	expect(() => validateMediaTool("ffmpeg", info)).toThrow(
		"Unexpected ffmpeg build",
	);
});
