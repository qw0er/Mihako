import type { APIRoute } from "astro";
import { getHomepageUrls } from "../homepage-urls";

export const GET: APIRoute = ({ site }) => {
	const urls = getHomepageUrls(site, import.meta.env.BASE_URL);
	const entries = Object.values(urls).map(
		(url) => `  <url><loc>${url}</loc></url>`,
	);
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
