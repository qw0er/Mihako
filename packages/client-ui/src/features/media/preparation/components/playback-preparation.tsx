import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { PreparationTaskResponse } from "../../../../shared/api/contracts.js";
import { formatFileSize } from "../../../resources/public.js";
import type { PreparationSource } from "../audio-tracks.js";
import { usePreparationContext } from "../context.js";
import { useFilePreparations } from "../use-preparations.js";
import { PreparationButton } from "./preparation-button.js";

function isActiveTask(task: PreparationTaskResponse): boolean {
	return (
		task.status === "queued" ||
		task.status === "processing" ||
		task.status === "cancelling"
	);
}

export function PlaybackPreparationGuidance({
	fileId,
	source,
	fileSizeBytes,
	onOpenOptions,
}: {
	fileId: string;
	source: PreparationSource | null;
	fileSizeBytes?: number | null;
	onOpenOptions?(): void;
}) {
	const { t, i18n } = useTranslation();
	const prepared = useFilePreparations(fileId);
	const preparation = usePreparationContext();
	const sourceVersion = source?.sourceVersion;
	const profile = preparation.catalog?.selectionAvailable
		? preparation.catalog.selectedProfileId
		: null;
	const forSource = prepared.tasks.filter(
		(candidate) =>
			candidate.fileId === fileId &&
			(!sourceVersion || candidate.sourceVersion === sourceVersion),
	);
	const scoped = profile
		? forSource.filter((candidate) => candidate.profileId === profile)
		: forSource;
	const pool = scoped.length > 0 ? scoped : forSource;
	const task =
		pool.find(isActiveTask) ??
		pool.find((candidate) => candidate.status === "ready") ??
		pool.find(
			(candidate) =>
				candidate.status === "failed" || candidate.status === "cancelled",
		) ??
		null;

	let message: string;
	if (task && isActiveTask(task)) {
		const statusLabel = t(`preparation.status.${task.status}`);
		message =
			task.status !== "cancelling" && task.progress?.percent != null
				? t("preparation.runningProgress", {
						status: statusLabel,
						percent: Math.floor(task.progress.percent),
					})
				: t("preparation.runningBackground", { status: statusLabel });
	} else if (task?.status === "failed") {
		message = task.failureReason
			? t(`preparation.failure.${task.failureReason}`)
			: t("preparation.status.failed");
	} else if (task?.status === "ready") {
		const sizeBytes = task.sizeBytes;
		const formattedSize =
			sizeBytes !== null ? formatFileSize(sizeBytes, i18n.language) : null;
		message = formattedSize
			? t("preparation.readyHintWithSize", { size: formattedSize })
			: t("preparation.readyHint");
		if (!onOpenOptions) {
			message =
				sizeBytes !== null
					? t("preparation.size", {
							size: (sizeBytes / 1024 / 1024).toFixed(1),
						})
					: t("preparation.status.ready");
		}
	} else {
		message =
			fileSizeBytes && fileSizeBytes > 0
				? t("preparation.recoveryHintWithSize", {
						size: formatFileSize(fileSizeBytes, i18n.language),
					})
				: t("preparation.recoveryHint");
	}

	return (
		<div className="space-y-1 text-xs text-muted-foreground">
			<p role="status">{message}</p>
			<p>
				<Link
					to="/prepared-media"
					className="underline underline-offset-4 hover:text-foreground"
				>
					{t("preparation.manageCopies")}
				</Link>
			</p>
		</div>
	);
}
export function PlaybackPreparation({
	fileId,
	source,
	showLabel,
	onRecheck,
	onAssetsChanged,
}: {
	fileId: string;
	source: PreparationSource | null;
	showLabel: boolean;
	onRecheck(): void;
	onAssetsChanged(): void;
}) {
	const prepared = useFilePreparations(fileId);
	const previous = useRef<Map<string, string> | null>(null);
	useEffect(() => {
		const before = previous.current;
		previous.current = new Map(
			prepared.tasks.map((task) => [task.id, task.status]),
		);
		if (
			before &&
			prepared.tasks.some(
				(task) => task.status === "ready" && before.get(task.id) !== "ready",
			)
		)
			onAssetsChanged();
	}, [prepared.tasks, onAssetsChanged]);
	return (
		<PreparationButton
			fileId={fileId}
			source={source}
			tasks={prepared.tasks}
			showLabel={showLabel}
			onRecheck={onRecheck}
			onPrepared={onAssetsChanged}
		/>
	);
}
