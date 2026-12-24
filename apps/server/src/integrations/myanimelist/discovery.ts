import type { DiscoveryQuery } from "@mihako/contracts/schemas/discovery";
import { Type } from "typebox";
import { Check } from "typebox/value";
import { createReader } from "../../platform/discovery-reader.js";
import {
	cards,
	dates,
	formats,
	id,
	limit,
	number,
	text,
} from "../../shared/discovery.js";

const page = Type.Object({
	data: Type.Array(Type.Unknown()),
	pagination: Type.Object({
		has_next_page: Type.Boolean(),
		last_visible_page: Type.Optional(Type.Integer()),
	}),
});
const row = Type.Object({
	mal_id: id,
	title: Type.String(),
	title_japanese: text,
	title_english: text,
	images: Type.Object({ jpg: Type.Object({ image_url: text }) }),
	type: text,
	year: number,
	score: number,
});
const genres = new Map([
	["Action", 1],
	["Adventure", 2],
	["Comedy", 4],
	["Drama", 8],
	["Fantasy", 10],
	["Horror", 14],
	["Mystery", 7],
	["Romance", 22],
	["Sci-Fi", 24],
	["Slice of Life", 36],
	["Sports", 30],
	["Supernatural", 37],
	["Thriller", 41],
]);
export function malDiscovery(base = "https://api.tenrai.org/v1") {
	const read = createReader();
	return {
		interval: 650,
		capabilities: {
			name: "MyAnimeList",
			source: "mal" as const,
			sorts: ["default", "popularity", "score"] as DiscoveryQuery["sort"][],
			formats,
			genres: [...genres.keys()],
		},
		async browse(
			q: DiscoveryQuery,
			signal: AbortSignal,
			preference = "native",
		) {
			const params = new URLSearchParams({
				page: String(q.page),
				limit: String(limit),
				sfw: "true",
			});
			let path = "anime";
			if (q.year && q.season && !q.q && q.sort === "popularity") {
				path = `seasons/${q.year}/${q.season}`;
				if (q.format) params.set("filter", q.format);
			} else if (
				!q.year &&
				!q.format &&
				!q.genre &&
				!q.q &&
				q.sort !== "default"
			) {
				path = "top/anime";
				if (q.sort === "popularity") params.set("filter", "bypopularity");
			} else {
				const range = dates(q);
				if (range) {
					params.set("start_date", range.start);
					params.set("end_date", range.last);
				}
				if (q.q) params.set("q", q.q);
				if (q.format) params.set("type", q.format);
				if (q.sort !== "default") {
					params.set("order_by", q.sort === "score" ? "score" : "members");
					params.set("sort", "desc");
				}
			}
			if (q.genre) params.set("genres", String(genres.get(q.genre)));
			const data = await read(`${base}/${path}?${params}`, signal);
			if (!Check(page, data)) throw new Error("Invalid MAL page");
			const result = cards(
				data.data,
				row,
				"cdn.myanimelist.net",
				(r) => ({
					id: String(r.mal_id),
					title:
						(preference === "english" && r.title_english) ||
						(preference === "romaji" && r.title) ||
						r.title_japanese ||
						r.title,
					cover: r.images.jpg.image_url ?? null,
					year: r.year ?? null,
					format: r.type ?? null,
					score: r.score ?? null,
				}),
				data.pagination.has_next_page,
			);
			const totalPages = data.pagination.last_visible_page;
			return totalPages && totalPages > 0 ? { ...result, totalPages } : result;
		},
	};
}
