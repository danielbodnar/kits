// Installs, builds and deploys each template as its own live demo Worker, one at a time.

import { hasScript, runSteps, type Step } from "./run";
import { getAllTemplates } from "./util";

export type DeployLiveDemosConfig = {
	templateDirectory: string;
	dryRun: boolean;
};

export async function deployLiveDemos({ templateDirectory, dryRun }: DeployLiveDemosConfig): Promise<string> {
	const done: string[] = [];
	for (const { name, path: cwd } of getAllTemplates(templateDirectory)) {
		const steps: Step[] = [
			{ cmd: ["bun", "install", "--frozen-lockfile"], cwd },
			...(hasScript(cwd, "build") ? [{ cmd: ["bun", "run", "build"], cwd }] : []),
			{ cmd: ["bun", "run", "deploy"], cwd },
		];
		const log = await runSteps(steps, dryRun);
		done.push(dryRun ? log.map((l) => `- ${l}`).join("\n") : `- ✅ ${name}`);
	}
	return done.join("\n");
}
