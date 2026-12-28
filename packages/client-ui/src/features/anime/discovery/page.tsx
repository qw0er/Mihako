import { workKey } from "@mihako/contracts/references";
import type {
	DiscoveryCapabilities,
	DiscoveryPage as Page,
} from "@mihako/contracts/schemas/discovery";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useSearchParams } from "react-router";
import { request } from "../../../shared/api/client.js";
import { boundedSignal, useQueryScope } from "../../../shared/api/queries.js";
import { Artwork } from "../../../shared/components/artwork.js";

import { Button } from "../../../shared/components/ui/button.js";
import { LoadingState } from "../../../shared/components/ui/loading-state.js";
import { PaginationControls } from "../../../shared/components/ui/pagination-controls.js";
import { DiscoveryControls } from "./controls.js";

export function DiscoveryPage() {
	const { t } = useTranslation();
	const capabilities = useQuery({
		queryKey: ["discovery-capabilities", useQueryScope()],
		queryFn: ({ signal }) =>
			request<DiscoveryCapabilities>("/api/discovery/capabilities", "GET", {
				signal: boundedSignal(signal),
			}),
		staleTime: 60000,
		gcTime: 1800000,
	});
	if (!capabilities.data)
		return capabilities.isError ? (
			<Button onClick={() => void capabilities.refetch()}>
				{t("discover.retry")}
			</Button>
		) : (
			<LoadingState label={t("anime.loading")} />
		);
	return <Browse capabilities={capabilities.data} />;
}
function Browse({ capabilities }: { capabilities: DiscoveryCapabilities }) {
	const { t } = useTranslation();
	const [params, setParams] = useSearchParams();
	const location = useLocation();
	const provider =
		capabilities.providers.find((p) => p.source === params.get("source")) ??
		capabilities.providers.find((p) => p.source === capabilities.defaultSource);
	if (!provider) throw new Error("Missing discovery provider");
	const preset = params.get("preset") ?? "current";
	const filters = new URLSearchParams({
		source: provider.source,
		sort: "popularity",
	});
	if (preset === "current" || preset === "next") {
		const date = new Date();
		const quarter =
			Math.floor(date.getMonth() / 3) + (preset === "next" ? 1 : 0);
		filters.set("year", String(date.getFullYear() + Math.floor(quarter / 4)));
		filters.set(
			"season",
			["winter", "spring", "summer", "fall"][quarter % 4] ?? "winter",
		);
	} else {
		const sort = preset === "custom" ? params.get("sort") : preset;
		filters.set(
			"sort",
			provider.sorts.find((value) => value === sort) ?? "default",
		);
		if (preset === "custom")
			for (const key of ["year", "season", "q", "genre", "format"]) {
				const value = params.get(key);
				if (value) filters.set(key, value);
			}
	}
	const requested = Number(params.get("page"));
	const page =
		Number.isInteger(requested) && requested >= 1 && requested <= 1000
			? requested
			: 1;
	const queryClient = useQueryClient();
	const queryPrefix = [
		"discovery",
		useQueryScope(),
		filters.toString(),
	] as const;
	const results = useQuery({
		queryKey: [...queryPrefix, page],
		staleTime: 300000,
		gcTime: 1800000,
		retry: false,
		queryFn: ({ signal }) =>
			request<Page>(`/api/discovery/browse?${filters}&page=${page}`, "GET", {
				signal: boundedSignal(signal),
			}),
	});
	const data = results.data;
	const items = data?.items ?? [];
	let totalPages =
		data?.totalPages && data.totalPages <= 1000 ? data.totalPages : undefined;
	if (totalPages === undefined) {
		for (const [key, cached] of queryClient.getQueriesData<Page>({
			queryKey: queryPrefix,
		})) {
			const visitedPage = key[queryPrefix.length];
			if (cached && typeof visitedPage === "number")
				totalPages = Math.max(totalPages ?? 1, visitedPage);
		}
	}
	const back = new URLSearchParams({
		library: location.pathname + location.search,
	});
	return (
		<section className="library-page stack-page">
			<DiscoveryControls
				key={filters.toString()}
				capabilities={capabilities}
				provider={provider}
				filters={filters}
				preset={preset}
			/>
			{results.isPending && <LoadingState label={t("anime.loading")} />}
			{(results.isError || data?.stale || data?.partial) && (
				<div
					role="status"
					className="flex flex-wrap items-center gap-3 text-sm"
				>
					{results.isError && t("discover.error")}
					{data &&
						(data.stale || results.isError) &&
						t("discover.stale", {
							time: new Date(data.updatedAt).toLocaleString(),
						})}
					{data?.partial && t("discover.partial")}
					<Button
						variant="outline"
						disabled={results.isFetching}
						onClick={() => void results.refetch()}
					>
						{t("discover.retry")}
					</Button>
				</div>
			)}
			{!items.length && results.isSuccess && (
				<p role="status">{t("discover.empty")}</p>
			)}
			<ul className="poster-grid">
				{items.map((item) => {
					const key = workKey({
						provider: provider.source,
						mediaType: "anime",
						id: item.id,
					});
					return (
						<li key={key} className="poster-card min-w-0">
							<Link
								className="block rounded-xl"
								to={`/anime/tracked/${encodeURIComponent(key)}?${back}`}
							>
								<div className="poster-artwork">
									<Artwork url={item.cover} title={item.title} />
									{item.score !== null && (
										<span className="absolute top-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs text-white">
											★ {item.score.toFixed(1)}
										</span>
									)}
								</div>
								<div className="poster-caption">
									<h2 className="line-clamp-2 text-sm font-medium wrap-anywhere">
										{item.title}
									</h2>
									<span className="text-xs text-muted-foreground">
										{[item.year, item.format].filter(Boolean).join(" · ")}
									</span>
								</div>
							</Link>
						</li>
					);
				})}
			</ul>
			{(page > 1 || data?.hasNext || (totalPages ?? 1) > 1) && (
				<PaginationControls
					page={page}
					label={t("pagination.label")}
					totalPages={totalPages}
					fetching={results.isFetching}
					hasNextPage={Boolean(data?.hasNext) && page < 1000}
					onPage={(next) => {
						const updated = new URLSearchParams(params);
						if (next === 1) updated.delete("page");
						else updated.set("page", String(next));
						setParams(updated);
					}}
				/>
			)}
		</section>
	);
}
