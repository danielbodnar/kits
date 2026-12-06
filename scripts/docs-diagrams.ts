// Renders the Lini diagrams in docs/diagrams/ to SVG, or checks that the committed SVGs
// are current.
//
// Purpose
//   Each docs/diagrams/<name>.lini compiles to docs/diagrams/<name>.svg next to it, with
//   `lini --strict --embed-font`. The SVG keeps Lini's light-dark() colours, so it follows
//   the reader's colour scheme, and carries its own font, so text fits its boxes in any
//   browser. The first line of every SVG is a comment holding the SHA-256 of its source.
//
//   --check writes nothing. It fails when an SVG is missing, has no source, or records a
//   different source hash. When lini is installed it also re-renders every diagram and
//   compares the bytes, which catches a stale SVG after a lini upgrade, and runs
//   `lini fmt --check` on each source. CI has no lini, so there the hash comparison is
//   the whole check.
//
// Inputs
//   --check        verify instead of render
//   LINI           path to the lini binary (default: `lini` on PATH, then ~/.cargo/bin/lini)
//
// Side effects
//   Without --check, overwrites docs/diagrams/*.svg.
//
// Run
//   bun run docs:diagrams
//   bun scripts/docs-diagrams.ts --check

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
export const DIAGRAMS_DIR = path.join(ROOT, "docs", "diagrams");
const MARK = "lini-source-sha256:";

export function sourceHash(source: string): string {
	return new Bun.CryptoHasher("sha256").update(source).digest("hex");
}

/** Prepends the source-hash comment to a rendered SVG. */
export function stamp(svg: string, source: string): string {
	return `<!-- ${MARK} ${sourceHash(source)} -->\n${svg}`;
}

/** Reads the source hash recorded in an SVG's first line, or null. */
export function recordedHash(svg: string): string | null {
	const first = svg.slice(0, svg.indexOf("\n"));
	const match = first.match(/^<!-- lini-source-sha256: ([0-9a-f]{64}) -->$/);
	return match?.[1] ?? null;
}

function findLini(): string | null {
	if (process.env.LINI) return process.env.LINI;
	const onPath = Bun.which("lini");
	if (onPath) return onPath;
	const cargo = path.join(os.homedir(), ".cargo", "bin", "lini");
	return fs.existsSync(cargo) ? cargo : null;
}

function render(lini: string, file: string): string {
	const result = Bun.spawnSync([lini, "--strict", "--embed-font", file], { stderr: "pipe" });
	if (result.exitCode !== 0) {
		throw new Error(`lini failed on ${path.relative(ROOT, file)}:\n${result.stderr.toString()}`);
	}
	return result.stdout.toString();
}

function list(ext: string): string[] {
	return fs
		.readdirSync(DIAGRAMS_DIR)
		.filter((f) => f.endsWith(ext))
		.toSorted()
		.map((f) => path.join(DIAGRAMS_DIR, f));
}

/** Returns one message per problem with the committed SVGs. */
export function check(lini: string | null): string[] {
	const problems: string[] = [];
	const sources = list(".lini");
	for (const svgFile of list(".svg")) {
		if (!fs.existsSync(svgFile.replace(/\.svg$/, ".lini"))) {
			problems.push(`${path.relative(ROOT, svgFile)} has no .lini source`);
		}
	}
	for (const file of sources) {
		const rel = path.relative(ROOT, file);
		const svgFile = file.replace(/\.lini$/, ".svg");
		if (!fs.existsSync(svgFile)) {
			problems.push(`${rel} has no rendered SVG`);
			continue;
		}
		const source = fs.readFileSync(file, "utf8");
		const svg = fs.readFileSync(svgFile, "utf8");
		if (recordedHash(svg) !== sourceHash(source)) {
			problems.push(`${path.relative(ROOT, svgFile)} is stale: its source changed`);
		} else if (lini && stamp(render(lini, file), source) !== svg) {
			problems.push(`${path.relative(ROOT, svgFile)} differs from a fresh render`);
		}
		if (lini && Bun.spawnSync([lini, "fmt", "--check", file], { stderr: "pipe" }).exitCode !== 0) {
			problems.push(`${rel} isn't in canonical form: run \`lini fmt ${rel}\``);
		}
	}
	return problems;
}

if (import.meta.main) {
	const lini = findLini();
	if (process.argv.includes("--check")) {
		const problems = check(lini);
		if (!lini) console.log("lini not found: checked source hashes only");
		if (problems.length) {
			for (const p of problems) console.error(p);
			console.error("Run `bun run docs:diagrams` and commit the SVGs.");
			process.exit(1);
		}
		console.log(`${list(".lini").length} diagrams current`);
	} else {
		if (!lini) throw new Error("lini not found: install it with `cargo install lini`, or set LINI");
		for (const file of list(".lini")) {
			const source = fs.readFileSync(file, "utf8");
			fs.writeFileSync(file.replace(/\.lini$/, ".svg"), stamp(render(lini, file), source));
			console.log(`rendered ${path.relative(ROOT, file).replace(/\.lini$/, ".svg")}`);
		}
	}
}
