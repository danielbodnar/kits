#!/usr/bin/env bun
// Entry point for the templates CLI: a small node:util parseArgs dispatcher with help per command.

import path from "node:path";
import { parseArgs } from "node:util";
import { buildsConnect } from "./builds";
import { deployLiveDemos } from "./deployLiveDemos";
import { generate, generateSummary } from "./generate";
import { lint } from "./lint";
import { mirror } from "./mirror";
import { preview } from "./preview";
import { actionWithSummary } from "./util";
import { validateD2CButtons } from "./validateD2CButtons";
import { validateLiveDemoLinks } from "./validateLiveDemoLinks";

type OptionSpec = { type: "boolean" | "string"; description: string; default?: string };
type Values = Record<string, string | boolean | undefined>;

type Command = {
	summary: string;
	args: string;
	options: Record<string, OptionSpec>;
	run: (positionals: string[], values: Values) => Promise<void>;
};

const TEMPLATES_DIR = "templates";
const dryRun: OptionSpec = { type: "boolean", description: "print what would happen and change nothing" };
const owner: OptionSpec = {
	type: "string",
	description: "GitHub owner of the template repositories",
	default: "appx-sh",
};
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

export const COMMANDS: Record<string, Command> = {
	lint: {
		summary: "find and fix template style problems",
		args: `[path-to-template(s)]   (default: ${TEMPLATES_DIR})`,
		options: { fix: { type: "boolean", description: "fix problems that can be fixed automatically" } },
		run: (pos, v) =>
			actionWithSummary("Lint", () =>
				lint({ templateDirectory: pos[0] ?? TEMPLATES_DIR, fix: v.fix === true }),
			),
	},
	"validate-d2c-buttons": {
		summary: "check every README's Deploy to Cloudflare button points at the kit's own repository",
		args: `[path-to-template(s)]   (default: ${TEMPLATES_DIR})`,
		options: { owner },
		run: (pos, v) =>
			actionWithSummary("Validate Deploy to Cloudflare buttons", () =>
				validateD2CButtons({ templateDirectory: pos[0] ?? TEMPLATES_DIR, owner: str(v.owner) }),
			),
	},
	"validate-live-demo-links": {
		summary: "check every template's live demo returns 200",
		args: `[path-to-template(s)]   (default: ${TEMPLATES_DIR})`,
		options: {
			subdomain: {
				type: "string",
				description: "workers.dev subdomain of the demo account (or env WORKERS_SUBDOMAIN)",
			},
		},
		run: (pos, v) => {
			const subdomain = str(v.subdomain) ?? process.env.WORKERS_SUBDOMAIN;
			if (!subdomain) throw new UsageError("validate-live-demo-links needs --subdomain or WORKERS_SUBDOMAIN");
			return actionWithSummary("Validate live demo links", () =>
				validateLiveDemoLinks({ templateDirectory: pos[0] ?? TEMPLATES_DIR, subdomain }),
			);
		},
	},
	preview: {
		summary: "upload a Workers Preview of each template (bun run preview:deploy)",
		args: `[path-to-template(s)]   (default: ${TEMPLATES_DIR})`,
		options: {
			"dry-run": dryRun,
			pr: { type: "string", description: "pull request number to comment on with gh" },
		},
		run: (pos, v) =>
			actionWithSummary("Preview", () =>
				preview({ templateDirectory: pos[0] ?? TEMPLATES_DIR, dryRun: v["dry-run"] === true, pr: str(v.pr) }),
			),
	},
	"deploy-live-demos": {
		summary: "install, build and deploy each template as its live demo",
		args: `[path-to-template(s)]   (default: ${TEMPLATES_DIR})`,
		options: { "dry-run": dryRun },
		run: (pos, v) =>
			actionWithSummary("Deploy live demos", () =>
				deployLiveDemos({ templateDirectory: pos[0] ?? TEMPLATES_DIR, dryRun: v["dry-run"] === true }),
			),
	},
	generate: {
		summary: "generate templates/<kit>-template from core/ and kits/<kit>/",
		args: "[kit...]   (default: every kit with a kit.json)",
		options: {
			check: {
				type: "boolean",
				description: "write nothing; exit 1 and list stale files if output is out of date",
			},
			root: { type: "string", description: "monorepo root", default: "." },
		},
		run: (pos, v) => {
			const root = path.resolve(str(v.root) ?? ".");
			const check = v.check === true;
			return actionWithSummary("Generate", () =>
				generateSummary(generate({ root, kits: pos, check }), root, check),
			);
		},
	},
	mirror: {
		summary: "push templates/<kit>-template to <owner>/<kit>-template with the local gh login",
		args: "[kit...]   (default: every template)",
		options: {
			"dry-run": dryRun,
			owner,
			root: { type: "string", description: "monorepo root", default: "." },
		},
		run: (pos, v) =>
			actionWithSummary("Mirror", () =>
				mirror({
					root: path.resolve(str(v.root) ?? "."),
					kits: pos,
					dryRun: v["dry-run"] === true,
					owner: str(v.owner),
				}),
			),
	},
	builds: {
		summary: "connect <owner>/<kit>-template to its Worker with Workers Builds",
		args: "connect <kit>",
		options: {
			"dry-run": dryRun,
			owner,
			worker: { type: "string", description: "Worker name (default: <kit>-template)" },
			"build-token": { type: "string", description: "build token UUID (default: the account's first)" },
		},
		run: (pos, v) => {
			const [sub, kit] = pos;
			if (sub !== "connect" || !kit || pos.length !== 2)
				throw new UsageError("usage: templates builds connect <kit>");
			return actionWithSummary("Workers Builds", () =>
				buildsConnect({
					kit,
					dryRun: v["dry-run"] === true,
					owner: str(v.owner),
					worker: str(v.worker),
					buildToken: str(v["build-token"]),
				}),
			);
		},
	},
};

