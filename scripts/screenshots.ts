// Screenshots the core template's pages, in light and dark, for the docs.
//
// Purpose
//   Loads each page below from a running `wrangler dev` of core/template in headless
//   Chromium and saves one PNG per page and colour scheme to docs/screenshots/:
//     home              /                                   the seeded home page
//     setup-gate        /_emdash/admin/setup                the SETUP_TOKEN form
//     emdash-setup      /_emdash/admin/setup?setup_token=…  EmDash's setup wizard, past the gate
//   The setup token is read from core/template/.dev.vars and is never printed or saved.
//   Use a fresh local database: once an admin exists, EmDash no longer shows its setup.
//
// Inputs
//   BASE_URL           dev server origin (default: http://127.0.0.1:8791)
//   WIDTH              viewport width (default: 1280); each page sets its own height
//   PLAYWRIGHT_MODULE  playwright's index.js (default: mise's playwright 1.64.1)
//   CHROMIUM_PATH      browser binary (default: Playwright's chromium headless shell 1254)
//
// Side effects
//   Overwrites docs/screenshots/<page>-<light|dark>.png.
//
// Run
//   cd core/template && bun run build
//   bunx wrangler d1 migrations apply DB --local --persist-to ../../.tmp/screenshot-state
//   bunx wrangler dev --port 8791 --ip 127.0.0.1 --persist-to ../../.tmp/screenshot-state
//   bun run docs:screenshots        # from the repository root, in a second shell

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
const OUT = path.join(ROOT, "docs", "screenshots");
const base = process.env.BASE_URL ?? "http://127.0.0.1:8791";
const home = os.homedir();

function setupToken(): string {
	const vars = fs.readFileSync(path.join(ROOT, "core", "template", ".dev.vars"), "utf8");
	const token = vars.match(/^SETUP_TOKEN=(.+)$/m)?.[1]?.trim();
	if (!token) throw new Error("core/template/.dev.vars has no SETUP_TOKEN");
	return token;
}

type Shot = { name: string; path: string; height: number };

const shots: Shot[] = [
	{ name: "home", path: "/", height: 240 },
	{ name: "setup-gate", path: "/_emdash/admin/setup", height: 320 },
	{
		name: "emdash-setup",
		path: `/_emdash/admin/setup?setup_token=${encodeURIComponent(setupToken())}`,
		height: 800,
	},
];

const { chromium } = await import(
	process.env.PLAYWRIGHT_MODULE ??
		`${home}/.local/share/mise/installs/playwright/1.64.1/node_modules/playwright/index.js`
);
const browser = await chromium.launch({
	executablePath:
		process.env.CHROMIUM_PATH ??
		`${home}/.cache/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-linux64/chrome-headless-shell`,
});
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
for (const colorScheme of ["light", "dark"] as const) {
	for (const shot of shots) {
		const context = await browser.newContext({
			colorScheme,
			viewport: { width: Number(process.env.WIDTH ?? 1280), height: shot.height },
		});
		const page = await context.newPage();
		const res = await page.goto(new URL(shot.path, base).href, { waitUntil: "networkidle", timeout: 60000 });
		const status = res?.status() ?? 0;
		const file = path.join(OUT, `${shot.name}-${colorScheme}.png`);
		await page.screenshot({ path: file });
		// The gate answers 401 by design; anything 5xx means the dev server is broken.
		if (status >= 500 || status === 0) failed++;
		console.log(`${status} ${shot.name} ${colorScheme} -> ${path.relative(ROOT, file)}`);
		await context.close();
	}
}

await browser.close();
process.exit(failed ? 1 : 0);
