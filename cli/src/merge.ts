// Deep merge for manifests. Objects merge key by key, later sources win. Arrays of
// primitives are unioned in order; any other array is replaced by the later one.

import { isRecord } from "./util";

const isPrimitive = (v: unknown) => v === null || ["string", "number", "boolean"].includes(typeof v);

export function deepMerge(...sources: unknown[]): unknown {
	return sources.reduce<unknown>((acc, next) => mergeTwo(acc, next), undefined);
}

function mergeTwo(a: unknown, b: unknown): unknown {
	if (b === undefined) return a;
	if (isRecord(a) && isRecord(b)) {
		const out: Record<string, unknown> = { ...a };
		for (const [key, value] of Object.entries(b)) out[key] = mergeTwo(a[key], value);
		return out;
	}
	if (Array.isArray(a) && Array.isArray(b) && [...a, ...b].every(isPrimitive)) {
		return [...new Set([...a, ...b])];
	}
	return b;
}

// Returns a copy with the named maps' keys in alphabetical order.
export function sortKeys(obj: Record<string, unknown>, fields: string[]): Record<string, unknown> {
	const out = { ...obj };
	for (const field of fields) {
		const map = out[field];
		if (isRecord(map))
			out[field] = Object.fromEntries(Object.entries(map).toSorted(([x], [y]) => x.localeCompare(y)));
	}
	return out;
}
