# AGENTS.md

Notes for coding agents working on this repo. See [README.md](README.md) for features and [DESIGN.md](DESIGN.md) for the design.

## Commands

- `npm run dev`: dev server at http://localhost:5173
- `npm test`: tests (Node's built-in runner, TypeScript run directly; Node 24+)
- `npm run build`: type-check and production build (served under `/fmc-trainer/`)

## Layout

- `src/core/`: cube model and solvers, plain TypeScript, no DOM. Tested in `*.test.ts`.
- `src/worker/`: Web Workers that run the solver, and their message protocol.
- `src/ui/`: React components. All styles are in `src/ui/styles.css`.

## UI: mobile first

The UI is **mobile first**. Many people open it on a phone.

- Base CSS rules are for phones (from 360px wide). Add layouts for wider screens with `min-width` media queries: `640px` (tablet), `900px` (wide header and solution rows), `1000px` (desktop). Don't add `max-width` media queries.
- Nothing may make the page scroll sideways at 360px. Wide content (tables, long move sequences) scrolls inside its own container (`overflow-x: auto`) or wraps (`overflow-wrap: anywhere`).
- Touch targets are at least 40px tall on phones (`button` has `min-height: 40px` below 640px; link buttons and chips 32px).
- Text inputs and selects use 16px text on phones, so iOS doesn't zoom in when they get focus.
- Before you finish a UI change, check it at a phone width (360–390px) and on desktop.
- Navigation is a standard menu bar (`App.tsx`): brand and links in a row from 900px, a ☰ button that opens a vertical list on phones. Pages are hash links (`#drill`, `#learn`, …; no hash is the trainer), so back/forward and shared links work. A new page goes in the `MENU` list.

## UI: light and dark themes

The UI has a light and a dark theme. It follows the system setting by default; the Settings page (`Settings.tsx`) switches between Auto, Light and Dark. The choice is applied by `useTheme` (`theme.ts`), called once in `App`.

- Use the color variables in `styles.css` (`--text`, `--muted`, `--surface`, `--line`, `--accent`, `--bad`, …), never hard-coded colors. Each variable has a value in both theme blocks (`:root[data-theme="light"]` and `:root[data-theme="dark"]`). A new color means adding it to both.
- `index.html` sets `data-theme` before the first paint, so the page never flashes the wrong theme. Keep that script small and free of imports.
- Check UI changes in both themes.

## UI: DR case notation

DR cases can be shown in two notations (`src/core/notation.ts`): Chong Wen's (`4b2`; the code calls it `mcneill`) or Kinney's, abbreviated (`B/B 1 (2QT)`; Kinney writes the words out: Bars/Bars). The Settings page switches it; `useNotation()` reads the choice.

- Never show `h.name`, `h.fb` or `h.ud` directly: use `caseName`, `fbName` and `udName` with the notation. `h.name` is only for code.
- The solver writes both names (`CaseNames`), and the UI picks one, so a switch applies without searching again.

## Conventions

- Commit and push straight to `main`; there are no feature branches. Each push to `main` runs the tests and deploys to GitHub Pages (`.github/workflows/deploy.yml`).
- The Learn page states facts about the cube (case tables, the 4a/4b rule, the notation rules). They live in `src/core/cases.ts` and are checked against the solver by `src/core/cases.test.ts` and `src/core/notation.test.ts`. Keep them checked when you change them.
- Everything runs in the browser. There is no backend.
