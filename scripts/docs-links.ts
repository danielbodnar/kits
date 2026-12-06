// Checks every relative link and image in the repository's Markdown files.
//
// Purpose
//   For each tracked *.md file (`git ls-files`), finds inline links and images
//   (`[text](target)`, `![alt](target)`) and HTML `src`/`href`/`srcset` attributes, skips
//   external URLs and `mailto:`, and checks that the target file or folder exists. A
//   `#fragment` on a Markdown target must match one of that file's headings, using
//   GitHub's heading slugs. Links inside fenced code blocks and inline code are ignored.
//
// Inputs
//   args           Markdown files to check (default: every tracked *.md file)
//
// Side effects
//   None. Exits 1 and prints file:line for each broken link.
//
// Run
//   bun scripts/docs-links.ts
//   bun scripts/docs-links.ts README.md docs/architecture.md

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");

/** GitHub's heading anchor: lowercase, punctuation dropped, spaces to hyphens. */
export function slug(heading: string): string {
	return heading
		.trim()
		.toLowerCase()
		.replace(/`/g, "")
		.replace(/[^\p{L}\p{N}\s_-]/gu, "")
		.replace(/\s/g, "-");
}

/** Removes fenced code blocks and inline code, keeping line count. */
function stripCode(markdown: string): string {
	let inFence = false;
	return markdown
		.split("\n")
		.map((line) => {
			if (/^\s*(```|~~~)/.test(line)) {
				inFence = !inFence;
				return "";
			}
			return inFence ? "" : line.replace(/`[^`]*`/g, "");
		})
		.join("\n");
}

/** Anchors a Markdown file defines: heading slugs (numbered when repeated) and explicit ids. */
export function anchors(markdown: string): Set<string> {
	const found = new Set<string>();
	const seen = new Map<string, number>();
	let inFence = false;
	for (const line of markdown.split("\n")) {
		if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
		if (inFence) continue;
		const heading = line.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
		if (heading?.[1]) {
			const base = slug(heading[1].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"));
			const n = seen.get(base) ?? 0;
			seen.set(base, n + 1);
			found.add(n === 0 ? base : `${base}-${n}`);
		}
		for (const m of line.matchAll(/\b(?:id|name)="([^"]+)"/g)) if (m[1]) found.add(m[1]);
	}
	return found;
}

export type Link = { line: number; target: string };

/** Relative link targets in a Markdown document. */
export function links(markdown: string): Link[] {
	const out: Link[] = [];
	stripCode(markdown)
		.split("\n")
		.forEach((text, i) => {
			const patterns = [
				/!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g,
				/\b(?:src|href|srcset)="([^"]+)"/g,
			];
			for (const re of patterns) {
				for (const m of text.matchAll(re)) {
					const target = m[1];
					if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
					out.push({ line: i + 1, target });
				}
			}
		});
	return out;
}

/** Problems with the links in one file, as `file:line: message`. */
export function checkFile(file: string): string[] {
	const abs = path.resolve(ROOT, file);
	const markdown = fs.readFileSync(abs, "utf8");
	const problems: string[] = [];
	for (const { line, target } of links(markdown)) {
		const [rawPath = "", fragment] = target.split("#", 2);
		const filePath = decodeURIComponent(rawPath);
		const resolved = filePath === "" ? abs : path.resolve(path.dirname(abs), filePath);
		const where = `${path.relative(ROOT, abs)}:${line}`;
		if (!fs.existsSync(resolved)) {
			problems.push(`${where}: ${target} does not exist`);
			continue;
		}
		if (fragment && resolved.endsWith(".md") && !anchors(fs.readFileSync(resolved, "utf8")).has(fragment)) {
			problems.push(`${where}: ${target} has no heading #${fragment}`);
		}
	}
	return problems;
}

if (import.meta.main) {
	const args = process.argv.slice(2);
	const files = args.length
		? args
		: Bun.spawnSync(["git", "ls-files", "--cached", "--others", "--exclude-standard", "*.md"], { cwd: ROOT })
				.stdout.toString()
				.split("\n")
				.filter((f) => f && !f.startsWith("templates/"));
	const problems = files.flatMap(checkFile);
	for (const p of problems) console.error(p);
	if (problems.length) process.exit(1);
	console.log(`${files.length} Markdown files, links resolve`);
}
