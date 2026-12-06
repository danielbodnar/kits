// Reads JSONC and edits values in place as text, so comments and layout outside the
// edited value survive. Bun.JSONC parses but has no writer that keeps comments.

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

type ObjectNode = { kind: "object"; start: number; end: number; props: Prop[] };
type ArrayNode = { kind: "array"; start: number; end: number; items: Node[] };
type ScalarNode = { kind: "scalar"; start: number; end: number };
type Node = ObjectNode | ArrayNode | ScalarNode;
type Prop = { key: string; keyStart: number; node: Node };

export function parseJsonc(text: string): unknown {
	return Bun.JSONC.parse(text);
}

// Builds a span tree of the document. Throws on malformed input.
function parseTree(text: string): Node {
	let i = 0;
	const fail = (what: string): never => {
		throw new Error(`Invalid JSONC at offset ${i}: ${what}`);
	};
	const skip = () => {
		while (i < text.length) {
			const c = text[i];
			if (c === " " || c === "\t" || c === "\n" || c === "\r") i++;
			else if (text.startsWith("//", i)) {
				const nl = text.indexOf("\n", i);
				i = nl === -1 ? text.length : nl + 1;
			} else if (text.startsWith("/*", i)) {
				const close = text.indexOf("*/", i + 2);
				if (close === -1) fail("unclosed comment");
				i = close + 2;
			} else break;
		}
	};
	const readString = (): string => {
		const start = i;
		i++;
		while (i < text.length && text[i] !== '"') i += text[i] === "\\" ? 2 : 1;
		if (i >= text.length) fail("unclosed string");
		i++;
		return JSON.parse(text.slice(start, i)) as string;
	};
	const value = (): Node => {
		skip();
		const start = i;
		const c = text[i];
		if (c === "{") {
			i++;
			const props: Prop[] = [];
			for (;;) {
				skip();
				if (text[i] === "}") break;
				if (text[i] !== '"') fail("expected property name");
				const keyStart = i;
				const key = readString();
				skip();
				if (text[i] !== ":") fail("expected ':'");
				i++;
				props.push({ key, keyStart, node: value() });
				skip();
				if (text[i] === ",") i++;
				else if (text[i] !== "}") fail("expected ',' or '}'");
			}
			i++;
			return { kind: "object", start, end: i, props };
		}
		if (c === "[") {
			i++;
			const items: Node[] = [];
			for (;;) {
				skip();
				if (text[i] === "]") break;
				items.push(value());
				skip();
				if (text[i] === ",") i++;
				else if (text[i] !== "]") fail("expected ',' or ']'");
			}
			i++;
			return { kind: "array", start, end: i, items };
		}
		if (c === '"') {
			readString();
			return { kind: "scalar", start, end: i };
		}
		const m = /^(true|false|null|-?\d+(\.\d+)?([eE][+-]?\d+)?)/.exec(text.slice(i));
		if (!m) fail("unexpected token");
		i += (m as RegExpExecArray)[0].length;
		return { kind: "scalar", start, end: i };
	};
	const root = value();
	skip();
	if (i !== text.length) fail("trailing content");
	return root;
}

function indentUnit(text: string): string {
	const m = /\n([\t ]+)\S/.exec(text);
	if (!m) return "\t";
	const ws = (m as RegExpExecArray)[1] as string;
	return ws.startsWith("\t") ? "\t" : ws;
}

function lineIndent(text: string, pos: number): string {
	const lineStart = text.lastIndexOf("\n", pos - 1) + 1;
	return (/^[\t ]*/.exec(text.slice(lineStart)) as RegExpExecArray)[0];
}

function render(value: JsonValue, base: string, unit: string): string {
	return JSON.stringify(value, null, unit).replace(/\n/g, `\n${base}`);
}

function nest(path: string[], value: JsonValue): JsonValue {
	return path.reduceRight<JsonValue>((acc, key) => ({ [key]: acc }), value);
}

function splice(text: string, start: number, end: number, insert: string): string {
	return text.slice(0, start) + insert + text.slice(end);
}

function insertProp(text: string, obj: ObjectNode, key: string, value: JsonValue, unit: string): string {
	const parentIndent = lineIndent(text, obj.start);
	const last = obj.props.at(-1);
	if (!last) {
		const body = { [key]: value };
		return splice(text, obj.start, obj.end, render(body, parentIndent, unit));
	}
	const childIndent = lineIndent(text, last.keyStart);
	const entry = `${JSON.stringify(key)}: ${render(value, childIndent, unit)}`;
	const nl = text.indexOf("\n", last.node.end);
	const rest = nl === -1 ? "" : text.slice(last.node.end, nl);
	// Last property ends its line (optionally with a comma and a line comment): add a new line.
	const tail = /^\s*(,)?\s*(\/\/.*)?$/.exec(rest);
	if (nl !== -1 && nl < obj.end && tail) {
		const withEntry = splice(text, nl + 1, nl + 1, `${childIndent}${entry}\n`);
		return tail[1] ? withEntry : splice(withEntry, last.node.end, last.node.end, ",");
	}
	// Single-line object: insert inline.
	return splice(text, last.node.end, last.node.end, `, ${JSON.stringify(key)}: ${JSON.stringify(value)}`);
}

// Sets the value at `path`, creating missing objects. Only the edited value's text changes.
export function setJsoncValue(text: string, path: string[], value: JsonValue): string {
	const unit = indentUnit(text);
	let node = parseTree(text);
	for (const [idx, key] of path.entries()) {
		if (node.kind !== "object") {
			const indent = lineIndent(text, node.start);
			return splice(text, node.start, node.end, render(nest(path.slice(idx), value), indent, unit));
		}
		const prop: Prop | undefined = node.props.findLast((p) => p.key === key);
		if (!prop) return insertProp(text, node, key, nest(path.slice(idx + 1), value), unit);
		node = prop.node;
	}
	return splice(text, node.start, node.end, render(value, lineIndent(text, node.start), unit));
}
