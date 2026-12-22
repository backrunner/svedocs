# Documentation freshness checklist

- [Diff-driven audit workflow](#diff-driven-audit-workflow)
- [Frontmatter and metadata rules](#frontmatter-and-metadata-rules)
- [Removal and rename hygiene](#removal-and-rename-hygiene)
- [Verification commands](#verification-commands)
- [Handoff summary template](#handoff-summary-template)

## Diff-driven audit workflow

Use this sequence after finishing a code change or when asked to audit doc drift for a branch:

1. **Inspect the code diff**: run `git status` and `git diff --stat` (or `git diff main...HEAD` on a feature branch) to list every modified source file.
2. **List external deltas**: write down every added, changed, deprecated, or removed public symbol, option, default, command, route, env var, or behavior.
3. **Skip non-user-facing noise**: confirm if the list is empty (pure refactor/tests). If empty, do not edit docs unnecessarily and state why.
4. **Locate every mention**: grep the svedocs content roots for affected names, flags, config keys, routes, and error messages.
5. **Update docs against source truth**: edit each affected doc page and its locale counterparts so code blocks, tables, prose, and troubleshooting notes match the current code.
6. **Check generated artifacts**: verify whether `.svx` examples compile, static assets still exist, and `svedocs check --strict` reports zero errors and zero warnings.

## Frontmatter and metadata rules

Check frontmatter on every modified page:

- `title` and `description`: still accurately summarize the page? Keep `description` concrete because svedocs uses it for SEO meta descriptions, search excerpts, OG cards, and `/llms.txt`.
- `updatedTime` / `updated`: if the site tracks dates in frontmatter, bump it to today's date (`YYYY-MM-DD`, matching the existing format) on substantively updated pages. Do not invent a date convention if the site deliberately omits frontmatter dates.
- `order`, `navTitle`, `slug`: keep stable unless navigation structure intentionally changed.
- `hidden`: verify new draft/internal pages are hidden if unfinished, and public pages are not accidentally hidden.
- `keywords`: update if renamed concepts or flags should remain searchable.

## Removal and rename hygiene

When code removes or renames an API, flag, or config field:

- Remove obsolete examples from Quick Start and primary guides so new users never copy dead code.
- If the removal is a breaking change or deprecation, add or update a concise upgrade/migration note showing the replacement.
- Search all Markdown/SVX files for broken `#anchor` links whenever an H2–H4 heading changes text.
- Search for stale `card:` links (`[Label](/docs/old-route "card: ...")`) and navigation items in `svedocs.config.*` (`theme.nav`, `theme.footer`, `theme.home.primaryAction`, `theme.home.secondaryAction`).
- Check `static/` for orphaned screenshots or diagrams when removing an entire feature section.

## Verification commands

Run from the svedocs site root (using the project's package manager):

```sh
# Validate links, anchors, descriptions, routes, assets, and search records
svedocs check --strict

# Also validate locale coverage when i18n is configured
svedocs check --translations --strict

# Verify Svelte/TypeScript types (especially when .svx or config changed)
pnpm check

# Verify production build in the configured mode
pnpm build
```

When the site exposes `svedocs/agent` markdown twins and `/llms.txt`, they are generated directly from the Markdown/SVX pages—no separate manual sync is needed, though clean Markdown structure keeps their output readable.

## Handoff summary template

Include a compact doc-sync summary at the end of a code-plus-docs task:

- **Code changes affecting docs**: brief bullet list of user-facing deltas (or "None — internal refactor only").
- **Docs updated**: exact files and locales modified.
- **Checks run**: `svedocs check --strict` and build/type-check results.
- **Follow-ups (if any)**: e.g., screenshots to refresh, deferred locale translations, or external links to verify after deployment.
