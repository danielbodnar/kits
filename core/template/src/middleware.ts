// Seeds the entries in seed/seed.json on the first request to a fresh database.
// EmDash's own first boot creates collections, menus and settings but leaves entries to its
// setup wizard; a fresh deploy should show its landing, docs and blog content straight away.
// applySeed with onConflict "skip" is idempotent, so concurrent first requests are safe.
import { defineMiddleware } from "astro:middleware";
import { getDb } from "emdash/runtime";
import { applySeed, loadSeed, validateSeed } from "emdash/seed";

const SEEDED = "appx:content_seeded";
let seeded = false;

export const onRequest = defineMiddleware(async ({ locals }, next) => {
	const emdash = locals.emdash;
	if (!seeded && emdash) {
		const db = await getDb();
		const row = await db.selectFrom("options").select("value").where("name", "=", SEEDED).executeTakeFirst();
		if (row) {
			seeded = true;
		} else {
			const seed = await loadSeed();
			if (validateSeed(seed).valid) {
				await applySeed(db, seed, {
					includeContent: true,
					onConflict: "skip",
					storage: emdash.storage ?? undefined,
				});
				await db
					.insertInto("options")
					.values({ name: SEEDED, value: "true", revision: crypto.randomUUID() })
					.onConflict((oc) => oc.column("name").doNothing())
					.execute();
				seeded = true;
			}
		}
	}
	return next();
});
