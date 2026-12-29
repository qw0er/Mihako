import { readNetworkBlob } from "@mihako/client-core/connection";
import { subtitleConstraints } from "@mihako/contracts/defaults";
import type { MediaTimeline } from "@mihako/contracts/media";
import type { LibmediaExternalSubtitleLoader } from "libmedia-react-player";
import { getClientRuntime } from "../../../shared/api/connection.js";
import { discoverSubtitles } from "../../media/public.js";
import { playbackPolicy } from "./policy.js";

/** Fetch version-bound tracks independently of media loading. */
export async function loadExternalSubtitles(
	fileId: string,
	sourceVersion: string,
	timeline: MediaTimeline,
	{ signal: lifetime, addTrack }: Parameters<LibmediaExternalSubtitleLoader>[0],
): Promise<void> {
	const signal = AbortSignal.any([
		lifetime,
		AbortSignal.timeout(playbackPolicy.requestTimeoutMs),
	]);
	try {
		const discovered = await discoverSubtitles(fileId, { signal });
		if (discovered.sourceVersion !== sourceVersion) return;
		let submitted = 0;
		await Promise.all(
			discovered.tracks.map(async (track) => {
				const format = track.format;
				if (track.origin !== "external" || !format) return;
				try {
					const query = new URLSearchParams({
						sourceVersion,
						subtitleVersion: track.sourceVersion,
					});
					const content = await readNetworkBlob(
						(signal) =>
							getClientRuntime().connection.fetchResource(
								`/api/files/${encodeURIComponent(fileId)}/subtitles/${encodeURIComponent(track.id)}/content?${query}`,
								{ signal },
							),
						{ lifetime, maximumBytes: subtitleConstraints.maximumBytes },
					);
					lifetime.throwIfAborted();
					const options = {
						id: track.id,
						content,
						label: track.label ?? track.name,
						...(track.language ? { language: track.language } : {}),
						offsetMs: timeline.mediaOriginMs - timeline.sourceOriginMs,
					};
					await addTrack(
						format === "ass" || format === "ssa"
							? { ...options, format, renderer: "styled" }
							: { ...options, format },
					);
					submitted++;
				} catch (error) {
					if (!lifetime.aborted)
						console.warn("[playback] Could not read a subtitle sidecar.", {
							fileId,
							trackId: track.id,
							timeout: error instanceof Error && error.name === "TimeoutError",
						});
				}
			}),
		);
		if (submitted > 0 && !lifetime.aborted)
			console.debug("[playback] External subtitle downloads finished.", {
				fileId,
				submitted,
			});
	} catch {
		if (!lifetime.aborted)
			console.warn("[playback] Could not discover subtitle sidecars.", {
				fileId,
				timeout: signal.aborted,
			});
	}
}
