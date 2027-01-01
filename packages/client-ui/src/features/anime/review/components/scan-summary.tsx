import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { LibraryResponse } from "../../../../shared/api/contracts.js";
import { useQueryScope } from "../../../../shared/api/queries.js";
import { identificationQuery } from "../../metadata/public.js";
import { reviewSummaryQuery } from "../queries.js";

export function ScanSummary({
	scan,
}: {
	scan: NonNullable<LibraryResponse["scan"]>;
}) {
	const { t } = useTranslation();
	const scope = useQueryScope();
	const status = useQuery({
		...identificationQuery(scope),
		refetchOnMount: false,
		refetchInterval: false,
	});
	const running =
		status.data?.running || status.data?.reviewRun?.state === "running";
	const showCounts = scan.matchedCount > 0 && !running && !status.isPending;
	const summary = useQuery({
		...reviewSummaryQuery(scope),
		enabled: showCounts,
	});
	return (
		<div
			className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground"
			role="status"
			aria-label={t("scan.title")}
		>
			<span>{t("scan.videos", { count: scan.matchedCount })}</span>
			{running && <span>{t("review.identifying")}</span>}
			{showCounts && summary.isError && (
				<Link className="underline" to="/review">
					{t("review.title")}
				</Link>
			)}
			{showCounts && summary.isSuccess && (
				<>
					<Link className="underline" to="/review?decision=confirmed">
						{t("scan.confirmed", { count: summary.data.confirmed })}
					</Link>
					<Link className="underline" to="/review">
						{t("scan.pending", { count: summary.data.pending })}
					</Link>
				</>
			)}
			{scan.warnings.count > 0 && (
				<Link className="underline" to="/settings?section=library">
					{t("scan.warnings", { count: scan.warnings.count })}
				</Link>
			)}
		</div>
	);
}
