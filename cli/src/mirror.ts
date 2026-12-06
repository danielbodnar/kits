// Publishes templates/<kit>-template to its own repository, <owner>/<kit>-template, using
// the local `gh` login. Clones into .tmp/mirror/<kit>, rsyncs the folder in, commits on
// top of main and pushes. With dryRun, lists the files and touches nothing remote.

import fs from "node:fs";
import path from "node:path";
import { $ } from "bun";
import { DEFAULT_OWNER, repoName } from "./deployButton";
import { getAllTemplates, kitName, TEMPLATE_DIRECTORY_SUFFIX, walkFiles } from "./util";

// Never mirrored: installs, build output, local state and secrets.
export const MIRROR_EXCLUDES = ["node_modules", ".wrangler", "dist", ".git", ".astro", ".dev.vars", ".env"];

export type MirrorConfig = {
	root: string;
	kits?: string[];
	dryRun: boolean;
	owner?: string;
};

export type MirrorPlan = { kit: string; repo: string; source: string; files: string[]; message: string };

async function sourceSha(root: string): Promise<string> {
	const res = await $`git -C ${root} rev-parse HEAD`.nothrow().quiet();
	return res.exitCode === 0 ? res.stdout.toString().trim() : "uncommitted";
}

export async function planMirror({ root, kits, owner = DEFAULT_OWNER }: MirrorConfig): Promise<MirrorPlan[]> {
	const templatesDir = path.join(root, "templates");
	const selected =
		kits && kits.length > 0 ? kits : getAllTemplates(templatesDir).map((template) => kitName(template));
	const sha = await sourceSha(root);
	return selected.map((kit) => {
		const source = path.join(templatesDir, `${kit}${TEMPLATE_DIRECTORY_SUFFIX}`);
		if (!fs.existsSync(path.join(source, "package.json"))) throw new Error(`No template at ${source}`);
		return {
			kit,
			repo: `${owner}/${repoName(kit)}`,
			source,
			files: walkFiles(source, new Set(MIRROR_EXCLUDES)).filter((f) => !MIRROR_EXCLUDES.includes(f)),
			message: `Mirror templates/${repoName(kit)} from ${owner}/kits@${sha}`,
		};
	});
}

async function mirrorOne(root: string, plan: MirrorPlan): Promise<string> {
	const { repo, source, message, kit } = plan;
	const dest = path.join(root, ".tmp", "mirror", kit);

	if ((await $`gh repo view ${repo} --json name`.nothrow().quiet()).exitCode !== 0) {
		const pkg = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf-8")) as {
			description?: string;
		};
		await $`gh repo create ${repo} --public --description ${pkg.description ?? ""}`;
	}
	if (!fs.existsSync(path.join(dest, ".git"))) {
		fs.mkdirSync(path.dirname(dest), { recursive: true });
		await $`gh repo clone ${repo} ${dest}`;
	}
	await $`git -C ${dest} fetch origin`;
	const hasMain =
		(await $`git -C ${dest} rev-parse --verify --quiet origin/main`.nothrow().quiet()).exitCode === 0;
	if (hasMain) await $`git -C ${dest} checkout -B main origin/main`;
	else await $`git -C ${dest} checkout -B main`;

	const excludes = MIRROR_EXCLUDES.flatMap((e) => ["--exclude", e]);
	await $`rsync -a --delete ${excludes} ${`${source}/`} ${`${dest}/`}`;
	await $`git -C ${dest} add -A`;
	const status = (await $`git -C ${dest} status --porcelain`.quiet()).stdout.toString().trim();
	if (status === "") return `- ${repo}: no changes`;
	await $`git -C ${dest} commit -m ${message}`;
	await $`git -C ${dest} push origin main`;
	return `- ✅ ${repo}: pushed`;
}

export async function mirror(config: MirrorConfig): Promise<string> {
	const plans = await planMirror(config);
	if (config.dryRun) {
		return plans
			.map((p) =>
				[
					`- ${p.repo} (dry run, nothing pushed)`,
					`  commit: ${p.message}`,
					`  files (${p.files.length}):`,
					...p.files.map((f) => `    - ${f}`),
				].join("\n"),
			)
			.join("\n");
	}
	const results: string[] = [];
	for (const plan of plans) results.push(await mirrorOne(config.root, plan));
	return results.join("\n");
}
