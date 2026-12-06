// Checks each template against the house rules (Worker settings, package metadata, README,
// lockfile, .gitignore) and, with --fix, corrects what it can without losing comments.

import fs from "node:fs";
import path from "node:path";
import { targetCompatibilityDate } from "./compatDate";
import { BUTTON_PATTERN, buttonUrls, deployButton, deployUrl } from "./deployButton";
import { type JsonValue, parseJsonc, setJsoncValue } from "./jsonc";
import MarkdownError from "./MarkdownError";
import {
	detectIndent,
	getAllTemplates,
	isRecord,
	kitName,
	readToml,
	stringifyJson,
	TEMPLATE_DIRECTORY_SUFFIX,
	type Template,
} from "./util";

export type LintConfig = {
	templateDirectory: string;
	fix: boolean;
};

export type FileDiagnostic = {
	filePath: string;
	problems: string[];
};

// A check's problems, plus a function that fixes the fixable ones.
type CheckResult = { problems: string[]; fix?: () => void };
type Check = { file: string; run: (template: Template, ctx: Context) => CheckResult };
type Context = { compatibilityDate: string };

const DASH_CONTENT_START_MARKER = "<!-- dash-content-start -->";
const DASH_CONTENT_END_MARKER = "<!-- dash-content-end -->";
const FOREIGN_LOCKFILES = ["package-lock.json", "pnpm-lock.yaml", "yarn.lock"];
const REQUIRED_SCRIPTS = ["dev", "build", "deploy", "preview:deploy"];

type PackageJson = {
	name?: unknown;
	description?: unknown;
	private?: unknown;
	scripts?: Record<string, unknown>;
	cloudflare?: { label?: string; bindings?: Record<string, { description?: unknown }> };
};

export async function lint(config: LintConfig): Promise<string> {
	const templates = getAllTemplates(config.templateDirectory);
	const ctx: Context = { compatibilityDate: await targetCompatibilityDate() };
	const results = templates.flatMap((template) => lintTemplate(template, config.fix, ctx));
	if (results.length > 0) {
		throw new MarkdownError(
			config.fix
				? "Linting failed. These problems can't be fixed automatically."
				: "Linting failed. Run `bun run lint:templates --fix` to fix what can be fixed.",
			results
				.flatMap(({ filePath, problems }) => [`- ${filePath}`, ...problems.map((p) => `  - ${p}`)])
				.join("\n"),
		);
	}
	return templates.map(({ name }) => `- ✅ ${name}`).join("\n");
}

export function lintTemplate(template: Template, fix: boolean, ctx: Context): FileDiagnostic[] {
	const collect = (applyFixes: boolean) =>
		CHECKS.flatMap(({ file, run }) => {
			const result = run(template, ctx);
			if (applyFixes && result.fix) {
				result.fix();
				return [];
			}
			return result.problems.length > 0
				? [{ filePath: path.join(template.path, file), problems: result.problems }]
				: [];
		});
	if (!fix) return collect(false);
	collect(true);
	return collect(false);
}

function readPackageJson(template: Template): PackageJson | undefined {
	const file = path.join(template.path, "package.json");
	if (!fs.existsSync(file)) return undefined;
	return JSON.parse(fs.readFileSync(file, "utf-8")) as PackageJson;
}

function getPath(obj: unknown, keys: string[]): unknown {
	return keys.reduce<unknown>((acc, key) => (isRecord(acc) ? acc[key] : undefined), obj);
}

const checkPackageJson: Check["run"] = (template) => {
	const file = path.join(template.path, "package.json");
	const pkg = readPackageJson(template);
	if (!pkg) return { problems: [`Expected ${file} to exist.`] };
	const problems: string[] = [];
	const edits: Array<(p: PackageJson) => void> = [];

	if (typeof pkg.name !== "string" || !pkg.name.endsWith(TEMPLATE_DIRECTORY_SUFFIX)) {
		problems.push(`"name" should end in "${TEMPLATE_DIRECTORY_SUFFIX}" (expected "${template.name}")`);
		edits.push((p) => {
			p.name = template.name;
		});
	}
	if (typeof pkg.description !== "string" || pkg.description.trim() === "") {
		problems.push('"description" must be set');
	}
	if (pkg.private !== true) {
		problems.push('"private" should be true');
		edits.push((p) => {
			p.private = true;
		});
	}
	for (const script of REQUIRED_SCRIPTS) {
		if (typeof pkg.scripts?.[script] !== "string") problems.push(`"scripts.${script}" must be defined`);
	}
	for (const secret of devVarsSecrets(template)) {
		const description = pkg.cloudflare?.bindings?.[secret]?.description;
		if (typeof description !== "string" || description.trim() === "") {
			problems.push(
				`"cloudflare.bindings.${secret}.description" must describe the secret named in .dev.vars.example`,
			);
		}
	}
	return {
		problems,
		fix:
			edits.length > 0
				? () => {
						const text = fs.readFileSync(file, "utf-8");
						const next = JSON.parse(text) as PackageJson;
						for (const edit of edits) edit(next);
						fs.writeFileSync(file, stringifyJson(next, detectIndent(text)));
					}
				: undefined,
	};
};

