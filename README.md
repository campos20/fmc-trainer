# fmc-trainer

A local-only trainer for FMC (Fewest Moves) solutions by the EO → DR → HTR route, with NISS, plus a lab for collecting HTR hyper-parity cases. See [DESIGN.md](DESIGN.md) for the full plan and milestones.

## Status

- [x] Edge orientation stats per axis (FB / LR / UD): how many bad edges, and in which layer (face / slice / face)
- [ ] Corners and DR stats
- [ ] UI (Vite + React + cubing.js)
- [ ] EO / DR / HTR solvers with NISS
- [ ] Hyper-parity lab

## Requirements

- Node.js 24 or newer. It runs TypeScript files directly, so there is nothing to install yet.

## Running

Run the tests:

```sh
npm test
```

You can also run a single test file and see its output, for example the EO stats for the reference scramble:

```sh
node --test src/core/edges.test.ts
```

Expected output includes:

```
FB 132 F:DF | S:UL,DR,DL | B:UB,DB
LR 413 L:UL,DL,FL,BL | M:UB | R:UR,FR,BR
UD 101 U:UB | E: | D:DR
```

The UI is not built yet. Once it is, it will start with `npm install && npm run dev`.
