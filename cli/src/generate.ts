// Generates templates/<kit>-template from core/ and kits/<kit>/: copies core/template,
// overlays the kit's template files, and merges package.json and wrangler.jsonc.
// With check, writes nothing and reports what is out of date.

import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { parseJsonc } from "./jsonc";
import MarkdownError from "./MarkdownError";
import { deepMerge, sortKeys } from "./merge";
import { isRecord, stringifyJson, TEMPLATE_DIRECTORY_SUFFIX, walkFiles } from "./util";

export const KitJson = z.object({
	name: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
	label: z.string().min(1),
	description: z.string().min(1),
	framework: z.string().min(1),
	integrations: z.array(z.string()),
	palettes: z.array(z.string()),
	headers: z.array(z.string()),
});
export type KitJson = z.infer<typeof KitJson>;

// Never written or removed in the output: installs, builds, local state and secrets.
export const PROTECTED = new Set(["node_modules", ".wrangler", "dist", ".astro", "bun.lock", ".dev.vars"]);

const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

export type GenerateConfig = {
	root: string;
	kits?: string[];
	check: boolean;
};

export type KitChanges = { kit: string; outDir: string; writes: string[]; deletes: string[] };

export function listKits(root: string): string[] {
	const kitsDir = path.join(root, "kits");
	if (!fs.existsSync(kitsDir)) return [];
	return fs
		.readdirSync(kitsDir)
		.filter((name) => fs.existsSync(path.join(kitsDir, name, "kit.json")))
		.toSorted();
}

function readKitJson(root: string, kit: string): KitJson {
	const file = path.join(root, "kits", kit, "kit.json");
	if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
	const parsed = KitJson.safeParse(JSON.parse(fs.readFileSync(file, "utf-8")));
	if (!parsed.success) throw new Error(`Invalid ${file}: ${parsed.error.message}`);
	if (parsed.data.name !== kit)
		throw new Error(`${file}: "name" is "${parsed.data.name}", expected "${kit}"`);
	return parsed.data;
}

function readManifest(file: string): unknown {
	return fs.existsSync(file) ? parseJsonc(fs.readFileSync(file, "utf-8")) : undefined;
}

function encode(value: unknown): Uint8Array {
	return new TextEncoder().encode(stringifyJson(value));
}

// The full set of files the template should contain, keyed by relative path.
export function renderKit(root: string, kit: string): Map<string, Uint8Array> {
	const meta = readKitJson(root, kit);
	const templateName = `${meta.name}${TEMPLATE_DIRECTORY_SUFFIX}`;
	const files = new Map<string, Uint8Array>();
	for (const base of [path.join(root, "core", "template"), path.join(root, "kits", kit, "template")]) {
		for (const rel of walkFiles(base, PROTECTED)) {
			if (PROTECTED.has(rel)) continue;
			files.set(rel, new Uint8Array(fs.readFileSync(path.join(base, rel))));
		}
	}

	const pkgMerged = deepMerge(
		readManifest(path.join(root, "core", "package.json")),
		readManifest(path.join(root, "kits", kit, "package.json")),
	);
	const pkgRest = isRecord(pkgMerged) ? pkgMerged : {};
	const cloudflare = isRecord(pkgRest.cloudflare) ? pkgRest.cloudflare : {};
	// name, description and private come first and always come from kit.json.
	const pkg: Record<string, unknown> = { name: "", description: "", private: true, ...pkgRest };
	Object.assign(pkg, { name: templateName, description: meta.description, private: true });
	pkg.cloudflare = { label: meta.label, ...cloudflare };
	files.set("package.json", encode(sortKeys(pkg, DEPENDENCY_FIELDS)));

	const wranglerMerged = deepMerge(
		readManifest(path.join(root, "core", "wrangler.jsonc")),
		readManifest(path.join(root, "kits", kit, "wrangler.jsonc")),
	);
	if (isRecord(wranglerMerged)) {
		const { $schema, ...rest } = wranglerMerged;
		const wrangler: Record<string, unknown> = {
			...($schema ? { $schema } : {}),
			name: templateName,
			...rest,
		};
		wrangler.name = templateName;
		files.set("wrangler.jsonc", encode(wrangler));
	}
	return files;
}

function sameBytes(file: string, bytes: Uint8Array): boolean {
	if (!fs.existsSync(file)) return false;
	return Buffer.from(fs.readFileSync(file)).equals(Buffer.from(bytes));
}

function pruneEmptyDirs(dir: string, stopAt: string) {
	let current = dir;
	while (
		current.startsWith(stopAt) &&
		current !== stopAt &&
		fs.existsSync(current) &&
		fs.readdirSync(current).length === 0
	) {
		fs.rmdirSync(current);
		current = path.dirname(current);
	}
}

export function generateKit(root: string, kit: string, check: boolean): KitChanges {
	const outDir = path.join(root, "templates", `${kit}${TEMPLATE_DIRECTORY_SUFFIX}`);
	const files = renderKit(root, kit);
	const existing = walkFiles(outDir, PROTECTED).filter((rel) => !PROTECTED.has(rel));
	const writes = [...files]
		.filter(([rel, bytes]) => !sameBytes(path.join(outDir, rel), bytes))
		.map(([rel]) => rel);
	const deletes = existing.filter((rel) => !files.has(rel));
	if (!check) {
		for (const rel of writes) {
			const target = path.join(outDir, rel);
			fs.mkdirSync(path.dirname(target), { recursive: true });
			fs.writeFileSync(target, files.get(rel) as Uint8Array);
		}
		for (const rel of deletes) {
			const target = path.join(outDir, rel);
			fs.unlinkSync(target);
			pruneEmptyDirs(path.dirname(target), outDir);
		}
	}
	return { kit, outDir, writes, deletes };
}

export function generate({ root, kits, check }: GenerateConfig): KitChanges[] {
	const selected = kits && kits.length > 0 ? kits : listKits(root);
	return selected.map((kit) => generateKit(root, kit, check));
}

// Formats results for the terminal; throws in check mode when anything is stale.
export function generateSummary(results: KitChanges[], root: string, check: boolean): string {
	const lines = results.flatMap(({ outDir, writes, deletes }) => {
		const rel = path.relative(root, outDir);
		return [
			...writes.map((f) => `- ${check ? "stale" : "wrote"}: ${rel}/${f}`),
			...deletes.map((f) => `- ${check ? "extra" : "removed"}: ${rel}/${f}`),
		];
	});
	if (check && lines.length > 0) {
		throw new MarkdownError(
			`Generated templates are out of date (${lines.length} ${lines.length === 1 ? "file" : "files"}). Run \`bun run generate\`.`,
			lines.join("\n"),
		);
	}
	if (lines.length === 0) {
		return results.map(({ outDir }) => `- ✅ ${path.relative(root, outDir)} is up to date`).join("\n");
	}
	return lines.join("\n");
}
