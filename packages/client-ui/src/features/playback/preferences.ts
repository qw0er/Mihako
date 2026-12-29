import type { LibmediaPlaybackPreferences } from "libmedia-react-player";
import type { ClientStorage } from "../../shared/platform.js";
import { clientStorageKeys } from "../../shared/storage-keys.js";
import { readPlaybackVolume, savePlaybackVolume } from "./volume-preference.js";

const audioKey = clientStorageKeys.playbackAudio;
const rateKey = clientStorageKeys.playbackRate;
const subtitleKey = clientStorageKeys.playbackSubtitles;

export function playbackPreferenceKeys(
	fileId: string,
	sourceVersion: string,
	media?: { id: string; revision: string; kind: "original" | "prepared" },
) {
	// The cache stores the original bytes, without a server inspection revision.
	const original = JSON.stringify([fileId, sourceVersion]);
	const asset = media
		? JSON.stringify([fileId, sourceVersion, media.id, media.revision])
		: original;
	const resource = media?.kind === "prepared" ? asset : original;
	return {
		asset,
		resource,
		delayKey: clientStorageKeys.playbackSubtitleDelay + resource,
	};
}

function readAudioPreference(
	storage: ClientStorage,
	resource: string,
): LibmediaPlaybackPreferences["audio"] {
	try {
		const raw = storage.getItem(audioKey);
		if (raw === null) return;
		const saved: unknown = JSON.parse(raw);
		if (saved === null) return null;
		if (typeof saved !== "object") return;
		const audio: NonNullable<LibmediaPlaybackPreferences["audio"]> = {};
		if (
			"language" in saved &&
			typeof saved.language === "string" &&
			saved.language.trim()
		)
			audio.language = saved.language;
		if (
			"resource" in saved &&
			saved.resource === resource &&
			"streamIndex" in saved &&
			typeof saved.streamIndex === "number" &&
			Number.isSafeInteger(saved.streamIndex) &&
			saved.streamIndex >= 0
		)
			audio.streamIndex = saved.streamIndex;
		if (audio.language || audio.streamIndex !== undefined) return audio;
	} catch {
		console.warn("[playback] Could not read saved audio preference.");
	}
}

export function readPlaybackPreferences(
	storage: ClientStorage,
	{ asset, resource, delayKey }: ReturnType<typeof playbackPreferenceKeys>,
): LibmediaPlaybackPreferences {
	const preferences: LibmediaPlaybackPreferences = readPlaybackVolume(storage);
	const audio = readAudioPreference(storage, resource);
	if (audio !== undefined) preferences.audio = audio;
	try {
		const rate = Number(storage.getItem(rateKey));
		if (rate >= 0.5 && rate <= 2) preferences.playbackRate = rate;

		const delay = Number(storage.getItem(delayKey));
		if (Number.isSafeInteger(delay) && delay !== 0)
			preferences.subtitleDelayMs = delay;

		const raw = storage.getItem(subtitleKey);
		if (raw === null) return preferences;
		const saved: unknown = JSON.parse(raw);
		if (!saved || typeof saved !== "object" || !("enabled" in saved))
			return preferences;

		if (saved.enabled === false) preferences.subtitles = { enabled: false };
		if (saved.enabled === true) {
			const subtitles: NonNullable<LibmediaPlaybackPreferences["subtitles"]> = {
				enabled: true,
			};
			if ("language" in saved && typeof saved.language === "string")
				subtitles.language = saved.language;
			if (
				("asset" in saved && saved.asset === asset) ||
				("resource" in saved && saved.resource === resource)
			) {
				if (
					"externalSubtitleId" in saved &&
					typeof saved.externalSubtitleId === "string"
				)
					subtitles.externalSubtitleId = saved.externalSubtitleId;
				if (
					"streamIndex" in saved &&
					typeof saved.streamIndex === "number" &&
					Number.isSafeInteger(saved.streamIndex) &&
					saved.streamIndex >= 0
				)
					subtitles.streamIndex = saved.streamIndex;
			}
			preferences.subtitles = subtitles;
		}
	} catch {
		console.warn("[playback] Could not read saved playback preferences.");
	}
	return preferences;
}

export function savePlaybackPreferences(
	storage: ClientStorage,
	{ asset, resource, delayKey }: ReturnType<typeof playbackPreferenceKeys>,
	{
		audio,
		playbackRate,
		subtitles,
		volume,
		subtitleDelayMs,
	}: LibmediaPlaybackPreferences,
): void {
	savePlaybackVolume(storage, volume);
	try {
		if (
			subtitleDelayMs !== undefined &&
			Number.isSafeInteger(subtitleDelayMs)
		) {
			if (subtitleDelayMs === 0) storage.removeItem(delayKey);
			else storage.setItem(delayKey, String(subtitleDelayMs));
		}
		if (audio !== undefined)
			storage.setItem(
				audioKey,
				JSON.stringify(
					audio === null
						? null
						: {
								resource,
								streamIndex: audio.streamIndex,
								language: audio.language,
							},
				),
			);
		if (playbackRate !== undefined)
			storage.setItem(rateKey, String(playbackRate));
		if (subtitles !== undefined)
			storage.setItem(
				subtitleKey,
				JSON.stringify({ ...subtitles, asset, resource }),
			);
	} catch {
		console.warn("[playback] Could not save playback preferences.");
	}
}
