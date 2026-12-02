---
"svedocs": minor
---

Add customizable expand and collapse animations for mobile dropdown menus (`.sd-topbar-menu` and `.sd-mobile-toc`), configurable via `theme.mobileMenuTransition`, `--sd-mobile-menu-*` / `--sd-mobile-toc-*` CSS custom properties, and `data-state="open" | "closing" | "closed"` hooks.

Split `SearchPopup` into a replaceable `theme.components.SearchPopup` component with named slots (`header`, `before-results`, `result`, `empty`, `footer`), `framed={false}` support, `--sd-search-*` positioning and motion tokens, and exported dialog/portal primitives in `svedocs/theme/headless`.
