import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { ApplicationDatabase } from "../../../../src/app/bootstrap/database.js";

test("subscription definitions survive reopen without a pre-registered source", async () => {
	const directory = await mkdtemp(
		join(tmpdir(), "anishelf-subscription-definition-"),
	);
	let database = ApplicationDatabase.open(directory);
	try {
		const sourceInput = {
			kind: "feed" as const,
			url: "https://example.org/rss",
		};
		database.acquisition.saveSubscription(
			{
				workKey: "anilist:anime:2",
				feedId: "not-yet-fetched",
				sourceInput,
				startEpisode: 1,
				enabled: true,
				revision: "saved",
			},
			[],
		);
		expect(database.acquisition.sources()).toEqual([]);
		database.close();
		database = ApplicationDatabase.open(directory);
		expect(database.acquisition.subscription("anilist:anime:2")).toMatchObject({
			sourceInput,
			revision: "saved",
		});
		expect(database.acquisition.sources()).toEqual([]);
	} finally {
		database.close();
		await rm(directory, { recursive: true, force: true });
	}
});
