import { workKey } from "@anishelf/contracts/references";
import pino from "pino";
import { expect, test } from "vitest";
import { ApplicationDatabase } from "../../../src/app/bootstrap/database.js";
import { createTrackingImport } from "../../../src/app/workflows/tracking-import.js";
import type { WorkDetails } from "../../../src/modules/metadata/domain/source-model.js";

const reference = {
	provider: "fixture/:provider",
	mediaType: "anime",
	id: "作品/:1",
} as const;
const key = workKey(reference);
function details(): WorkDetails {
	return {
		reference,
		unavailableFields: [],
		titles: [{ value: "Canonical", language: null, kind: "native" }],
		year: 2026,
		format: "TV",
		status: "RELEASING",
		episodeCount: 12,
		nextAiringEpisode: null,
		airingSeason: null,
		coverUrl: "https://example.com/cover",
		description: "Complete description",
		bannerUrl: null,
		startDate: null,
		endDate: null,
		durationMinutes: null,
		country: null,
		source: null,
		genres: [],
		tags: [],
		studios: [],
		averageScore: null,
		siteUrl: null,
		providerUpdatedAt: null,
		streamingEpisodes: [],
		episodeCatalog: "unavailable",
	};
}
function snapshot(data = details(), id = "detail", fetchedAt = 100) {
	return {
		id,
		key: "cache-key",
		kind: "detail" as const,
		data,
		fetchedAt,
		expiresAt: 10000,
		accessedAt: fetchedAt,
		failure: null,
	};
}
test("one current summary serves Catalog and every account without changing local revisions", () => {
	const database = ApplicationDatabase.openMemory();
	try {
		const project = { id: database.identity.identify(reference) };
		const descriptions = createTrackingImport(
			database.metadata.summaries,
			pino({ enabled: false }),
		);
		const initial = {
			...details(),
			titles: [
				{ value: "Romanized", kind: "romaji" as const, language: null },
				...details().titles,
			],
		};
		database.metadata.save(snapshot(initial));
		const entry = {
			id: "entry",
			mediaId: key,
			progress: 3,
			status: "watching" as const,
			updatedAt: 1,
			titles: ["Partial"],
			format: null,
			year: null,
			episodeCount: null,
			coverUrl: null,
		};
		descriptions.ingest([entry], 200);
		database.trackingLists.replace({
			accountId: "first",
			fetchedAt: 200,
			entries: [entry],
		});
		database.trackingLists.replace({
			accountId: "second",
			fetchedAt: 300,
			entries: [{ ...entry, progress: 8 }],
		});
		database.catalog.saveWork(
			{
				id: "local",
				providerTitle: "Stale copy",
				searchTitles: [],
				format: null,
				year: null,
				episodeCount: null,
				airedEpisodeCount: null,
				revision: 7,
				createdAt: 1,
				updatedAt: 2,
			},
			{ workId: "local", reference: project, snapshotId: "detail" },
		);
		expect(database.catalog.work("local")).toMatchObject({
			providerTitle: "Canonical",
			episodeCount: 12,
			revision: 7,
		});
		expect(
			descriptions.project(
				database.trackingLists.read("first")?.entries ?? [],
				false,
			)[0],
		).toMatchObject({
			titles: ["Canonical", "Romanized"],
			progress: 3,
			episodeCount: 12,
		});
		const updated = {
			...details(),
			titles: [{ value: "Updated", language: null, kind: "native" as const }],
			episodeCount: 13,
		};
		database.metadata.save(snapshot(updated, "new-detail", 400));
		// A local edit adopting its old evidence must not overwrite the newer central summary.
		const local = database.catalog.work("local");
		if (!local) throw new Error("Missing local work");
		database.catalog.saveWork(local, {
			workId: "local",
			reference: project,
			snapshotId: "detail",
		});
		expect(database.catalog.work("local")).toMatchObject({
			providerTitle: "Updated",
			revision: 7,
			updatedAt: 2,
		});
		expect(
			descriptions.project(
				database.trackingLists.read("second")?.entries ?? [],
				false,
			)[0],
		).toMatchObject({
			titles: ["Updated"],
			progress: 8,
			episodeCount: 13,
		});
		expect(database.metadata.get("detail")?.data).toEqual(initial);
	} finally {
		database.close();
	}
});
