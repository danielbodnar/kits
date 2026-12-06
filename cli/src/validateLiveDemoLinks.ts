// Checks that every template's live demo answers 200 at https://<template>.<subdomain>.workers.dev.

import MarkdownError from "./MarkdownError";
import { getAllTemplates } from "./util";

export type ValidateLiveDemoLinksConfig = {
	templateDirectory: string;
	subdomain: string;
};

export function liveDemoUrl(templateName: string, subdomain: string): string {
	return `https://${templateName}.${subdomain}.workers.dev`;
}

export async function validateLiveDemoLinks({ templateDirectory, subdomain }: ValidateLiveDemoLinksConfig) {
	const successes: string[] = [];
	const errors: string[] = [];
	await Promise.all(
		getAllTemplates(templateDirectory).map(async ({ name }) => {
			const url = liveDemoUrl(name, subdomain);
			const check = async (retried: boolean): Promise<void> => {
				const response = await fetch(url).catch(() => undefined);
				if (response?.ok) {
					successes.push(`- ✅ ${url}`);
					return;
				}
				if (!retried) {
					// DNS for a brand new Worker can take a moment to propagate.
					await Bun.sleep(15_000);
					return check(true);
				}
				errors.push(`- ❌ ${url} => ${response?.status ?? "no response"}`);
				if (response?.status === 404)
					errors.push("  - The live demo hasn't been deployed. Run `deploy-live-demos`.");
			};
			return check(false);
		}),
	);
	if (errors.length) {
		const bad = errors.filter((e) => e.startsWith("- ")).length;
		throw new MarkdownError(
			`Found ${bad} ${bad === 1 ? "template" : "templates"} with invalid live demo links.`,
			errors.join("\n"),
		);
	}
	return successes.toSorted().join("\n");
}
