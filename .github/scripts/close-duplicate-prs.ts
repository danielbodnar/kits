// Closes open pull requests from non-maintainers when every issue they link is already
// fixed by a merged pull request.
//
// After a merge (MERGED_PR set) it checks only the issues that pull request closed. Without
// MERGED_PR it sweeps every open pull request. Drafts and maintainers' pull requests are
// never closed. A pull request that links no issues is never closed.
//
// Inputs:  GITHUB_TOKEN (issues and pull-requests write), GITHUB_REPOSITORY (owner/name),
//          MERGED_PR (optional, the merged pull request number), DRY_RUN=1 to only log.
// Run:     GITHUB_TOKEN=... GITHUB_REPOSITORY=danielbodnar/kits DRY_RUN=1 bun .github/scripts/close-duplicate-prs.ts

const MAINTAINER_PERMISSIONS = new Set(["ADMIN", "MAINTAIN", "WRITE"]);
const API = process.env.GITHUB_API_URL ?? "https://api.github.com";
const TOKEN = process.env.GITHUB_TOKEN;
const [OWNER, REPO] = (process.env.GITHUB_REPOSITORY ?? "").split("/");
const MERGED_PR = Number(process.env.MERGED_PR || 0);
const DRY_RUN = process.env.DRY_RUN === "1";

if (!TOKEN || !OWNER || !REPO) {
	console.error("GITHUB_TOKEN and GITHUB_REPOSITORY (owner/name) are required.");
	process.exit(1);
}

type Author = { login: string } | null;
type PullRef = { number: number; state: string; isDraft: boolean; authorAssociation: string; author: Author };
type Page<T> = { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: T[] };
type Fix = { issue: number; merged: number };

const headers = {
	authorization: `Bearer ${TOKEN}`,
	accept: "application/vnd.github+json",
	"x-github-api-version": "2022-11-28",
	"user-agent": "kits-close-duplicate-prs",
};

async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
	const res = await fetch(`${API}/graphql`, {
		method: "POST",
		headers,
		body: JSON.stringify({ query, variables: { owner: OWNER, repo: REPO, ...variables } }),
	});
	const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
	if (!res.ok || body.errors?.length || !body.data) {
		throw new Error(`GraphQL ${res.status}: ${body.errors?.map((e) => e.message).join("; ") ?? "no data"}`);
	}
	return body.data;
}

async function rest(method: string, path: string, payload: unknown): Promise<void> {
	const res = await fetch(`${API}/repos/${OWNER}/${REPO}${path}`, {
		method,
		headers,
		body: JSON.stringify(payload),
	});
	if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
}

// Follows a GraphQL connection to its end. `pick` returns the connection from one response.
async function all<T, R>(
	query: string,
	variables: Record<string, unknown>,
	pick: (data: R) => Page<T>,
): Promise<T[]> {
	const nodes: T[] = [];
	let after: string | null = null;
	do {
		const page = pick(await graphql<R>(query, { ...variables, after }));
		nodes.push(...page.nodes);
		after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
	} while (after);
	return nodes;
}

const PAGE = "pageInfo { hasNextPage endCursor }";

const CLOSING_ISSUES = `query ($owner: String!, $repo: String!, $number: Int!, $after: String) {
	repository(owner: $owner, name: $repo) { pullRequest(number: $number) {
		state isDraft closingIssuesReferences(first: 100, after: $after) { ${PAGE} nodes { number } }
	} }
}`;

const ISSUE_REFERENCES = `query ($owner: String!, $repo: String!, $number: Int!, $after: String) {
	repository(owner: $owner, name: $repo) { issue(number: $number) {
		state closedByPullRequestsReferences(first: 100, after: $after) {
			${PAGE} nodes { number state isDraft authorAssociation author { login } }
		}
	} }
}`;

const OPEN_PULL_REQUESTS = `query ($owner: String!, $repo: String!, $after: String) {
	repository(owner: $owner, name: $repo) { pullRequests(states: OPEN, first: 100, after: $after) {
		${PAGE} nodes { number state isDraft authorAssociation author { login } }
	} }
}`;

const COLLABORATOR_PERMISSION = `query ($owner: String!, $repo: String!, $login: String!) {
	repository(owner: $owner, name: $repo) { collaborators(first: 1, login: $login) { edges { permission } } }
}`;

type PullData = {
	repository: {
		pullRequest: { state: string; isDraft: boolean; closingIssuesReferences: Page<{ number: number }> };
	};
};
type IssueData = { repository: { issue: { state: string; closedByPullRequestsReferences: Page<PullRef> } } };

async function pullRequest(number: number) {
	let state = "";
	let isDraft = false;
	const issues = await all<{ number: number }, PullData>(CLOSING_ISSUES, { number }, (d) => {
		({ state, isDraft } = d.repository.pullRequest);
		return d.repository.pullRequest.closingIssuesReferences;
	});
	return { state, isDraft, issues: issues.map((i) => i.number) };
}

