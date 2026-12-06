// Uploads a Workers Preview for each template (`bun run preview:deploy`, which runs
// `wrangler preview`) and, with --pr, comments the result on the pull request through `gh`.

import { hasScript, runSteps, type Step } from "./run";
import { getAllTemplates } from "./util";

export type PreviewConfig = {
	templateDirectory: string;
	dryRun: boolean;
	pr?: string;
};

export async function preview({ templateDirectory, dryRun, pr }: PreviewConfig): Promise<string> {
	const lines: string[] = [];
	for (const { name, path: cwd } of getAllTemplates(templateDirectory)) {
		const steps: Step[] = [
			{ cmd: ["bun", "install", "--frozen-lockfile"], cwd },
			...(hasScript(cwd, "build") ? [{ cmd: ["bun", "run", "build"], cwd }] : []),
			{ cmd: ["bun", "run", "preview:deploy"], cwd },
		];
		const log = await runSteps(steps, dryRun);
		lines.push(dryRun ? log.map((l) => `- ${l}`).join("\n") : `- ✅ ${name}: preview uploaded`);
	}
	const body = lines.join("\n");
	if (pr && !dryRun && body) {
		await runSteps(
			[{ cmd: ["gh", "pr", "comment", pr, "--body", `Workers Previews\n\n${body}`], cwd: "." }],
			false,
		);
	}
	return body;
}
