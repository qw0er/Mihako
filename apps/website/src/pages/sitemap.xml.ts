import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import { getAbsoluteUrl, getBilingualPageUrls } from "../data/site";

export const GET: APIRoute = async ({ site }) => {
	const base = import.meta.env.BASE_URL;
	const homeUrls = getBilingualPageUrls(site, base);
	const downloadUrls = getBilingualPageUrls(site, base, "download/");
	const guideEntries = await getCollection("guide");
	const docUrls = guideEntries.map((entry) =>
		entry.id.toLowerCase() === "readme"
			? getAbsoluteUrl(site, base, "docs/")
			: getAbsoluteUrl(site, base, `docs/${entry.id}/`),
	);

	const allUrls = [
		...Object.values(homeUrls),
		...Object.values(downloadUrls),
		...docUrls,
	];
	const entries = allUrls.map((url) => `  <url><loc>${url}</loc></url>`);
	const sitemap = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...entries,
		"</urlset>",
		"",
	].join("\n");
	return new Response(sitemap, {
		headers: { "Content-Type": "application/xml; charset=utf-8" },
	});
};
