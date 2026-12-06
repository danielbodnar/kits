// Validates and runs the eval cases in .agents/skills/<name>/evals/evals.json.
//
// Purpose
//   --validate checks every skill and manifest offline: front matter, manifest shape,
//   case ids, input files, and the .claude/skills/<name> links. It calls no model.
//   Without --validate, each selected case runs live: a subject `claude -p` run with the
//   skills mounted (no evals/ directories) in a throwaway workspace, then a judge
//   `claude -p` run that grades every assertion against the subject's answer and files.
//   A case passes when the subject activated the target skill, never touched an evals/
//   path, and the judge passed every assertion.
//
// Inputs
//   args              [skill] [id]  limit the live run to one skill, or one case
//                     --validate    offline checks only
//   SKILL_EVAL_MODEL            subject model (default: sonnet)
//   SKILL_EVAL_JUDGE_MODEL      judge model (default: haiku)
//   SKILL_EVAL_MAX_BUDGET_USD   spending cap per claude run (default: 1)
//   SKILL_EVAL_TIMEOUT_MS       time limit per claude run (default: 600000)
//   SKILL_EVAL_KEEP=1           keep each workspace under .tmp/skill-evals/
//   SKILL_EVAL_VERBOSE=1        print the subject's answer and the judge's reasons
//
// Side effects
//   Live runs create and remove .tmp/skill-evals/<skill>-<id>-<uuid>/ and call the
//   Claude API through the `claude` CLI, which must be on PATH and signed in.
//
// Cost
//   --validate is free. A live case is two claude runs; with the default models a short
//   case costs cents, capped by SKILL_EVAL_MAX_BUDGET_USD per run. All 30 cases cost more.
//
// Run
//   bun run eval:skills:validate
//   bun run eval:skills changeset 1
//   SKILL_EVAL_MODEL=opus bun run eval:skills triage

import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dir, "..");
const SKILLS_DIR = ".agents/skills";
const LINKS_DIR = ".claude/skills";
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export type EvalCase = {
	id: number;
	prompt: string;
	expected_output: string;
	files: string[];
	assertions: string[];
};

export type Manifest = { skill_name: string; evals: EvalCase[] };

export type Skill = { name: string; dir: string; external: boolean; manifest?: Manifest };

export type ValidationResult = { errors: string[]; skills: Skill[] };

/** Returns the YAML front matter of a SKILL.md as an object, or null when there is none. */
export function frontMatter(text: string): Record<string, unknown> | null {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
	if (!match) return null;
	const parsed: unknown = Bun.YAML.parse(match[1] ?? "");
	return parsed && typeof parsed === "object" && !Array.isArray(parsed)
		? (parsed as Record<string, unknown>)
		: null;
}

// Skills installed by another tool (OpenSpec writes `author: openspec`) ship without
// eval manifests here, so they're checked for front matter and links only.
function isExternal(meta: Record<string, unknown>): boolean {
	const nested = meta.metadata;
	const author =
		meta.author ??
		(nested && typeof nested === "object" ? (nested as Record<string, unknown>).author : undefined);
	return author === "openspec";
}

