import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	integrations: [
		// EmDash's admin is a React app; React stays out of the site's own pages.
		react(),
		emdash({ database: d1({ binding: "DB" }), storage: r2({ binding: "MEDIA" }) }),
	],
	devToolbar: { enabled: false },
});
