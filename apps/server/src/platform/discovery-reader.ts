import { parseRetryAfterMs } from "../shared/time.js";
import { buildInfo } from "./build-info.js";
export function createReader(fetch = globalThis.fetch) {
	let retryAt = 0;
	return async (
		url: string,
		signal: AbortSignal,
		body?: unknown,
	): Promise<unknown> => {
		if (Date.now() < retryAt) throw new Error("Source cooling down");
		const res = await fetch(url, {
			signal,
			redirect: "error",
			headers: {
				"User-Agent": `qw0er/Mihako/${buildInfo.version} (https://github.com/qw0er/Mihako)`,
				"Content-Type": "application/json",
			},
			...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
		});
		if (res.status === 429)
			retryAt = parseRetryAfterMs(res.headers.get("Retry-After"));
		if (!res.ok) throw new Error("Discovery request failed");
		return res.json();
	};
}
