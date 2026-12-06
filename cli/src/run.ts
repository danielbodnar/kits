// Runs a list of shell steps in a template folder, or prints them in dry-run mode.

import fs from "node:fs";
import path from "node:path";
import { isRecord } from "./util";

export type Step = { cmd: string[]; cwd: string };

export async function runSteps(steps: Step[], dryRun: boolean): Promise<string[]> {
	const log: string[] = [];
	for (const { cmd, cwd } of steps) {
		const line = `${cwd}: ${cmd.join(" ")}`;
		log.push(line);
		if (dryRun) continue;
		console.log(`Running ${line}`);
		const proc = Bun.spawn(cmd, { cwd, stdio: ["inherit", "inherit", "inherit"] });
		const code = await proc.exited;
		if (code !== 0) throw new Error(`Failed (${code}): ${line}`);
	}
	return log;
}

export function hasScript(templatePath: string, script: string): boolean {
	const pkg = JSON.parse(fs.readFileSync(path.join(templatePath, "package.json"), "utf-8")) as unknown;
	return isRecord(pkg) && isRecord(pkg.scripts) && typeof pkg.scripts[script] === "string";
}
