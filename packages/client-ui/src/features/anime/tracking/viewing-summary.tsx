import { sourceEpisodeProgress } from "@mihako/contracts/tracking";
import type { TFunction } from "i18next";
import { Link2, RefreshCw } from "lucide-react";
import { useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { MobileWorkActions } from "../../../shared/components/mobile-work-actions.js";
import { Button } from "../../../shared/components/ui/button.js";
import { Skeleton } from "../../../shared/components/ui/skeleton.js";
import { StatusBadge } from "../../../shared/components/ui/status-badge.js";
import { Tooltip } from "../../../shared/components/ui/tooltip.js";
import { TrackingBindingDialog } from "./binding-dialog.js";
import { compactViewingProgress } from "./progress-format.js";
import { TrackingRefreshHint } from "./refresh-hint.js";
import type { ViewingState } from "./use-viewing-state.js";
import { ViewingEditor } from "./viewing-editor.js";
import { viewingTone } from "./viewing-tone.js";

export function ViewingSummary({
	state,
	episodeCount,
	airedEpisodeCount,
}: {
	state: ViewingState;
	episodeCount?: number | null;
	airedEpisodeCount?: number | null;
}) {
	const { t } = useTranslation();
	const mobile = useContext(MobileWorkActions);
	const [bindingOpen, setBindingOpen] = useState(false);
	if (!state.visible) return null;
	const snapshot = state.snapshot;
	const targetProvider = snapshot?.provider.key ?? "";
	const standalone = snapshot?.provider.authorization.kind === "none";
	const refresh = viewingRefresh(state, t);
	const providerName = standalone
		? t("trackingAccount.localName")
		: (snapshot?.provider.name ?? t("trackingList.provider"));
	const sourceKey = state.sourceKey;
	const canBind = Boolean(
		sourceKey &&
			snapshot?.accountId &&
			targetProvider &&
			!state.disconnected &&
			snapshot.provider.capabilities.supportsBinding,
	);
	const crossProviderMode =
		state.binding?.mode === "manual" || state.binding?.mode === "automatic"
			? state.binding.mode
			: null;

	if (state.unmapped) {
		return (
			<div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
				<span>
					{canBind
						? t("trackingBinding.unlinked", { provider: providerName })
						: t("metadataSource.unsupported")}
				</span>
				{canBind && sourceKey && (
					<>
						<Button
							size="sm"
							variant="secondary"
							className="h-7 px-2.5 text-xs"
							onClick={() => setBindingOpen(true)}
						>
							<Link2 className="size-3.5" aria-hidden="true" />
							{t("trackingBinding.linkAction")}
						</Button>
						<TrackingBindingDialog
							open={bindingOpen}
							onOpenChange={setBindingOpen}
							sourceKey={sourceKey}
							providerName={providerName}
							targetProvider={targetProvider}
						/>
					</>
				)}
			</div>
		);
	}
	if (state.disconnected)
		return (
			<Link to="/settings?section=account" className="text-sm underline">
				{t("metadataSource.connect")}
			</Link>
		);
	const entry = snapshot?.entry;
	const hasSnapshot = snapshot !== undefined && snapshot.fetchedAt !== null;
	const unavailable = Boolean(!hasSnapshot && (state.error || snapshot?.error));
	const pending = !hasSnapshot && !unavailable && !state.reconnect;
	const episodeOffset = state.binding?.episodeOffset ?? 0;
	const total =
		episodeCount === undefined && episodeOffset === 0
			? entry?.episodeCount
			: episodeCount;
	const offsetSuffix =
		state.binding && state.binding.episodeOffset !== 0
			? state.binding.episodeOffset > 0
				? ` (+${state.binding.episodeOffset})`
				: ` (${state.binding.episodeOffset})`
			: "";
	const summary = entry ? (
		<>
			{mobile ? (
				<span>{t(`trackingList.statuses.${entry.status}`)}</span>
			) : (
				<StatusBadge tone={viewingTone(entry.status)}>
					{t(`trackingList.statuses.${entry.status}`)}
				</StatusBadge>
			)}
			<span className="font-semibold tabular-nums">
				{compactViewingProgress({
					progress: sourceEpisodeProgress(entry.progress, episodeOffset, total),
					aired: airedEpisodeCount,
					total,
				})}
			</span>
		</>
	) : pending ? (
		<span
			role="status"
			aria-label={t("trackingList.notLoaded")}
			className="flex items-center gap-2"
		>
			<Skeleton className="h-5 w-20 rounded-full" />
			<Skeleton className="h-4 w-16" />
		</span>
	) : hasSnapshot && !unavailable && !state.reconnect ? (
		<span className="text-xs text-muted-foreground">
			{t(standalone ? "trackingList.localUntracked" : "trackingList.untracked")}
		</span>
	) : null;
	const inlineEditor =
		mobile && state.mediaId && snapshot?.state === "connected" && hasSnapshot;
	const refreshButton = refresh &&
		(!mobile || inlineEditor || state.error || unavailable) && (
			<Tooltip
				openOnClick
				content={
					<TrackingRefreshHint
						snapshot={snapshot}
						refreshing={state.refreshing}
					/>
				}
			>
				<Button
					size="icon"
					variant="ghost"
					className="size-7 text-muted-foreground"
					aria-label={refresh.label}
					aria-busy={state.refreshing}
					aria-disabled={refresh.disabled}
					onClick={refresh.run}
				>
					<RefreshCw
						className={
							state.refreshing
								? "size-3.5 motion-safe:animate-spin"
								: "size-3.5"
						}
						aria-hidden="true"
					/>
				</Button>
			</Tooltip>
		);
	return (
		<section
			aria-label={t("trackingList.viewingState")}
			className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs"
		>
			<span
				className={mobile ? "sr-only" : "font-medium text-muted-foreground"}
			>
				{providerName}
			</span>
			{inlineEditor && state.mediaId ? (
				<ViewingEditor
					key={snapshot.generation}
					state={state}
					mediaId={state.mediaId}
					trigger={summary}
					refreshButton={refreshButton}
				/>
			) : (
				summary
			)}
			{state.reconnect && (
				<Tooltip content={t("trackingList.reconnect")}>
					<Link
						to="/settings"
						className="inline-flex items-center gap-1 text-sm text-warning underline"
					>
						<Link2 className="size-4" aria-hidden="true" />
						{t("trackingList.reconnectAction")}
					</Link>
				</Tooltip>
			)}
			{unavailable && !state.reconnect && (
				<span role="alert" className="supporting-text">
					{t("trackingList.unavailable")}
				</span>
			)}
			{!inlineEditor && refreshButton}
			{!mobile && state.mediaId && (
				<ViewingEditor
					key={snapshot?.generation}
					state={state}
					mediaId={state.mediaId}
				/>
			)}
			{canBind && sourceKey && crossProviderMode && (
				<>
					<Button
						size="sm"
						variant="ghost"
						className="h-7 px-2 text-xs text-muted-foreground"
						aria-label={t("trackingBinding.manageLabel", {
							provider: providerName,
						})}
						onClick={() => setBindingOpen(true)}
					>
						<Link2 className="size-3.5" aria-hidden="true" />
						{t(
							crossProviderMode === "manual"
								? "trackingBinding.manualBadge"
								: "trackingBinding.autoBadge",
						)}
						{offsetSuffix}
					</Button>
					<TrackingBindingDialog
						open={bindingOpen}
						onOpenChange={setBindingOpen}
						sourceKey={sourceKey}
						providerName={providerName}
						targetProvider={targetProvider}
					/>
				</>
			)}
		</section>
	);
}

function viewingRefresh(state: ViewingState, t: TFunction) {
	const supports =
		state.snapshot?.provider.capabilities.supportsRefresh ?? true;
	if (
		!state.visible ||
		state.unmapped ||
		state.disconnected ||
		(!supports && !state.error)
	)
		return null;
	const loaded = state.snapshot?.fetchedAt != null;
	const disabled = state.refreshing || state.reconnect;
	return {
		label: t(
			state.error && (!supports || !loaded)
				? "actions.retry"
				: "trackingList.refresh",
		),
		disabled,
		run() {
			if (disabled) return;
			console.debug("[tracking] Viewing refresh requested.", {
				retry: !loaded || Boolean(state.error),
			});
			if (!loaded || state.error) state.retry();
			else (state.refresh ?? state.retry)();
		},
	};
}
