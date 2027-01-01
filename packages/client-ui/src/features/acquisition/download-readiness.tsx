import { useMutationState, useQuery } from "@tanstack/react-query";
import { ChevronRight, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button } from "../../shared/components/ui/button.js";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "../../shared/components/ui/card.js";
import { useDestinationSettings } from "./downloads/destination-settings.js";
import { useSourceSettings } from "./sources/source-settings.js";
import {
	connectionCheckKey,
	useQbittorrentConnection,
} from "./torrent-client/api-settings.js";
import { watchingQuery } from "./watching/watching-api.js";
import { watchingReason } from "./watching/watching-reason.js";

function SetupRow({
	label,
	status,
	target,
}: {
	label: string;
	status: string;
	target: string;
}) {
	const content = (
		<>
			<span className="font-medium">{label}</span>
			<span className="ms-auto min-w-0 text-end text-muted-foreground [overflow-wrap:anywhere]">
				{status}
			</span>
			<ChevronRight className="size-4 shrink-0" aria-hidden />
		</>
	);
	const className =
		"flex w-full items-center gap-3 py-3 text-start text-sm hover:underline";
	if (target === "library")
		return (
			<Link className={className} to="/settings?section=library">
				{content}
			</Link>
		);
	return (
		<button
			type="button"
			className={className}
			onClick={() => {
				const section = document.getElementById(target);
				section?.focus({ preventScroll: true });
				section?.scrollIntoView({ block: "center" });
			}}
		>
			{content}
		</button>
	);
}

export function DownloadReadiness() {
	const { t } = useTranslation();
	const client = useQbittorrentConnection();
	const storage = useDestinationSettings();
	const sites = useSourceSettings();
	const watching = useQuery(watchingQuery());
	const checks = useMutationState({
		filters: {
			mutationKey: connectionCheckKey(client.data?.generation),
			exact: true,
		},
		select: ({ state }) => {
			if (state.status === "pending") return t("acquisition.api.testing");
			const data = state.data;
			return data &&
				typeof data === "object" &&
				"available" in data &&
				data.available
				? t("acquisition.readiness.passed")
				: t("acquisition.readiness.failed");
		},
	});
	const queries = [client, storage, sites, watching];
	const unavailable = t("acquisition.readiness.unavailable");
	const loading = t("acquisition.readiness.loading");
	function clientStatus() {
		if (client.isError || client.data?.state === "unavailable")
			return unavailable;
		if (!client.data) return loading;
		if (client.data.state === "unconfigured")
			return t("acquisition.api.unconfigured");
		return checks.at(-1) ?? t("acquisition.readiness.configured");
	}
	function destinationStatus() {
		if (storage.isError) return unavailable;
		if (!storage.data) return loading;
		if (!storage.data.roots.length)
			return t("acquisition.destination.addDirectoryFirst");
		const dest = storage.data.destination;
		if (!dest) return t("acquisition.readiness.directory");
		if (!dest.validated) return t("acquisition.destination.validationRequired");
		return (
			dest.path +
			" · " +
			t(
				dest.visibilityVerified
					? "acquisition.destination.visibilityVerified"
					: "acquisition.destination.mappingConfigured",
			)
		);
	}
	function siteStatus() {
		const source = sites.data;
		if (sites.isError || source?.error) return unavailable;
		if (!source) return loading;
		if (source.ready)
			return t("acquisition.readiness.sites", {
				count: source.providers.length,
			});
		if (source.bundledSetup === "pending" || source.bundledSetup === "waiting")
			return t("acquisition.readiness.pending");
		return t(
			source.hasApiKey
				? "acquisition.readiness.select"
				: "acquisition.readiness.configure",
		);
	}
	return (
		<Card className="settings-section lg:grid">
			<CardHeader>
				<CardTitle>{t("acquisition.readiness.title")}</CardTitle>
				<Button
					variant="outline"
					size="sm"
					className="justify-self-start"
					disabled={queries.some((q) => q.isFetching)}
					onClick={() => {
						console.info("[Settings] Refreshing download setup.");
						for (const query of queries) void query.refetch();
					}}
				>
					<RefreshCw />
					{t("acquisition.readiness.refresh")}
				</Button>
			</CardHeader>
			<CardContent className="min-w-0 lg:max-w-2xl">
				<section
					className="divide-y"
					aria-label={t("acquisition.readiness.title")}
				>
					<SetupRow
						label="qBittorrent"
						status={clientStatus()}
						target="download-client"
					/>
					<SetupRow
						label={t("acquisition.destination.title")}
						status={destinationStatus()}
						target={
							storage.data?.roots.length === 0
								? "library"
								: storage.data
									? "download-target"
									: "download-client"
						}
					/>
					<SetupRow
						label={t("acquisition.sources.title")}
						status={siteStatus()}
						target="download-sites"
					/>
					<SetupRow
						label={t("acquisition.readiness.watching")}
						status={
							watching.isError
								? unavailable
								: watching.data
									? watchingReason(watching.data.reason, true)
									: loading
						}
						target="download-watching"
					/>
				</section>
				<p className="supporting-text">{t("acquisition.readiness.rss")}</p>
			</CardContent>
		</Card>
	);
}
