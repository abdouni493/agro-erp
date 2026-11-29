# Skills & capabilities used

Honest record of the Claude Code capabilities actually used in this build, per spec §4.

| Capability | Status | How it was used / evidence |
|---|---|---|
| Full-stack TypeScript/React | **used** | Entire app (`server/`, `client/`, `shared/`), strict TS, `npm run typecheck` clean. |
| Database design | **used** | Normalized schema `server/src/db/schema.sql`; derived-balance ledger; integrity constraints (see `docs/DATA_MODEL.md`). |
| Finance/accounting modeling | **used** | Double-entry ledger, agency vs resale, settlements (`server/src/domain/`), invariant tests. |
| Security / authorization | **used** | Server-enforced permission registry, scopes, field redaction, IDOR/escalation guards (`docs/PERMISSIONS.md`). |
| Testing | **used** | Vitest suite, 23 tests, incl. a bug caught & fixed (`docs/TESTING.md`). |
| Browser automation (screenshots) | **used** | Pre-installed Playwright/Chromium; captured 9 representative screens FR/AR, light/dark, 0 console errors. |
| UI/UX & design system | **used** | Semantic tokens, reusable components, bilingual RTL, motion with reduced-motion (`docs/DESIGN_SYSTEM.md`). |
| i18n / RTL | **used** | Custom dictionary provider (FR default, AR RTL), status/label translation. |
| PDF / XLSX reporting | **partial** | CSV export implemented (injection-safe) + printable-friendly tables; PDF/XLSX generation not yet implemented (listed in `PROJECT_STATUS.md`). |
| External GitHub research | **not performed** | Deliberately: no external repos cloned/imported; patterns used as inspiration only (`docs/RESEARCH.md`). |

No skill or screenshot is claimed that was not actually produced. Where a capability (e.g. PDF/XLSX
export, full accessibility audit) is incomplete, it is listed transparently rather than faked.
