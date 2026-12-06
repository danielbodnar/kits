// Tests for in-place JSONC edits: values change, comments and layout stay.

import { describe, expect, test } from "bun:test";
import { parseJsonc, setJsoncValue } from "../src/jsonc";

const source = `// top comment
{
	"name": "x", // trailing comment
	/* block */
	"observability": {
		"enabled": false
	}
}
`;

describe("setJsoncValue", () => {
	test("replaces an existing value and keeps comments", () => {
		const out = setJsoncValue(source, ["name"], "y");
		expect(out).toContain('"name": "y", // trailing comment');
		expect(out).toContain("// top comment");
		expect(out).toContain("/* block */");
	});

	test("adds nested keys to an existing object", () => {
		let out = setJsoncValue(source, ["observability", "enabled"], true);
		out = setJsoncValue(out, ["observability", "logs", "invocation_logs"], true);
		expect(parseJsonc(out)).toEqual({
			name: "x",
			observability: { enabled: true, logs: { invocation_logs: true } },
		});
		expect(out).toContain('\t\t"logs": {\n\t\t\t"invocation_logs": true\n\t\t}');
	});

	test("adds a top-level key after a commented last property", () => {
		const text = '{\n\t"a": 1 // one\n}\n';
		const out = setJsoncValue(text, ["b"], { c: true });
		expect(out).toBe('{\n\t"a": 1, // one\n\t"b": {\n\t\t"c": true\n\t}\n}\n');
	});

	test("adds a key to a single-line object", () => {
		const out = setJsoncValue('{ "placement": { "mode": "off" } }', ["cache", "enabled"], true);
		expect(parseJsonc(out)).toEqual({ placement: { mode: "off" }, cache: { enabled: true } });
	});

	test("replaces a non-object value on the path", () => {
		const out = setJsoncValue('{\n\t"observability": true\n}\n', ["observability", "enabled"], true);
		expect(parseJsonc(out)).toEqual({ observability: { enabled: true } });
	});

	test("fills an empty object", () => {
		expect(parseJsonc(setJsoncValue("{}", ["a"], 1))).toEqual({ a: 1 });
	});
});
