import {
	DiscoveryCapabilitiesSchema,
	DiscoveryPageSchema,
	DiscoveryQuerySchema,
} from "@mihako/contracts/schemas/discovery";
import { Type } from "typebox";
import type { HttpInstance } from "../../transport/instance.js";
import type { DiscoveryQueries } from "./query.js";
export function registerDiscoveryRoutes(
	app: HttpInstance,
	queries: DiscoveryQueries,
) {
	app.get(
		"/api/discovery/capabilities",
		{ schema: { response: { 200: DiscoveryCapabilitiesSchema } } },
		async () => queries.capabilities(),
	);
	app.get(
		"/api/discovery/browse",
		{
			schema: {
				querystring: Type.Object(
					{
						...DiscoveryQuerySchema.properties,
						page: Type.String({ pattern: "^(?:[1-9][0-9]{0,2}|1000)$" }),
						year: Type.Optional(
							Type.String({ pattern: "^(?:19[0-9]{2}|20[0-9]{2}|2100)$" }),
						),
					},
					{ additionalProperties: false },
				),
				response: { 200: DiscoveryPageSchema },
			},
		},
		async (request, reply) => {
			reply.header("Cache-Control", "no-store");
			const { page, year, ...filters } = request.query;
			return queries.read({
				...filters,
				page: Number(page),
				...(year ? { year: Number(year) } : {}),
			});
		},
	);
}
