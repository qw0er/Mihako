import { type Static, Type } from "typebox";
import { Check } from "typebox/value";
export const limit = 20;
export const formats = ["tv", "movie", "ova", "ona", "special"];
const seasons = ["winter", "spring", "summer", "fall"];
export function dates(q: { year?: number; season?: string }) {
	if (!q.year) return;
	const month = q.season ? seasons.indexOf(q.season) * 3 : 0;
	const start = Date.UTC(q.year, month, 1);
	const end = Date.UTC(q.year, month + (q.season ? 3 : 12), 1);
	const day = (value: number) => new Date(value).toISOString().slice(0, 10);
	return { start: day(start), end: day(end), last: day(end - 86400000) };
}
export const text = Type.Optional(Type.Union([Type.String(), Type.Null()]));
export const number = Type.Optional(Type.Union([Type.Number(), Type.Null()]));
export const id = Type.Integer({ minimum: 1 });
export function cards<
	T extends import("typebox").TSchema,
	Card extends { title: string; cover: string | null },
>(
	rows: unknown[],
	schema: T,
	host: string,
	map: (row: Static<T>) => Card,
	hasNext: boolean,
) {
	const items: Card[] = [];
	for (const row of rows) {
		if (!Check(schema, row)) continue;
		const item = map(row);
		if (!item.title.trim()) continue;
		if (item.cover && !item.cover.startsWith(`https://${host}/`))
			item.cover = null;
		items.push(item);
	}
	if (rows.length && !items.length) throw new Error("Invalid discovery items");
	return { items, partial: items.length !== rows.length, hasNext };
}
