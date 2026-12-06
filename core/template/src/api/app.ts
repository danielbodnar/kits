// HTTP API, served under /api by the Worker entry (src/worker.ts) ahead of Astro and EmDash.
import { Hono } from "hono";
import { createAuth } from "../auth/auth";

type Bindings = Env & { BETTER_AUTH_SECRET?: string };

export const api = new Hono<{ Bindings: Bindings }>().basePath("/api");

api.on(["GET", "POST"], "/auth/*", (c) => createAuth(c.env, new URL(c.req.url).origin).handler(c.req.raw));

api.get("/v1/health", async (c) => {
	const db = await c.env.DB.prepare("select 1 as ok").first<{ ok: number }>();
	return c.json({ status: db?.ok === 1 ? "ok" : "degraded" });
});

api.notFound((c) => c.json({ error: "not_found" }, 404));
