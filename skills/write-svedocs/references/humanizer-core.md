# Technical documentation humanizer (core)

- [How doc humanizing differs from blog humanizing](#how-doc-humanizing-differs-from-blog-humanizing)
- [Prose-only protection rules](#prose-only-protection-rules)
- [Universal AI writing tells in technical docs](#universal-ai-writing-tells-in-technical-docs)
- [Four-pass humanizing workflow](#four-pass-humanizing-workflow)
- [Voice matching](#voice-matching)
- [Using with external humanizer skills](#using-with-external-humanizer-skills)

## How doc humanizing differs from blog humanizing

General-purpose humanizers (inspired by Wikipedia's *Signs of AI Writing* and community humanizer skills) target essays and articles. Applying them blindly to technical documentation can introduce chatty filler, casual anecdotes, or inconsistent synonyms.

For technical docs, humanizing means:

- **Directness over performance**: say what a feature does, when to use it, and what fails—without hype, suspense, or pep talks.
- **Concrete detail over vague praise**: replace adjectives like "fast", "seamless", or "powerful" with observable behavior, constraints, or examples.
- **Natural local phrasing**: write the way an experienced engineer writing in that language actually explains a tool to a colleague.
- **Canonical precision**: keep technical nouns consistent even when repeated across adjacent sentences.

## Prose-only protection rules

Before rewriting any sentence, lock every non-prose element. Never alter:

- Fenced code blocks (` ``` `) and their info strings (`ts title="..." {1-3} focus=2`, `diff split`).
- Inline code spans (`` `svedocs check --strict` ``, `` `site.url` ``), CLI flags, environment variable names, HTTP status codes, and API symbols.
- YAML frontmatter keys and machine-read values (`slug`, `order`, `hidden`, `canonical`, `robots`, `layout`, `updatedTime`). Only polish human-readable `title`, `description`, `seoTitle`, or `imageAlt` when needed.
- Link targets, `#anchor` fragments, asset paths, and `"card: ..."` syntax structure.
- Svelte/MDX imports, component tags, and props inside `.svx`/`.mdx` files.
- Numbers, limits, defaults, version requirements, and caveats.

## Universal AI writing tells in technical docs

Check every language for these structural and rhetorical patterns, then apply the language-specific guide (`humanizer-en.md`, `humanizer-zh.md`, `humanizer-ja.md`, `humanizer-ko.md`):

1. **Throat-clearing openers**: paragraphs that announce the importance of documentation or restate the title before saying anything useful.
   - Cut them and start with the concrete purpose or first step.
2. **Inflated hype and empty adjectives**: calling standard features "seamless", "robust", "comprehensive", "cutting-edge", "powerful", or "game-changing".
   - State the concrete capability or default instead.
3. **Formulaic "not just X, it's Y" contrasts**: rhetorical pivots used to manufacture drama in factual docs.
   - State what the tool actually does directly.
4. **Forced triads (rule of three)**: padding lists or adjectives to three items when two are real and the third is fluff.
   - Keep only items that carry real distinct meaning.
5. **Synonym cycling**: renaming the same technical object three ways in one paragraph ("the config file" -> "the configuration schema" -> "your settings manifest").
   - Use one canonical term consistently.
6. **Trailing participial / result padding**: tacking "...ensuring optimal performance and a smooth developer experience" onto the end of otherwise clear sentences.
   - Stop the sentence once the fact is stated.
7. **Hollow wrap-up paragraphs**: ending a doc page with cheerleading ("By following these steps, you've unlocked...", "Now you're ready to build amazing docs!").
   - End with verification, troubleshooting, or concrete links to the next task.
8. **Chatbot residue and staged tone**: conversational ticks ("Great!", "Let's dive in!", "Here's the catch:", "Pro tip:") or emoji bullets in reference material.
   - Remove the persona; keep the information.
9. **Formatting fatigue**: bolding the first 2–4 words of every bullet item, overusing em dashes, or turning two plain sentences into a deeply nested list.
   - Use plain paragraphs for connected ideas, lists for parallel items, and tables for structured field lookups.
10. **Passive evasion and hedging**: "It is recommended that care should be taken to ensure..."
    - Address the reader directly with clear conditions: "Set `site.url` before generating a sitemap."

## Four-pass humanizing workflow

1. **Structure and truth pass**: verify every technical fact against code; delete redundant intros, empty summaries, and duplicate explanations.
2. **Language tell scan**: load the matching language reference (`humanizer-en.md`, `humanizer-zh.md`, `humanizer-ja.md`, or `humanizer-ko.md`) and flag AI vocabulary, template syntax, and translationese.
3. **Human cadence rewrite**: rewrite flagged prose with natural sentence-length variation, active verbs, and concrete examples. Keep reference tables terse.
4. **Integrity diff check**: compare against the pre-polish draft to confirm zero factual drift, zero broken links/anchors, and all code/identifiers preserved verbatim.

## Voice matching

Before polishing a page, read 2–3 well-written pages in the same svedocs project and locale:

- Match sentence length, formality (e.g., plain direct English; 简体/繁體 register; Japanese です・ます vs だ・である; Korean 합니다체 vs 해요체), and terminology.
- If the repository has a style guide or glossary, it overrides generic preferences.

## Using with external humanizer skills

If the user or workspace also installs a standalone humanizer skill (for example, `humanizer` for English or `humanizer-zh` for Chinese):

- Use the external skill's detailed pattern detector as an additional prose critique pass.
- Re-apply this skill's **technical-doc guardrails** afterward:
  - Undo any edit that touched code, identifiers, flags, links, or frontmatter syntax.
  - Undo synonym replacements that broke canonical technical terminology.
  - Reject conversational blog idioms, rhetorical questions, or first-person anecdotes that clash with documentation clarity.
