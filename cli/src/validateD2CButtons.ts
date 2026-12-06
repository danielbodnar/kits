// Checks that each template README has a Deploy to Cloudflare button pointing at that
// kit's own repository, and no button pointing anywhere else.

import fs from "node:fs";
import path from "node:path";
import { buttonUrls, DEFAULT_OWNER, deployButton, deployUrl } from "./deployButton";
import MarkdownError from "./MarkdownError";
import { getAllTemplates, kitName } from "./util";

export type ValidateD2CButtonsConfig = {
	templateDirectory: string;
	owner?: string;
};

export function validateD2CButtons({
	templateDirectory,
	owner = DEFAULT_OWNER,
}: ValidateD2CButtonsConfig): string {
	const successes: string[] = [];
	const errors: string[] = [];
	for (const template of getAllTemplates(templateDirectory)) {
		const kit = kitName(template);
		const readmePath = path.join(template.path, "README.md");
		const expected = deployUrl(kit, owner);
		const urls = fs.existsSync(readmePath) ? buttonUrls(fs.readFileSync(readmePath, "utf-8")) : [];
		const wrong = urls.filter((url) => url !== expected);
		if (urls.length === 0 || wrong.length > 0) {
			errors.push(
				[
					`\`${readmePath}\`${wrong.length > 0 ? ` points at ${wrong.join(", ")}` : " has no button"}. Use:`,
					["```md", deployButton(kit, owner), "```"].join("\n"),
				].join("\n"),
			);
		} else {
			successes.push(`- ✅ [${template.name}](${expected})`);
		}
	}
	if (errors.length) {
		throw new MarkdownError(
			`Found ${errors.length} ${errors.length === 1 ? "template" : "templates"} without a valid Deploy to Cloudflare button in \`README.md\`.`,
			errors.join("\n\n"),
		);
	}
	return successes.join("\n");
}