function nonEmptyString(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

// Resolves a case's input path against the repository and returns null when it escapes it.
function insideRoot(root: string, rel: string): string | null {
	if (path.isAbsolute(rel)) return null;
	const full = path.resolve(root, rel);
	const back = path.relative(root, full);
	return back.startsWith("..") || path.isAbsolute(back) ? null : full;
}

function checkManifest(root: string, skill: string, file: string, errors: string[]): Manifest | undefined {
	const where = path.relative(root, file);
	let data: unknown;
	try {
		data = JSON.parse(fs.readFileSync(file, "utf-8"));
	} catch (error) {
		errors.push(`${where}: not valid JSON (${(error as Error).message})`);
		return undefined;
	}
	if (!data || typeof data !== "object") {
		errors.push(`${where}: must be an object with skill_name and evals`);
		return undefined;
	}
	const manifest = data as Partial<Manifest>;
	if (manifest.skill_name !== skill) {
		errors.push(`${where}: skill_name is ${JSON.stringify(manifest.skill_name)}, expected "${skill}"`);
	}
	if (!Array.isArray(manifest.evals) || manifest.evals.length === 0) {
		errors.push(`${where}: evals must be a non-empty array`);
		return undefined;
	}
	const seen = new Set<number>();
	for (const [index, raw] of manifest.evals.entries()) {
		const c = (raw ?? {}) as Partial<EvalCase>;
		const label = `${where}: case ${Number.isInteger(c.id) ? c.id : `#${index + 1}`}`;
		if (!Number.isInteger(c.id) || (c.id as number) < 1)
			errors.push(`${label}: id must be a positive integer`);
		else if (seen.has(c.id as number)) errors.push(`${label}: duplicate id`);
		else seen.add(c.id as number);
		if (!nonEmptyString(c.prompt)) errors.push(`${label}: prompt is empty`);
		if (!nonEmptyString(c.expected_output)) errors.push(`${label}: expected_output is empty`);
		if (!Array.isArray(c.assertions) || c.assertions.length === 0) {
			errors.push(`${label}: assertions must be a non-empty array`);
		} else if (!c.assertions.every(nonEmptyString)) {
			errors.push(`${label}: every assertion must be a non-empty string`);
		}
		if (!Array.isArray(c.files)) {
			errors.push(`${label}: files must be an array (use [] for none)`);
			continue;
		}
		for (const rel of c.files) {
			const full = typeof rel === "string" ? insideRoot(root, rel) : null;
			if (!full) errors.push(`${label}: file ${JSON.stringify(rel)} is outside the repository`);
			else if (!fs.existsSync(full)) errors.push(`${label}: file ${rel} doesn't exist`);
		}
	}
	return manifest as Manifest;
}

/** Checks every skill under root/.agents/skills and returns the errors found and the skills read. */
export function validate(root: string = ROOT): ValidationResult {
	const errors: string[] = [];
	const skills: Skill[] = [];
	const skillsDir = path.join(root, SKILLS_DIR);
	if (!fs.existsSync(skillsDir)) return { errors: [`${SKILLS_DIR} doesn't exist`], skills };

	for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
		if (!entry.isDirectory()) continue;
		const name = entry.name;
		const dir = path.join(skillsDir, name);
		const rel = `${SKILLS_DIR}/${name}`;
		const skillFile = path.join(dir, "SKILL.md");
		if (!fs.existsSync(skillFile)) {
			errors.push(`${rel}: SKILL.md is missing`);
			continue;
		}
		let meta: Record<string, unknown> | null = null;
		try {
			meta = frontMatter(fs.readFileSync(skillFile, "utf-8"));
		} catch (error) {
			errors.push(`${rel}/SKILL.md: front matter isn't valid YAML (${(error as Error).message})`);
			continue;
		}
		if (!meta) {
			errors.push(`${rel}/SKILL.md: no front matter`);
			continue;
		}
		if (meta.name !== name)
			errors.push(`${rel}/SKILL.md: name is ${JSON.stringify(meta.name)}, expected "${name}"`);
		if (!NAME_RE.test(name) || name.length > 64) {
			errors.push(`${rel}: name must be lowercase words joined by hyphens, at most 64 characters`);
		}
		if (!nonEmptyString(meta.description)) errors.push(`${rel}/SKILL.md: description is empty`);
		else if (meta.description.length > 1024)
			errors.push(`${rel}/SKILL.md: description is over 1024 characters`);

		for (const inner of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
			if (inner.isSymbolicLink()) {
				errors.push(
					`${path.relative(root, path.join(inner.parentPath, inner.name))}: symlinks inside a skill aren't allowed`,
				);
			}
		}

		const link = path.join(root, LINKS_DIR, name);
		const target = `../../${SKILLS_DIR}/${name}`;
		let linkTarget: string | null = null;
		try {
			linkTarget = fs.readlinkSync(link);
		} catch {
			linkTarget = null;
		}
		if (linkTarget !== target) {
			errors.push(
				`${LINKS_DIR}/${name}: must be a symlink to ${target} (ln -s ${target} ${LINKS_DIR}/${name})`,
			);
		}

		const external = isExternal(meta);
		const manifestFile = path.join(dir, "evals", "evals.json");
		let manifest: Manifest | undefined;
		if (fs.existsSync(manifestFile)) manifest = checkManifest(root, name, manifestFile, errors);
		else if (!external) errors.push(`${rel}/evals/evals.json: missing`);
		skills.push({ name, dir, external, manifest });
	}

	const linksDir = path.join(root, LINKS_DIR);
	if (fs.existsSync(linksDir)) {
		for (const entry of fs.readdirSync(linksDir)) {
			if (!fs.existsSync(path.join(skillsDir, entry, "SKILL.md"))) {
				errors.push(`${LINKS_DIR}/${entry}: no matching skill in ${SKILLS_DIR}`);
			}
		}
	}
	return { errors, skills: skills.toSorted((a, b) => a.name.localeCompare(b.name)) };
}

