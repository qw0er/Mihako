// @vitest-environment happy-dom

import { HashRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { playbackUiSlots } from "../../../src/app/composition/playback-ui.js";
import * as preparationApi from "../../../src/features/media/preparation/api.js";
import { PreparationProvider } from "../../../src/features/media/preparation/context.js";
import * as subtitlesApi from "../../../src/features/media/subtitles/api.js";
import * as playbackApi from "../../../src/features/playback/player/api.js";
import FilePlayer from "../../../src/features/playback/player/components/file-player.js";
import * as settingsApi from "../../../src/features/settings/api.js";
import type {
	FileResponse,
	PreparationTaskResponse,
} from "../../../src/shared/api/contracts.js";
import "../../../src/shared/i18n.js";
import { mockPlayer } from "../../support/mock-libmedia.js";
import {
	selection as makeSelection,
	originalActive,
} from "../../support/playback-fixture.js";
import {
	act,
	cleanup,
	render,
	waitFor,
} from "../../support/query-test-utils.js";
import { session } from "./support/playback-session-fixture.js";

const fileResponse: FileResponse = {
	file: {
		kind: "file",
		id: "file",
		parentId: "root",
		name: "Movie.mkv",
		sizeBytes: 1000 * 1000 * 500,
		modifiedAt: 0,
		mimeType: "video/x-matroska",
	},
	originalMediaUrl: "/api/media/file",
};

function makeTask(
	overrides: Partial<PreparationTaskResponse>,
): PreparationTaskResponse {
	return {
		id: "task-1",
		fileId: "file",
		filename: "Movie.mkv",
		sourceVersion: "v1",
		profileId: "builtin:balanced",
		origin: "manual",
		mode: "transcode",
		reasons: { video: "transcode", audio: "transcode" },
		status: "processing",
		progress: { percent: 42, speed: 1.5, mediaTimeMs: 10000 },
		failureReason: null,
		sizeBytes: null,
		playbackAvailability: "ready",
		createdAtMs: 0,
		updatedAtMs: 0,
		artifactId: null,
		resource: null,
		...overrides,
	};
}

function renderFilePlayer() {
	return render(
		<HashRouter>
			<PreparationProvider>
				<FilePlayer
					data={fileResponse}
					returnDirectoryId="root"
					onRetry={() => {}}
					slots={{
						renderPreparation: playbackUiSlots.renderPreparation,
						...(playbackUiSlots.renderPreparationGuidance
							? {
									renderPreparationGuidance:
										playbackUiSlots.renderPreparationGuidance,
								}
							: {}),
					}}
				/>
			</PreparationProvider>
		</HashRouter>,
	);
}

async function triggerEngineFailure() {
	await waitFor(() => expect(mockPlayer.instances).toHaveLength(1));
	const player = mockPlayer.instances[0];
	if (!player) throw new Error("Missing mocked player instance.");
	await act(() =>
		player.error({
			fatal: true,
			operation: "playback",
			reason: "engine",
			message: "Codec not supported.",
		}),
	);
}

beforeEach(() => {
	localStorage.clear();
	mockPlayer.restored = true;
	vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Macintosh");
	vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
	vi.spyOn(subtitlesApi, "getSubtitles").mockResolvedValue({
		sourceVersion: "v1",
		tracks: [],
		warnings: [],
	});
	vi.spyOn(playbackApi, "openPlaybackSession").mockResolvedValue({
		...session,
		sourceVersion: "v1",
	});
	vi.spyOn(playbackApi, "releasePlaybackSession").mockResolvedValue();
	vi.spyOn(playbackApi, "savePlaybackProgress").mockResolvedValue({
		status: "saved",
		progress: session.progress,
	});
	vi.spyOn(playbackApi, "selectPlayback").mockResolvedValue(
		makeSelection(originalActive),
	);
	vi.spyOn(settingsApi, "getTranscodeProfiles").mockResolvedValue({
		revision: "1",
		selectedProfileId: "builtin:balanced",
		selectionAvailable: true,
		profiles: [
			{
				id: "builtin:balanced",
				name: "Balanced",
				description: "Balanced",
				container: "matroska",
				videoCodec: "h264",
				audioCodec: "aac",
				source: "builtin",
				validation: { status: "recognized", issues: [] },
			},
		],
	});
	vi.spyOn(preparationApi, "getPreparations").mockResolvedValue({
		tasks: [],
		hasMore: false,
	});
	vi.spyOn(preparationApi, "getFilePreparations").mockResolvedValue({
		tasks: [],
		hasMore: false,
	});
});

afterEach(async () => {
	await act(async () => {
		cleanup();
		await new Promise((resolve) => setTimeout(resolve, 0));
	});
	vi.restoreAllMocks();
});

test("engine failure surfaces retry, pre-transcode, external player, options, size guidance, and prepared copies link", async () => {
	const view = renderFilePlayer();
	await triggerEngineFailure();

	expect(view.getByRole("button", { name: "Retry" })).toBeTruthy();
	expect(
		await view.findByRole("button", { name: "Pre-transcode" }),
	).toBeTruthy();
	expect(
		view.getByRole("button", { name: "Open in external player" }),
	).toBeTruthy();
	expect(view.getByRole("button", { name: "Playback options" })).toBeTruthy();
	expect(
		view.getByText(/Pre-transcoding creates a reusable server copy.*500 MB/i),
	).toBeTruthy();
	expect(
		view
			.getByRole("link", { name: "Manage prepared copies" })
			.getAttribute("href"),
	).toBe("#/prepared-media");
});

test("active preparation task shows background progress in recovery overlay", async () => {
	const list = {
		tasks: [makeTask({ status: "processing" })],
		hasMore: false,
	};
	vi.spyOn(preparationApi, "getPreparations").mockResolvedValue(list);
	vi.spyOn(preparationApi, "getFilePreparations").mockResolvedValue(list);
	const view = renderFilePlayer();
	await triggerEngineFailure();

	expect(
		await view.findByText("Preparing (42%) in the background."),
	).toBeTruthy();
	expect(view.getByRole("button", { name: "Cancel preparation" })).toBeTruthy();
});

test("failed preparation task shows retry label and failure reason", async () => {
	const list = {
		tasks: [
			makeTask({
				status: "failed",
				progress: null,
				failureReason: "storage-full",
			}),
		],
		hasMore: false,
	};
	vi.spyOn(preparationApi, "getPreparations").mockResolvedValue(list);
	vi.spyOn(preparationApi, "getFilePreparations").mockResolvedValue(list);
	const view = renderFilePlayer();
	await triggerEngineFailure();

	expect(
		await view.findByRole("button", { name: "Retry preparation" }),
	).toBeTruthy();
	expect(view.getByText("There is not enough free disk space.")).toBeTruthy();
});

test("ready preparation task shows prepared size and version switch hint", async () => {
	const list = {
		tasks: [
			makeTask({
				status: "ready",
				progress: null,
				sizeBytes: 1000 * 1000 * 250,
			}),
		],
		hasMore: false,
	};
	vi.spyOn(preparationApi, "getPreparations").mockResolvedValue(list);
	vi.spyOn(preparationApi, "getFilePreparations").mockResolvedValue(list);
	const view = renderFilePlayer();
	await triggerEngineFailure();

	expect(
		await view.findByText(
			/A prepared copy is ready.*250 MB.*Playback options/i,
		),
	).toBeTruthy();
});
