import type { createApiClient } from "@mihako/client-core";
import { getClientRuntime } from "./connection.js";

export {
	ApiClientError,
	isRequestCancelled,
	type RequestOptions,
} from "@mihako/client-core";

type ApiClient = ReturnType<typeof createApiClient>;
export const request: ApiClient["request"] = (...args) =>
	getClientRuntime().connection.api.request(...args);