// Secret names listed in .dev.vars.example (NAME=value lines; comments ignored).
export function devVarsSecrets(template: Template): string[] {
	const file = path.join(template.path, ".dev.vars.example");
	if (!fs.existsSync(file)) return [];
	return fs
		.readFileSync(file, "utf-8")
		.split("\n")
		.flatMap((line) => {
			const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
			return m ? [m[1] as string] : [];
		});
}

const checkWranglerToml: Check["run"] = (template) => {
	const toml = path.join(template.path, "wrangler.toml");
	if (!fs.existsSync(toml)) return { problems: [] };
	const jsonc = path.join(template.path, "wrangler.jsonc");
	return {
		problems: ["Convert wrangler.toml to wrangler.jsonc."],
		fix: fs.existsSync(jsonc)
			? undefined
			: () => {
					fs.writeFileSync(jsonc, stringifyJson(readToml(toml)));
					fs.unlinkSync(toml);
				},
	};
};

const checkWranglerJson: Check["run"] = (template) => {
	const json = path.join(template.path, "wrangler.json");
	if (!fs.existsSync(json)) return { problems: [] };
	const jsonc = path.join(template.path, "wrangler.jsonc");
	return {
		problems: ["Rename wrangler.json to wrangler.jsonc."],
		fix: fs.existsSync(jsonc) ? undefined : () => fs.renameSync(json, jsonc),
	};
};

type Rule = {
	keys: string[];
	ok: (value: unknown) => boolean;
	want: (value: unknown) => JsonValue;
	describe: string;
};

function equals(keys: string[], expected: JsonValue): Rule {
	return {
		keys,
		ok: (v) => v === expected,
		want: () => expected,
		describe: `"${keys.join(".")}" should be ${JSON.stringify(expected)}`,
	};
}

function wranglerRules(name: unknown, compatibilityDate: string): Rule[] {
	const rules: Rule[] = [
		equals(["compatibility_date"], compatibilityDate),
		{
			keys: ["compatibility_flags"],
			ok: (v) => Array.isArray(v) && v.includes("nodejs_compat"),
			want: (v) => [...(Array.isArray(v) ? (v as JsonValue[]) : []), "nodejs_compat"],
			describe: '"compatibility_flags" should include "nodejs_compat"',
		},
		equals(["observability", "enabled"], true),
		equals(["observability", "logs", "enabled"], true),
		equals(["observability", "logs", "invocation_logs"], true),
		equals(["observability", "traces", "enabled"], true),
		equals(["observability", "issues", "enabled"], true),
		equals(["logpush"], true),
		equals(["upload_source_maps"], true),
		equals(["placement", "mode"], "smart"),
		equals(["cache", "enabled"], true),
		equals(["previews", "placement", "mode"], "smart"),
		equals(["previews", "cache", "enabled"], true),
	];
	if (typeof name === "string") {
		rules.unshift({ ...equals(["name"], name), describe: `"name" should match package.json name "${name}"` });
	}
	return rules;
}

const checkWranglerJsonc: Check["run"] = (template, ctx) => {
	const file = path.join(template.path, "wrangler.jsonc");
	if (!fs.existsSync(file)) {
		if (
			fs.existsSync(path.join(template.path, "wrangler.toml")) ||
			fs.existsSync(path.join(template.path, "wrangler.json"))
		) {
			return { problems: [] };
		}
		return { problems: [`Expected ${file} to exist.`] };
	}
	const pkgName = readPackageJson(template)?.name;
	const rules = wranglerRules(pkgName, ctx.compatibilityDate);
	const wrangler = parseJsonc(fs.readFileSync(file, "utf-8"));
	const failing = rules.filter((rule) => !rule.ok(getPath(wrangler, rule.keys)));
	const problems = failing.map((rule) => rule.describe);
	if (typeof pkgName !== "string") problems.push('"name" can\'t be checked: package.json has no name');
	if (failing.length === 0) return { problems };
	return {
		problems,
		fix: () => {
			let text = fs.readFileSync(file, "utf-8");
			for (const rule of failing) {
				text = setJsoncValue(text, rule.keys, rule.want(getPath(parseJsonc(text), rule.keys)));
			}
			fs.writeFileSync(file, text);
		},
	};
};

