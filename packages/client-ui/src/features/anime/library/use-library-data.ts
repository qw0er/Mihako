import { trackingScopeId } from "@mihako/contracts/tracking";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useQueryScope } from "../../../shared/api/queries.js";
import { readRetryOptions } from "../../../shared/api/read-retry.js";
import {
	accountQuery,
	trackingIdentity,
	useTrackingRefresh,
} from "../tracking/public.js";
import { activeLibraryFilters, type LibraryFilters } from "./api.js";
import { animeLibraryQuery } from "./queries.js";

const readRetry = readRetryOptions("anime-library");

/** Only account-scoped reads include viewing filters and private list entries. */
export function useLibraryData(filters: LibraryFilters, enabled: boolean) {
	const client = useQueryClient();
	const account = useQuery(accountQuery());
	const identity =
		account.data && trackingScopeId(account.data)
			? trackingIdentity(account.data)
			: undefined;
	const appliedFilters = identity
		? filters
		: { ...filters, viewingStatus: "all" as const };
	const scope = useQueryScope();
	const options = animeLibraryQuery(appliedFilters, scope, identity);
	const query = useQuery({
		...options,
		...readRetry,
		retry: (failureCount, error) =>
			!client.getQueryData(options.queryKey) &&
			readRetry.retry(failureCount, error),
		enabled,
	});
	// Watching is the default filter. An empty list can still hide saved works.
	const viewingEnabled = Boolean(identity);
	const activeFilters = activeLibraryFilters(filters, viewingEnabled);
	const onlyWatching =
		activeFilters.length === 1 &&
		activeFilters[0] === "viewingStatus" &&
		filters.viewingStatus === "watching";
	const checkStatuses =
		enabled && onlyWatching && filters.page === 1 && query.data?.total === 0;
	const allStatuses = useQuery({
		...animeLibraryQuery({ ...filters, viewingStatus: "all" }, scope, identity),
		enabled: checkStatuses,
		retry: false,
	});
	const refresh = useTrackingRefresh(account.data);
	return {
		viewingEnabled,
		activeFilters,
		hiddenByWatching:
			checkStatuses && !allStatuses.isPlaceholderData
				? allStatuses.data?.total
				: undefined,
		checkingStatuses: checkStatuses && allStatuses.isLoading,
		filtered:
			filters.page > 1 ||
			(activeFilters.length > 0 &&
				!(onlyWatching && (!enabled || allStatuses.data?.total === 0))),
		account: account.data,
		accountError: account.isError && !account.data,
		retryAccount: account.refetch,
		data: query.data,
		error: query.error,
		failureReason: query.failureReason,
		errorUpdateCount: query.errorUpdateCount,
		fetchStatus: query.fetchStatus,
		isPending: query.isPending,
		isFetching: query.isFetching,
		refetch: query.refetch,
		refresh,
	};
}
