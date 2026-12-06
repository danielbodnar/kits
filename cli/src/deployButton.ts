// The Deploy to Cloudflare button each template README carries, pointing at the kit's own repository.

export const DEFAULT_OWNER = "appx-sh";
export const BUTTON_IMAGE = "https://deploy.workers.cloudflare.com/button";

export function repoName(kit: string): string {
	return `${kit}-template`;
}

export function deployUrl(kit: string, owner = DEFAULT_OWNER): string {
	return `https://deploy.workers.cloudflare.com/?url=https://github.com/${owner}/${repoName(kit)}`;
}

export function deployButton(kit: string, owner = DEFAULT_OWNER): string {
	return `[![Deploy to Cloudflare](${BUTTON_IMAGE})](${deployUrl(kit, owner)})`;
}

// Matches any Deploy to Cloudflare button; group 1 is its target URL.
export const BUTTON_PATTERN =
	/\[!\[Deploy to Cloudflare\]\(https:\/\/deploy\.workers\.cloudflare\.com\/button\)\]\(([^)\s]+)\)/g;

export function buttonUrls(readme: string): string[] {
	return [...readme.matchAll(BUTTON_PATTERN)].map((m) => m[1] as string);
}
