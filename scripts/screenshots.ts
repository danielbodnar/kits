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
//   Overwrites docs/screenshots/<page>-<light|dark>.png, only when the page answers its
//   expected status (200, or 401 for the gate). Exits 1 if any page answers otherwise.
//
// Run
//   cd core/template && bun run build
//   bunx wrangler d1 migrations apply DB --local --persist-to ../../.tmp/screenshot-state
//   bunx wrangler dev --port 8791 --ip 127.0.0.1 --persist-to ../../.tmp/screenshot-state
//   bun run docs:screenshots        # from the repository root, in a second shell

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";

const ROOT = path.resolve(import.meta.dir, "..");
const OUT = path.join(ROOT, "docs", "screenshots");
const base = process.env.BASE_URL ?? "http://127.0.0.1:8791";
const home = os.homedir();

// Parsed with dotenv rules (quotes, comments), the same way Wrangler reads .dev.vars.
function setupToken(): string {
	const vars = parseEnv(fs.readFileSync(path.join(ROOT, "core", "template", ".dev.vars"), "utf8"));
	const token = vars.SETUP_TOKEN?.trim();
	if (!token) throw new Error("core/template/.dev.vars has no SETUP_TOKEN");
	return token;
}

// `status` is what the page must answer before its PNG is written: the gate's form is a 401.
type Shot = { name: string; path: string; height: number; status: number };

const shots: Shot[] = [
	{ name: "home", path: "/", height: 240, status: 200 },
	{ name: "setup-gate", path: "/_emdash/admin/setup", height: 320, status: 401 },
	{
		name: "emdash-setup",
		path: `/_emdash/admin/setup?setup_token=${encodeURIComponent(setupToken())}`,
		height: 800,
		status: 200,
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
		let status = 0;
		try {
			const res = await page.goto(new URL(shot.path, base).href, {
				waitUntil: "networkidle",
				timeout: 60000,
			});
			status = res?.status() ?? 0;
		} catch {
			// Playwright's error carries the URL, which holds the setup token. Report the page name only.
			await context.close();
			await browser.close();
			throw new Error(`could not load ${shot.name} (${colorScheme}) from ${base}`);
		}
		const file = path.join(OUT, `${shot.name}-${colorScheme}.png`);
		if (status === shot.status) {
			await page.screenshot({ path: file });
			console.log(`${status} ${shot.name} ${colorScheme} -> ${path.relative(ROOT, file)}`);
		} else {
			failed++;
			console.error(`${status} ${shot.name} ${colorScheme}: expected ${shot.status}, kept the old PNG`);
		}
		await context.close();
	}
}

await browser.close();
process.exit(failed ? 1 : 0);
