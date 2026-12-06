// Better Auth on the shared D1 database through Drizzle. Built per request because the
// D1 binding and the public origin are only known inside a request.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import { schema } from "./schema";

export function createAuth(env: Env & { BETTER_AUTH_SECRET?: string }, origin: string) {
	const db = drizzle(env.DB, { schema });
	return betterAuth({
		baseURL: origin,
		secret: env.BETTER_AUTH_SECRET,
		database: drizzleAdapter(db, { provider: "sqlite", schema }),
		user: { modelName: "app_user" },
		session: { modelName: "app_session" },
		account: { modelName: "app_account" },
		verification: { modelName: "app_verification" },
		emailAndPassword: { enabled: true },
	});
}
