# svedocs

## 0.6.0

No changes in this release.

## 0.5.0

### Minor Changes

- 7ba147c: Add customizable expand and collapse animations for mobile dropdown menus (`.sd-topbar-menu` and `.sd-mobile-toc`), configurable via `theme.mobileMenuTransition`, `--sd-mobile-menu-*` / `--sd-mobile-toc-*` CSS custom properties, and `data-state="open" | "closing" | "closed"` hooks.
  
  Split `SearchPopup` into a replaceable `theme.components.SearchPopup` component with named slots (`header`, `before-results`, `result`, `empty`, `footer`), `framed={false}` support, `--sd-search-*` positioning and motion tokens, and exported dialog/portal primitives in `svedocs/theme/headless`.

## 0.4.2

### Patch Changes

- Wrap compiled Markdown tables in horizontal scroll frames, suppress duplicate prose dividers and empty article chrome, and remove the 14ch doc title width cap.

## 0.4.1

### Patch Changes

- 24fd59c: Load local search suggestions and full-text records on demand by locale. Improve ranking for exact titles, section anchors, identifiers, and CJK queries. Rank longer questions by word and field frequency within the selected documents.

## 0.4.0

### Minor Changes

- bae4cf4: Fade in the incoming page after client-side navigation and restore the reading position immediately. Set `theme.pageTransition` to `false` to disable the fade. The default theme honors reduced-motion preferences and preserves same-page anchor scrolling.

  Preload the next document when its footer link enters the viewport on sites using hover preloading. Respect Data Saver and tap-only preload settings.

### Patch Changes

- d801af2: Reuse the parsed Markdown tree during compilation and reduce the markup needed for highlighted code. Preserve token elements for custom remark, rehype and Shiki plugins. Keep code copy controls and formatting available when a fenced block uses an unknown language.

  Reduce per-page JavaScript payloads and the layout work needed to display a new document.
- 246bc29: Update sharp to 0.35.6. Refresh the bundled starters to use SvelteKit 3.4.1, Svelte 5.59.2, Vite 8.4.0 and Wrangler 4.169.1. Update the CLI to use cross-spawn 8.

## 0.3.0

### Minor Changes

- 90ed837: Upgrade runtime and build dependencies to SvelteKit 3, Svelte 5.57, Vite 8.3, Cloudflare adapter 8, Wrangler 4.150, Vitest 5 and current stable rendering dependencies. Keep TypeScript at 6.0.3 and require Node.js 22.17 or newer.

  Migrate generated apps to Vite-based SvelteKit configuration, native #lib imports and current environment/state APIs. Preserve Cloudflare bindings and background cache writes across edge, static and SPA builds.

  Reduce repeated route normalization during SSR and remove redundant HTML response buffer copies while preserving independent response bodies.

### Patch Changes

- Keep AI Search upload filenames distinct for Unicode headings and long record IDs, preventing indexed sections from overwriting one another.
- Display citations from Cloudflare AI Search's current chunk-array stream events while retaining compatibility with wrapped chunk events.
- Document the AI Search metadata schema and initial indexing requirements.
- 90ed837: Add opt-in, deployment-versioned Cloudflare HTML caching across Worker isolates. Avoid repeated route scans in HTML and agent hooks, reuse cached markdown ETags without decoding bodies, and keep SvelteKit data requests out of HTML caching and agent negotiation.

## 0.2.4

### Patch Changes

- Keep the active sidebar page visible after previous/next navigation and when opening mobile navigation, without scrolling the document.

## 0.2.3

### Patch Changes

- a36854d: Delay search-loading feedback by 500ms, smoothly resize the result region as results arrive, and preserve keyboard focus and reduced-motion behavior.
- d855587: Unify page URL normalization and JSON-LD entity references, add replaceable SEO rendering, and set document language and direction during SSR and prerendering in generated templates. Emit article Open Graph tags only for articles, support author profile URLs via `defaultAuthorUrl`/`authorUrl` and prevent duplicate theme initialization in nested custom layouts. Generated templates also pin Wrangler to the version validated by the repository to keep the Cloudflare adapter runtime compatible.
- a36854d: Put default component styles in the Tailwind components layer so application CSS and utilities can override them. Support `framed={false}` on Article, PageShell and CodeBlock, isolate custom prose widgets with `not-prose`, and avoid a second frame on pre elements inside custom code renderers.

## 0.2.2

### Patch Changes

- 1e39e9d: Add opt-in, config-driven Umami, GA4, Google Ads conversions, and AdSense integrations with reusable theme components. Generate IndexNow verification and ads.txt assets across build modes, and add a deployment-aware `svedocs indexnow` submission command.
- f25f300: Add an accessible, localized close button to the search dialog on desktop and mobile. Preserve native modal behavior after portal mounting so clicking or tapping outside dismisses search, and prevent Escape from closing an underlying dialog. Restore focus to search and Ask AI triggers consistently in Safari. Document custom search UI replacement and the mobile search event contract.

## 0.2.1

### Patch Changes

