# English humanizer for technical docs

Apply [humanizer-core.md](humanizer-core.md) first, then use this guide to catch English-specific AI patterns in technical documentation.

## High-frequency AI vocabulary to cut or replace

Replace inflated verbs and adjectives with plain, exact English:

| AI tell | Prefer in technical docs |
| --- | --- |
| delve into / explore / dive into | explain, read, check, see |
| leverage / utilize / harness | use, call, run |
| seamless / effortlessly / out of the box (overused) | automatic, by default, without extra config |
| robust / comprehensive / powerful / cutting-edge | state what it actually handles (e.g., "validates links, anchors, and assets") |
| streamline / empower / unlock / elevate | simplify, speed up, enable, or state the exact effect |
| ensure (repeated every paragraph) | make sure, keep, verify, or state the behavior directly |
| landscape / ecosystem / tapestry / pillar | project, stack, framework, or delete |
| serves as / acts as / functions as | is |
| crucial / vital / pivotal / essential (overused) | required, or explain what breaks without it |
| in order to | to |

## English structural tells and rewrites

### 1. Throat-clearing intros

- **Avoid**: "In today's fast-paced development landscape, maintaining clean and accurate documentation is more important than ever. In this comprehensive guide, we will walk you through everything you need to know about configuring search in svedocs."
- **Better**: "Configure local MiniSearch or hosted search providers in `svedocs.config.ts`. Local search works in every build mode; hosted providers require edge routes and runtime credentials."

### 2. "Not just X, it's Y" and forced triads

- **Avoid**: "svedocs is not just a Markdown renderer—it is a fast, reliable, and scalable documentation platform built for modern teams."
- **Better**: "svedocs compiles Markdown and SVX inside SvelteKit and generates routes, navigation, search records, and SEO metadata from one manifest."

### 3. Trailing `-ing` clauses

- **Avoid**: "Run `svedocs check --strict` in CI, ensuring broken links are caught early and empowering your team to ship with confidence."
- **Better**: "Run `svedocs check --strict` in CI to fail the build on broken links, missing descriptions, or route conflicts."

### 4. Bold-lead bullet walls and em-dash overuse

- **Avoid**:
  - "**Blazing Speed**: Builds complete quickly—giving your team instant feedback—so you stay in flow."
  - "**Seamless Localization**: Add locales effortlessly—without duplicating routing logic—for global audiences."
- **Better**: Use a short table or plain bullets without decorative adjectives:
  - "Static and edge builds compile from one content manifest."
  - "Locale directories under `content/docs` and `content/pages` generate localized routes and `hreflang` tags automatically."

### 5. Chatbot openers and hollow closers

- **Avoid**: "Great! Now let's dive into deployment." / "Whether you're building a small library or an enterprise platform, you're now ready to take your documentation to the next level!"
- **Better**: Start directly with the heading and first command. End with verification commands, troubleshooting, or next-step links.

## English technical-writing craft

- Use **imperative mood** for steps: "Create `svedocs.config.ts`.", "Run `pnpm build`."
- Use **present tense** for behavior: "`svedocs check` exits with code 1 on errors." (not "will exit").
- Address the reader as **you** sparingly and naturally; avoid stiff third-person ("the user should execute").
- Put the **condition before the action**: "If `site.url` is omitted, svedocs skips relative sitemap URLs."
- Keep sentences mostly 10–22 words, with occasional short sentences for emphasis. Break chains of three or more clauses into separate sentences or a list.
