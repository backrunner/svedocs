# Code-to-docs change mapping

- [Impact matrix](#impact-matrix)
- [Tracing references in svedocs content](#tracing-references-in-svedocs-content)
- [Monorepo and multi-root layouts](#monorepo-and-multi-root-layouts)
- [Multilingual and versioned docs](#multilingual-and-versioned-docs)
- [Optional repository doc map](#optional-repository-doc-map)

## Impact matrix

Use this matrix to map a code diff to the documentation surfaces that usually need attention:

| Code change | Primary doc targets | Easy-to-miss secondary targets |
| --- | --- | --- |
| Public API, export, hook, or type change | API reference pages, usage guides | Inline `.svx` examples importing the API, quick start snippets, migration notes |
| CLI command, subcommand, flag, or default change | CLI reference, quick start, installation | Package `README.md`, CI/deploy guides, agent prompts |
| Config schema, option, or default change | Configuration reference, starter config snippets | Template `svedocs.config.*`, validation/check docs, troubleshooting tables |
| Environment variable, secret, or platform binding | Deployment & integration guides, `.dev.vars.example` | Local dev setup instructions, fallback behavior notes |
| Route, HTTP endpoint, status code, or response change | Integration/API guides, routing docs | Internal link examples, error-handling docs, agent interface docs |
| Dependency, Node version, or adapter requirement | Installation, requirements section, upgrade guides | Quick start commands, troubleshooting entries |
| Breaking change, rename, or removal | Migration/upgrade guide, affected reference tables | Old anchors, link cards (`"card: ..."`), search keywords, standalone pages |
| UI or theme component / slot / CSS token change | Theme & customization docs, landing guides | Screenshots in `static/`, interactive `.svx` previews |

## Tracing references in svedocs content

Before editing, search across the configured `content.root` (plus `README.md` when the project mirrors quick-start docs there) for concrete identifiers from the diff:

1. **Changed or removed symbols**: function names, component names, exports, virtual module IDs.
2. **CLI flags and commands**: exact flag strings (`--foo`), subcommand names, script names in `package.json`.
3. **Config keys and env vars**: property names, default values, `UPPER_SNAKE_CASE` environment variables.
4. **Routes and anchors**: URL paths (`/docs/...`) and `#heading-anchor` fragments if a heading or route slug changes.
5. **Assets**: image paths under `static/` or relative content paths if a UI flow changed visibly.

Verify every hit in context. A match inside a historical changelog or an archived version folder (for example `content/docs/v0/`) should normally stay untouched, while current guides and references must be updated.

## Monorepo and multi-root layouts

svedocs sites frequently live in a subdirectory of the product repository:

- Embedded app: `svedocs.config.*` sits at the repository root alongside application source.
- Monorepo docs app: `svedocs.config.*` sits in `docs/`, `apps/docs/`, `apps/site/`, or `website/`.

When the docs site lives in a workspace package:

- Run `svedocs check` and builds against that package (for example `pnpm --filter @myorg/docs exec svedocs check --strict` or `cd docs && pnpm exec svedocs check --strict`).
- Check whether root `README.md` or package `README.md` files duplicate installation or CLI tables that also changed.
- Keep examples using the published consumer package name and real workspace conventions rather than internal monorepo file paths.

## Multilingual and versioned docs

### Multilingual (`i18n`)

When `svedocs.config.*` configures `i18n.locales`:

1. Identify the relative path of each updated default-locale page (for example `content/docs/reference/cli.md`).
2. Locate every matching locale file using each locale's `path` (for example `content/docs/zh/reference/cli.md`).
3. Apply the same factual update to every locale, translating naturally into each locale's conventions rather than pasting untranslated English paragraphs.
4. Preserve file paths and keep localized internal links valid. If `slug` is customized per locale, keep existing locale slugs intact unless the route itself must change.
5. Check `i18n.messages` in `svedocs.config.*` when a UI label or message key changed.
6. If a team intentionally defers non-default translations to a follow-up PR, leave a clear note in your summary and do not fabricate partial translations.

### Versioned content

If the site stores archived versions under version directories (such as `content/docs/v0/` or `content/docs/v1/`):

- Update only the active/current version directory for forward changes.
- Edit older version folders only when backporting a fix or clarifying a deprecation/upgrade path.

## Optional repository doc map

Projects with many subsystems can keep a short doc-map table in `AGENTS.md` (or `docs/DOC-MAP.md`) so agents find the right pages immediately:

```md
## Documentation map

| Code path | Docs to review |
| --- | --- |
| `src/cli/` | `docs/content/docs/reference/cli.md` (+ locales) |
| `src/config.ts` | `docs/content/docs/configuration/index.md` (+ locales) |
| `src/server/routes/` | `docs/content/docs/reference/api.md` |
```

If such a table exists, follow it first and update it when adding major new subsystems or doc sections.
