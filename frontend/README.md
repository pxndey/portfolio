# portfolio-frontend

To install dependencies:

```bash
bun install
```

To start a development server:

```bash
bun dev
```

To run for production:

```bash
bun run build
bun start
```

`bun start` serves the prebuilt `dist/` directory (it does not re-bundle
routes at runtime), so always run the build after changing frontend code.

This project was created using `bun init` in bun v1.2.11. [Bun](https://bun.sh) is a fast all-in-one JavaScript runtime.

## Agent-readable surface

Every document below is generated from `portfolio-data.toml` by
`scripts/generate-agent-docs.ts` — edit the TOML, never the output.

| Route | What |
| --- | --- |
| `/llms.txt` | index for LLM and agent clients |
| `/llms-full.txt` | every document in one markdown file |
| `/about.md`, `/experience.md`, `/projects.md`, `/research.md`, `/academics.md`, `/tools.md`, `/contact.md`, `/status.md` | markdown twin of each page |
| `/projects/<slug>.md` | one document per project |
| `/api/agent` | the whole profile as JSON |
| `/api/agent/search?q=<question>&limit=5&kind=project` | ranked passages with source URLs |
| `/api/resume` | the resume in the jsonresume.org schema |
| `/robots.txt`, `/sitemap.xml` | discovery |

Page routes also answer `Accept: text/markdown` (or `?format=md`), and known AI
crawlers get markdown automatically instead of the empty client-rendered shell.

`bun run generate:data` writes `src/data/agent.generated.ts` for the server. The
production build additionally writes static copies into `dist/`, so the markdown
and llms files keep working even when `dist/` is served by a plain static host.

