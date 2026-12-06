// Tests for lint: the broken fixture is reported, --fix corrects everything fixable,
// comments in wrangler.jsonc survive, and the good fixture passes.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { dateFromWorkerdVersion } from "../src/compatDate";
import { parseJsonc } from "../src/jsonc";
import { lint, lintTemplate } from "../src/lint";
import MarkdownError from "../src/MarkdownError";
import { getAllTemplates } from "../src/util";
import { cleanup, scratch } from "./helpers";

const ctx = { compatibilityDate: "2026-12-03" };
let dir: string;

beforeAll(() => {
	process.env.TARGET_COMPATIBILITY_DATE = ctx.compatibilityDate;
	dir = scratch("lint");
});
afterAll(() => cleanup(dir));

const template = (name: string) => ({ name, path: path.join(dir, name) });
const problems = (name: string, fix = false) =>
	lintTemplate(template(name), fix, ctx).flatMap(({ filePath, problems: found }) =>
		found.map((p) => `${path.basename(filePath)}: ${p}`),
	);

describe("lint", () => {
	test("reports every problem in the broken fixture", () => {
		const found = problems("broken-template");
		for (const expected of [
			'package.json: "name" should end in "-template"',
			'package.json: "private" should be true',
			'package.json: "cloudflare.bindings.API_KEY.description"',
			'wrangler.jsonc: "name" should match package.json name "broken"',
			'wrangler.jsonc: "compatibility_date" should be "2026-12-03"',
			'wrangler.jsonc: "compatibility_flags" should include "nodejs_compat"',
			'wrangler.jsonc: "observability.enabled" should be true',
			'wrangler.jsonc: "observability.logs.invocation_logs" should be true',
			'wrangler.jsonc: "observability.traces.enabled" should be true',
			'wrangler.jsonc: "observability.issues.enabled" should be true',
			'wrangler.jsonc: "logpush" should be true',
			'wrangler.jsonc: "upload_source_maps" should be true',
			'wrangler.jsonc: "placement.mode" should be "smart"',
			'wrangler.jsonc: "cache.enabled" should be true',
			'wrangler.jsonc: "previews.placement.mode" should be "smart"',
			'wrangler.jsonc: "previews.cache.enabled" should be true',
			"bun.lock: Remove package-lock.json",
			"README.md: Deploy to Cloudflare button should point at https://deploy.workers.cloudflare.com/?url=https://github.com/appx-sh/broken-template",
			'.gitignore: Expected ".wrangler/" in .gitignore',
		]) {
			expect(found.some((p) => p.startsWith(expected))).toBe(true);
		}
	});

	test("--fix corrects everything except the missing secret description", () => {
		const remaining = problems("broken-template", true);
		expect(remaining).toEqual([
			'package.json: "cloudflare.bindings.API_KEY.description" must describe the secret named in .dev.vars.example',
		]);

		const t = template("broken-template");
		const text = fs.readFileSync(path.join(t.path, "wrangler.jsonc"), "utf-8");
		expect(text).toContain("// Worker settings");
		expect(text).toContain("// wrong on purpose");
		expect(text).toContain("// previews keep their own bindings");
		const wrangler = parseJsonc(text) as Record<string, unknown>;
		expect(wrangler).toMatchObject({
			name: "broken-template",
			compatibility_date: "2026-12-03",
			compatibility_flags: ["global_fetch_strictly_public", "nodejs_compat"],
			observability: {
				enabled: true,
				logs: { enabled: true, invocation_logs: true },
				traces: { enabled: true },
				issues: { enabled: true },
			},
			logpush: true,
			upload_source_maps: true,
			placement: { mode: "smart" },
			cache: { enabled: true },
			previews: { vars: { MODE: "preview" }, placement: { mode: "smart" }, cache: { enabled: true } },
		});
		expect(fs.existsSync(path.join(t.path, "package-lock.json"))).toBe(false);
		expect(fs.readFileSync(path.join(t.path, "README.md"), "utf-8")).toContain(
			"(https://deploy.workers.cloudflare.com/?url=https://github.com/appx-sh/broken-template)",
		);
		expect(fs.readFileSync(path.join(t.path, ".gitignore"), "utf-8")).toBe("node_modules/\n.wrangler/\n");
	});

	test("the good fixture passes", () => {
		expect(problems("good-template")).toEqual([]);
	});

	test("lint() throws a MarkdownError naming files with problems", async () => {
		const only = scratch();
		fs.cpSync(path.join(dir, "broken-template"), path.join(only, "broken-template"), { recursive: true });
		fs.cpSync(path.join(dir, "good-template"), path.join(only, "good-template"), { recursive: true });
		try {
			await lint({ templateDirectory: only, fix: false });
			throw new Error("expected lint to fail");
		} catch (err) {
			expect(err).toBeInstanceOf(MarkdownError);
			expect((err as MarkdownError).markdown).toContain(path.join(only, "broken-template", "package.json"));
			expect((err as MarkdownError).markdown).not.toContain("good-template");
		} finally {
			cleanup(only);
		}
	});

	test("missing README is created by --fix with markers and button", () => {
		const t = template("good-template");
		fs.rmSync(path.join(t.path, "README.md"));
		expect(problems("good-template")).toHaveLength(1);
		expect(problems("good-template", true)).toEqual([]);
	});
});

describe("templates", () => {
	test("getAllTemplates finds template folders and rejects stray ones", () => {
		expect(getAllTemplates(dir).map((t) => t.name)).toEqual(["broken-template", "good-template"]);
		fs.mkdirSync(path.join(dir, "stray"));
		expect(() => getAllTemplates(dir)).toThrow('"stray" does not end with "-template".');
		fs.rmdirSync(path.join(dir, "stray"));
	});

	test("workerd versions map to compatibility dates", () => {
		expect(dateFromWorkerdVersion("1.20261203.1")).toBe("2026-12-03");
		expect(() => dateFromWorkerdVersion("2.0.0")).toThrow();
	});
});
