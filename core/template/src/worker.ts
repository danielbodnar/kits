// Worker entry. Requests for the API, the MCP server and OAuth discovery go to Hono;
// everything else goes to Astro and EmDash through EmDashWorker, which also keeps
// scheduled publishing and Workers Cache purges. EmDash's first-admin setup sits behind
// the SETUP_TOKEN gate.
import { EmDashWorker } from "@emdash-cms/cloudflare/worker";
import { api } from "./api/app";
import { setupGate } from "./setup-gate";

export { EmDashRoom, EmDashRoomSite, PluginBridge } from "@emdash-cms/cloudflare/worker";

const HONO_PATHS = /^\/(api(\/|$)|mcp(\/|$)|\.well-known\/oauth-)/;

export default class Worker extends EmDashWorker {
	override fetch(request: Request): Response | Promise<Response> {
		const env = this.env as Env & { SETUP_TOKEN?: string };
		if (HONO_PATHS.test(new URL(request.url).pathname)) return api.fetch(request, env, this.ctx);
		return setupGate(request, env) ?? super.fetch(request);
	}
}
