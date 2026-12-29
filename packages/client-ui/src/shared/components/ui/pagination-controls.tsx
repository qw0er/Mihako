import { type FormEvent, useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./button.js";
import { Input } from "./input.js";
import { Pagination, PaginationContent, PaginationItem } from "./pagination.js";

export function calculateTotalPages(
	total: number | undefined,
	perPage: number,
): number | undefined {
	if (
		total === undefined ||
		!Number.isFinite(total) ||
		total < 0 ||
		!Number.isFinite(perPage) ||
		perPage < 1
	) {
		return undefined;
	}
	return Math.max(1, Math.ceil(total / perPage));
}

export function PaginationControls({
	page,
	totalPages,
	maxKnownPage,
	fetching,
	hasNextPage,
	onPage,
	label,
}: {
	page: number;
	totalPages?: number | undefined;
	maxKnownPage?: number | undefined;
	fetching: boolean;
	hasNextPage: boolean;
	onPage(page: number): void;
	label: string;
}) {
	const { t } = useTranslation();
	const jumpInputId = useId();
	const knownTotalPages =
		totalPages !== undefined && Number.isFinite(totalPages) && totalPages >= 1
			? Math.floor(totalPages)
			: undefined;
	const knownMaxPage =
		knownTotalPages === undefined &&
		maxKnownPage !== undefined &&
		Number.isFinite(maxKnownPage) &&
		maxKnownPage >= 1
			? Math.floor(maxKnownPage)
			: undefined;
	const jumpMaxPage = knownTotalPages ?? knownMaxPage;
	const canJump = jumpMaxPage !== undefined && (jumpMaxPage > 1 || page > 1);
	const hasUnknownUpperBound =
		knownTotalPages === undefined &&
		knownMaxPage !== undefined &&
		(hasNextPage || page < knownMaxPage);
	const [draft, setDraft] = useState(String(page));
	const isModified = canJump && draft.trim() !== String(page);

	useEffect(() => {
		setDraft(String(page));
	}, [page]);

	function handleJumpSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (fetching || jumpMaxPage === undefined) return;
		const trimmed = draft.trim();
		if (!/^-?\d+$/.test(trimmed)) {
			setDraft(String(page));
			return;
		}
		const target = Math.min(jumpMaxPage, Math.max(1, Number(trimmed)));
		setDraft(String(target));
		if (target !== page) {
			console.debug("[Pagination] Jumping to page.", {
				from: page,
				to: target,
				maxPage: jumpMaxPage,
				totalKnown: knownTotalPages !== undefined,
			});
			onPage(target);
		}
	}

	return (
		<Pagination aria-label={label}>
			<span className="sr-only" aria-live="polite">
				{knownTotalPages !== undefined
					? t("pagination.pageOf", { page, totalPages: knownTotalPages })
					: t("pagination.page", { page })}
			</span>
			<form noValidate onSubmit={handleJumpSubmit}>
				<PaginationContent className="flex-wrap justify-center gap-2">
					<PaginationItem>
						<Button
							type="button"
							variant="outline"
							disabled={page <= 1 || fetching}
							onClick={() => onPage(page - 1)}
						>
							{t("pagination.previous")}
						</Button>
					</PaginationItem>
					<PaginationItem className="flex items-center gap-1.5">
						{canJump ? (
							<>
								<Input
									id={jumpInputId}
									type="text"
									inputMode="numeric"
									className="w-14 px-2 text-center tabular-nums"
									aria-label={t("pagination.jumpLabel")}
									value={draft}
									disabled={fetching}
									onChange={(event) => setDraft(event.target.value)}
									onKeyDown={(event) => {
										if (event.key === "Escape") {
											setDraft(String(page));
										}
									}}
								/>
								<span
									aria-hidden="true"
									className="text-sm text-muted-foreground tabular-nums"
								>
									/ {jumpMaxPage}
									{hasUnknownUpperBound ? "+" : ""}
								</span>
							</>
						) : (
							<span aria-hidden="true" className="px-1 text-sm tabular-nums">
								{knownTotalPages !== undefined
									? `${page} / ${knownTotalPages}`
									: page}
							</span>
						)}
					</PaginationItem>
					<PaginationItem>
						{isModified ? (
							<Button
								type="submit"
								variant="outline"
								className="min-w-18"
								disabled={fetching}
							>
								{t("pagination.jumpAction")}
							</Button>
						) : (
							<Button
								type="button"
								variant="outline"
								className="min-w-18"
								disabled={!hasNextPage || fetching}
								onClick={() => onPage(page + 1)}
							>
								{t("pagination.next")}
							</Button>
						)}
					</PaginationItem>
				</PaginationContent>
			</form>
		</Pagination>
	);
}