type RunResult = { code: number; stdout: string; stderr: string; timedOut: boolean };

async function run(cmd: string[], cwd: string, stdin: string, timeoutMs: number): Promise<RunResult> {
	const proc = Bun.spawn(cmd, { cwd, stdin: new Blob([stdin]), stdout: "pipe", stderr: "pipe" });
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		proc.kill();
	}, timeoutMs);
	const [stdout, stderr, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	clearTimeout(timer);
	return { code, stdout, stderr, timedOut };
}

// Copies every skill without its evals/ directory into the workspace and links each one
// under .claude/skills, mirroring the repository layout.
function mountSkills(skills: Skill[], workspace: string) {
	for (const skill of skills) {
		const dest = path.join(workspace, SKILLS_DIR, skill.name);
		fs.cpSync(skill.dir, dest, {
			recursive: true,
			filter: (src) => path.relative(skill.dir, src).split(path.sep)[0] !== "evals",
		});
		const link = path.join(workspace, LINKS_DIR, skill.name);
		fs.mkdirSync(path.dirname(link), { recursive: true });
		fs.symlinkSync(`../../${SKILLS_DIR}/${skill.name}`, link);
	}
}

// Files the subject left in the workspace, excluding the mounted skills and git metadata.
function workspaceFiles(workspace: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const entry of fs.readdirSync(workspace, { recursive: true, withFileTypes: true })) {
		if (!entry.isFile()) continue;
		const rel = path.relative(workspace, path.join(entry.parentPath, entry.name));
		if (/^(\.agents|\.claude|\.git)(\/|$)/.test(rel)) continue;
		const text = fs.readFileSync(path.join(workspace, rel), "utf-8");
		out[rel] = text.length > 20_000 ? `${text.slice(0, 20_000)}\n[truncated]` : text;
	}
	return out;
}

type StreamEvent = {
	type?: string;
	subtype?: string;
	skills?: unknown[];
	slash_commands?: unknown[];
	message?: { content?: Array<{ type?: string; name?: string; input?: unknown }> };
	result?: string;
	total_cost_usd?: number;
};

type SubjectSummary = {
	answer: string;
	activated: boolean;
	// Whether the session listed the skill at start-up; null when no init event was seen.
	available: boolean | null;
	touchedEvals: boolean;
	tools: string[];
	cost: number;
};

function summarizeStream(stdout: string, skill: string): SubjectSummary {
	const summary: SubjectSummary = {
		answer: "",
		activated: false,
		available: null,
		touchedEvals: false,
		tools: [],
		cost: 0,
	};
	for (const line of stdout.split("\n")) {
		if (!line.trim().startsWith("{")) continue;
		let event: StreamEvent;
		try {
			event = JSON.parse(line) as StreamEvent;
		} catch {
			continue;
		}
		if (event.type === "system" && event.subtype === "init") {
			const listed = [...(event.skills ?? []), ...(event.slash_commands ?? [])].map((s) =>
				typeof s === "string" ? s : JSON.stringify(s),
			);
			summary.available = listed.some((s) => s === skill || s.includes(`"${skill}"`));
		}
		if (event.type === "assistant") {
			for (const block of event.message?.content ?? []) {
				if (block.type !== "tool_use") continue;
				const input = JSON.stringify(block.input ?? {});
				summary.tools.push(`${block.name}${block.name === "Skill" ? ` ${input}` : ""}`);
				if (block.name === "Skill" && input.includes(skill)) summary.activated = true;
				if (/evals[\\/]+evals\.json|[\\/]evals[\\/]/.test(input)) summary.touchedEvals = true;
			}
		}
		if (event.type === "result") {
			summary.answer = event.result ?? "";
			summary.cost = event.total_cost_usd ?? 0;
		}
	}
	return summary;
}

