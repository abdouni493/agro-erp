# Design system

## Tokens
Semantic CSS variables in `client/src/theme/tokens.css` as `R G B` triplets, consumed by Tailwind via
`rgb(var(--token) / <alpha>)`. Dark theme overrides under `[data-theme="dark"]`. Tokens: `background`,
`surface`, `surface-subtle`, `text`, `text-muted`, `border`, `primary`(+`strong`,+`foreground`),
`sidebar`, `accent-earth`, `info`, `success`, `warning`, `danger`, `ring`, and `chart-1…6`.

Green is the brand accent (used sparingly), blue for bank/info, muted neutrals for general operations,
restrained earth for agriculture. Finance meaning never relies on colour alone — amounts carry an
explicit sign and tabular numerals (`.tnum`).

## Typography & spacing
Inter (Latin) / Noto Sans Arabic (switched by `dir`). Tabular numerals for all money/quantity.
4/8px spacing rhythm, 12px card / 8px control radii, restrained borders and shadows. Base ~14–16px,
tables ~13–14px, page headings 24px.

## Components (`client/src/components`)
`Button` (primary/secondary/ghost/danger), `Card`, `Field`/`Input`/`Select`/`Textarea`, `Money`
(sign + tabular + optional decimals), `StatusBadge` (translated, non-colour-only), `PageHeader`,
`StatCard`, `EmptyState`/`LoadingBlock`/`Spinner`, `Drawer` (focus-returning modal), toast system,
`DataTable` (search, pagination, row actions, RTL-aware chevrons), `Icon` (lucide by name).

## Bilingual & RTL
`document.dir` toggles with locale; the whole shell mirrors (sidebar moves to the right), using logical
properties (`start`/`end`, `ps`/`pe`, `ms`/`me`) so spacing flips automatically. Status, nav, KPI labels,
charts and control-center alerts are translated (`client/src/i18n/dictionaries.ts`). Non-directional
brand marks are **not** mirrored.

## Motion
Timing tokens: fast 120ms (hover/focus), standard 190ms (menus/sidebar), medium 260ms (drawers).
Entry ease-out. `prefers-reduced-motion` neutralises non-essential animation (CSS in tokens.css).
No animated money counters, no perpetual pulsing.

## Representative screens (verified via Playwright, both languages, light/dark)
Login (brand + demo cards), admin dashboard (KPIs + charts + control center), farmer list & dossier,
**permission matrix editor** (module tree + action matrix + scope + sensitive warnings), caisse journal
with running balance, settlements, report builder, farmer/client portals. Screenshots confirmed zero
console errors on these paths. Charts use distinct accessible categorical colours with legends/labels.

## Known follow-ups
Bundle is a single chunk (~350 KB gzip) partly from importing lucide by name; could be code-split.
Full WCAG audit and screen-reader pass are a production gate, not completed here.
