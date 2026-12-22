<p align="center">
  <img src="apps/site/static/favicon-256x256.png" alt="svedocs logo" width="96" height="96" />
</p>

<h1 align="center">svedocs</h1>

<p align="center">
  <strong>A SvelteKit-native documentation framework for edge-first docs.</strong>
</p>

<p align="center">
  <a href="https://github.com/backrunner/svedocs/blob/main/LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-11130f?style=flat-square"></a>
  <img alt="Status" src="https://img.shields.io/badge/status-beta-50d6b3?style=flat-square">
  <img alt="SvelteKit" src="https://img.shields.io/badge/SvelteKit-native-ff8a66?style=flat-square">
  <img alt="Cloudflare" src="https://img.shields.io/badge/Cloudflare-ready-11130f?style=flat-square">
</p>

> svedocs is under active development. The first stable release has not shipped yet, so package APIs, templates, docs, and deployment defaults may still change before launch.

svedocs brings the moving parts of a modern docs site into one compact framework package: content discovery, Svelte-compatible Markdown rendering, navigation, search, Ask AI, SEO, sitemap and RSS generation, Open Graph images, Cloudflare helpers, and a polished default theme.

It is built for teams that want documentation to feel native to SvelteKit instead of bolted on through a separate renderer, theme package, search adapter graph, and deployment layer.

## Highlights

| Capability | What svedocs provides |
| --- | --- |
| Native SvelteKit docs | Markdown, `.svx`, and `.mdx`-style authoring compiled through the Svelte stack. |
| Unified content model | One manifest powers routes, sidebars, previous/next links, search records, SEO, sitemap and RSS entries, link checks, and OG routes. |
| Edge-first deployment | Cloudflare edge SSR is the default path, with static and SPA builds available when needed. |
| Search and Ask AI | Local MiniSearch for development, plus Algolia, Typesense, Cloudflare AI Search, Workers AI, and OpenAI-compatible providers. |
| Optional service integrations | Configure Umami, GA4, Google Ads conversions, AdSense placements, and IndexNow without application code. |
| Default theme | Tailwind CSS v4 theme with dark mode, command/search UI, Ask AI, ToC, locales, versions, code tools, and a pixel-style homepage. |
| Production CLI | Create projects, run dev/build/preview/check, generate search indexes and OG images, and deploy to Cloudflare Pages. |

## Quick Start

Until the first official release is published, the most reliable way to try svedocs is from this workspace:

```sh
pnpm install
pnpm --filter @svedocs/site dev
```

After packages are published, create a project with:

```sh
pnpm create svedocs my-docs
cd my-docs
pnpm dev
```

Template variants:

```sh
pnpm create svedocs my-docs --template minimal
pnpm create svedocs my-docs --template docs
pnpm create svedocs my-docs --template cloudflare
```

## Agent Skills

The `skills/` directory ships focused Agent Skills grounded in the current framework APIs and generated project structure:

| Skill | Tier | Use it for |
| --- | --- | --- |
| `use-svedocs` | Core | Create, integrate, maintain, and verify a svedocs site. |
| `configure-svedocs` | Core | Change the typed project configuration and provider setup. |
| `customize-svedocs-theme` | Core | Customize tokens, slots, components, and headless theme behavior. |
| `build-svedocs-landing` | Core | Build the default or localized documentation landing experience. |
| `localize-svedocs` | Core | Configure locales, translated content, links, search scope, and SEO alternates. |
| `sync-svedocs` | Optional | Keep documentation accurate and fresh alongside code changes. |
| `write-svedocs` | Optional | Follow authoring/collaboration standards and multilingual humanizer rules. |

Each skill includes Codex UI metadata and focused references for progressive loading. Agent Skills-compatible tools can load the individual folders directly from this repository. `create-svedocs` installs the core set into `.agents/skills` by default; opt into the optional skills with `create-svedocs <dir> --skills optional` or add them to any project with `svedocs skills add optional`.

