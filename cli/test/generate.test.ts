// Tests for generate: layout contract, manifest merge, idempotence, --check, and
// protected paths left alone.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { generate, generateSummary } from "../src/generate";
import MarkdownError from "../src/MarkdownError";
import { cleanup, scratch, snapshot } from "./helpers";

let root: string;
const out = (kit: string, file = "") => path.join(root, "templates", `${kit}-template`, file);
const json = (file: string) => JSON.parse(fs.readFileSync(file, "utf-8"));

beforeAll(() => {
	root = scratch("generate");
});
afterAll(() => cleanup(root));

describe("generate", () => {
	test("writes every kit from core and the kit layer", () => {
		const results = generate({ root, check: false });
		expect(results.map((r) => r.kit)).toEqual(["alpha", "beta"]);
		expect(Object.keys(snapshot(out("alpha"))).toSorted()).toEqual(
			[
				".gitignore",
				"README.md",
				"package.json",
				"src/index.ts",
				"src/theme.css",
				"wrangler.jsonc",
			].toSorted(),
		);
		expect(fs.readFileSync(out("alpha", "README.md"), "utf-8")).toBe("# Alpha\n");
		expect(fs.readFileSync(out("alpha", "src/index.ts"), "utf-8")).toBe('export const core = "core";\n');
	});

	test("merges package.json with the kit winning and dependencies unioned", () => {
		const pkg = json(out("alpha", "package.json"));
		expect(Object.keys(pkg).slice(0, 3)).toEqual(["name", "description", "private"]);
		expect(pkg).toMatchObject({
			name: "alpha-template",
			description: "Alpha kit.",
			private: true,
			type: "module",
			dependencies: { "@oat/ui": "1.0.0", astro: "7.4.15", hono: "4.13.23" },
			devDependencies: { wrangler: "4.124.0" },
			cloudflare: { label: "Alpha" },
		});
		expect(Object.keys(pkg.dependencies)).toEqual(["@oat/ui", "astro", "hono"]);
	});

	test("merges wrangler.jsonc and names the Worker after the template", () => {
		const wrangler = json(out("alpha", "wrangler.jsonc"));
		expect(wrangler).toMatchObject({
			name: "alpha-template",
			compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
			observability: {
				enabled: true,
				logs: { enabled: true, invocation_logs: true },
				traces: { enabled: true },
			},
			placement: { mode: "smart" },
		});
		expect(json(out("beta", "wrangler.jsonc")).name).toBe("beta-template");
	});

	test("running twice changes nothing", () => {
		const before = snapshot(path.join(root, "templates"));
		const second = generate({ root, check: false });
		expect(second.every((r) => r.writes.length === 0 && r.deletes.length === 0)).toBe(true);
		expect(snapshot(path.join(root, "templates"))).toEqual(before);
		expect(() => generateSummary(generate({ root, check: true }), root, true)).not.toThrow();
	});

	test("--check names stale and extra files and writes nothing", () => {
		fs.writeFileSync(
			path.join(root, "core", "template", "src", "index.ts"),
			'export const core = "changed";\n',
		);
		fs.writeFileSync(out("beta", "leftover.txt"), "old\n");
		const before = snapshot(path.join(root, "templates"));
		const results = generate({ root, check: true });
		expect(snapshot(path.join(root, "templates"))).toEqual(before);
		let markdown = "";
		try {
			generateSummary(results, root, true);
		} catch (err) {
			expect(err).toBeInstanceOf(MarkdownError);
			markdown = (err as MarkdownError).markdown;
		}
		expect(markdown).toContain("stale: templates/alpha-template/src/index.ts");
		expect(markdown).toContain("stale: templates/beta-template/src/index.ts");
		expect(markdown).toContain("extra: templates/beta-template/leftover.txt");
	});

	test("regenerating removes extra files but keeps protected paths", () => {
		for (const p of [
			"node_modules/x/index.js",
			"dist/out.js",
			".wrangler/state.json",
			"bun.lock",
			".dev.vars",
		]) {
			fs.mkdirSync(path.dirname(out("beta", p)), { recursive: true });
			fs.writeFileSync(out("beta", p), "keep\n");
		}
		generate({ root, kits: ["beta"], check: false });
		expect(fs.existsSync(out("beta", "leftover.txt"))).toBe(false);
		for (const p of [
			"node_modules/x/index.js",
			"dist/out.js",
			".wrangler/state.json",
			"bun.lock",
			".dev.vars",
		]) {
			expect(fs.readFileSync(out("beta", p), "utf-8")).toBe("keep\n");
		}
		expect(fs.readFileSync(out("beta", "src/index.ts"), "utf-8")).toBe('export const core = "changed";\n');
	});

	test("rejects a kit.json whose name doesn't match its folder", () => {
		const kitJson = path.join(root, "kits", "beta", "kit.json");
		const original = fs.readFileSync(kitJson, "utf-8");
		fs.writeFileSync(kitJson, original.replace('"beta"', '"gamma"'));
		expect(() => generate({ root, kits: ["beta"], check: true })).toThrow('expected "beta"');
		fs.writeFileSync(kitJson, original);
	});
});
