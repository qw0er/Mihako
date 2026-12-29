import type { ClientStorage } from "../../shared/platform.js";
import { clientStorageKeys } from "../../shared/storage-keys.js";

const volumeKey = clientStorageKeys.playbackVolume;

export function readPlaybackVolume(storage: ClientStorage): {
	volume?: number;
} {
	try {
		const volume = Number(storage.getItem(volumeKey));
		if (volume > 0 && volume <= 1) return { volume };
	} catch {
		console.warn("[playback] Could not read saved volume.");
	}
	return {};
}

export function savePlaybackVolume(
	storage: ClientStorage,
	volume: number | undefined,
): void {
	// Preserve the last audible level when the viewer turns the volume down to zero.
	if (volume === undefined || !(volume > 0 && volume <= 1)) return;
	try {
		storage.setItem(volumeKey, String(volume));
	} catch {
		console.warn("[playback] Could not save volume.");
	}
}
