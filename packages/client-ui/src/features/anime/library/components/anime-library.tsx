import { SearchX } from "lucide-react";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "react-router";
import { getClientRuntime } from "../../../../shared/api/connection.js";
import { EmptyState } from "../../../../shared/components/empty-state.js";
import {
	LoadFailure,
	queryLoadFailure,
} from "../../../../shared/components/load-failure.js";
import { PageHeader } from "../../../../shared/components/page-header.js";
import { Button } from "../../../../shared/components/ui/button.js";
import { calculateTotalPages } from "../../../../shared/components/ui/pagination-controls.js";
import { Skeleton } from "../../../../shared/components/ui/skeleton.js";
import { clientStorageKeys } from "../../../../shared/storage-keys.js";
import { TrackingFeedback } from "../../tracking/public.js";
import { libraryFilters, librarySearch } from "../api.js";
import { useLibraryData } from "../use-library-data.js";
import { LibraryFiltersForm } from "./library-filters-form.js";
import { LibraryPagination } from "./library-pagination.js";
import { LibraryResults } from "./library-results.js";
import { LibraryTrackingAction } from "./library-tracking-action.js";

const libraryFilterSessionKey = clientStorageKeys.libraryFilters;

function readLibraryFilterSession() {
	try {
		return getClientRuntime().platform.sessionStorage.getItem(
			libraryFilterSessionKey,
		);
	} catch (error) {
		console.warn("[AnimeLibrary] Could not read tab-session filters.", error);
		return null;
	}
}

function writeLibraryFilterSession(search: string) {
	try {
		if (search)
			getClientRuntime().platform.sessionStorage.setItem(
				libraryFilterSessionKey,
				search,
			);
		else
			getClientRuntime().platform.sessionStorage.removeItem(
				libraryFilterSessionKey,
			);
	} catch (error) {
		console.warn("[AnimeLibrary] Could not save tab-session filters.", error);
	}
}

export function AnimeLibrary({
	emptyState,
	ready,
}: {
	emptyState: ReactNode;
	ready: boolean;
}) {
	const { t } = useTranslation();
	const [params, setParams] = useSearchParams();
	const filters = libraryFilters(params);
	const location = useLocation();
	const restoredFocus = useRef<string | null>(null);
	const [filterSessionReady, setFilterSessionReady] = useState(false);
	const setLibrarySearch = useCallback(
		(search: string) => {
			writeLibraryFilterSession(search);
			setParams(search);
		},
		[setParams],
	);
	useEffect(() => {
		if (location.search) {
			writeLibraryFilterSession(
				librarySearch(libraryFilters(new URLSearchParams(location.search))),
			);
			setFilterSessionReady(true);
			return;
		}
		const saved = readLibraryFilterSession();
		if (saved) setParams(saved, { replace: true });
		else setFilterSessionReady(true);
	}, [location.search, setParams]);
	const canBrowse = filterSessionReady && (ready || filters.scope === "all");
	const query = useLibraryData(filters, canBrowse);
	useEffect(() => {
		const id = location.state?.focusWork;
		if (
			typeof id === "string" &&
			query.data &&
			restoredFocus.current !== location.key
		) {
			restoredFocus.current = location.key;
			document.getElementById(`work-${id}`)?.focus({ preventScroll: true });
		}
	}, [location.key, location.state, query.data]);
	const { viewingEnabled, activeFilters, filtered } = query;
	const noResults = filtered ? (
		<EmptyState
			icon={<SearchX size={24} />}
			title={t(query.hiddenByWatching ? "anime.noWatching" : "anime.noResults")}
			description={
				query.hiddenByWatching
					? t("anime.hiddenByWatching", { count: query.hiddenByWatching })
					: ""
			}
			actions={
				<Button
					variant="outline"
					onClick={() =>
						setLibrarySearch(
							librarySearch({
								sort: "unwatched",
								page: 1,
								viewingStatus: "all",
								scope: filters.scope ?? "all",
							}),
						)
					}
				>
					{t(query.hiddenByWatching ? "anime.showAllStatuses" : "anime.clear")}
				</Button>
			}
		/>
	) : (
		emptyState
	);
	const failure = !query.data && queryLoadFailure(query);
	return (
		<section
			className="stack-page library-page"
			aria-label={t("anime.library")}
		>
			<PageHeader
				title={t("anime.library")}
				description={t("anime.libraryHint")}
				actions={
					query.accountError ? (
						<Button variant="outline" onClick={() => void query.retryAccount()}>
							{t("trackingAccount.refresh")}
						</Button>
					) : (
						<LibraryTrackingAction
							account={query.account}
							snapshot={query.data?.tracking ?? undefined}
							refresh={query.refresh}
						/>
					)
				}
			/>
			<LibraryFiltersForm
				filters={filters}
				active={activeFilters}
				onFilters={setLibrarySearch}
				viewingEnabled={viewingEnabled}
			/>
			{query.data?.tracking && (
				<TrackingFeedback snapshot={query.data.tracking} />
			)}
			{filterSessionReady && !canBrowse ? (
				noResults
			) : (
				<>
					{failure && (
						<LoadFailure message={t("errors.animeLibraryLoad")} {...failure} />
					)}
					{(query.isPending || query.checkingStatuses) && !failure && (
						<div
							role="status"
							aria-label={t("anime.loading")}
							className="poster-grid"
						>
							{[1, 2, 3, 4, 5, 6].map((id) => (
								<Skeleton key={id} className="aspect-2/3" />
							))}
						</div>
					)}
					{query.data && !query.checkingStatuses && (
						<>
							{query.data.items.length === 0 ? (
								noResults
							) : (
								<LibraryResults
									items={query.data.items}
									viewingKnown={query.data.tracking?.fetchedAt != null}
									librarySearch={location.search}
									showWebLinks={
										getClientRuntime().platform.updates.kind === "web"
									}
								/>
							)}
							<LibraryPagination
								page={filters.page}
								totalPages={calculateTotalPages(
									query.data.total,
									query.data.perPage,
								)}
								fetching={query.isFetching}
								hasNextPage={query.data.hasNextPage}
								onPage={(page) =>
									setLibrarySearch(librarySearch({ ...filters, page }))
								}
							/>
						</>
					)}
				</>
			)}
		</section>
	);
}
