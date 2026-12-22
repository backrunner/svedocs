# svedocs-cli

## 0.6.0

### Minor Changes

- Add two optional Agent Skills (`sync-svedocs` for code-coupled documentation freshness and `write-svedocs` for authoring/collaboration standards and multilingual humanizer references covering EN, ZH, JA, KO, and general technical prose).
  
  Add the `svedocs skills` subcommand (`list`, `add`, `remove`) with `--dir`, `--force`, `--dry-run`, and `optional`/`core`/`all` presets, plus `--skills` support in `create-svedocs` while keeping default project creation focused on the five core skills.
  
  Update bundled starter templates to pin Wrangler 4.177.0 for compatibility with `@cloudflare/vite-plugin`.

### Patch Changes

- svedocs@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [7ba147c]
  - svedocs@0.5.0

## 0.4.2

### Patch Changes

- Updated dependencies
  - svedocs@0.4.2

## 0.4.1

### Patch Changes

- 24fd59c: Load local search suggestions and full-text records on demand by locale. Improve ranking for exact titles, section anchors, identifiers, and CJK queries. Rank longer questions by word and field frequency within the selected documents.
- Updated dependencies [24fd59c]
  - svedocs@0.4.1

## 0.4.0

### Patch Changes

- 246bc29: Update sharp to 0.35.6. Refresh the bundled starters to use SvelteKit 3.4.1, Svelte 5.59.2, Vite 8.4.0 and Wrangler 4.169.1. Update the CLI to use cross-spawn 8.
- Updated dependencies [d801af2]
- Updated dependencies [246bc29]
- Updated dependencies [bae4cf4]
  - svedocs@0.4.0

## 0.3.0

### Minor Changes

- 90ed837: Upgrade runtime and build dependencies to SvelteKit 3, Svelte 5.57, Vite 8.3, Cloudflare adapter 8, Wrangler 4.150, Vitest 5 and current stable rendering dependencies. Keep TypeScript at 6.0.3 and require Node.js 22.17 or newer.

  Migrate generated apps to Vite-based SvelteKit configuration, native #lib imports and current environment/state APIs. Preserve Cloudflare bindings and background cache writes across edge, static and SPA builds.

  Reduce repeated route normalization during SSR and remove redundant HTML response buffer copies while preserving independent response bodies.

### Patch Changes

- Updated dependencies [90ed837]
- Updated dependencies [90ed837]
  - svedocs@0.3.0

## 0.2.4

### Patch Changes

- Updated dependencies
  - svedocs@0.2.4

## 0.2.3

### Patch Changes

- d855587: Unify page URL normalization and JSON-LD entity references, add replaceable SEO rendering, and set document language and direction during SSR and prerendering in generated templates. Emit article Open Graph tags only for articles, support author profile URLs via `defaultAuthorUrl`/`authorUrl` and prevent duplicate theme initialization in nested custom layouts. Generated templates also pin Wrangler to the version validated by the repository to keep the Cloudflare adapter runtime compatible.
- Updated dependencies [a36854d]
- Updated dependencies [d855587]
- Updated dependencies [a36854d]
  - svedocs@0.2.3

## 0.2.2

### Patch Changes

- 1e39e9d: Add opt-in, config-driven Umami, GA4, Google Ads conversions, and AdSense integrations with reusable theme components. Generate IndexNow verification and ads.txt assets across build modes, and add a deployment-aware `svedocs indexnow` submission command.
- Updated dependencies [1e39e9d]
- Updated dependencies [f25f300]
  - svedocs@0.2.2

## 0.2.1

### Patch Changes

- 285b4b0: Defer search data and MiniSearch until needed, run default-theme local search in a shared Worker with a cooperative fallback, and reuse Markdown analysis and unchanged content during Vite refreshes. Preserve synchronous headless search APIs and keep generated template error pages lazy.
- Updated dependencies [d3f87a0]
- Updated dependencies [285b4b0]
- Updated dependencies [285b4b0]
- Updated dependencies [498e180]
  - svedocs@0.2.1

## 0.2.0

### Patch Changes

- 163eb19: Add an agent interface: per-page markdown twins at `<route>/index.md`, `/llms.txt` and `/llms-full.txt`, edge-only agent user-agent/Accept negotiation with Cloudflare Cache API caching (content-versioned keys, private outgoing responses), and a config-aware `svedocsPagePrerender` that keeps pages server-rendered when negotiation is enabled.
- d20a968: Add lazy content and layout loaders, route-specific Svelte page components, and a reactive theme context for custom components. Generated routes load only the selected page and layout. Cache ToC positions and reuse the initial content manifest during Vite startup.

  Fix KV rate-limit expiration, fenced-code title handling, title-only markdown twins, agent metadata cache invalidation, Workers AI source context, and long Ask AI conversations. Generate OG assets before Vite copies static files. Include Svelte component checking in package and generated-project validation.

- Updated dependencies [163eb19]
- Updated dependencies [d20a968]
- Updated dependencies [f6de35c]
- Updated dependencies [86b5fb8]
- Updated dependencies [9bac46e]
  - svedocs@0.2.0

## 0.2.0-beta.3

### Patch Changes

- Updated dependencies [f6de35c]
- Updated dependencies [86b5fb8]
- Updated dependencies
  - svedocs@0.2.0-beta.3

## 0.1.1-beta.2

### Patch Changes

- Updated dependencies [9bac46e]
  - svedocs@0.1.1-beta.2

## 0.1.1-beta.1

### Patch Changes

- 163eb19: Add an agent interface: per-page markdown twins at `<route>/index.md`, `/llms.txt` and `/llms-full.txt`, edge-only agent user-agent/Accept negotiation with Cloudflare Cache API caching (content-versioned keys, private outgoing responses), and a config-aware `svedocsPagePrerender` that keeps pages server-rendered when negotiation is enabled.
- Updated dependencies [163eb19]
  - svedocs@0.1.1-beta.1
