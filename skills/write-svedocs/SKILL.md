---
name: write-svedocs
description: Write, edit, review, and humanize documentation for svedocs sites with consistent authoring and team/agent collaboration standards. Use when drafting new docs pages, editing existing guides or reference docs, reviewing documentation PRs, aligning tone and terminology across contributors or locales, or removing AI writing patterns across English, Chinese, Japanese, Korean, and other languages so technical docs read naturally for humans.
---

# Write human-readable svedocs

Write technical documentation that is accurate, scannable, consistent across contributors, and free of AI-sounding filler—in every language your svedocs site publishes.

## Inspect context before writing

1. Read `svedocs.config.*` to confirm content roots, `i18n` locales, and active checks.
2. Read 2–3 neighboring pages in the same section and locale to match the project's established register, terminology, frontmatter conventions, and heading style.
3. Read the real source code, config schema, CLI help, or tests behind what you are documenting. Verify every flag, default, path, and example before writing prose.
4. Decide the page's primary job—quick start/tutorial, task guide, reference, or concept explanation—so the structure stays focused instead of mixing genres.

## Follow authoring and collaboration rules

Read [authoring-collaboration.md](references/authoring-collaboration.md) for page templates, svedocs Markdown/SVX conventions, team/agent collaboration guardrails, and the PR review checklist.

Core rules:

- **Ground every claim in evidence**: never invent APIs, flags, benchmarks, testimonials, or unverified output. Mark genuine unknowns explicitly instead of guessing.
- **Keep diffs scoped**: when editing existing docs, change only the sections in scope. Do not rewrite untouched paragraphs, reorder unrelated tables, or break stable `#heading` anchors without fixing inbound links.
- **Keep terminology consistent**: use one canonical term per concept (and match the product's exact casing). Do not rotate synonyms for stylistic variety in technical docs.
- **Use svedocs structure intentionally**: give every public page a concrete `title` and `description`; write task-focused `##`–`####` headings because svedocs indexes them for search and Ask AI; tag code blocks with languages and `title="..."` or `diff split` when helpful; keep Markdown clean so markdown twins (`<route>/index.md`) and `/llms.txt` stay readable.

## Humanize the prose by language

Read [humanizer-core.md](references/humanizer-core.md) together with the target language's reference before finalizing prose:

- **English**: [humanizer-en.md](references/humanizer-en.md)
- **Chinese (简体 / 繁體)**: [humanizer-zh.md](references/humanizer-zh.md)
- **Japanese (日本語)**: [humanizer-ja.md](references/humanizer-ja.md)
- **Korean (한국어)**: [humanizer-ko.md](references/humanizer-ko.md)
- **Other languages**: apply [humanizer-core.md](references/humanizer-core.md) directly, match native technical documentation register, and eliminate English calques.

Apply a focused multi-pass polish:

1. **Draft for truth and structure** first—put the working command or direct answer near the top.
2. **Audit prose against language-specific AI tells**—cut hype adjectives, throat-clearing intros, forced triads, "not just X, it's Y" contrasts, translationese, and hollow wrap-up paragraphs.
3. **Rewrite for natural human cadence**—prefer concrete verbs, clear conditions ("If X fails, check Y"), and concise sentences that match sibling pages.
4. **Protect technical precision (prose-only rule)**—never modify fenced or inline code, CLI flags, API identifiers, YAML frontmatter keys, URLs, anchors, exact defaults, or constraints during humanizing.

If the project or agent also has an external humanizer skill installed (such as `humanizer` or `humanizer-zh`), you may combine its prose critique with this workflow—always keeping technical-doc guardrails and prose-only protection strictly enforced.

## Verify

1. Re-read the diff to verify every technical fact survived humanizing intact and no untouched sections were churned.
2. Confirm a reader can locate the main command, option, or answer in under 10 seconds.
3. Run svedocs checks from the docs project directory:

```sh
svedocs check --strict
```

When updating multilingual pages, translate meaning naturally for each locale rather than copying English syntax word-for-word, and run `svedocs check --translations --strict` when full coverage is expected. Pair with `sync-svedocs` when updates are triggered by code changes, and `localize-svedocs` for i18n configuration or routing.
