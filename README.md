# kits

Starter kits for Cloudflare Workers, one per UI kit. Each kit is a full product starter: a landing page, a SaaS app, auth (Better Auth), an HTTP API, a CLI, an MCP server, Diátaxis docs, light and dark themes with several palettes, and EmDash CMS. All of it runs as one Worker on D1, R2 and KV.

Work in progress. The plan is in [openspec/changes/ui-kit-templates](openspec/changes/ui-kit-templates/).

## Layout

| Path                        | What's there                                             |
| --------------------------- | -------------------------------------------------------- |
| `core/`                     | Shared source copied into every template                 |
| `kits/<kit>/`               | One UI layer per kit                                     |
| `templates/<kit>-template/` | Generated, self-contained templates                      |
| `cli/`                      | Monorepo tooling: generate, lint, mirror, Workers Builds |

## Develop

```sh
bun install
bun lint
bun format
bun test
```

## Licence

MIT. `cli/` is derived from [cloudflare/templates](https://github.com/cloudflare/templates) and keeps its MIT notice.
