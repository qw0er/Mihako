import type { DiscoveryCapabilities } from "@mihako/contracts/schemas/discovery";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { PageHeader } from "../../../shared/components/page-header.js";
import { Button } from "../../../shared/components/ui/button.js";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "../../../shared/components/ui/dialog.js";
import { Input } from "../../../shared/components/ui/input.js";
import { SearchInputGroup } from "../../../shared/components/ui/input-group.js";
import {
	NativeSelect,
	NativeSelectOption,
} from "../../../shared/components/ui/native-select.js";
import { useMediaQuery } from "../../../shared/hooks/use-media-query.js";

type Provider = DiscoveryCapabilities["providers"][number];
export function DiscoveryControls({
	provider,
	capabilities,
	filters,
	preset,
}: {
	provider: Provider;
	capabilities: DiscoveryCapabilities;
	filters: URLSearchParams;
	preset: string;
}) {
	const { t } = useTranslation();
	const [, setParams] = useSearchParams();
	const [expanded, setExpanded] = useState(false);
	const [search, setSearch] = useState(filters.get("q") ?? "");
	const [selected, setSelected] = useState(provider);
	const label = (key: string) => t(`discover.${key}`, { defaultValue: key });
	const presets = [
		"current",
		"next",
		...provider.sorts.filter((v) => v !== "default"),
		"default",
	];
	const options = (
		values: string[],
		translate: (key: string) => string = label,
	) =>
		values.map((value) => (
			<NativeSelectOption key={value} value={value}>
				{translate(value)}
			</NativeSelectOption>
		));
	const field = (
		name: string,
		values: string[],
		display?: (key: string) => string,
	) => (
		<label htmlFor={`discover-${name}`} className="space-y-1 text-sm">
			{label(name)}
			<NativeSelect
				id={`discover-${name}`}
				name={name}
				defaultValue={filters.get(name) ?? ""}
			>
				{name !== "sort" && (
					<NativeSelectOption value="">{label("any")}</NativeSelectOption>
				)}
				{options(values, display)}
			</NativeSelect>
		</label>
	);
	function apply(params: URLSearchParams) {
		setParams(params);
		setExpanded(false);
	}
	const compact = useMediaQuery("(width < 480px)");
	const selector = (
		<div className="shrink-0">
			<NativeSelect
				aria-label={label("preset")}
				value={preset}
				onChange={(event) =>
					apply(
						new URLSearchParams({
							source: provider.source,
							preset: event.target.value,
						}),
					)
				}
			>
				{options(presets)}
				{preset === "custom" && (
					<NativeSelectOption value="custom" disabled>
						{label("custom")}
					</NativeSelectOption>
				)}
			</NativeSelect>
		</div>
	);
	return (
		<>
			<PageHeader
				title={t("discover.title")}
				description={provider.name}
				actions={compact ? selector : undefined}
			/>
			<div className="library-controls">
				<div className="library-toolbar">
					<form
						className="min-w-0 max-w-md flex-1"
						onSubmit={(event) => {
							event.preventDefault();
							const q = search.trim();
							const next = new URLSearchParams({
								source: provider.source,
								preset: "custom",
								sort: "default",
							});
							if (preset === "custom")
								filters.forEach((value, key) => {
									next.set(key, value);
								});
							if (q) next.set("q", q);
							else next.delete("q");
							apply(next);
						}}
					>
						<SearchInputGroup
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							maxLength={150}
							aria-label={t("anime.search")}
							placeholder={t("anime.search")}
							className="rounded-full pr-1 md:h-10"
							action={
								<Button
									type="submit"
									variant="ghost"
									className="size-8 shrink-0 rounded-full p-0"
									aria-label={label("search")}
								>
									<ArrowRight aria-hidden="true" />
								</Button>
							}
						/>
					</form>
					{!compact && selector}
					<Button
						variant="outline"
						size="sm"
						className="library-toolbar-action ml-auto shrink-0"
						aria-label={label("filter")}
						aria-expanded={expanded}
						onClick={() => {
							setSelected(provider);
							setExpanded(true);
						}}
					>
						<SlidersHorizontal aria-hidden="true" />
						<span className="library-toolbar-label">{label("filter")}</span>
					</Button>
				</div>
				<Dialog open={expanded} onOpenChange={setExpanded}>
					<DialogContent className="sm:max-w-md">
						<DialogHeader className="text-left">
							<DialogTitle>{label("filter")}</DialogTitle>
						</DialogHeader>
						<form
							className="grid grid-cols-2 gap-3"
							onSubmit={(event) => {
								event.preventDefault();
								const params = new URLSearchParams({
									source: selected.source,
									preset: "custom",
								});
								for (const [key, value] of new FormData(event.currentTarget))
									if (typeof value === "string" && value.trim())
										params.set(key, value.trim());
								if (search.trim()) params.set("q", search.trim());
								if (params.has("season") && !params.has("year"))
									params.set("year", String(new Date().getFullYear()));
								apply(params);
							}}
						>
							<label htmlFor="discover-source" className="space-y-1 text-sm">
								{label("source")}
								<NativeSelect
									id="discover-source"
									value={selected.source}
									onChange={(event) =>
										setSelected(
											capabilities.providers.find(
												(p) => p.source === event.target.value,
											) ?? provider,
										)
									}
								>
									{capabilities.providers.map((p) => (
										<NativeSelectOption key={p.source} value={p.source}>
											{p.name}
										</NativeSelectOption>
									))}
								</NativeSelect>
							</label>
							<label htmlFor="discover-year" className="space-y-1 text-sm">
								{label("year")}
								<Input
									id="discover-year"
									type="number"
									name="year"
									min={1900}
									max={2100}
									defaultValue={filters.get("year") ?? ""}
									placeholder={label("any")}
								/>
							</label>
							{field("season", ["winter", "spring", "summer", "fall"])}
							<div key={selected.source} className="contents">
								{field("sort", selected.sorts, (value) =>
									value === "default" ? t("discover.normal") : label(value),
								)}
								{selected.formats.length > 0 &&
									field("format", selected.formats, (value) =>
										value.toUpperCase(),
									)}
								{field("genre", selected.genres, (value) => value)}
							</div>
							<div className="col-span-full flex justify-end gap-2">
								<Button
									type="button"
									variant="ghost"
									onClick={() =>
										apply(
											new URLSearchParams({
												source: selected.source,
												preset: "default",
											}),
										)
									}
								>
									{label("reset")}
								</Button>
								<Button type="submit">{label("apply")}</Button>
							</div>
						</form>
					</DialogContent>
				</Dialog>
			</div>
		</>
	);
}
