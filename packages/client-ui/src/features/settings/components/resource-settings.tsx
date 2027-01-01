import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFetcher } from "react-router";
import { getClientRuntime } from "../../../shared/api/connection.js";
import type {
	LibraryResponse,
	SettingsResponse,
} from "../../../shared/api/contracts.js";
import { ActionButton } from "../../../shared/components/ui/action-button.js";
import { Button } from "../../../shared/components/ui/button.js";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "../../../shared/components/ui/card.js";
import {
	directoryIssues,
	scanDetails,
} from "../../../shared/lib/scan-diagnostics.js";
import { ResourcePathList } from "./resource-path-list.js";

export default function ResourceSettings({
	library,
	reload,
	settings,
	disabled,
}: {
	library: LibraryResponse | null;
	reload: () => void;
	settings: SettingsResponse;
	disabled: boolean;
}) {
	const { t } = useTranslation();
	const { platform } = getClientRuntime();
	const fetcher = useFetcher<{
		error: string | null;
	}>();
	const issues = directoryIssues(library);
	const scan = library?.scan;
	const saving = fetcher.state !== "idle";
	const rootsKey = JSON.stringify(settings.resourceRoots);
	const [dirtyState, setDirtyState] = useState<{
		key: string;
		dirty: boolean;
	}>({ key: rootsKey, dirty: false });
	const dirty = dirtyState.key === rootsKey && dirtyState.dirty;

	return (
		<section className="stack-page" aria-label={t("settingsPage.label")}>
			<Card className="settings-section lg:grid">
				<CardHeader>
					<CardTitle>{t("settingsPage.resourceDirectory")}</CardTitle>
				</CardHeader>
				<CardContent className="flex min-w-0 flex-col gap-4 lg:max-w-2xl">
					{!dirty && issues.length > 0 && (
						<div className="space-y-2 text-sm" role="status">
							{issues.map((issue) => (
								<p className="field-error break-words" key={issue}>
									{issue}
								</p>
							))}
							<Button variant="outline" size="sm" onClick={reload}>
								{t("scan.diagnosis.retry")}
							</Button>
						</div>
					)}
					{!dirty && scan && settings.resourceRoots.length > 0 && (
						<p className="supporting-text">
							{scan.status === "failed" && t("errors.api.SCAN_FAILED")}{" "}
							{library?.stale && t("scan.stale")} {scanDetails(scan)}
						</p>
					)}
					<fetcher.Form
						method="post"
						action="/settings"
						className="flex min-w-0 flex-col gap-4"
					>
						<ResourcePathList
							key={rootsKey}
							paths={settings.resourceRoots}
							disabled={disabled || saving}
							chooseDirectory={platform.chooseDirectory}
							onDirtyChange={(nextDirty) =>
								setDirtyState({ key: rootsKey, dirty: nextDirty })
							}
						/>
						<div className="action-row">
							<ActionButton
								variant={dirty ? "default" : "secondary"}
								label={t("settingsPage.save")}
								shortLabel={t("actions.save")}
								type="submit"
								disabled={disabled || saving}
								aria-busy={saving}
							/>
						</div>
					</fetcher.Form>
					{disabled && (
						<p className="text-sm text-muted-foreground">
							{t("settingsPage.waitForScan")}
						</p>
					)}
					{fetcher.state === "idle" && fetcher.data?.error && (
						<p className="field-error" role="alert">
							{t(fetcher.data.error)}
						</p>
					)}
				</CardContent>
			</Card>
		</section>
	);
}