class UsageError extends Error {}

function commandHelp(name: string, cmd: Command): string {
	const opts = Object.entries(cmd.options).map(
		([flag, o]) =>
			`  --${flag}${o.type === "string" ? " <value>" : ""}`.padEnd(28) +
			`${o.description}${o.default ? ` (default: ${o.default})` : ""}`,
	);
	return [
		`Usage: templates ${name} [options] ${cmd.args}`,
		"",
		cmd.summary,
		"",
		"Options:",
		...opts,
		`${"  -h, --help".padEnd(28)}show this help`,
	].join("\n");
}

function mainHelp(): string {
	const width = Math.max(...Object.keys(COMMANDS).map((k) => k.length)) + 4;
	return [
		"Usage: templates <command> [options]",
		"",
		"A CLI for generating, checking and publishing the kit templates.",
		"",
		"Commands:",
		...Object.entries(COMMANDS).map(([name, c]) => `  ${name.padEnd(width)}${c.summary}`),
		`  ${"help [command]".padEnd(width)}show help for a command`,
	].join("\n");
}

export async function main(argv: string[]): Promise<number> {
	const [name, ...rest] = argv;
	if (!name || name === "--help" || name === "-h") {
		console.log(mainHelp());
		return 0;
	}
	if (name === "help") {
		const target = rest[0];
		const cmd = target ? COMMANDS[target] : undefined;
		console.log(target && cmd ? commandHelp(target, cmd) : mainHelp());
		return target && !cmd ? 1 : 0;
	}
	const cmd = COMMANDS[name];
	if (!cmd) {
		console.error(`Unknown command "${name}".\n\n${mainHelp()}`);
		return 1;
	}
	try {
		const options = Object.fromEntries(Object.entries(cmd.options).map(([k, o]) => [k, { type: o.type }]));
		const { values, positionals } = parseArgs({
			args: rest,
			options: { ...options, help: { type: "boolean", short: "h" } },
			allowPositionals: true,
			strict: true,
		});
		if (values.help) {
			console.log(commandHelp(name, cmd));
			return 0;
		}
		await cmd.run(positionals, values as Values);
		return 0;
	} catch (err) {
		const isUsage =
			err instanceof UsageError || (err as { code?: string }).code?.startsWith("ERR_PARSE_ARGS");
		if (!isUsage) throw err;
		console.error(`${(err as Error).message}\n\n${commandHelp(name, cmd)}`);
		return 2;
	}
}

if (import.meta.main) {
	process.exit(await main(Bun.argv.slice(2)));
}
