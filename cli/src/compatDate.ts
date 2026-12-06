// Resolves the target compatibility date from the latest workerd release on npm.
// TARGET_COMPATIBILITY_DATE overrides it.

import { fetchWithRetries } from "./util";

const WORKERD_LATEST = "https://registry.npmjs.org/workerd/latest";

// workerd versions look like 1.YYYYMMDD.N.
export function dateFromWorkerdVersion(version: string): string {
	const m = /^1\.(\d{4})(\d{2})(\d{2})\.\d+$/.exec(version);
	if (!m) throw new Error(`Unexpected workerd version "${version}"`);
	return `${m[1]}-${m[2]}-${m[3]}`;
}

let cached: Promise<string> | undefined;

export function targetCompatibilityDate(): Promise<string> {
	const override = process.env.TARGET_COMPATIBILITY_DATE;
	if (override) {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(override)) {
			throw new Error(`TARGET_COMPATIBILITY_DATE must be YYYY-MM-DD, got "${override}"`);
		}
		return Promise.resolve(override);
	}
	cached ??= fetchWithRetries(WORKERD_LATEST).then(async (res) => {
		if (!res.ok) throw new Error(`${WORKERD_LATEST} returned ${res.status}`);
		const { version } = (await res.json()) as { version: string };
		return dateFromWorkerdVersion(version);
	});
	return cached;
}
