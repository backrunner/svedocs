---
name: sync-svedocs
description: Keep svedocs documentation accurate and fresh alongside code changes. Use whenever modifying source code, public APIs, CLI commands or flags, config schemas, routes, environment variables, error behavior, defaults, or deprecations in a repository that uses svedocs, or when auditing documentation drift before a PR or release.
---

# Sync svedocs with code changes

Update documentation in the same change set as the code that invalidates it. Keep every command, option, default, route, and example aligned with the real codebase while avoiding noisy edits for purely internal refactors.

## Locate the docs surface

1. Find the active `svedocs.config.*` file (at the repository root or inside a workspace docs directory such as `docs/`, `apps/docs/`, or `apps/site/`).
2. Read `content.root`, `content.docs`, `content.pages`, `include`/`exclude`, `i18n`, `checks`, and `agent` settings so you know every content root and locale.
3. Check the repository's `AGENTS.md` or README for any project-specific source-to-doc mapping rules.

## Decide whether docs must change

Inspect the edited files or `git diff` and classify the change:

- **Update docs** when changing public exports, types, props, CLI commands/flags, config options or defaults, routes/endpoints, environment variables, bindings, runtime requirements, error messages, migration steps, or user-visible UI workflows.
- **Check removals and renames explicitly**: grep the svedocs content roots for deleted or renamed symbols, flags, config keys, file paths, and routes. Stale references rot faster than missing new features.
- **Skip doc edits** for pure internal refactors, test-only changes, lint/formatting tweaks, or private helper renames that preserve external behavior and contracts.

Read [change-mapping.md](references/change-mapping.md) to trace specific code-change types to every affected svedocs surface (guides, reference tables, landing pages, `.svx` examples, locales, and versions).

## Apply minimal, accurate updates

- Verify every documented signature, flag, default, path, and output directly against the modified source code. Never guess or leave stale examples behind.
- Update all affected layers: reference pages, quick-start/installation guides, standalone pages (`content/pages`), and interactive `.svx` examples that import changed APIs.
- Preserve existing routes, `slug` values, and heading anchors unless a rename is intentional. When a heading or route changes, search the content roots and update all internal links and anchors.
- Update `updatedTime` (or `updated`, matching the site's existing frontmatter field and date format) on substantively modified pages. Update `title` or `description` if the page's scope changed, because they drive search, SEO, OG images, and `/llms.txt`.
- Keep locales synchronized when `i18n.locales` is configured. Update every translated counterpart in the same task, or explicitly report which locales still need translation when the team uses a staged rollout.
- For breaking changes or deprecations, document the old and new paths clearly (a svedocs `diff` or `diff split` block works well) and note the affected version or condition.
- If `write-svedocs` is also installed, apply its writing and humanizer pass to new or rewritten prose without expanding the diff into untouched sections.

Read [freshness-checklist.md](references/freshness-checklist.md) before finalizing a PR or running a broader drift audit.

## Verify

Run checks from the svedocs project directory using the repository's package manager:

```sh
svedocs check --strict
```

When `i18n` is configured and full locale parity is expected, also run:

```sh
svedocs check --translations --strict
```

Run the docs project's type check and build whenever `.svx` examples, config files, or routes changed. Markdown twins (`<route>/index.md`), `/llms.txt`, search records, and navigation update automatically from the content files.

In your final summary, state which code changes required doc updates, which pages and locales changed, and any intentional follow-ups (such as screenshots to recapture or pending translations).
