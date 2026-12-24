import { type Static, Type } from "typebox";

const source = Type.Union([
	Type.Literal("anilist"),
	Type.Literal("bangumi"),
	Type.Literal("mal"),
]);
const sort = Type.Union([
	Type.Literal("popularity"),
	Type.Literal("score"),
	Type.Literal("trending"),
	Type.Literal("default"),
]);
export const DiscoveryQuerySchema = Type.Object(
	{
		source,
		sort,
		page: Type.Integer({ minimum: 1, maximum: 1000 }),
		q: Type.Optional(Type.String({ minLength: 1, maxLength: 150 })),
		year: Type.Optional(Type.Integer({ minimum: 1900, maximum: 2100 })),
		season: Type.Optional(
			Type.Union([
				Type.Literal("winter"),
				Type.Literal("spring"),
				Type.Literal("summer"),
				Type.Literal("fall"),
			]),
		),
		format: Type.Optional(
			Type.Union([
				Type.Literal("tv"),
				Type.Literal("movie"),
				Type.Literal("ova"),
				Type.Literal("ona"),
				Type.Literal("special"),
			]),
		),
		genre: Type.Optional(Type.String({ minLength: 1, maxLength: 40 })),
	},
	{ additionalProperties: false },
);
export type DiscoveryQuery = Static<typeof DiscoveryQuerySchema>;
const provider = Type.Object({
	name: Type.String(),
	source,
	sorts: Type.Array(sort),
	formats: Type.Array(Type.String()),
	genres: Type.Array(Type.String()),
});
export const DiscoveryCapabilitiesSchema = Type.Object({
	defaultSource: source,
	providers: Type.Array(provider),
});
export type DiscoveryCapabilities = Static<typeof DiscoveryCapabilitiesSchema>;
const optionalText = Type.Union([Type.String(), Type.Null()]);
export const DiscoveryPageSchema = Type.Object({
	items: Type.Array(
		Type.Object({
			id: Type.String(),
			title: Type.String(),
			cover: optionalText,
			format: optionalText,
			year: Type.Union([Type.Integer(), Type.Null()]),
			score: Type.Union([Type.Number(), Type.Null()]),
		}),
	),
	hasNext: Type.Boolean(),
	totalPages: Type.Optional(Type.Integer({ minimum: 1 })),
	partial: Type.Boolean(),
	updatedAt: Type.Number(),
	stale: Type.Boolean(),
});
export type DiscoveryPage = Static<typeof DiscoveryPageSchema>;
