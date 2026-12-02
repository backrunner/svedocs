# Configuration reference

## Source of truth

The public input type and schema live in `svedocs/config`. Use:

```ts
import { defineConfig } from 'svedocs/config';

export default defineConfig({
  site: {
    name: 'Acme Docs',
    description: 'Guides and references for Acme.',
    url: 'https://docs.acme.com'
  }
});
```

Do not write resolved defaults back into project config unless the project needs an explicit value.

## Top-level fields

| Field | Current shape and behavior |
| --- | --- |
| `site` | `name`, `title`, `description`, optional absolute `url` |
| `content` | `root`, `docs`, `pages`, `include[]`, `exclude[]` |
| `build` | `mode` selects `edge`, `static`, or `spa` |
| `theme` | Color mode, palette, fonts, radius, code, brand, navigation, footer, home |
| `markdown` | Compile-time `remarkPlugins`, `rehypePlugins`, Shiki transformers |
| `images` | Local image optimization defaults and output format; `false` disables it |
| `search` | `false` or enabled/provider/scope |
| `ai` | `false` or enabled/provider/scope/copy/suggestions/result limit |
| `integrations` | `false` or optional Umami, GA4, Google Ads conversions, AdSense, and IndexNow settings |
| `agent` | `false` or enabled/`markdown` twins/`llms`/SSR `negotiation` (agent user agents, `Accept: text/markdown`, Cloudflare Cache API via `cache`) |
| `seo` | Sitemap, RSS, robots, default author, serializable head additions, OG images |
| `source` | Edit-link base URL |
| `checks` | Asset, external-link, and translation checks |
| `cloudflare` | Compatibility date and AI Search binding shape |
| `i18n` | `false` or locales, default locale, URL prefixing, message catalogs |

## Defaults that affect decisions

- Content defaults to `content/docs` and `content/pages` and includes Markdown, MDX, and SVX.
- Build mode defaults to `edge`.
- Search defaults to enabled local search with `scope: 'current'`.
- Ask AI defaults to disabled unless a provider is configured; its default provider is `mock`.
- Sitemap and robots default to enabled. RSS defaults to disabled.
- Optional service integrations default to disabled. Browser integrations also stay off in development and respect Do Not Track unless explicitly configured otherwise.
- The agent interface (markdown twins, `/llms.txt`, `/llms-full.txt`, edge-only UA/Accept negotiation) defaults to enabled; negotiation only takes effect in `edge` mode.
- OG images default to SVG output in `static/og`.
- Local raster images default to optimization with an `880px` maximum width, quality `82`, WebP output, and `static/_svedocs/images` copies.
- Asset checks default to enabled; external-link and translation checks default to disabled.
- Theme mode defaults to `system`. The bundled home visual defaults to `pixel`.

## Theme configuration

`theme` accepts:

- `defaultMode: 'light' | 'dark' | 'system'`
- `readingStyle: 'decorated' | 'plain'`
- `pageTransition: boolean`
- `mobileMenuTransition: boolean`
- `palette.accent` and `palette.neutral` as built-in names or CSS colors
- `fonts.sans`, `fonts.mono`, `fonts.display`
- `radius`
- `codeTheme` as one theme string or `{ light, dark }`
- `code.lineNumbers`, `code.wrap`, `code.copyButton`
- `brand` with label/key, href, logo, pixel mark toggle
- `nav[]` and `social[]` with label/key, href, external
- `footer: false` or text and links
- `home` with kicker/key, primary/secondary actions, and pixel/image visual

Register Svelte component replacements in the Vite plugin, not here.

## Image optimization

`images` accepts `enabled`, `maxWidth`, `quality` (1-100), `format` (`original`, `webp`, or `avif`), and a static-root `outputDir`. Markdown/MDX/SVX images can opt out with a `no-compress` title, a `no-compress`/`no-optimize`/`unoptimized` class, or a matching `data-*` attribute. Set page frontmatter `imageCompression: false` to skip all images on one page. Remote and CDN URLs are never rewritten.

## Providers

