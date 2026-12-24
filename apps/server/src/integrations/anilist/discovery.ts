import type { DiscoveryQuery } from "@mihako/contracts/schemas/discovery";
import { Type } from "typebox";
import { Check } from "typebox/value";
import { createReader } from "../../platform/discovery-reader.js";
import {
	cards,
	formats,
	id,
	limit,
	number,
	text,
} from "../../shared/discovery.js";

const page = Type.Object({
	data: Type.Object({
		Page: Type.Object({
			media: Type.Array(Type.Unknown()),
			pageInfo: Type.Object({ hasNextPage: Type.Boolean() }),
		}),
	}),
});
const row = Type.Object({
	id,
	title: Type.Object({ native: text, romaji: text, english: text }),
	coverImage: Type.Object({ large: text }),
	format: text,
	startDate: Type.Object({ year: number }),
	averageScore: number,
});
const query = `query($page:Int,$search:String,$year:Int,$season:MediaSeason,$format:MediaFormat,$genre:String,$sort:[MediaSort]){
Page(page:$page,perPage:${limit}){pageInfo{hasNextPage} media(type:ANIME,isAdult:false,search:$search,seasonYear:$year,season:$season,format:$format,genre:$genre,sort:$sort){id title{native romaji english} coverImage{large} format startDate{year} averageScore}}}`;
export function aniListDiscovery() {
	const read = createReader();
	return {
		interval: 2100,
		capabilities: {
			name: "AniList",
			source: "anilist" as const,
			sorts: [
				"default",
				"popularity",
				"score",
				"trending",
			] as DiscoveryQuery["sort"][],
			formats,
			genres: [
				"Action",
				"Adventure",
				"Comedy",
				"Drama",
				"Fantasy",
				"Horror",
				"Mystery",
				"Romance",
				"Sci-Fi",
				"Slice of Life",
				"Sports",
				"Supernatural",
				"Thriller",
			],
		},
		async browse(
			q: DiscoveryQuery,
			signal: AbortSignal,
			preference = "native",
		) {
			const sort = {
				default: q.q ? "SEARCH_MATCH" : "ID",
				score: "SCORE_DESC",
				popularity: "POPULARITY_DESC",
				trending: "TRENDING_DESC",
			}[q.sort];
			const data = await read("https://graphql.anilist.co", signal, {
				query,
				variables: {
					page: q.page,
					search: q.q,
					year: q.year,
					season: q.season?.toUpperCase(),
					format: q.format?.toUpperCase(),
					genre: q.genre,
					sort: [sort],
				},
			});
			if (!Check(page, data)) throw new Error("Invalid AniList page");
			const result = data.data.Page;
			return cards(
				result.media,
				row,
				"s4.anilist.co",
				(r) => ({
					id: String(r.id),
					title:
						(preference === "english" && r.title.english) ||
						(preference === "romaji" && r.title.romaji) ||
						r.title.native ||
						r.title.romaji ||
						r.title.english ||
						"",
					cover: r.coverImage.large ?? null,
					year: r.startDate.year ?? null,
					format: r.format ?? null,
					score: r.averageScore == null ? null : r.averageScore / 10,
				}),
				result.pageInfo.hasNextPage,
			);
		},
	};
}
