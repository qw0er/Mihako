export function getHomepageUrls(site: URL | undefined, base: string) {
	const english = new URL(base, site);
	return {
		en: english.href,
		"zh-CN": new URL("zh-cn/", english).href,
	};
}
