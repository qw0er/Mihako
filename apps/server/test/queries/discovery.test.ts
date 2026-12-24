import pino from "pino";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bangumiDiscovery } from "../../src/integrations/bangumi/discovery.js";
import { malDiscovery } from "../../src/integrations/myanimelist/discovery.js";
import {
	type DiscoveryProvider,
	DiscoveryQueries,
} from "../../src/queries/discovery/query.js";

const query = { source: "bangumi", sort: "popularity", page: 1 } as const;
const logger = pino({ level: "silent" });
afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});
describe("discovery", () => {
	it("coalesces reads, separates pages and retains stale data on failure", async () => {
		const browse = vi
			.fn<DiscoveryProvider["browse"]>()
			.mockResolvedValue({ items: [], hasNext: false, partial: false });
		const service = new DiscoveryQueries(
			[{ ...bangumiDiscovery(), browse, interval: 1 }],
			() => query.source,
			logger,
		);
		const [first, second] = await Promise.all([
			service.read(query),
			service.read(query),
		]);
		expect(first).toEqual(second);
		await service.read(query);
		expect(browse).toHaveBeenCalledTimes(1);
		await service.read({ ...query, page: 2 });
		expect(browse).toHaveBeenCalledTimes(2);
		vi.spyOn(Date, "now").mockReturnValue(first.updatedAt + 605000);
		browse.mockRejectedValue(new Error("offline"));
		expect(await service.read(query)).toEqual({ ...first, stale: true });
		await expect(service.read({ ...query, page: 3 })).rejects.toMatchObject({
			code: "METADATA_UNAVAILABLE",
		});
	});
	it("rejects unsupported combinations before network access", async () => {
		const browse = vi.fn();
		const service = new DiscoveryQueries(
			[{ ...bangumiDiscovery(), browse }],
			() => query.source,
			logger,
		);
		for (const invalid of [
			{ sort: "trending" },
			{ season: "winter" },
			{ format: "tv" },
			{ genre: "unknown" },
		] as const) {
			await expect(
				service.read({ ...query, ...invalid }),
			).rejects.toMatchObject({ code: "INVALID_REQUEST" });
		}
		expect(browse).not.toHaveBeenCalled();
	});
	it("excludes unranked works, bounds autumn and flags broken rows", async () => {
		const fetch = vi.fn().mockResolvedValue(
			Response.json({
				total: 23,
				data: [
					{
						id: 42,
						name: "A",
						images: { common: "https://example.org/image" },
					},
					{},
				],
			}),
		);
		vi.stubGlobal("fetch", fetch);
		const result = await bangumiDiscovery().browse(
			{ ...query, sort: "score", year: 2026, season: "fall" },
			new AbortController().signal,
		);
		expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toMatchObject({
			keyword: "",
			sort: "rank",
			filter: { rank: [">0"], air_date: [">=2026-10-01", "<2027-01-01"] },
		});
		expect(result).toMatchObject({
			partial: true,
			totalPages: 2,
			hasNext: true,
			items: [{ id: "42", cover: null }],
		});
	});
	it("keeps the selected title language separate in the discovery cache", async () => {
		let preference = "native";
		vi.stubGlobal(
			"fetch",
			vi.fn(async () =>
				Response.json({
					total: 1,
					data: [{ id: 1, name: "Original", name_cn: "中文" }],
				}),
			),
		);
		const service = new DiscoveryQueries(
			[{ ...bangumiDiscovery(), interval: 1 }],
			() => query.source,
			logger,
			() => preference,
		);
		expect((await service.read(query)).items[0]?.title).toBe("Original");
		preference = "chinese";
		expect((await service.read(query)).items[0]?.title).toBe("中文");
	});
	it("targets an explicit MAL quarter and respects retry-after", async () => {
		const fetch = vi
			.fn()
			.mockResolvedValue(
				new Response(null, { status: 429, headers: { "Retry-After": "30" } }),
			);
		vi.stubGlobal("fetch", fetch);
		const provider = malDiscovery("https://example.org/v1");
		for (let i = 0; i < 2; i++)
			await expect(
				provider.browse(
					{ ...query, source: "mal", year: 2027, season: "winter" },
					new AbortController().signal,
				),
			).rejects.toThrow();
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(fetch.mock.calls[0]?.[0]).toContain("/seasons/2027/winter?");
	});
});