async function issueReferences(number: number) {
	let state = "";
	const pulls = await all<PullRef, IssueData>(ISSUE_REFERENCES, { number }, (d) => {
		state = d.repository.issue.state;
		return d.repository.issue.closedByPullRequestsReferences;
	});
	return { state, pulls };
}

const permissionCache = new Map<string, boolean>();

async function isMaintainer(pr: PullRef): Promise<boolean> {
	if (pr.authorAssociation === "OWNER") return true;
	if (pr.authorAssociation !== "MEMBER" && pr.authorAssociation !== "COLLABORATOR") return false;
	const login = pr.author?.login;
	if (!login) return true;
	const cached = permissionCache.get(login);
	if (cached !== undefined) return cached;
	let maintainer = true;
	try {
		const data = await graphql<{ repository: { collaborators: { edges: { permission: string }[] } } }>(
			COLLABORATOR_PERMISSION,
			{ login },
		);
		const permission = data.repository.collaborators.edges[0]?.permission;
		// No edge means access can't be confirmed either way, so keep the pull request open.
		maintainer = permission ? MAINTAINER_PERMISSIONS.has(permission) : true;
	} catch (error) {
		console.warn(
			`Couldn't read the permission of @${login}; skipping their pull requests. ${(error as Error).message}`,
		);
	}
	permissionCache.set(login, maintainer);
	return maintainer;
}

function list(numbers: number[]): string {
	const labels = numbers.map((n) => `#${n}`);
	if (labels.length <= 2) return labels.join(" and ");
	return `${labels.slice(0, -1).join(", ")}, and ${labels.at(-1)}`;
}

function comment(pr: PullRef, fixes: Fix[]): string {
	const issues = fixes.map((f) => f.issue);
	const merged = [...new Set(fixes.map((f) => f.merged))];
	const what = `${issues.length === 1 ? "Issue" : "Issues"} ${list(issues)} ${issues.length === 1 ? "was" : "were"} already fixed in ${merged.length === 1 ? `#${merged[0]}` : "merged pull requests"}, so this pull request is closed as a duplicate. Thanks for working on it.`;
	const greeting = pr.author?.login ? `Hi @${pr.author.login}. ` : "";
	return `${greeting}${what}\n\nIf it covers something the merged change doesn't, comment here and a maintainer can reopen it.`;
}

async function close(pr: PullRef, fixes: Fix[]): Promise<void> {
	if (DRY_RUN) {
		console.log(`Would close #${pr.number} (fixed by ${fixes.map((f) => `#${f.merged}`).join(", ")}).`);
		return;
	}
	// Close first, so a pull request someone else just closed doesn't get the notice.
	await rest("PATCH", `/pulls/${pr.number}`, { state: "closed" });
	await rest("POST", `/issues/${pr.number}/comments`, { body: comment(pr, fixes) });
	console.log(`Closed #${pr.number} as a duplicate.`);
}

async function afterMerge(merged: number): Promise<void> {
	const fixedIssues = new Set<number>();
	const candidates = new Map<number, PullRef>();
	for (const issue of (await pullRequest(merged)).issues) {
		const refs = await issueReferences(issue);
		// An open issue means the merge went elsewhere or the issue was reopened.
		if (refs.state !== "CLOSED") continue;
		fixedIssues.add(issue);
		for (const pr of refs.pulls) {
			if (pr.number === merged || pr.state !== "OPEN" || pr.isDraft) continue;
			if (await isMaintainer(pr)) continue;
			candidates.set(pr.number, pr);
		}
	}
	for (const pr of candidates.values()) {
		try {
			const current = await pullRequest(pr.number);
			if (current.state !== "OPEN" || current.isDraft || current.issues.length === 0) continue;
			if (!current.issues.every((n) => fixedIssues.has(n))) continue;
			await close(
				pr,
				current.issues.map((issue) => ({ issue, merged })),
			);
		} catch (error) {
			console.warn(`Couldn't close #${pr.number}. ${(error as Error).message}`);
		}
	}
}

async function sweep(): Promise<void> {
	const open = await all<PullRef, { repository: { pullRequests: Page<PullRef> } }>(
		OPEN_PULL_REQUESTS,
		{},
		(d) => d.repository.pullRequests,
	);
	for (const pr of open) {
		if (pr.isDraft || (await isMaintainer(pr))) continue;
		try {
			const current = await pullRequest(pr.number);
			if (current.state !== "OPEN" || current.isDraft || current.issues.length === 0) continue;
			const fixes: Fix[] = [];
			for (const issue of current.issues) {
				const refs = await issueReferences(issue);
				const merged = refs.pulls.find((ref) => ref.state === "MERGED" && ref.number !== pr.number);
				if (refs.state !== "CLOSED" || !merged) break;
				fixes.push({ issue, merged: merged.number });
			}
			if (fixes.length === current.issues.length) await close(pr, fixes);
		} catch (error) {
			console.warn(`Couldn't close #${pr.number}. ${(error as Error).message}`);
		}
	}
}

await (MERGED_PR ? afterMerge(MERGED_PR) : sweep());