To build documentation for an existing project with your coding agent, [copy the complete project prompt](https://svedocs.pwp.sh/#build-with-an-agent) ([中文](https://svedocs.pwp.sh/zh#让-agent-来搭建)). It covers skill installation, project research, a custom theme and landing page, accurate documentation, SEO, and verification. The same prompt is available as plain text in [English](apps/site/static/prompts/build-docs.en.txt) and [中文](apps/site/static/prompts/build-docs.zh.txt).

## Configuration

Projects are configured with `svedocs.config.ts`:

```ts
import { defineConfig } from 'svedocs/config';

export default defineConfig({
  site: {
    name: 'My docs',
    title: 'My docs',
    description: 'Documentation built with svedocs'
  },
  theme: {
    brand: {
      label: 'My docs',
      href: '/',
      logo: '/favicon.svg'
    }
  },
  search: {
    enabled: true,
    provider: 'local'
  },
  ai: false
});
```

The Vite plugin loads the config by default:

```ts
import { sveltekit } from '@sveltejs/kit/vite';
import { svedocs } from 'svedocs/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [svedocs(), sveltekit()]
});
```

## Optional service integrations

Enable only the services you need through `integrations` in `svedocs.config.ts`. `DocsApp` handles browser tracking and navigation automatically; `GoogleAd` and `GoogleAdsConversion` are available to custom themes. Browser services respect Do Not Track and stay disabled in development by default.

The Vite plugin generates IndexNow verification files and AdSense `ads.txt`. After deployment, run `svedocs indexnow --dry-run` to inspect the URLs, then `svedocs indexnow` to submit them. See the configuration guide in [English](apps/site/content/docs/integrations/analytics-ads-indexnow.md) or [中文](apps/site/content/docs/zh/integrations/analytics-ads-indexnow.md) for provider IDs, GA4 settings, and ad placement examples.

## Content

svedocs reads docs and pages from configured content roots:

```txt
content/
  docs/
    index.md
    configuration.md
  pages/
    index.md
```

Frontmatter controls title, description, order, icon hints, locale, version, lifecycle status, and layout selection. The same parsed source drives rendering, navigation, search records, link checks, SEO metadata, sitemap and RSS entries, and Open Graph images.

## CLI

The CLI lives in `packages/cli` and ships both `svedocs` and `create-svedocs`:

```sh
svedocs create
svedocs dev
svedocs build --mode edge
svedocs build --mode static
svedocs build --mode spa
svedocs ssg
svedocs preview
svedocs check
svedocs index
svedocs indexnow --dry-run
svedocs og
svedocs deploy cloudflare
svedocs deploy cloudflare setup --write
svedocs skills list
svedocs skills add optional
```

Content-aware commands load `svedocs.config.*` first, then apply command-line overrides.

## Monorepo

This repository is intentionally compact:

| Path | Purpose |
| --- | --- |
| `packages/svedocs` | Integrated framework package: rendering, content, theme, Cloudflare, search, AI, SEO, and OG. |
| `packages/cli` | CLI implementation for `svedocs` and `create-svedocs`. |
| `packages/create-svedocs` | Thin package-manager compatibility shim that delegates to `svedocs-cli`. |
| `apps/site` | Private official site and live demo using the workspace `svedocs` package. |

Public imports stay small and stable:

```txt
svedocs/config
svedocs/core
svedocs/vite
svedocs/theme
svedocs/theme/styles.css
svedocs/cloudflare
svedocs/search
svedocs/ai
svedocs/integrations
svedocs/og
svedocs/svelte
```

## Custom pages and themes

Register individual visual replacements with `svedocs({ theme: { components } })` in Vite, or compose the headless controllers with your own markup. Custom components can call `useSvedocsTheme()` to read a reactive store containing the current page, locale, and site configuration.

Use `pageComponents: { '/playground': '#lib/Playground.svelte' }` to render a Svelte body for an existing Markdown route, and `layouts: { feature: '#lib/FeatureLayout.svelte' }` with `layout: feature` frontmatter for a custom page shell. Generated routes load the selected page data, content component, and layout on demand through `loadSvedocsPage` from `svedocs/routes`.

See the [custom page guide](apps/site/content/docs/configuration/pages.md) and the working [theme preview](apps/site/src/lib/ThemePreview.svelte).

## Development

Common workspace commands:

```sh
pnpm install
pnpm build
pnpm check
pnpm test
pnpm lint
pnpm pack:dry-run
```

Focused validation:

```sh
pnpm --filter svedocs check
pnpm --filter svedocs test
pnpm --filter svedocs build

pnpm --filter svedocs-cli check
pnpm --filter svedocs-cli test
pnpm --filter svedocs-cli build

pnpm --filter @svedocs/site check
pnpm --filter @svedocs/site build
```

Before publishing packages, run:

```sh
pnpm release:check
```

Site deployments are manual operations. Authenticate Wrangler locally, validate the bundle, and deploy with:

```sh
pnpm deploy:site:dry-run
pnpm deploy:site
```

No GitHub workflow deploys the site. npm packages publish through the manually dispatched `Release npm packages` workflow with trusted publishing and provenance. Stable releases also create a `vX.Y.Z` Git tag and GitHub Release with generated release notes and package archives; beta releases remain npm-only.

Generated templates have a heavier install/build smoke test:

```sh
pnpm test:templates
```

Audit every official-site page with JavaScript disabled after building the corresponding mode:

```sh
pnpm --filter svedocs build
SVEDOCS_BUILD_MODE=static pnpm --filter @svedocs/site build
node scripts/audit-seo.mjs
node scripts/verify-rendering.mjs --static
SVEDOCS_BUILD_MODE=edge pnpm --filter @svedocs/site build
node scripts/audit-seo.mjs --edge
SVEDOCS_BUILD_MODE=spa pnpm --filter @svedocs/site build
node scripts/audit-seo.mjs --spa
```

The audits check document attributes, metadata, canonical/hreflang consistency, JSON-LD references, internal links, discovery documents, sharing images and rendered content. The edge audit also checks localized 404s and slash redirects using the production SvelteKit server; it does not emulate Cloudflare bindings. Reports are written to `artifacts/seo*-audit.json`. For a read-only audit of the deployed site, run `python3 scripts/capture-seo-live.py` after the static audit, then `node scripts/audit-seo.mjs --live`. The live audit records outstanding issues before exiting with a failed assertion.

## Release Status

svedocs is currently useful for local development, framework validation, demos, and early integration work. Treat npm publishing and compatibility work as release preparation until the official stable line is announced.

Publishable packages keep MIT license metadata, package `files` and `exports`, and provenance-enabled public publishing:

```json
{
  "publishConfig": {
    "access": "public",
    "provenance": true
  }
}
```
