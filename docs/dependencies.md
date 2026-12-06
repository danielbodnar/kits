# Dependencies

Every third-party package is scored with Socket before it's added or upgraded:

```sh
sh scripts/socket-score.sh name@1.2.3
```

Scores are the package's own, 0 to 100, in this order: supply chain, maintenance, quality,
vulnerability, licence.

> [!IMPORTANT]
> Anything under 90 needs the owner's approval, except families with standing approval:
> EmDash, Cloudflare, TypeScript, Svelte, Skeleton, Astro, Better Auth, Drizzle, and the dev
> tools in the table below.

## Packages

| Package                     | Version | Scores            | Status                                                    |
| --------------------------- | ------- | ----------------- | --------------------------------------------------------- |
| astro                       | 7.4.14  | 96 95 87 100 100  | approved (quality)                                        |
| @astrojs/cloudflare         | 14.4.10 | 98 95 83 100 100  | approved (quality)                                        |
| @astrojs/react              | 7.1.9   | 98 96 100 100 100 | ok                                                        |
| better-auth                 | 1.7.29  | 97 95 84 100 100  | approved (quality)                                        |
| @better-auth/api-key        | 1.7.29  | 99 96 77 100 100  | approved (quality)                                        |
| @better-auth/oauth-provider | 1.7.29  | 91 96 79 100 100  | approved (quality); alert: networkAccess                  |
| drizzle-orm                 | 0.45.4  | 97 95 87 100 100  | approved (quality)                                        |
| drizzle-kit                 | 0.31.11 | 98 95 95 100 100  | ok                                                        |
| hono                        | 4.13.23 | 99 95 96 100 100  | ok; alert: networkAccess                                  |
| @hono/zod-openapi           | 1.6.4   | 99 90 100 100 100 | ok                                                        |
| zod                         | 4.6.7   | 99 90 100 100 100 | ok                                                        |
| agents                      | 0.35.0  | 82 97 99 100 100  | approved (Cloudflare); alerts: networkAccess, shellAccess |
| react                       | 19.3.1  | 99 96 83 100 100  | approved (quality); chakra-ui and radix-ui kits only      |
| react-dom                   | 19.3.1  | 99 97 91 100 100  | ok; alert: gptSecurity                                    |
| vitest                      | 5.1.2   | 97 98 78 100 100  | approved (quality); alert: usesEval                       |
| @changesets/cli             | 3.1.0   | 98 92 73 100 100  | approved (quality)                                        |
| oxlint                      | 1.96.0  | 98 95 89 100 100  | approved (quality)                                        |
| @biomejs/biome              | 2.6.10  | 99 99 99 100 100  | ok                                                        |

## CI tools

These run with `bunx` at a pinned version. They aren't in any `package.json` or `bun.lock`.

| Package              | Version | Scores            | Status                                               |
| -------------------- | ------- | ----------------- | ---------------------------------------------------- |
| @fission-ai/openspec | 2.3.0   | 98 94 100 100 100 | ok; `check.yml`                                      |
| pkg-pr-new           | 0.0.95  | 99 96 73 100 100  | needs approval (quality); `preview-release.yml` only |

## Local tools

The docs tooling uses these from the machine, not from npm. CI doesn't need either.

| Tool                                              | Source               | Used by                                                                           |
| ------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------- |
| [lini](https://github.com/monfa-red/lini)         | `cargo install lini` | `bun run docs:diagrams`; `docs:check` also re-renders with it when it's installed |
| Playwright 1.64.1 and its Chromium headless shell | mise                 | `bun run docs:screenshots`                                                        |

## Not yet scored

> [!WARNING]
> These haven't been scored because of the Socket quota, so none is installed until it is:
> `@modelcontextprotocol/sdk`, `@astrojs/vue`, `vue`, `@playwright/test`, `commander`,
> `jsonc-parser`, `comment-json`, `marko`.
