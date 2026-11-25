# fmc-trainer

A local-only trainer for FMC (Fewest Moves) solutions by the EO → DR → HTR route, with NISS, plus a lab for collecting HTR hyper-parity cases. See [DESIGN.md](DESIGN.md) for the full plan and milestones.

## Status

- [x] Edge orientation stats per axis (FB / LR / UD): how many bad edges, and in which layer (face / slice / face)
- [x] Hyper-parity case of DR states (normal and inverse), following Rodney Kinney's *Hyper-Parity* (2020)
- [x] Hyper-parity lab: classify many DR states, normal × inverse cross-table, CSV/JSON export
- [x] Browser UI: scramble input, cube viewer, bad-edge stats for the normal and inverse scramble
- [ ] EO / DR / HTR solvers with NISS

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

### Hyper-parity lab page

- Paste DR states, one per line, as `scramble | solution` (NISS parentheses allowed) or just a move sequence. Lines that aren't in DR are reported with their line number.
- Or generate random DR states (random walks in ⟨U, D, R2, L2, F2, B2⟩).
- The cross-table counts normal case × inverse case. Click a cell to filter the records.
- Export everything as CSV or JSON for your own analysis. Records are kept in browser storage.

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
