import type { DiscoveryQuery } from "@mihako/contracts/schemas/discovery";
import { Type } from "typebox";
import { Check } from "typebox/value";
import { createReader } from "../../platform/discovery-reader.js";
import {
	cards,
	dates,
	id,
	limit,
	number,
	text,
} from "../../shared/discovery.js";

const page = Type.Object({
	data: Type.Array(Type.Unknown()),
	total: Type.Integer(),
});
const row = Type.Object({
	id,
	name: text,
	name_cn: text,
	date: text,
	platform: text,
	images: Type.Optional(Type.Object({ common: text, large: text })),
	rating: Type.Optional(Type.Object({ score: number })),
});
export function bangumiDiscovery() {
	const read = createReader();
	return {
		interval: 650,
		capabilities: {
			name: "Bangumi",
			source: "bangumi" as const,
			sorts: ["default", "popularity", "score"] as DiscoveryQuery["sort"][],
			formats: [],
			genres: [
				"战斗",
				"冒险",
				"搞笑",
				"奇幻",
				"科幻",
				"恋爱",
				"日常",
				"悬疑",
				"校园",
				"运动",
				"治愈",
				"音乐",
			],
		},
		async browse(
			q: DiscoveryQuery,
			signal: AbortSignal,
			preference = "native",
		) {
			const range = dates(q);
			const offset = (q.page - 1) * limit;
			const data = await read(
				`https://api.bgm.tv/v0/search/subjects?limit=${limit}&offset=${offset}`,
				signal,
				{
					keyword: q.q ?? "",
					sort:
						q.sort === "score"
							? "rank"
							: q.sort === "popularity"
								? "heat"
								: "match",
					filter: {
						type: [2],
						nsfw: false,
						rank: q.sort === "score" ? [">0"] : undefined,
						tag: q.genre ? [q.genre] : undefined,
						air_date: range ? [`>=${range.start}`, `<${range.end}`] : undefined,
					},
				},
			);
			if (!Check(page, data)) throw new Error("Invalid Bangumi page");
			const result = cards(
				data.data,
				row,
				"lain.bgm.tv",
				(r) => ({
					id: String(r.id),
					title:
						(preference === "chinese" && r.name_cn) ||
						r.name ||
						r.name_cn ||
						"",
					cover: r.images?.common || r.images?.large || null,
					year: Number(r.date?.slice(0, 4)) || null,
					format: r.platform || null,
					score: r.rating?.score || null,
				}),
				offset + limit < data.total,
			);
			return {
				...result,
				totalPages: Math.max(1, Math.ceil(data.total / limit)),
			};
		},
	};
}
