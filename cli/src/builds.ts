// Connects <owner>/<kit>-template to its Worker with Workers Builds through the Cloudflare API:
// main builds and deploys with Bun, other branches upload Previews, build caching on.
// Endpoints: https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/

import { $ } from "bun";
import { DEFAULT_OWNER, repoName } from "./deployButton";
import { handleCloudflareResponse, isRecord } from "./util";

export const BUILD_COMMAND = "bun install --frozen-lockfile && bun run build";
export const DEPLOY_COMMAND = "bun run deploy";
export const PREVIEW_DEPLOY_COMMAND = "bun run preview:deploy";

const API = "https://api.cloudflare.com/client/v4";

export type BuildsConnectConfig = {
	kit: string;
	dryRun: boolean;
	owner?: string;
	worker?: string;
	buildToken?: string;
	env?: Record<string, string | undefined>;
};

export type ApiRequest = { method: "GET" | "POST" | "PATCH"; url: string; body?: unknown };

type Ids = { scriptTag: string; ownerId: string; repoId: string; buildToken: string };

export function buildSettings(deployCommand: string, buildToken: string) {
	return {
		build_command: BUILD_COMMAND,
		deploy_command: deployCommand,
		build_token_uuid: buildToken,
		root_directory: "/",
		build_caching_enabled: true,
		path_includes: ["*"],
		path_excludes: [],
	};
}

export function connectPayload(owner: string, repo: string, ids: Ids) {
	return {
		script_tag: ids.scriptTag,
		git_repository: {
			provider_type: "github",
			provider_account_id: ids.ownerId,
			provider_account_name: owner,
			repo_id: ids.repoId,
			repo_name: repo,
			branch: "main",
		},
		production_settings: buildSettings(DEPLOY_COMMAND, ids.buildToken),
		previews_enabled: true,
		previews_base_config: buildSettings(PREVIEW_DEPLOY_COMMAND, ids.buildToken),
	};
}

function formatRequest(r: ApiRequest): string {
	return [`${r.method} ${r.url}`, ...(r.body === undefined ? [] : [JSON.stringify(r.body, null, 2)])].join(
		"\n",
	);
}

async function cf(token: string, r: ApiRequest): Promise<Response> {
	return fetch(r.url, {
		method: r.method,
		headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
		body: r.body === undefined ? undefined : JSON.stringify(r.body),
	});
}

async function githubId(apiPath: string): Promise<string> {
	const out = await $`gh api ${apiPath} --jq .id`.quiet();
	return out.stdout.toString().trim();
}

export async function buildsConnect(config: BuildsConnectConfig): Promise<string> {
	const env = config.env ?? process.env;
	const owner = config.owner ?? DEFAULT_OWNER;
	const repo = repoName(config.kit);
	const worker = config.worker ?? repo;
	const account = env.CLOUDFLARE_ACCOUNT_ID ?? (config.dryRun ? "<CLOUDFLARE_ACCOUNT_ID>" : undefined);
	const token = env.CLOUDFLARE_API_TOKEN;
	if (!account) throw new Error("Set CLOUDFLARE_ACCOUNT_ID.");
	if (!token && !config.dryRun)
		throw new Error(
			"Set CLOUDFLARE_API_TOKEN (a user-owned token with Workers Builds Configuration: Edit and Workers Scripts: Read).",
		);

	const base = `${API}/accounts/${account}`;
	const lookups: ApiRequest[] = [
		{ method: "GET", url: `${base}/workers/scripts` },
		{ method: "GET", url: `${base}/builds/tokens` },
	];

	if (config.dryRun) {
		const ids: Ids = {
			scriptTag: `<tag of Worker ${worker}>`,
			ownerId: `<GitHub id of ${owner}>`,
			repoId: `<GitHub id of ${owner}/${repo}>`,
			buildToken: config.buildToken ?? "<first build_token_uuid from GET builds/tokens>",
		};
		const requests: ApiRequest[] = [
			...lookups,
			{ method: "GET", url: `${base}/builds/workers/${ids.scriptTag}` },
			{ method: "POST", url: `${base}/builds/workers`, body: connectPayload(owner, repo, ids) },
		];
		return [
			"Dry run. These requests would be sent (PATCH to builds/workers/<tag> instead of POST if the Worker already has a build configuration):",
			`GitHub ids from: gh api users/${owner}, gh api repos/${owner}/${repo}`,
			...requests.map(formatRequest),
		].join("\n\n");
	}

	const apiToken = token as string;
	const scripts = (await handleCloudflareResponse(await cf(apiToken, lookups[0] as ApiRequest))) as {
		result?: Array<{ id?: string; tag?: string }>;
	};
	const scriptTag = scripts.result?.find((s) => s.id === worker)?.tag;
	if (!scriptTag)
		throw new Error(
			`Worker "${worker}" not found in account ${account}. Deploy it once before connecting Builds.`,
		);

	let buildToken = config.buildToken;
	if (!buildToken) {
		const tokens = (await handleCloudflareResponse(await cf(apiToken, lookups[1] as ApiRequest))) as {
			result?: Array<{ build_token_uuid?: string }>;
		};
		buildToken = tokens.result?.[0]?.build_token_uuid;
		if (!buildToken)
			throw new Error("No build token in this account. Create one in the dashboard, or pass --build-token.");
	}

	const ids: Ids = {
		scriptTag,
		ownerId: await githubId(`users/${owner}`),
		repoId: await githubId(`repos/${owner}/${repo}`),
		buildToken,
	};
	const payload = connectPayload(owner, repo, ids);
	const existing = await cf(apiToken, { method: "GET", url: `${base}/builds/workers/${scriptTag}` });
	const { script_tag: _, ...patchBody } = payload;
	const request: ApiRequest = existing.ok
		? { method: "PATCH", url: `${base}/builds/workers/${scriptTag}`, body: patchBody }
		: { method: "POST", url: `${base}/builds/workers`, body: payload };
	const result = await handleCloudflareResponse(await cf(apiToken, request));
	const ok = isRecord(result) && result.success === true;
	return `- ${ok ? "✅" : "❌"} ${owner}/${repo} -> Worker ${worker} (${request.method} ${request.url})`;
}
