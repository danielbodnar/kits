// Tests for the docs tooling: the link checker (docs-links.ts) and the diagram
// source-hash stamp (docs-diagrams.ts). Link fixtures are written under .tmp/docs-test/.

import { afterEach, describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { recordedHash, sourceHash, stamp } from "./docs-diagrams.ts";
import { anchors, checkFile, links, slug } from "./docs-links.ts";

const SCRATCH = path.resolve(import.meta.dir, "..", ".tmp", "docs-test");
const dirs: string[] = [];

afterEach(() => {
	for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function tree(files: Record<string, string>): string {
	const root = path.join(SCRATCH, crypto.randomUUID());
	dirs.push(root);
	for (const [name, body] of Object.entries(files)) {
		fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
		fs.writeFileSync(path.join(root, name), body);
	}
	return root;
}

describe("slug", () => {
	test("matches GitHub heading anchors", () => {
		expect(slug("Request flow")).toBe("request-flow");
		expect(slug("D1: who owns what?")).toBe("d1-who-owns-what");
		expect(slug("`bun run check`")).toBe("bun-run-check");
		expect(slug("Build, test & ship")).toBe("build-test--ship");
	});
});

describe("anchors", () => {
	test("numbers repeated headings and skips code blocks", () => {
		const md = '# Setup\n## Setup\n```sh\n# not a heading\n```\n<a id="top"></a>\n';
		expect([...anchors(md)].toSorted()).toEqual(["setup", "setup-1", "top"]);
	});
});

describe("links", () => {
	test("finds relative Markdown and HTML targets, not URLs or code", () => {
		const md = [
			"[a](docs/a.md) ![img](x.svg 'title')",
			"[web](https://example.com) [mail](mailto:x@example.com)",
			'<img src="shot.png" alt="Shot">',
			"`[code](nope.md)`",
			"```",
			"[fenced](nope.md)",
			"```",
		].join("\n");
		expect(links(md).map((l) => l.target)).toEqual(["docs/a.md", "x.svg", "shot.png"]);
	});

	test("a shorter fence inside a longer one doesn't close it", () => {
		const md = [
			"````md",
			"```",
			"[inner](nope.md)",
			"```",
			"# not a heading",
			"````",
			"[after](docs/a.md)",
		].join("\n");
		expect(links(md).map((l) => l.target)).toEqual(["docs/a.md"]);
		expect([...anchors(md)]).toEqual([]);
	});

	test("~~~ and ``` fences don't close each other", () => {
		const md = ["~~~", "```", "[inner](nope.md)", "~~~", "[after](docs/a.md)"].join("\n");
		expect(links(md).map((l) => l.target)).toEqual(["docs/a.md"]);
	});

	test("splits srcset into one target per candidate", () => {
		const md = '<source srcset="a.png 1x, b.png 2x, https://example.com/c.png 3x">';
		expect(links(md).map((l) => l.target)).toEqual(["a.png", "b.png"]);
	});
});

describe("checkFile", () => {
	test("reports missing files and missing anchors", () => {
		const root = tree({
			"README.md":
				"[ok](docs/a.md#intro)\n[bad anchor](docs/a.md#nope)\n[missing](docs/b.md)\n[self](#top)\n# Top\n",
			"docs/a.md": "# Intro\n",
		});
		const problems = checkFile(path.join(root, "README.md")).map((p) =>
			p.replace(/^.*README\.md/, "README.md"),
		);
		expect(problems).toEqual([
			"README.md:2: docs/a.md#nope has no heading #nope",
			"README.md:3: docs/b.md does not exist",
		]);
	});
});

describe("diagram stamp", () => {
	test("round-trips the source hash", () => {
		const svg = stamp("<svg/>", '|box| "A"');
		expect(recordedHash(svg)).toBe(sourceHash('|box| "A"'));
		expect(recordedHash("<svg/>\n")).toBeNull();
	});
});
