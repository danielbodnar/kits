// Test helpers: copies a fixture into the repo's .tmp/cli-test/ so tests can change it freely.

import fs from "node:fs";
import path from "node:path";

export const FIXTURES = path.join(import.meta.dir, "fixtures");
const SCRATCH_ROOT = path.resolve(import.meta.dir, "..", "..", ".tmp", "cli-test");

export function scratch(fixture?: string): string {
	const dir = path.join(SCRATCH_ROOT, crypto.randomUUID());
	fs.mkdirSync(dir, { recursive: true });
	if (fixture) fs.cpSync(path.join(FIXTURES, fixture), dir, { recursive: true });
	return dir;
}

export function cleanup(dir: string) {
	fs.rmSync(dir, { recursive: true, force: true });
}

// Every file under dir with its contents, for before/after comparisons.
export function snapshot(dir: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
		if (!entry.isFile()) continue;
		const full = path.join(entry.parentPath, entry.name);
		out[path.relative(dir, full)] = fs.readFileSync(full, "utf-8");
	}
	return out;
}
