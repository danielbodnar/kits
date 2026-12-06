// Gates EmDash's first-admin setup behind the SETUP_TOKEN secret. Without it, whoever opens
// /_emdash/admin/setup first on a fresh deploy becomes the site's administrator.
//
// Opening /_emdash/admin/setup?setup_token=<token> stores the token in an HttpOnly cookie
// scoped to /_emdash; every setup API call must carry that cookie. With no SETUP_TOKEN set,
// setup is allowed only from a loopback host (wrangler dev). After setup completes EmDash
// refuses further setup calls itself, so the gate has nothing left to guard.

const COOKIE = "appx_setup";
const SETUP_PAGE = "/_emdash/admin/setup";
const SETUP_API = /^\/_emdash\/api\/setup(\/|$)/;

const encoder = new TextEncoder();

function matches(given: string | null | undefined, expected: string): boolean {
	if (!given) return false;
	const a = encoder.encode(given);
	const b = encoder.encode(expected);
	if (a.byteLength !== b.byteLength) return false;
	// Constant time: no early exit on the first differing byte.
	let diff = 0;
	for (let i = 0; i < a.byteLength; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
	return diff === 0;
}

function cookie(request: Request, name: string): string | undefined {
	for (const part of request.headers.get("cookie")?.split(";") ?? []) {
		const [k, ...v] = part.trim().split("=");
		if (k === name) return decodeURIComponent(v.join("="));
	}
	return undefined;
}

function isLoopback(url: URL): boolean {
	return url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
}

const form = (error: boolean) =>
	new Response(
		`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Setup token</title>
<style>body{font:16px/1.5 system-ui,sans-serif;padding:clamp(1rem,4vw,3rem)}input,button{font:inherit;padding:.5em .75em}</style>
<h1>Enter the setup token</h1>
<p>This site's first-admin setup needs the <code>SETUP_TOKEN</code> secret set on the Worker.</p>
${error ? "<p role=alert>That token doesn't match.</p>" : ""}
<form method="get" action="${SETUP_PAGE}"><input name="setup_token" type="password" autocomplete="off" required aria-label="Setup token"> <button>Continue</button></form>`,
		{
			status: error ? 403 : 401,
			headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
		},
	);

/** Returns a response when the request must stop at the gate, or null to let it through. */
export function setupGate(request: Request, env: { SETUP_TOKEN?: string }): Response | null {
	const url = new URL(request.url);
	const isPage = url.pathname === SETUP_PAGE || url.pathname === `${SETUP_PAGE}/`;
	const isApi = SETUP_API.test(url.pathname) && url.pathname !== "/_emdash/api/setup/status";
	if (!isPage && !isApi) return null;

	const token = env.SETUP_TOKEN;
	if (!token) {
		if (isLoopback(url)) return null;
		return new Response("Setup is disabled: set the SETUP_TOKEN secret on this Worker.", {
			status: 403,
			headers: { "cache-control": "no-store" },
		});
	}

	if (matches(cookie(request, COOKIE), token)) return null;

	if (isPage) {
		const given = url.searchParams.get("setup_token");
		if (given === null) return form(false);
		if (!matches(given, token)) return form(true);
		const secure = url.protocol === "https:" ? "; Secure" : "";
		return new Response(null, {
			status: 303,
			headers: {
				location: SETUP_PAGE,
				"set-cookie": `${COOKIE}=${encodeURIComponent(given)}; Path=/_emdash; HttpOnly; SameSite=Strict; Max-Age=3600${secure}`,
				"cache-control": "no-store",
			},
		});
	}
	return Response.json(
		{ error: { code: "SETUP_TOKEN_REQUIRED", message: "Open the setup page with the setup token first." } },
		{ status: 403 },
	);
}
