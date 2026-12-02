# AGRO ERP design system

The login and dashboard share a terraced-field illustration. Olive, straw and pine tones tie the illustration to the emerald-to-teal brand gradient. Data screens use a lightly tinted canvas, translucent header and quieter cards so amounts, labels and actions remain prominent.

## Theme and layout

Define paint in `client/src/theme/tokens.css`. Each color is an RGB triplet with a light and dark value. Tailwind reads semantic colors through `rgb(var(--c-…) / <alpha-value>)`. Use `bg-brand` for primary actions and selected tabs, and `bg-panel` for deep navigation surfaces. Accent pairs cover bank/info, warning/earth, danger and violet. Charts use six categorical tokens with labels, legends and themed tooltips.

Cards have 16px corners, controls 11px corners. The elevation scale runs from `shadow-sm` for small controls through `shadow-xl` for modal panels. Inputs use a visible primary focus ring. Use Inter for Latin and Noto Sans Arabic for Arabic, with system fallbacks. Use logical spacing and positioning for Arabic layout. Preserve status labels, signs and tabular numerals in finance views.

## Shared components

Use `PageHeader` for the title and page actions, `StatCard` for a value and optional context, and `DataTable` for searchable lists. The table keeps headings visible inside its scroll region. Icon actions retain their accessible names and tooltips. Pair `Field` with `Input`, `Textarea` or `Select` in centered create and edit dialogs. The shared `Drawer` component places resource, employee and finance actions in the middle of the viewport. Short dialogs fit their contents. Tall dialogs scroll the fields between a visible header and action footer. Archive confirmation uses a centered modal with an explicit destructive action.

## Motion and accessibility

Short press and focus transitions use 120ms timing. Pages and portal tabs enter over 210ms. Stats, chart panels and table rows have capped entrance delays. Recharts animates once on entry over 450ms. Loading placeholders shimmer while loading.

`Presence` retains the last open frame for the 180ms exit window. Action dialogs rise and scale into the center over 240ms, then recede and fade over 165ms on dismissal. The origin stays centered in both writing directions. Mobile navigation enters from inline-start. Native modal dialogs contain keyboard focus, support Escape and restore focus when closed. Menus scale from their top-end corner. Toasts enter from below and remove themselves after the exit animation.

Under `prefers-reduced-motion: reduce`, CSS removes delays and neutralizes motion, overlays can unmount immediately and Recharts animation is disabled. Motion adds no dependency.
