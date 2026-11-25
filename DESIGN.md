# FMC Trainer — Design

Local-only tool for studying FMC (Fewest Moves) solutions by the EO → DR → HTR route, with NISS. It also collects data on HTR hyper-parity cases.

## 1. Goals

| # | Feature |
|---|---------|
| 1 | Scramble input (typed or random), with a 2D/3D view of the cube |
| 2 | Statistics: bad edges on each axis (FB / LR / UD) and which layer they sit in (face / slice / face). Bad corners for DR as well |
| 3 | Several EO solutions on all 3 axes |
| 4 | Several DR solutions from a chosen EO |
| 5 | Several HTR solutions from a chosen DR |
| 6 | NISS: solve on the normal scramble, the inverse scramble, or switch between them in the middle of a solution |
| 7 | Hyper-parity lab: classify cases on the normal **and** inverse scramble, over many scrambles, then filter and export the results |

Not goals (for now): deployment, accounts, finishing the solve after HTR (could come later: floppy, finish).

## 2. Stack

- **Vite + React + TypeScript**, run with `npm run dev`, entirely in the browser. No backend.
- **Solver core in plain TypeScript**, with no dependencies (`src/core`). Two things run it:
  - the UI, through a **Web Worker**, so searches don't freeze the page;
  - Node scripts (`node script.ts`, since Node 24 runs TypeScript directly), for generating large hyper-parity datasets in batch.
- **cubing.js** for:
  - `randomScrambleForEvent("333fm")`: random-state FMC scrambles;
  - `<twisty-player>`: the cube viewer (2D net plus 3D);
  - `Alg`: parsing and inverting algorithms.
  - It is **not** used for the step searches. The DR-from-EO and HTR-from-DR searches need custom move sets and coordinates.
- **Storage**: IndexedDB for saved scrambles and lab datasets. JSON/CSV export for analysis in a notebook or spreadsheet.
- **Optional cross-check**: `nissy` (C, runs locally) as a reference in tests, to confirm that EO/DR/HTR lengths agree.

## 3. Core engine

### 3.1 Cube model
Cubie representation: corner permutation and twist, edge permutation and flip. Orientation is tracked **separately for each axis**, so all three EO axes come out of a single pass:
a quarter turn of U/D flips UD-EO, a quarter turn of R/L flips LR-EO, a quarter turn of F/B flips FB-EO.
(Done for edges: `src/core/edges.ts`, tested against the reference scramble.)

Layers used for "where the bad edges are":

| Axis | Face A | Slice | Face B |
|------|--------|-------|--------|
| FB   | F      | S     | B      |
| LR   | L      | M     | R      |
| UD   | U      | E     | D      |

Corner orientation for each axis is handled the same way, by conjugating with the matching rotation (x / z). This gives the DR statistics (e.g. "4c4e", how many bad corners and bad edges relative to the DR axis).

### 3.2 Step solvers
Every solver is an IDA* search over coordinates, with a pruning table built once, on first use, inside the worker.

| Step | Target subgroup | Allowed moves (UD example) | Coordinates | Table size |
|------|-----------------|----------------------------|-------------|------------|
| EO (fb) | edges oriented w.r.t. F/B | all 18 | edge flip, 2^11 | 2 048 |
| DR (ud) from EO (fb) | ⟨U, D, R2, L2, F2, B2⟩ | U D R L F2 B2 | corner twist (2187) × E-slice edge positions (495) | ~1.08 M |
| HTR from DR (ud) | ⟨U2, D2, R2, L2, F2, B2⟩ | U D R2 L2 F2 B2 | DR→HTR coset (29 400) | ~29 k |

- Other axes come from conjugating by a rotation, so one table per step is enough.
- "DR from EO" is labelled like nissy does: `DR-UD from EO-FB`, and so on. A DR axis must differ from its EO axis.
- Searches **stream** solutions in order of length, up to `maxSolutions` and `maxLength`. Solutions that end in two commuting moves (e.g. `R L` / `L R`) are counted once.

### 3.3 NISS
A partial solution is a pair `(normal, inverse)`. The state still to solve is:

```
state = invert(inverse) · scramble · normal
```

(If the inverse scramble followed by P is in a subgroup G, then P' followed by the scramble is in G too.) This works with every step solver unchanged. The UI shows solutions in the usual notation: `R U F (B' D)`, with the inverse-side moves in parentheses.
Search modes for each step: **normal**, **inverse**, **both** (results merged and tagged). A step can start on either side, whichever side the previous step ended on.

## 4. UI

```
┌──────────────────────────────────────────────────────────────────┐
│ Scramble [ R' U' F R2 ...                       ] [Random] [Inv] │
├───────────────┬──────────────────────────────────────────────────┤
│ cube view     │ EO stats         FB  132   F:DF  S:UL,DR,DL  B:… │
│ (twisty-      │                  LR  413   …                     │
│  player)      │                  UD  101   …                     │
│ highlight bad │ Corner stats     (bad corners per axis)          │
│ edges/corners │ Same, on the INVERSE scramble  ◄ toggle          │
├───────────────┴──────────────────────────────────────────────────┤
│  EO ▸            │  DR ▸                 │  HTR ▸                │
│  4 fb   F R U B  │  7 ud  …  (6c8e)      │  9  …  (subset)       │
│  4 fb (R F' B)   │  8 ud  …              │  …                    │
│  5 rl   …        │  …                    │                       │
│  [normal|inv|both] max len [ ] count [ ]                         │
├──────────────────────────────────────────────────────────────────┤
│ Skeleton so far:  F R U B  (D' R2)  U R2 ...    total: 17        │
└──────────────────────────────────────────────────────────────────┘
```

- Clicking an EO fills the DR column with DRs from that EO; clicking a DR fills the HTR column with HTRs from that DR.
- Every row shows: length, axis, which side (normal/inverse), the running total, and the case label (DR: XcYe, HTR: subset).
- Hovering a solution previews the resulting state in the viewer.

Second page, **Hyper-parity lab**:
- Generate N random scrambles, or walk through EO→DR solutions to reach DR/HTR states.
- For each record, store: the scramble, the step solutions used, and the features computed on **normal** and **inverse** (case label, parity flags, corner/edge cases, …).
- A table with filters and grouping (e.g. "case X on normal vs. case Y on inverse"), plus CSV/JSON export.
- The same generator also runs as a Node script (`scripts/lab.ts`) for runs of thousands of examples.

## 5. Layout

```
src/
  core/        cube model, moves, stats, coordinates, pruning tables, solvers (no DOM)
  worker/      solver Web Worker + message protocol
  ui/          React components (ScramblePanel, StatsPanel, StepColumn, Skeleton, Lab)
scripts/       Node batch tools (lab dataset generation)
```

## 6. Milestones

1. **Core model**: edges, sticker-level model, per-axis stats, inverse scramble. (done)
2. **UI shell**: Vite/React, scramble input, cubing.js viewer, stats panel for normal and inverse. (done)
3. **EO solver**: 3 axes × NISS.
4. **DR solver**: from a chosen EO, with XcYe labels.
5. **HTR solver**: from a chosen DR, with subset labels.
6. **Hyper-parity lab**: classification, cross-table, export (done); later, feed it real DRs from the DR solver, and a Node batch script.
7. Later: floppy / finish, saved sessions, cross-check against nissy.

## 7. Open questions

- ~~Hyper parity definition~~: settled. Rodney Kinney's *Hyper-Parity* (2020); implemented in `src/core/hyperparity.ts`.
- HTR subset naming: follow nissy/mallard's labels, or your own?