- d3f87a0: Unify robots filtering across metadata and discovery, revalidate stable OG images, and use PNG sharing images by default. Generate localized breadcrumb structured data, support independent SEO titles, author types and explicit Open Graph locales, and include image metadata. Use explicit editorial dates instead of filesystem timestamps in SEO output and deduplicate sitemap canonical URLs.

  PNG assets must be generated during a Node build or prerender; use explicit SVG format for dynamic edge rendering. Modification dates now require editorial `updatedTime` rather than filesystem timestamps. Configure `ogLocale` when a language-only locale needs an Open Graph territory. Existing imports, page fields, and synchronous search APIs remain available.

- 285b4b0: Add an opt-in bounded per-isolate HTML cache for public SSR pages, preserving agent negotiation and conditional requests. Pin server virtual configuration to the effective build mode so CLI static/SPA overrides also reach runtime integrations.
- 285b4b0: Defer search data and MiniSearch until needed, run default-theme local search in a shared Worker with a cooperative fallback, and reuse Markdown analysis and unchanged content during Vite refreshes. Preserve synchronous headless search APIs and keep generated template error pages lazy.
- 498e180: Keep localized sidebars at the same depth and preserve custom navigation through a shared theme context. Support IME input in search and Ask AI, native modal behavior, and mobile search and page outlines. Add a plain reading style and virtual-module type declarations while preserving the existing theme CSS entry point.

## 0.2.0

### Minor Changes

- d20a968: Add lazy content and layout loaders, route-specific Svelte page components, and a reactive theme context for custom components. Generated routes load only the selected page and layout. Cache ToC positions and reuse the initial content manifest during Vite startup.

  Fix KV rate-limit expiration, fenced-code title handling, title-only markdown twins, agent metadata cache invalidation, Workers AI source context, and long Ask AI conversations. Generate OG assets before Vite copies static files. Include Svelte component checking in package and generated-project validation.

### Patch Changes

- 163eb19: Add an agent interface: per-page markdown twins at `<route>/index.md`, `/llms.txt` and `/llms-full.txt`, edge-only agent user-agent/Accept negotiation with Cloudflare Cache API caching (content-versioned keys, private outgoing responses), and a config-aware `svedocsPagePrerender` that keeps pages server-rendered when negotiation is enabled.
- f6de35c: Fix heading id mismatches between rendered HTML and the outline/search extraction. Inline code spans containing angle brackets (for example `### \`init <path>\``) and headings with adjacent inline formatting previously produced TOC and search-section links pointing at nonexistent anchors, which could fail prerender builds; the markdown-side text extraction now mirrors the rehype side exactly.

  Sidebar sections whose index page sets an explicit `order` now sort by that order. The min-of-children weight propagation only applies to sections without an index order, so a section can be positioned without coordinating disjoint `order` ranges across every section.

- 86b5fb8: Optimize local raster images to their display width by default, with configurable format, quality, and output directory. Remote images remain unchanged, and individual images or whole pages can opt out of optimization.
- 9bac46e: Support the `slug` frontmatter field to replace the final segment of a page route (for example `content/docs/guides/deploy.md` with `slug: ship-to-production` serves at `/docs/guides/ship-to-production`). Scope pairing stays file-based, so translations pair by file path and each locale may use its own slug. Slugs that are not a single URL path segment, or use reserved values like `index`, `.`, or `..`, are ignored and reported as an `invalid-slug` content check warning.

## 0.2.0-beta.3

### Minor Changes

- Add the `SvedocsImage` theme component for build-time optimization of static local images in custom Svelte layouts and landing pages.

### Patch Changes

- f6de35c: Fix heading id mismatches between rendered HTML and the outline/search extraction. Inline code spans containing angle brackets (for example `### \`init <path>\``) and headings with adjacent inline formatting previously produced TOC and search-section links pointing at nonexistent anchors, which could fail prerender builds; the markdown-side text extraction now mirrors the rehype side exactly.

  Sidebar sections whose index page sets an explicit `order` now sort by that order. The min-of-children weight propagation only applies to sections without an index order, so a section can be positioned without coordinating disjoint `order` ranges across every section.

- 86b5fb8: Optimize local raster images to their display width by default, with configurable format, quality, and output directory. Remote images remain unchanged, and individual images or whole pages can opt out of optimization.

## 0.1.1-beta.2

### Patch Changes

- 9bac46e: Support the `slug` frontmatter field to replace the final segment of a page route (for example `content/docs/guides/deploy.md` with `slug: ship-to-production` serves at `/docs/guides/ship-to-production`). Scope pairing stays file-based, so translations pair by file path and each locale may use its own slug. Slugs that are not a single URL path segment, or use reserved values like `index`, `.`, or `..`, are ignored and reported as an `invalid-slug` content check warning.

## 0.1.1-beta.1

### Patch Changes

- 163eb19: Add an agent interface: per-page markdown twins at `<route>/index.md`, `/llms.txt` and `/llms-full.txt`, edge-only agent user-agent/Accept negotiation with Cloudflare Cache API caching (content-versioned keys, private outgoing responses), and a config-aware `svedocsPagePrerender` that keeps pages server-rendered when negotiation is enabled.