Search providers include `local`, `algolia`, `typesense`, and `cloudflare-ai-search`. Ask AI providers include `mock`, `cloudflare-ai-search`, `cloudflare-workers-ai`, and `openai-compatible`.

Provider selection alone does not create credentials. Keep secrets in runtime environment variables or Cloudflare bindings. Keep the generated `/api/search` and `/api/ask` routes when hosted providers need server execution. Static and SPA output should retain a usable local fallback.

Use `scope: 'current'` for locale-aware results. Use `all` only for intentional cross-scope or cross-language search.

## Optional service integrations

Set only the providers the site needs; each provider also accepts `false`:

| Field | Options |
| --- | --- |
| `umami` | Required `websiteId`; optional `src` (defaults to Umami Cloud) and `domains` hostname allowlist. |
| `googleAnalytics` | Required GA4 measurement `id` (`G-…`). Disable GA4 Enhanced measurement's browser-history pageviews because svedocs sends its own. |
| `googleAds` | Required `id` (`AW-…`), named `conversions` with `label`, optional exact `path`, `value`, and three-letter uppercase `currency`. A value requires a currency. Query/hash-only changes do not repeat route conversions. |
| `googleAdsense` | Required `client` (`ca-pub-` plus 16 digits); `autoAds: false`, `adsTxt: true`, named `slots`, and `placements.articleTop` / `articleBottom` referring to existing slot names. Each slot has a numeric-string `slot`, optional `format`, `responsive`, and `minHeight`. |
| `indexNow` | Required public `key` (8–128 letters, numbers, or hyphens), optional HTTPS `endpoint`. Requires HTTP(S) `site.url`. |

`integrations.development` defaults to `false`; `integrations.respectDoNotTrack` defaults to `true`. These control browser services, not IndexNow. Production preview loads enabled services. Do Not Track is not a consent platform.

`DocsApp` connects tracking automatically. Custom layouts without it mount `Integrations` once. Theme components `GoogleAd` and `GoogleAdsConversion` consume the resolved config. Do not use both a conversion `path` and an explicit conversion component for the same action.

The Vite plugin emits `/<key>.txt` and `ads.txt` across edge/static/SPA builds. Existing `static/ads.txt` is preserved; conflicting key files fail the build. Deploy before running `svedocs indexnow`; inspect payloads offline with `--dry-run`. Use `--mode` to match a build override. Builds do not submit automatically.

## SEO and feeds

- Set `site.url` for absolute canonical, Open Graph, sitemap, feed, and hreflang URLs.
- Set `seo.rss: true` for defaults or use `{ title, description, limit, locale }`.
- Put serializable global metadata in `seo.head.meta`, `seo.head.links`, and `seo.head.jsonLd`.
- JSON-LD entities merge by `@id`; use stable IDs for the site, publisher and custom page entities.
- Register complete SEO rendering replacements as `theme.components.Seo` in the Vite plugin, typed by `SvedocsSeoProps`, rather than putting component paths in config.
- Set `seo.ogImage: false` to disable automatic OG generation.
- Use the SVG renderer for portable edge output. Use PNG/Satori only with the required build-time renderer and fonts.

## Build and Cloudflare

Use:

- `edge` for SSR and runtime providers;
- `static` for complete prerendering;
- `spa` only when a host requires a fallback page.

`SVEDOCS_BUILD_MODE` and `svedocs build --mode` may override config. Keep `vite.config.*` and generated Wrangler settings aligned. Current Cloudflare AI Search fields are `binding`, `instanceName`, optional `namespace`, and `remote`.

## Cross-field checks

- Ensure `defaultLocale` is present in `locales`.
- Do not duplicate locale codes, URL paths, or hreflang tags.
- Keep locale paths to one URL segment and away from reserved docs routing.
- Do not provide message catalogs for unknown locales.
- Keep `content.include` compatible with the configured roots.
- Do not enable a hosted provider without its endpoint and runtime environment.
- Do not commit environment-specific tokens.

Use `seo.defaultAuthorUrl` and page `authorUrl` for profile URLs. `author` remains a name in JSON-LD; Open Graph author tags omit names without URLs. A page-specific author does not inherit another author's default URL.
