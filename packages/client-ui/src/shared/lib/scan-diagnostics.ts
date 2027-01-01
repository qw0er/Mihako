import type { LibraryResponse } from "../api/contracts.js";
import i18n from "../i18n.js";
import { getScanWarningTranslationKey } from "./error-translation.js";

export function directoryIssues(library: LibraryResponse | null) {
	return (
		library?.roots
			?.filter((root) => !root.available)
			.map((root) =>
				i18n.t(`scan.diagnosis.${root.error?.reason ?? "unavailable"}`, {
					name: root.name,
				}),
			) ?? []
	);
}
export function scanDetails(scan: NonNullable<LibraryResponse["scan"]>) {
	const details = [
		i18n.t("scan.visitedEntries", {
			count: scan.visitedCount,
			matched: scan.matchedCount,
		}),
	];
	if (scan.warnings.count) {
		details.push(i18n.t("scan.warnings", { count: scan.warnings.count }));
		for (const message of new Set(scan.warnings.messages)) {
			const key = getScanWarningTranslationKey(message);
			if (key) details.push(i18n.t(key));
		}
	} else if (scan.status === "completed" && !scan.visitedCount)
		details.push(i18n.t("scan.diagnosis.emptyFolder"));
	return details.join(" · ");
}
