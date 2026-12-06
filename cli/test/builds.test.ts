// Tests for builds connect --dry-run: prints the Workers Builds requests and calls no API.

import { describe, expect, test } from "bun:test";
import { buildsConnect, connectPayload } from "../src/builds";

describe("builds connect", () => {
	test("payload has Bun commands, previews and build caching", () => {
		const payload = connectPayload("appx-sh", "oat-template", {
			scriptTag: "tag",
			ownerId: "1",
			repoId: "2",
			buildToken: "tok",
		});
		const settings = {
			build_command: "bun install --frozen-lockfile && bun run build",
			build_token_uuid: "tok",
			root_directory: "/",
			build_caching_enabled: true,
			path_includes: ["*"],
			path_excludes: [],
		};
		expect(payload).toEqual({
			script_tag: "tag",
			git_repository: {
				provider_type: "github",
				provider_account_id: "1",
				provider_account_name: "appx-sh",
				repo_id: "2",
				repo_name: "oat-template",
				branch: "main",
			},
			production_settings: { ...settings, deploy_command: "bun run deploy" },
			previews_enabled: true,
			previews_base_config: { ...settings, deploy_command: "bun run preview:deploy" },
		});
	});

	test("--dry-run prints the requests without credentials or network", async () => {
		const originalFetch = globalThis.fetch;
		globalThis.fetch = (() => {
			throw new Error("network used in dry run");
		}) as unknown as typeof fetch;
		try {
			const output = await buildsConnect({
				kit: "oat",
				dryRun: true,
				env: { CLOUDFLARE_ACCOUNT_ID: "acct" },
			});
			const base = "https://api.cloudflare.com/client/v4/accounts/acct";
			expect(output).toContain(`GET ${base}/workers/scripts`);
			expect(output).toContain(`GET ${base}/builds/tokens`);
			expect(output).toContain(`POST ${base}/builds/workers\n`);
			expect(output).toContain('"repo_name": "oat-template"');
			expect(output).toContain('"deploy_command": "bun run deploy"');
			expect(output).toContain('"deploy_command": "bun run preview:deploy"');
			expect(output).toContain('"build_command": "bun install --frozen-lockfile && bun run build"');
			expect(output).toContain('"build_caching_enabled": true');
			expect(output).toContain('"root_directory": "/"');
			expect(output).toContain('"branch": "main"');
		} finally {
			globalThis.fetch = originalFetch;
		}
	});

	test("a real run needs an API token", async () => {
		await expect(
			buildsConnect({ kit: "oat", dryRun: false, env: { CLOUDFLARE_ACCOUNT_ID: "acct" } }),
		).rejects.toThrow("CLOUDFLARE_API_TOKEN");
	});
});
