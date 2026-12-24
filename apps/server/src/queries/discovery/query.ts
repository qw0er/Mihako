import type {
	DiscoveryCapabilities,
	DiscoveryPage,
	DiscoveryQuery,
} from "@mihako/contracts/schemas/discovery";
import { LRUCache } from "lru-cache";
import PQueue from "p-queue";
import type { Logger } from "pino";
import { DomainError } from "../../shared/errors.js";
export interface DiscoveryProvider {
	interval: number;
	capabilities: DiscoveryCapabilities["providers"][number];
	browse: (
		query: DiscoveryQuery,
		signal: AbortSignal,
		preference?: string,
	) => Promise<
		Pick<DiscoveryPage, "items" | "hasNext" | "partial" | "totalPages">
	>;
}
export class DiscoveryQueries {
	private readonly cache = new LRUCache<string, DiscoveryPage>({
		max: 256,
		ttl: 86400000,
	});
	private readonly pending = new Map<string, Promise<DiscoveryPage>>();
	private readonly fallback;
	private readonly sources;
	constructor(
		providers: [DiscoveryProvider, ...DiscoveryProvider[]],
		private readonly preferred: () => string,
		private readonly logger: Logger,
		private readonly titlePreference: () => string = () => "native",
	) {
		this.fallback = providers[0].capabilities.source;
		this.sources = providers.map((provider) => ({
			...provider,
			queue: new PQueue({
				concurrency: 1,
				intervalCap: 1,
				interval: provider.interval,
			}),
		}));
	}
	capabilities(): DiscoveryCapabilities {
		const providers = this.sources.map((p) => p.capabilities);
		return {
			providers,
			defaultSource:
				providers.find((p) => p.source === this.preferred())?.source ??
				this.fallback,
		};
	}
	async read(q: DiscoveryQuery): Promise<DiscoveryPage> {
		const provider = this.sources.find(
			(p) => p.capabilities.source === q.source,
		);
		const c = provider?.capabilities;
		if (
			!provider ||
			!c?.sorts.includes(q.sort) ||
			(q.season && !q.year) ||
			(q.format && !c.formats.includes(q.format)) ||
			(q.genre && !c.genres.includes(q.genre))
		)
			throw new DomainError(
				"INVALID_REQUEST",
				"Unsupported discovery filters.",
			);
		const preference = this.titlePreference();
		const key = JSON.stringify([
			preference,
			Object.entries(q).sort(([a], [b]) => a.localeCompare(b)),
		]);
		const cached = this.cache.get(key);
		if (cached && !cached.partial && Date.now() - cached.updatedAt < 600000)
			return cached;
		const pending = this.pending.get(key);
		if (pending) return pending;
		const context = { source: q.source, page: q.page };
		const load = async () => {
			try {
				if (provider.queue.size >= 6) throw new Error("Queue full");
				const data = await provider.queue.add(
					() => provider.browse(q, AbortSignal.timeout(12000), preference),
					{ signal: AbortSignal.timeout(20000) },
				);
				const result = { ...data, updatedAt: Date.now(), stale: false };
				this.cache.set(key, result);
				this.logger.debug(
					{
						...context,
						event: "discovery.loaded",
						count: data.items.length,
						partial: data.partial,
					},
					"Loaded discovery page.",
				);
				return result;
			} catch {
				this.logger.warn(
					{ ...context, event: "discovery.failed", cached: Boolean(cached) },
					"Discovery request failed.",
				);
				if (cached) return { ...cached, stale: true };
				throw new DomainError(
					"METADATA_UNAVAILABLE",
					"Discovery source unavailable.",
				);
			}
		};
		const task = load().finally(() => this.pending.delete(key));
		this.pending.set(key, task);
		return task;
	}
}
