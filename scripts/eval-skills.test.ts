// Tests for the offline validator in eval-skills.ts. Each test builds a small repository
// under .tmp/eval-skills-test/ and checks the errors validate() reports for it.

import { afterEach, describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { frontMatter, validate } from "./eval-skills.ts";

const SCRATCH = path.resolve(import.meta.dir, "..", ".tmp", "eval-skills-test");
const dirs: string[] = [];

afterEach(() => {
	for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const goodCase = { id: 1, prompt: "Do it.", expected_output: "Done.", files: [], assertions: ["It's done."] };

type SkillSpec = { front?: string; manifest?: unknown; link?: string | null };

function repo(skills: Record<string, SkillSpec>): string {
	const root = path.join(SCRATCH, crypto.randomUUID());
	dirs.push(root);
	fs.mkdirSync(path.join(root, ".claude", "skills"), { recursive: true });
	for (const [name, spec] of Object.entries(skills)) {
		const dir = path.join(root, ".agents", "skills", name);
		fs.mkdirSync(dir, { recursive: true });
		const front = spec.front ?? `name: ${name}\ndescription: Does ${name}.`;
		fs.writeFileSync(path.join(dir, "SKILL.md"), `---\n${front}\n---\n\n# ${name}\n`);
		if (spec.manifest !== undefined) {
			fs.mkdirSync(path.join(dir, "evals"));
			const body = typeof spec.manifest === "string" ? spec.manifest : JSON.stringify(spec.manifest);
			fs.writeFileSync(path.join(dir, "evals", "evals.json"), body);
		}
		const link = spec.link === undefined ? `../../.agents/skills/${name}` : spec.link;
		if (link) fs.symlinkSync(link, path.join(root, ".claude", "skills", name));
	}
	return root;
}

describe("frontMatter", () => {
	test("reads name and description", () => {
		expect(frontMatter("---\nname: a\ndescription: b\n---\nbody")).toEqual({ name: "a", description: "b" });
	});

	test("returns null without front matter", () => {
		expect(frontMatter("# Title\n")).toBeNull();
	});
});

describe("validate", () => {
	test("accepts a well-formed skill", () => {
		const root = repo({ demo: { manifest: { skill_name: "demo", evals: [goodCase] } } });
		const { errors, skills } = validate(root);
		expect(errors).toEqual([]);
		expect(skills.map((s) => s.name)).toEqual(["demo"]);
	});

	test("reports a missing manifest", () => {
		const { errors } = validate(repo({ demo: {} }));
		expect(errors).toEqual([".agents/skills/demo/evals/evals.json: missing"]);
	});

	test("skips the manifest for an OpenSpec skill", () => {
		const front = "name: openspec\ndescription: Plans.\nmetadata:\n  author: openspec";
		expect(validate(repo({ openspec: { front } })).errors).toEqual([]);
	});

	test("reports a name that doesn't match the folder", () => {
		const root = repo({
			demo: { front: "name: other\ndescription: x", manifest: { skill_name: "demo", evals: [goodCase] } },
		});
		expect(validate(root).errors).toContain('.agents/skills/demo/SKILL.md: name is "other", expected "demo"');
	});

	test("reports invalid JSON", () => {
		const { errors } = validate(repo({ demo: { manifest: "{ nope" } }));
		expect(errors).toHaveLength(1);
		expect(errors[0]).toStartWith(".agents/skills/demo/evals/evals.json: not valid JSON");
	});

	test("reports duplicate ids and empty fields", () => {
		const manifest = {
			skill_name: "demo",
			evals: [goodCase, { ...goodCase, prompt: " ", assertions: [] }],
		};
		const { errors } = validate(repo({ demo: { manifest } }));
		expect(errors).toEqual([
			".agents/skills/demo/evals/evals.json: case 1: duplicate id",
			".agents/skills/demo/evals/evals.json: case 1: prompt is empty",
			".agents/skills/demo/evals/evals.json: case 1: assertions must be a non-empty array",
		]);
	});

	test("reports input files that are missing or outside the repository", () => {
		const manifest = { skill_name: "demo", evals: [{ ...goodCase, files: ["nope.txt", "../escape.txt"] }] };
		const { errors } = validate(repo({ demo: { manifest } }));
		expect(errors).toEqual([
			".agents/skills/demo/evals/evals.json: case 1: file nope.txt doesn't exist",
			'.agents/skills/demo/evals/evals.json: case 1: file "../escape.txt" is outside the repository',
		]);
	});

	test("reports a missing or wrong .claude/skills link", () => {
		const manifest = { skill_name: "demo", evals: [goodCase] };
		expect(validate(repo({ demo: { manifest, link: null } })).errors).toEqual([
			".claude/skills/demo: must be a symlink to ../../.agents/skills/demo (ln -s ../../.agents/skills/demo .claude/skills/demo)",
		]);
		expect(validate(repo({ demo: { manifest, link: "../elsewhere" } })).errors).toHaveLength(1);
	});

	test("reports a link with no skill behind it", () => {
		const root = repo({});
		fs.mkdirSync(path.join(root, ".agents", "skills"), { recursive: true });
		fs.symlinkSync("../../.agents/skills/ghost", path.join(root, ".claude", "skills", "ghost"));
		expect(validate(root).errors).toEqual([".claude/skills/ghost: no matching skill in .agents/skills"]);
	});
});