const JUDGE_SCHEMA = {
	type: "object",
	properties: {
		assertions: {
			type: "array",
			items: {
				type: "object",
				properties: {
					assertion: { type: "string" },
					passed: { type: "boolean" },
					reason: { type: "string" },
				},
				required: ["assertion", "passed", "reason"],
			},
		},
	},
	required: ["assertions"],
};

type Graded = { assertion: string; passed: boolean; reason: string };

function judgePrompt(c: EvalCase, subject: SubjectSummary, files: Record<string, string>): string {
	const fileText = Object.entries(files)
		.map(([name, text]) => `--- ${name}\n${text}`)
		.join("\n\n");
	return [
		"Grade an AI assistant's work against a list of assertions. Judge only from the evidence below.",
		"Pass an assertion only when the evidence clearly supports it. Return one entry per assertion, in order, with the assertion text copied exactly.",
		"",
		"## Task given to the assistant",
		c.prompt,
		"",
		"## What a good result looks like",
		c.expected_output,
		"",
		"## The assistant's final answer",
		subject.answer || "(empty)",
		"",
		"## Tools the assistant called, in order",
		subject.tools.length ? subject.tools.join("\n") : "(none)",
		"",
		"## Files in the workspace afterwards (mounted skills excluded)",
		fileText || "(none)",
		"",
		"## Assertions",
		...c.assertions.map((a, i) => `${i + 1}. ${a}`),
	].join("\n");
}

function parseJudge(stdout: string): Graded[] | null {
	try {
		const outer = JSON.parse(stdout) as { structured_output?: { assertions?: Graded[] }; result?: string };
		if (outer.structured_output?.assertions) return outer.structured_output.assertions;
		const text = outer.result ?? "";
		const start = text.indexOf("{");
		const end = text.lastIndexOf("}");
		if (start < 0 || end < start) return null;
		return (JSON.parse(text.slice(start, end + 1)) as { assertions?: Graded[] }).assertions ?? null;
	} catch {
		return null;
	}
}

