# Documentation authoring and collaboration guide

- [Choose the right page type](#choose-the-right-page-type)
- [svedocs authoring conventions](#svedocs-authoring-conventions)
- [Team and agent collaboration rules](#team-and-agent-collaboration-rules)
- [Multilingual collaboration](#multilingual-collaboration)
- [Documentation review checklist](#documentation-review-checklist)

## Choose the right page type

Pick one primary intent per page so readers are not forced to sift through essays to find a flag or read a raw option dump when learning the basics:

| Page type | Reader goal | Structure |
| --- | --- | --- |
| **Quick start / Tutorial** | Reach a first working result quickly | Short goal statement -> prerequisites -> minimal runnable steps -> expected result -> next links |
| **How-to / Task guide** | Accomplish one concrete workflow | Context/prerequisites -> ordered steps with real commands -> verification -> troubleshooting |
| **Reference (CLI / API / Config)** | Look up exact syntax, defaults, and constraints | Short summary -> scannable tables and exact signatures -> minimal focused examples |
| **Concept / Explanation** | Understand how parts fit together or why a trade-off exists | Problem framing -> mental model / diagram -> trade-offs -> links to guides and reference |

Lead every page with what the page does and who it is for in 1–2 direct sentences. Put the primary working example near the top before edge cases.

## svedocs authoring conventions

### Frontmatter

Every public page should define at least `title` and `description`:

```md
---
title: Deploy to Cloudflare Pages
description: Build and deploy a svedocs site to Cloudflare Pages with edge SSR or static output.
order: 3
updatedTime: 2026-10-05
---
```

- Keep `title` unique across sibling pages. If the first `# Heading` matches `title`, svedocs strips the duplicate heading while keeping the page title.
- Write `description` as one specific sentence describing what the reader can do or learn; it feeds SEO meta descriptions, search excerpts, OG cards, and `/llms.txt`.
- Use `navTitle` when the sidebar needs a shorter label without shrinking the page title.
- Use `slug` only when the final URL segment should differ from the filename (single segment, no slashes or whitespace, never `index`, `.`, or `..`).
- Bump `updatedTime` (or `updated`, matching the site's existing convention) on substantive edits.

### Headings, search, and agent readability

svedocs extracts `##` through `####` headings for the table of contents, anchor validation, section-level search records, Ask AI citations, and markdown twins:

- Write task- or concept-specific headings (`Configure Algolia`, `Override a theme slot`) instead of vague labels (`Usage`, `Options`, `More`, `Details`).
- Keep heading anchors stable once published. If you must rename a heading, search the content root and update all `#anchor` links.
- Avoid skipping heading levels (`##` directly to `####`).
- Keep prose and tables self-contained so raw markdown twins (`<route>/index.md`) and `/llms.txt` remain accurate without client-side scripts.

### Code blocks, diffs, tables, and cards

- Always specify the fence language (`ts`, `sh`, `svelte`, `json`, `md`, `txt`, `diff`).
- Add `title="..."` (or `filename="..."`) whenever a file path clarifies where code belongs, and use `{1,3-5}` or `focus=N` sparingly to draw attention to edited lines.
- Use `diff` or `diff split` blocks for upgrades, migrations, and before/after config edits.
- Prefer `.md` by default. Use `.svx` only when the page genuinely requires interactive Svelte components.
- Use GFM tables for structured comparisons (flags, config fields, troubleshooting symptom -> check pairs) instead of repetitive bullet walls.
- Use svedocs link cards for clean section navigation when appropriate:

```md
[CLI Reference](/docs/reference/cli "card: Create, build, check, index, and deploy svedocs sites.")
```

## Team and agent collaboration rules

When multiple engineers and coding agents edit the same svedocs repository, discipline matters more than prose polish:

### 1. Truth and verification boundary

- Confirm every CLI command, flag, default value, file path, route, and exported symbol against source code or tests.
- Never extrapolate undocumented flags, performance numbers, or browser/platform support.
- If required product facts are missing (such as a production domain or unreleased pricing/limits), state the gap explicitly as a remaining item or ask the owner instead of filling in plausible-sounding placeholders.

### 2. Minimal, reviewable diffs

- Edit only the pages and sections related to the current task.
- Do not reword untouched sections, re-wrap unchanged paragraphs, or reformat unrelated tables—large noisy diffs hide real factual changes during review and risk breaking inbound anchors.
- When refactoring an entire page is requested, keep factual changes and stylistic cleanup transparent in your summary.

### 3. Single canonical terminology

- Check sibling docs, UI copy (`i18n.messages`), and README for the project's canonical terms (for example, `svedocs` lowercase, `edge` vs `static` mode, exact feature names).
- Reuse the exact same term for the same concept throughout a page and across pages. In technical writing, repeating the right noun is clearer than cycling synonyms.
- Keep user-facing UI labels, CLI flags, and config keys in backticks and never translate code identifiers.

### 4. Reader-first problem framing

- Explain preconditions, failure modes, and trade-offs honestly. Telling readers when *not* to use a feature (for example, SPA mode vs. edge/static) saves more time than enthusiastic praise.
- Show real commands with the project's package manager conventions, and separate required steps from optional tuning.

## Multilingual collaboration

When a svedocs site uses `i18n`:

- Mirror relative file paths across locales so translation pairs stay aligned.
- Translate **meaning and technical conventions**, not English word order. Keep each locale idiomatic using the corresponding language humanizer reference.
- Keep code blocks, API identifiers, CLI flags, and config keys identical across locales unless showing localized sample content (like translated UI labels or comments).
- Keep localized internal links pointed at valid routes (`resolveLocalizedHref` / locale-neutral or locale-prefixed paths matching the site's existing style).
- Never quietly add new claims in one locale while leaving other locales contradictory; update all locales or document pending translations explicitly.

## Documentation review checklist

Before finishing a documentation change or approving a docs PR:

- [ ] **Accuracy**: every command, flag, config field, default, and file path matches current source code.
- [ ] **Focus**: the page matches its document type and answers the reader's main question quickly.
- [ ] **Navigation & metadata**: `title`, `description`, `order`, `updatedTime`, and headings are clear and accurate.
- [ ] **Scope**: diff touches only relevant files/sections without unrelated churn or broken `#anchor` links.
- [ ] **Readability**: prose passed the target-language humanizer check—no hype adjectives, template contrasts, translationese, or empty conclusions.
- [ ] **Technical integrity**: code blocks, inline code, links, and frontmatter keys were untouched by prose rewrites.
- [ ] **Validation**: `svedocs check --strict` (and `--translations --strict` for complete i18n sites) passes cleanly.
