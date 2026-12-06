// Closes open issues labelled `issue: needs repro` with no activity for DAYS_INACTIVE days.
//
// Inputs:  --repo <owner/name> (required), --dry-run to list without closing.
//          GH_TOKEN: a token that can comment on and close issues.
// Needs:   the gh CLI.
// Run:     GH_TOKEN=... bun .github/scripts/stale-issues.ts --repo danielbodnar/kits --dry-run

import { parseArgs } from "node:util";

const LABEL = "issue: needs repro";
const DAYS_INACTIVE = 3;
const COMMENT = `Closing this because it has had no activity for ${DAYS_INACTIVE} days and still has no reproduction. Comment with one and it can be reopened.`;

const { values } = parseArgs({
	options: { repo: { type: "string" }, "dry-run": { type: "boolean", default: false } },
});

const repo = values.repo;
if (!repo) {
	console.error("Usage: bun .github/scripts/stale-issues.ts --repo <owner/name> [--dry-run]");
	process.exit(1);
}

async function gh(...args: string[]): Promise<string> {
	const proc = Bun.spawn(["gh", ...args], { stdout: "pipe", stderr: "inherit" });
	const out = await new Response(proc.stdout).text();
	if ((await proc.exited) !== 0) throw new Error(`gh ${args.join(" ")} failed`);
	return out;
}

const cutoff = Date.now() - DAYS_INACTIVE * 24 * 60 * 60 * 1000;
const issues = JSON.parse(
	await gh(
		"issue",
		"list",
		"--repo",
		repo,
		"--label",
		LABEL,
		"--state",
		"open",
		"--json",
		"number,updatedAt",
		"--limit",
		"500",
	),
) as { number: number; updatedAt: string }[];

const stale = issues.filter((issue) => Date.parse(issue.updatedAt) < cutoff).map((issue) => issue.number);
console.log(`${stale.length} stale issue(s): ${stale.map((n) => `#${n}`).join(", ") || "none"}`);

if (!values["dry-run"]) {
	for (const number of stale) {
		await gh(
			"issue",
			"close",
			String(number),
			"--repo",
			repo,
			"--reason",
			"not planned",
			"--comment",
			COMMENT,
		);
		console.log(`Closed #${number}`);
	}
}