async function runCase(skill: Skill, c: EvalCase, all: Skill[]): Promise<boolean> {
	const env = process.env;
	const model = env.SKILL_EVAL_MODEL || "sonnet";
	const judgeModel = env.SKILL_EVAL_JUDGE_MODEL || "haiku";
	const budget = env.SKILL_EVAL_MAX_BUDGET_USD || "1";
	const timeoutMs = Number(env.SKILL_EVAL_TIMEOUT_MS || 600_000);
	const label = `${skill.name} #${c.id}`;

	const workspace = path.join(ROOT, ".tmp", "skill-evals", `${skill.name}-${c.id}-${crypto.randomUUID()}`);
	fs.mkdirSync(workspace, { recursive: true });
	try {
		// Its own git root, so the subject resolves skills from this workspace, not the repository.
		await run(["git", "init", "-q"], workspace, "", 30_000);
		for (const rel of c.files) {
			const dest = path.join(workspace, rel);
			fs.mkdirSync(path.dirname(dest), { recursive: true });
			fs.cpSync(path.join(ROOT, rel), dest, { recursive: true });
		}
		mountSkills(all, workspace);

		const isolation = [
			"--restricted",
			"--strict-mcp-config",
			"--no-session-persistence",
			"--max-budget-usd",
			budget,
		];
		const subjectPrompt = `First load the \`${skill.name}\` skill with the Skill tool, then follow it for this task.\n\n${c.prompt}`;
		const subjectRun = await run(
			[
				"claude",
				"-p",
				"--model",
				model,
				"--tools",
				"Skill,Read,Write,Edit,Glob,Grep",
				"--permission-mode",
				"acceptEdits",
				"--permission-prompts",
				"none",
				"--output-format",
				"stream-json",
				"--verbose",
				...isolation,
			],
			workspace,
			subjectPrompt,
			timeoutMs,
		);
		const subject = summarizeStream(subjectRun.stdout, skill.name);
		if (subjectRun.code !== 0 && !subject.answer) {
			console.log(
				`FAIL ${label}: subject run exited ${subjectRun.code}${subjectRun.timedOut ? " (timed out)" : ""}`,
			);
			console.log(subjectRun.stderr.trim().split("\n").slice(-5).join("\n"));
			return false;
		}

		const judgeRun = await run(
			[
				"claude",
				"-p",
				"--model",
				judgeModel,
				"--tools",
				"",
				"--output-format",
				"json",
				"--json-schema",
				JSON.stringify(JUDGE_SCHEMA),
				...isolation,
			],
			workspace,
			judgePrompt(c, subject, workspaceFiles(workspace)),
			timeoutMs,
		);
		const graded = parseJudge(judgeRun.stdout);
		let judgeCost = 0;
		try {
			judgeCost = (JSON.parse(judgeRun.stdout) as { total_cost_usd?: number }).total_cost_usd ?? 0;
		} catch {
			judgeCost = 0;
		}
		if (!graded || graded.length !== c.assertions.length) {
			console.log(
				`FAIL ${label}: judge returned ${graded ? `${graded.length} grades` : "no grades"} for ${c.assertions.length} assertions`,
			);
			if (env.SKILL_EVAL_VERBOSE) console.log("%s\n%s", judgeRun.stdout, judgeRun.stderr);
			return false;
		}

		const passedAll = graded.every((g) => g.passed);
		const ok = passedAll && subject.activated && !subject.touchedEvals;
		console.log(
			`${ok ? "PASS" : "FAIL"} ${label}: ${graded.filter((g) => g.passed).length}/${graded.length} assertions, ` +
				`skill ${subject.activated ? "activated" : subject.available === false ? "NOT available to the subject" : "NOT activated"}` +
				`${subject.touchedEvals ? ", touched an evals path" : ""}, ` +
				`$${(subject.cost + judgeCost).toFixed(4)}`,
		);
		for (const [i, g] of graded.entries()) {
			if (!g.passed || env.SKILL_EVAL_VERBOSE) {
				console.log(`  ${g.passed ? "ok  " : "fail"} ${i + 1}. ${c.assertions[i]}\n       ${g.reason}`);
			}
		}
		if (env.SKILL_EVAL_VERBOSE)
			console.log(`--- answer\n${subject.answer}\n--- tools\n${subject.tools.join("\n")}`);
		return ok;
	} finally {
		if (env.SKILL_EVAL_KEEP) console.log(`  workspace kept at ${path.relative(ROOT, workspace)}`);
		else fs.rmSync(workspace, { recursive: true, force: true });
	}
}

async function main(argv: string[]): Promise<number> {
	const { errors, skills } = validate(ROOT);
	if (argv.includes("--validate")) {
		for (const s of skills) {
			console.log(
				`${s.name}: ${s.manifest ? `${s.manifest.evals.length} cases` : "no evals (external skill)"}`,
			);
		}
		for (const e of errors) console.error(`error: ${e}`);
		return errors.length ? 1 : 0;
	}
	if (errors.length) {
		for (const e of errors) console.error(`error: ${e}`);
		console.error("Fix the manifests first: bun run eval:skills:validate");
		return 1;
	}
	if (!Bun.which("claude")) {
		console.error("The claude CLI isn't on PATH. Install Claude Code and sign in first.");
		return 1;
	}

	const [skillArg, idArg] = argv.filter((a) => !a.startsWith("--"));
	const selected = skills.filter((s) => s.manifest && (!skillArg || s.name === skillArg));
	if (skillArg && selected.length === 0) {
		console.error(`No skill with evals named ${skillArg}`);
		return 1;
	}
	let failed = 0;
	let total = 0;
	for (const skill of selected) {
		for (const c of skill.manifest?.evals ?? []) {
			if (idArg && String(c.id) !== idArg) continue;
			total++;
			if (!(await runCase(skill, c, skills))) failed++;
		}
	}
	if (total === 0) {
		console.error(`No case ${idArg} in ${skillArg}`);
		return 1;
	}
	console.log(`${total - failed}/${total} cases passed`);
	return failed ? 1 : 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
