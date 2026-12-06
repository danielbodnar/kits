// Tests for mirror --dry-run: lists the files that would be pushed and touches nothing remote.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { generate } from "../src/generate";
import { mirror, planMirror } from "../src/mirror";
import { cleanup, scratch } from "./helpers";

let root: string;

beforeAll(() => {
	root = scratch("generate");
	generate({ root, check: false });
	const alpha = path.join(root, "templates", "alpha-template");
	for (const p of ["node_modules/x.js", ".wrangler/s.json", "dist/a.js", ".dev.vars"]) {
		fs.mkdirSync(path.dirname(path.join(alpha, p)), { recursive: true });
		fs.writeFileSync(path.join(alpha, p), "x\n");
	}
	fs.writeFileSync(path.join(alpha, "bun.lock"), "{}\n");
});
afterAll(() => cleanup(root));

describe("mirror --dry-run", () => {
	test("plans one repository per template", async () => {
		const plans = await planMirror({ root, dryRun: true });
		expect(plans.map((p) => p.repo)).toEqual(["appx-sh/alpha-template", "appx-sh/beta-template"]);
		expect(plans[0]?.message).toMatch(/^Mirror templates\/alpha-template from appx-sh\/kits@/);
	});

	test("lists the files it would push, excluding installs, builds and secrets", async () => {
		const output = await mirror({ root, kits: ["alpha"], dryRun: true });
		expect(output).toContain("appx-sh/alpha-template (dry run, nothing pushed)");
		for (const f of [
			".gitignore",
			"README.md",
			"bun.lock",
			"package.json",
			"src/index.ts",
			"src/theme.css",
			"wrangler.jsonc",
		]) {
			expect(output).toContain(`    - ${f}\n`.trimEnd());
		}
		for (const f of ["node_modules", ".wrangler", "dist/a.js", ".dev.vars"]) expect(output).not.toContain(f);
		expect(fs.existsSync(path.join(root, ".tmp", "mirror"))).toBe(false);
	});

	test("rejects an unknown kit", async () => {
		await expect(planMirror({ root, kits: ["nope"], dryRun: true })).rejects.toThrow("No template at");
	});
});
