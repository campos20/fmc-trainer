# fmc-trainer

[![Test and deploy](https://github.com/campos20/fmc-trainer/actions/workflows/deploy.yml/badge.svg)](https://github.com/campos20/fmc-trainer/actions/workflows/deploy.yml)
[![Live site](https://img.shields.io/badge/live-campos20.github.io%2Ffmc--trainer-2f6fdf)](https://campos20.github.io/fmc-trainer/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![GitHub Sponsors](https://img.shields.io/github/sponsors/campos20?label=sponsor&logo=githubsponsors&color=bf3989)](https://github.com/sponsors/campos20)

**Try it: https://campos20.github.io/fmc-trainer/**

A trainer for FMC (Fewest Moves) solutions by the EO → DR → HTR route, with NISS, plus a lab for collecting HTR hyper-parity cases. It runs entirely in the browser, with no backend. See [DESIGN.md](DESIGN.md) for the full plan and milestones.

## Status

- [x] Edge orientation stats per axis (FB / LR / UD): how many bad edges, and in which layer (face / slice / face)
- [x] Hyper-parity case of DR states (normal and inverse), following Rodney Kinney's *Hyper-Parity* (2020)
- [x] Hyper-parity lab: classify many DR states, normal × inverse cross-table, CSV/JSON export
- [x] Browser UI: scramble input, cube viewer, bad-edge stats for the normal and inverse scramble
- [x] Solver: EO → DR → HTR → finish with NISS, listing many solutions (≤ 26 moves by default)
- [x] Findable mode: EO ≤ 5, DR = RZP ≤ 3 + setup + trigger (R, R U R, R U2 R, R F2 R, R U L)
- [x] DR drill: find a DR after a given EO, then compare with the findable DRs
- [x] Learn page (EO, DR, HTR, reading DR cases) and About page
- [x] Continue from a given start: finish solutions from the moves already found (EO, DR or HTR)

## Requirements

- Node.js 24 or newer

## Running the app

```sh
npm install
npm run dev
```

Then open http://localhost:5173 in your browser.

### Trainer page

- Type or paste a scramble in the box. Everything updates as you type.
- **Random FMC scramble** generates a random-state scramble (with cubing.js). **Example** loads the reference scramble. **Hyper-parity example (DR)** loads the DR scramble from the paper.
- **Solution so far**: moves you've found. Moves in parentheses go on the inverse (NISS), e.g. `R U (F' D)`. Everything below is computed on the current state: scramble plus solution.
- **Bad edges**: for each axis (FB / LR / UD), the total, the per-layer counts (e.g. `132` = 1 in F, 3 in S, 2 in B) and which edges are bad, for the normal and the inverse state.
- **Hyper-parity**: once the state is in DR (on any axis), shows the case on the normal and the inverse side: FB label (0c/4a/4b/2c), UD label (4a/4b/4c/4d), parity, and the exact number of quarter turns to bring corners into HTR. The short name is FB + QT, as in the paper (e.g. `2c4`). The 4×4 grid marks where the case sits in the maze.
- **Normal and inverse are stacked**: the normal row is on top and the inverse row directly below. Each row has its cube, its hyper-parity case and its bad-edge stats, so the two can be compared at a glance. The 3D/2D switch applies to both cubes.
- The scramble and solution are remembered between visits.

### Solutions (on the trainer page)

- **Find solutions** searches EO → DR → HTR → finish on all axes, with NISS on each step, and lists every distinct solution up to the max length (26 by default), shortest first. The first run builds lookup tables (about half a second).
- Chips show how many solutions there are of each length; click one to see only that length.
- **Continue from solution so far** makes every solution start with the moves in the *Solution so far* box (NISS parentheses allowed). The search goes on from the furthest step those moves reach: nothing yet (EO is searched next), EO (on each axis it holds), DR, or HTR. The step reached is shown next to the button, and the start appears as a *Start* row in each skeleton. The move limits (max length, EO + DR, skeleton) count the start's moves too.
- **Best solution per DR only** (on by default) hides solutions that share the same EO + DR, so the list shows different ideas rather than variations of one finish.
- Click a solution to see its skeleton: each step with its moves (inverse moves in parentheses), step length and running total. The EO row names the DR case it leaves (e.g. `EO fb 6e7c`), and the DR row names its hyper-parity case on the side the HTR is done on (e.g. `DR ud 4b2`). Each row also shows the hyper-parity case of the DR state, normal and inverse.
- **Load up to here** puts the skeleton up to that step into the solution box, so you can look at the cube, the bad edges and the hyper-parity case at that point.
- **Findable / Any moves.** Findable (the default) keeps EOs of 0 to 5 moves and DRs made the way they are found over the board. In the DR frame (EO on F/B, DR on U/D):
  - **RZP**: up to 3 moves, ending with an R/L quarter turn, reaching a trigger case (or nothing, when the EO already leaves one);
  - **setup**: U/D turns and half turns, which keep the case and place the pieces;
  - **trigger**: `R` (4e4c), `R U R` (2e3c), `R U2 R` or `R F2 R` (2e4c), or `R U L` (8e7c), in any directions, R or L first, U or D in the middle (or F2/B2 between two turns of the same face). `R U L` is only used straight after the EO, never after an RZP.
  *Any moves* searches the shortest steps with no restriction, and marks DRs that don't fit the pattern. HTR and finish are always searched by computer.
- Each DR shows its case after the EO and after the RZP (bad edges, counted both ways, then bad corners, e.g. `6e7c > 4e4c`), the moves as `RZP | setup [trigger]`, the trigger family and the hyper-parity case it reaches.
- **Sort: best DR first** orders by EO + DR moves, then by the QT of the DR case. **DR QT ≤** hides DRs with a harder HTR.
- **Search settings** control how many EOs, DRs and HTRs are tried and the length budgets. Wider settings find more solutions but take longer.

### DR drill page

- **Start drill** takes a random FMC scramble (or the one you type) and picks a random EO of 2 to 5 moves that has findable DRs within the EO + DR move limit (13 by default).
- The table shows the case after the EO for each possible DR axis, on normal and inverse. The cube below shows the state after the EO, normal and inverse.
- Type your DR (parentheses for the inverse) and press **Check**: it tells you whether it is a DR, its EO + DR length, its hyper-parity case and QT, its RZP / setup / trigger breakdown (or that it doesn't fit the pattern), and how many findable DRs are better.
- **Show findable DRs** lists them all, sorted by length then QT. Click a case in the table to see only the DRs on that axis and side. **Open in trainer** loads scramble, EO and DR on the trainer page.
- A short history (average length and QT of your last 20 DRs against the best) is kept in browser storage.

### Hyper-parity lab page

- Paste DR states, one per line, as `scramble | solution` (NISS parentheses allowed) or just a move sequence. Lines that aren't in DR are reported with their line number.
- Or generate random DR states (random walks in ⟨U, D, R2, L2, F2, B2⟩).
- The cross-table counts normal case × inverse case. Click a cell to filter the records.
- Export everything as CSV or JSON for your own analysis. Records are kept in browser storage.

### Learn page

A guide for people learning the method: the route and typical step lengths, NISS, how to spot bad edges (EO), what DR is and how its cases and triggers work, what HTR is, and how to read a DR case name such as `4a1` or `2c3` (counting bad corners on F/B, telling 4a from 4b, the QT and the UD label), with a table of every case. Pictures show each FB and UD state and each numbered case. It also explains Kinney's original notation and how to convert between the two. Every example can be shown as a cube or opened in the trainer. The case tables and the recognition rules are checked by tests against the solver's own classification.

### Settings page

- **Theme**: Auto (follows your system's light/dark setting), Light or Dark. Saved in this browser.
- **DR case notation**: `4b2` (Jayden McNeill, ottozing; the default) or `B/B 1 (2QT)` (Rodney Kinney's first version, e.g. *Bars/Bars*, *Solved/One Face*, abbreviated to initials). Saved in this browser and used on every page. CSV and JSON exports keep the `4b2` names whatever the setting; the CSV also has the abbreviated Kinney names in its last two columns.

### About page

Who made the trainer, a link to the source code on GitHub, a link to sponsor its development, and credits.

### About the QT count

QT is computed exactly, by searching all 40,320 corner permutations reachable in DR, with centers fixed. It matches every node of the paper's maze, with one addition: states that are HTR up to a y rotation (e.g. `U D'`) show as `0c2` and are flagged, because the paper counts them as solved.

## Tests

```sh
npm test
```

With the reference scramble `R' U' F R2 B2 L2 B2 U R2 D2 U R2 D' B2 D' L' R B' R' F' R' B U B R' U' F`, the EO test prints:

```
FB 132 F:DF | S:UL,DR,DL | B:UB,DB
LR 413 L:UL,DL,FL,BL | M:UB | R:UR,FR,BR
UD 101 U:UB | E: | D:DR
```

## Other commands

- `npm run build` type-checks and builds a static copy into `dist/`.
- `npm run preview` serves that build locally.

## Sponsor

If FMC Trainer helps you, you can support it on [GitHub Sponsors](https://github.com/sponsors/campos20).

## License

[MIT](LICENSE) © 2026 Alexandre Henrique Afonso Campos
