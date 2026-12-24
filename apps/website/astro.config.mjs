import { defineConfig } from "astro/config";

export default defineConfig({
	site: "https://qw0er.github.io",
	base: "/Mihako/",
	trailingSlash: "always",
	markdown: {
		shikiConfig: {
			themes: {
				light: "github-light",
				dark: "github-dark",
			},
			defaultColor: false,
		},
	},
});
