// Tests for the command dispatcher: help output and exit codes, run as a real process.

import { describe, expect, test } from "bun:test";
import path from "node:path";
import { FIXTURES } from "./helpers";

const entry = path.join(import.meta.dir, "..", "src", "index.ts");

async function run(args: string[], env: Record<string, string> = {}) {
	const proc = Bun.spawn(["bun", entry, ...args], {
		stdout: "pipe",
		stderr: "pipe",
		env: { ...process.env, ...env },
	});
	const [stdout, stderr, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	return { stdout, stderr, code };
}

const COMMANDS = [
	"lint",
	"validate-d2c-buttons",
	"validate-live-demo-links",
	"preview",
	"deploy-live-demos",
	"generate",
	"mirror",
	"builds",
];

describe("cli", () => {
	test("--help lists every command", async () => {
		const { stdout, code } = await run(["--help"]);
		expect(code).toBe(0);
		for (const c of COMMANDS) expect(stdout).toContain(`  ${c} `);
	});

	test("each command has its own help", async () => {
		for (const c of COMMANDS) {
			const { stdout, code } = await run([c, "--help"]);
			expect(code).toBe(0);
			expect(stdout).toStartWith(`Usage: templates ${c}`);
		}
		expect((await run(["help", "generate"])).stdout).toContain("--check");
	});

	test("unknown commands and flags fail", async () => {
		expect((await run(["upload"])).code).toBe(1);
		const bad = await run(["lint", "--nope"]);
		expect(bad.code).toBe(2);
		expect(bad.stderr).toContain("Usage: templates lint");
	});

	test("lint exits 0 on a good template and 1 on a broken one", async () => {
		const env = { TARGET_COMPATIBILITY_DATE: "2026-12-03" };
		expect((await run(["lint", path.join(FIXTURES, "lint", "good-template")], env)).code).toBe(0);
		const broken = await run(["lint", path.join(FIXTURES, "lint", "broken-template")], env);
		expect(broken.code).toBe(1);
		expect(broken.stderr).toContain("Linting failed");
	});

	test("validate-d2c-buttons names the README with a wrong button", async () => {
		const res = await run(["validate-d2c-buttons", path.join(FIXTURES, "lint")]);
		expect(res.code).toBe(1);
		expect(res.stderr).toContain(path.join("broken-template", "README.md"));
		expect(res.stderr).toContain("appx-sh/other-template");
	});
});
