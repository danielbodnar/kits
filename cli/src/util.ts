// Shared helpers: finding templates, reading and writing JSON, file walks, and the
// summary wrapper every command runs through.

import fs from "node:fs";
import path from "node:path";
import MarkdownError from "./MarkdownError";
import { parseJsonc } from "./jsonc";

export const TEMPLATE_DIRECTORY_SUFFIX = "-template";

export type Template = { name: string; path: string };

// Non-template directories allowed next to templates.
export const ALLOWED_DIRECTORIES = ["node_modules", "playwright-tests", "playwright-report", "test-results"];

export function getAllTemplates(templateDirectory: string): Template[] {
	if (path.basename(templateDirectory).endsWith(TEMPLATE_DIRECTORY_SUFFIX)) {
		if (!fs.existsSync(path.join(templateDirectory, "package.json"))) return [];
		return [{ name: path.basename(templateDirectory), path: templateDirectory }];
	}
	if (!fs.existsSync(templateDirectory)) return [];
	const directories = fs
		.readdirSync(templateDirectory)
		.filter((file) => fs.statSync(path.join(templateDirectory, file)).isDirectory());

	for (const name of directories) {
		if (
			!name.endsWith(TEMPLATE_DIRECTORY_SUFFIX) &&
			!name.startsWith(".") &&
			!ALLOWED_DIRECTORIES.includes(name)
		) {
			throw new Error(`"${name}" does not end with "-template".`);
		}
	}

	return directories
		.filter((name) => name.endsWith(TEMPLATE_DIRECTORY_SUFFIX))
		.filter((name) => fs.existsSync(path.join(templateDirectory, name, "package.json")))
		.toSorted()
		.map((name) => ({ name, path: path.join(templateDirectory, name) }));
}

// The kit name for a template folder: "oat-template" -> "oat".
export function kitName(template: Template): string {
	return template.name.slice(0, -TEMPLATE_DIRECTORY_SUFFIX.length);
}

export function readToml(filePath: string): unknown {
	return Bun.TOML.parse(fs.readFileSync(filePath, "utf-8"));
}

export function readJsonC(filePath: string): unknown {
	return parseJsonc(fs.readFileSync(filePath, "utf-8"));
}

export function readJson(filePath: string): unknown {
	return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

export function stringifyJson(object: unknown, indent: string | number = "\t"): string {
	return `${JSON.stringify(object, undefined, indent)}\n`;
}

export function writeJson(filePath: string, object: unknown, indent: string | number = "\t") {
	fs.writeFileSync(filePath, stringifyJson(object, indent));
}

// Indent used by an existing JSON file, so rewrites keep its style.
export function detectIndent(text: string): string {
	const m = /\n([\t ]+)\S/.exec(text);
	return m?.[1]?.startsWith("\t") ? "\t" : (m?.[1] ?? "\t");
}

// Relative paths of every file under `root`, skipping directories named in `skip`.
export function walkFiles(root: string, skip: ReadonlySet<string> = new Set()): string[] {
	if (!fs.existsSync(root)) return [];
	const out: string[] = [];
	const visit = (dir: string) => {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			if (skip.has(entry.name)) continue;
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) visit(full);
			else if (entry.isFile()) out.push(path.relative(root, full));
		}
	};
	visit(root);
	return out.toSorted();
}

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function actionWithSummary(
	title: string,
	action: () => Promise<string | undefined> | string | undefined,
) {
	const summary = (markdown: string) => {
		if (process.env.GITHUB_STEP_SUMMARY !== undefined) {
			fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${[`## ${title}`, markdown].join("\n")}\n`);
		}
	};
	try {
		const markdown = await action();
		if (typeof markdown === "string" && markdown.length > 0) {
			console.log(markdown);
			summary(markdown);
		}
	} catch (err) {
		console.error((err as Error).message);
		if (err instanceof MarkdownError) {
			console.error(err.markdown);
			summary(err.markdown);
			process.exit(1);
		}
		throw err;
	}
}

export async function handleCloudflareResponse(response: Response): Promise<unknown> {
	const text = await response.text();
	if (!response.ok) {
		let message = `Error response from ${response.url} (${response.status}): ${text}`;
		try {
			const json = JSON.parse(text) as { errors?: Array<{ message?: string }> };
			if (json.errors?.[0]?.message)
				message = `Error response from ${response.url}: ${json.errors[0].message}`;
		} catch {}
		throw new Error(message);
	}
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

export async function fetchWithRetries(input: string | URL | Request, init?: RequestInit): Promise<Response> {
	const maxRetries = 3;
	for (let attempt = 0; ; attempt++) {
		try {
			return await fetch(input, init);
		} catch (err) {
			if (attempt === maxRetries - 1) throw err;
			await Bun.sleep((attempt + 1) * 5_000);
		}
	}
}
