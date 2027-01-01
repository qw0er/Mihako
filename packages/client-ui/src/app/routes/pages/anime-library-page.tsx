import { FolderPlus, Library, ScanLine } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useFetcher } from "react-router";
import { AnimeLibrary } from "../../../features/anime/ui.js";
import { resourceContext } from "../../../features/resources/public.js";
import { getClientRuntime } from "../../../shared/api/connection.js";
import { EmptyState } from "../../../shared/components/empty-state.js";
import { LoadFailure } from "../../../shared/components/load-failure.js";
import { Button, buttonStyles } from "../../../shared/components/ui/button.js";
import {
	directoryIssues,
	scanDetails,
} from "../../../shared/lib/scan-diagnostics.js";
import { useAppRuntime } from "../../runtime/context.js";

export function AnimeLibraryPage() {
	const { settings, library } = useAppRuntime();
	const { ready } = resourceContext(settings, library);
	return <AnimeLibrary ready={ready} emptyState={<EmptyLibrary />} />;
}

function EmptyLibrary() {
	const { t } = useTranslation();
	const {
		settings,
		library,
		libraryError,
		reload,
		scanning,
		scanPending,
		startScan,
	} = useAppRuntime();
	const directories = (
		<Link className={buttonStyles()} to="/settings?section=library">
			{t("settingsPage.resourceDirectory")}
		</Link>
	);
	const files = (
		<Link className={buttonStyles("outline")} to="/directories/root">
			{t("app.files")}
		</Link>
	);
	if ((!settings || !library) && libraryError)
		return <LoadFailure message={t(libraryError)} retry={reload} />;
	if (!settings) return null;
	if (scanning || scanPending)
		return (
			<EmptyState
				icon={<ScanLine size={24} />}
				title={t("anime.scanning")}
				description={
					library?.scan?.status === "running" ? scanDetails(library.scan) : ""
				}
				actions={files}
			/>
		);
	const discoverAndDownload = (
		<>
			<Link className={buttonStyles("outline")} to="/discover">
				{t("discover.title")}
			</Link>
			<Link
				className={buttonStyles("outline")}
				to="/settings?section=downloads"
			>
				{t("anime.setupDownloads")}
			</Link>
		</>
	);
	if (!settings.resourceRoots.length) {
		const {
			platform: { chooseDirectory },
			serverConnectionPath,
		} = getClientRuntime();
		return (
			<EmptyState
				icon={<FolderPlus size={24} />}
				title={t("anime.setup")}
				description={t(
					chooseDirectory ? "anime.localSetup" : "anime.serverSetup",
				)}
				actions={
					<>
						{chooseDirectory ? (
							<AddFolder chooseDirectory={chooseDirectory} />
						) : (
							directories
						)}
						{discoverAndDownload}
						{chooseDirectory && serverConnectionPath && (
							<div className="basis-full text-center">
								<Link
									className={buttonStyles("ghost", undefined, "sm")}
									to={serverConnectionPath}
									state={{ canGoBack: true }}
								>
									{t("anime.connectServer")}
								</Link>
							</div>
						)}
					</>
				}
			/>
		);
	}
	if (!library)
		return (
			<EmptyState
				icon={<Library size={24} />}
				title={t("anime.loading")}
				actions={files}
			/>
		);
	const paths = settings.resourceRoots.join(" · ");
	const issues = directoryIssues(library);
	const scan = library.scan;
	const failed = scan?.status === "failed";
	if (
		!library.ready ||
		issues.length > 0 ||
		failed ||
		(library.scan?.status === "completed" &&
			!library.scan.matchedCount &&
			!library.stale)
	) {
		return (
			<EmptyState
				icon={<FolderPlus size={24} />}
				title={t(
					!library.ready || issues.length
						? "anime.checkFolders"
						: failed
							? "errors.api.SCAN_FAILED"
							: "scan.diagnosis.noVideos",
				)}
				description={[
					...issues,
					paths,
					scan && !library.stale && scanDetails(scan),
					library.stale && t("scan.stale"),
				]
					.filter(Boolean)
					.join(" · ")}
				actions={
					<>
						{directories}
						{issues.length > 0 || !library.ready ? (
							<Button variant="outline" onClick={reload}>
								{t("scan.diagnosis.retry")}
							</Button>
						) : (
							<Button variant="outline" onClick={startScan}>
								{t("scan.start")}
							</Button>
						)}
						{files}
						{library.ready && !issues.length && !failed && discoverAndDownload}
					</>
				}
			/>
		);
	}
	if (!library.revision && !library.scan?.matchedCount)
		return (
			<EmptyState
				icon={<ScanLine size={24} />}
				title={t("anime.scanFirst")}
				description={paths}
				actions={<Button onClick={startScan}>{t("scan.start")}</Button>}
			/>
		);
	return (
		<EmptyState
			icon={<Library size={24} />}
			title={t("anime.empty")}
			actions={
				<>
					{files}
					<Link className={buttonStyles()} to="/review">
						{t("review.title")}
					</Link>
				</>
			}
		/>
	);
}

function AddFolder({
	chooseDirectory,
}: {
	chooseDirectory: () => Promise<string | null>;
}) {
	const { t } = useTranslation();
	const fetcher = useFetcher<{ error: string | null }>();
	const [choosing, setChoosing] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const busy = choosing || fetcher.state !== "idle";
	async function add() {
		if (busy) return;
		setChoosing(true);
		setError(null);
		try {
			const path = await chooseDirectory();
			if (!path) return;
			if (/[\r\n]/.test(path) || path.trim() !== path) {
				setError("errors.resourcePathsInvalid");
				return;
			}
			console.debug("[AnimeLibrary] Saving first media folder.");
			await fetcher.submit(
				{ resourceRoots: path },
				{ method: "post", action: "/settings" },
			);
		} catch {
			console.warn("[AnimeLibrary] Failed to add media folder.");
			setError("settingsPage.choosePathFailed");
		} finally {
			setChoosing(false);
		}
	}
	const message = error ?? fetcher.data?.error;
	return (
		<>
			<Button disabled={busy} aria-busy={busy} onClick={() => void add()}>
				<FolderPlus size={16} />
				{t("anime.addFolder")}
			</Button>
			{!busy && message && (
				<p role="alert" className="field-error">
					{t(message)}
				</p>
			)}
		</>
	);
}