const checkLockfile: Check["run"] = (template) => {
	const problems: string[] = [];
	const hasBunLock = fs.existsSync(path.join(template.path, "bun.lock"));
	if (!hasBunLock) problems.push("Expected bun.lock. Run `bun install` in the template.");
	const foreign = FOREIGN_LOCKFILES.filter((f) => fs.existsSync(path.join(template.path, f)));
	for (const f of foreign) problems.push(`Remove ${f}: bun.lock is the only lockfile.`);
	return {
		problems,
		fix:
			hasBunLock && foreign.length > 0
				? () => {
						for (const f of foreign) fs.unlinkSync(path.join(template.path, f));
					}
				: undefined,
	};
};

const checkReadme: Check["run"] = (template) => {
	const file = path.join(template.path, "README.md");
	const kit = kitName(template);
	const button = deployButton(kit);
	if (!fs.existsSync(file)) {
		return {
			problems: [`Expected ${file} to exist. Use --fix to create a placeholder.`],
			fix: () => fs.writeFileSync(file, placeholderReadme(template)),
		};
	}
	const text = fs.readFileSync(file, "utf-8");
	const problems = markerProblems(text);
	const urls = buttonUrls(text);
	const expected = deployUrl(kit);
	let fix: (() => void) | undefined;
	if (urls.length === 0) {
		problems.push(`Missing Deploy to Cloudflare button: ${button}`);
		fix = () => {
			const lines = text.split("\n");
			const h1 = lines.findIndex((line) => line.startsWith("# "));
			lines.splice(h1 + 1, 0, "", button);
			fs.writeFileSync(file, lines.join("\n"));
		};
	} else if (urls.some((url) => url !== expected)) {
		problems.push(`Deploy to Cloudflare button should point at ${expected}`);
		fix = () => fs.writeFileSync(file, text.replace(BUTTON_PATTERN, button));
	}
	return { problems, fix };
};

function markerProblems(text: string): string[] {
	const lines = text.split("\n").map((line) => line.trim());
	let next: "content-start" | "content-end" | "document-end" = "content-start";
	for (const [i, line] of lines.entries()) {
		if (line === DASH_CONTENT_START_MARKER) {
			if (next !== "content-start")
				return [`Unexpected occurrence of ${DASH_CONTENT_START_MARKER} on line ${i + 1}`];
			next = "content-end";
		} else if (line === DASH_CONTENT_END_MARKER) {
			if (next !== "content-end")
				return [`Unexpected occurrence of ${DASH_CONTENT_END_MARKER} on line ${i + 1}`];
			next = "document-end";
		}
	}
	if (next === "content-start")
		return [`Missing ${DASH_CONTENT_START_MARKER} and ${DASH_CONTENT_END_MARKER}`];
	if (next === "content-end") return [`Missing closing ${DASH_CONTENT_END_MARKER}`];
	return [];
}

function placeholderReadme(template: Template): string {
	const pkg = readPackageJson(template);
	const kit = kitName(template);
	const label = pkg?.cloudflare?.label ?? kit;
	const description = typeof pkg?.description === "string" ? pkg.description : "";
	return `# ${label}

${deployButton(kit)}

${DASH_CONTENT_START_MARKER}

${description}

${DASH_CONTENT_END_MARKER}

## Get started

\`\`\`sh
bun create appx-sh/${template.name}
\`\`\`
`;
}

const checkGitIgnore: Check["run"] = (template) => {
	const file = path.join(template.path, ".gitignore");
	const expected: Array<[RegExp, string]> = [
		[/^(\/)?node_modules/m, "node_modules/"],
		[/^(\/)?\.wrangler/m, ".wrangler/"],
	];
	const contents = fs.existsSync(file) ? fs.readFileSync(file, "utf-8") : undefined;
	const missing = expected.filter(([pattern]) => !contents?.match(pattern));
	if (missing.length === 0) return { problems: [] };
	return {
		problems:
			contents === undefined
				? [`Expected ${file} to exist.`]
				: missing.map(([, line]) => `Expected "${line}" in .gitignore`),
		fix: () => {
			const base =
				contents === undefined ? "" : contents.endsWith("\n") || contents === "" ? contents : `${contents}\n`;
			fs.writeFileSync(file, `${base}${missing.map(([, line]) => line).join("\n")}\n`);
		},
	};
};

// Order matters: package.json fixes land before wrangler.jsonc compares names.
const CHECKS: Check[] = [
	{ file: "package.json", run: checkPackageJson },
	{ file: "wrangler.toml", run: checkWranglerToml },
	{ file: "wrangler.json", run: checkWranglerJson },
	{ file: "wrangler.jsonc", run: checkWranglerJsonc },
	{ file: "bun.lock", run: checkLockfile },
	{ file: "README.md", run: checkReadme },
	{ file: ".gitignore", run: checkGitIgnore },
];
