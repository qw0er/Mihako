import path from "node:path";
import rootPkg from "../../../../package.json";

export const APP_VERSION = rootPkg.version;
export const REPO_URL = "https://github.com/qw0er/Mihako";
export const RELEASES_URL = `${REPO_URL}/releases/latest`;
export const CHANGELOG_URL = `${REPO_URL}/blob/main/CHANGELOG.md`;
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;

export const INSTALL_COMMAND = [
	"curl -fsSL https://raw.githubusercontent.com/qw0er/Mihako/main/scripts/install.pyz -o /tmp/mihako-install.pyz",
	'python3 /tmp/mihako-install.pyz install --engine docker --deploy-dir "$HOME/mihako"',
].join("\n");

export interface DocNavItem {
	id: string;
	slug: string;
	file: string;
	title: string;
	description: string;
}

export interface DocNavGroup {
	label: string;
	items: DocNavItem[];
}

export const DOCS_NAV_GROUPS: DocNavGroup[] = [
	{
		label: "Getting Started",
		items: [
			{
				id: "readme",
				slug: "",
				file: "README.md",
				title: "Using Mihako",
				description:
					"First-use steps, library actions, airing schedule, playback, and tracking overview.",
			},
			{
				id: "desktop",
				slug: "desktop",
				file: "desktop.md",
				title: "Desktop App",
				description:
					"Install the desktop app, connect to external servers, cache videos offline, and configure tray or startup options.",
			},
			{
				id: "deployment",
				slug: "deployment",
				file: "deployment.md",
				title: "Deployment",
				description:
					"Deploy, maintain, back up, update, or uninstall Mihako with Docker Compose or Podman Quadlet.",
			},
			{
				id: "operations",
				slug: "operations",
				file: "operations.md",
				title: "Configuration & Operations",
				description:
					"Configure environment variables, resource directories, logs, MyAnimeList, and startup options.",
			},
		],
	},
	{
		label: "Automation & Downloads",
		items: [
			{
				id: "watching-automation",
				slug: "watching-automation",
				file: "watching-automation.md",
				title: "Subscriptions & Watching",
				description:
					"Set up manual subscriptions, Watching automation, download verification, and recovery.",
			},
			{
				id: "acquisition-profiles",
				slug: "acquisition-profiles",
				file: "acquisition-profiles.md",
				title: "Acquisition Profiles",
				description:
					"Define release selection rules for resolution, subgroups, and season packs.",
			},
			{
				id: "jackett-setup",
				slug: "jackett-setup",
				file: "jackett-setup.md",
				title: "Jackett Setup",
				description:
					"Connect Jackett and order indexer sites for subscription searches.",
			},
		],
	},
	{
		label: "Playback & Media",
		items: [
			{
				id: "transcode-profiles",
				slug: "transcode-profiles",
				file: "transcode-profiles.md",
				title: "Transcode Profiles",
				description:
					"Customize prepared-copy encoding profiles for browser compatibility.",
			},
			{
				id: "manual-preparation",
				slug: "manual-preparation",
				file: "manual-preparation.md",
				title: "Manual Preparation",
				description:
					"Understand how manual prepared copies interact with automatic playback.",
			},
			{
				id: "external-players",
				slug: "external-players",
				file: "external-players.md",
				title: "External Players",
				description:
					"Launch external players from desktop commands or Web URL templates.",
			},
		],
	},
];

export const DOCS_NAV_ITEMS: DocNavItem[] = DOCS_NAV_GROUPS.flatMap(
	(group) => group.items,
);

export function getDocHref(base: string, slug: string): string {
	return slug ? `${base}docs/${slug}/` : `${base}docs/`;
}

export function getDocItemById(id: string): DocNavItem | undefined {
	const normalized = id.toLowerCase();
	return DOCS_NAV_ITEMS.find((item) => item.id.toLowerCase() === normalized);
}

export function getBilingualPageUrls(
	site: URL | undefined,
	base: string,
	subPath = "",
) {
	const englishRoot = new URL(base, site);
	return {
		en: new URL(subPath, englishRoot).href,
		"zh-CN": new URL(`zh-cn/${subPath}`, englishRoot).href,
	};
}

export function getAbsoluteUrl(
	site: URL | undefined,
	base: string,
	subPath: string,
): string {
	const englishRoot = new URL(base, site);
	return new URL(subPath, englishRoot).href;
}

/**
 * Rewrites relative links inside rendered docs/guide/*.md HTML so the same
 * markdown files work both on GitHub and inside the Astro website under /docs/.
 */
export function rewriteDocHtmlLinks(
	html: string,
	base: string,
	repo = REPO_URL,
): string {
	const normalizedBase = base.endsWith("/") ? base : `${base}/`;
	const normalizedRepo = repo.endsWith("/") ? repo.slice(0, -1) : repo;

	return html.replace(/<a\b[^>]*\bhref="([^"]+)"/g, (match, url: string) => {
		if (
			!url ||
			url.startsWith("#") ||
			url.startsWith("http://") ||
			url.startsWith("https://") ||
			url.startsWith("mailto:")
		) {
			return match;
		}

		const hashIndex = url.indexOf("#");
		const pathname = hashIndex === -1 ? url : url.slice(0, hashIndex);
		const hash = hashIndex === -1 ? "" : url.slice(hashIndex);

		if (!pathname) {
			return match;
		}

		let nextUrl = url;
		if (!pathname.includes("/") && pathname.toLowerCase().endsWith(".md")) {
			const slug = pathname.slice(0, -3);
			nextUrl =
				slug.toLowerCase() === "readme"
					? `${normalizedBase}docs/${hash}`
					: `${normalizedBase}docs/${slug}/${hash}`;
		} else if (pathname.startsWith("../")) {
			const resolved = path.posix.normalize(
				path.posix.join("docs/guide", pathname),
			);
			const isDirectory = pathname.endsWith("/");
			const mode = isDirectory ? "tree" : "blob";
			const suffix = isDirectory && !resolved.endsWith("/") ? "/" : "";
			nextUrl = `${normalizedRepo}/${mode}/main/${resolved}${suffix}${hash}`;
		}

		if (nextUrl === url) {
			return match;
		}
		return match.replace(`href="${url}"`, `href="${nextUrl}"`);
	});
}
