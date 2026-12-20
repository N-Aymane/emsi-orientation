# LogicFlow — reference software track

This implements phase 3 of the attached interactive engineering games specification. Civil engineering has an [ideal static truss implementation](TRUSS.md), industrial engineering a [serial production simulation](FACTORY.md), electrical engineering an [ideal RC circuit workshop](CIRCUIT.md), automation a [sorting-cell state machine](AUTOMATION.md), and finance a [fictional portfolio and option simulation](FINANCE.md). All six tracks are now interactive. Their practice scores are not validated comparable competency measures; no six-domain competency radar is produced.

## Student experience

The computing mission now has a Blockly 13 visual editor and an equivalent recursive native list editor (add, delete, reorder, repeat counts, both conditional branches). Both compile to the same instruction tree. A student guides a rover through an 8×8 corridor, tries their program, reviews the execution with a step slider, requests hints, resets, changes the layout, and reflects on enjoyment, curiosity and desire to try again. French and English use the same state and evaluation rules. There is no countdown or automatic animation.

Baccalaureate mode focuses on navigation and control flow. Preparatory mode additionally collects a registry and compares merge sorting against bubble sorting on duplicates, descending input and empty data. These are introductory models: no asynchronous scheduling, pointers, arbitrary recursion, race conditions or general maze solving is claimed. Sorting is provided as inspectable algorithm choices rather than student-written sorting implementations.

## Contracts and execution

- `lib/games/logicflow.ts`: versioned submission schema, generated JSON-compatible levels, bounded AST interpreter and scoring. Generation depends only on a validated seed, difficulty and known case index. Limits and data are rebuilt on the server.
- `POST /api/games/evaluate`: existing origin checks, rate limiter, maximum 24 KB body, validated program, canonical result and replay frames. No model or external service is needed.
- `UnifiedGameEngineProvider`: abortable run lifecycle, failure state, replay cursor, reset and unmount cleanup.
- Blockly serializes only the supported custom blocks to a plain AST; no JavaScript code generation, `eval`, dynamic imports from student input or arbitrary code execution occurs.
- At most 64 instructions, six nesting levels, repeat counts 0–12, and 400 discrete operation steps per case. Loop conditions consume the operation budget, including empty loops. Sorting comparisons also consume steps. Memory counts registry slots plus one merge scratch buffer, capped at 16 slots; it is a pedagogical model rather than JavaScript heap measurement.
- Four cases: the displayed layout and registry, changed corridor length and descending/duplicate registry, a further layout case, and an empty registry. The case results are returned separately; the replay shows the displayed case.
- Version identifier: `logicflow-v1`; this track introduced mission version `2`, and the current aggregate mission version is `7` with all six interactive tracks. Future rule changes require a new identifier and backward compatibility or an explicit migration.

## Practice telemetry

Functional accuracy is 100 if the primary case passes, otherwise 0. Economy is zero on failure, otherwise `100 × min(1, 8 / max(8, instructionCount))`. Resilience is the percentage of the other three cases passed. The untimed practice total is `(40 × accuracy + 30 × economy + 20 × resilience) / 90`, rounded. Velocity is `null`; the specification's 10% speed component is omitted and the remaining weights normalized because the orientation journey is untimed. This is an explicit first-version deviation from the specification.

Preparatory completion requires arriving, collecting all stations, sorting ascending, staying within memory and steps, and at most `ceil(N × log2(max(2, N)))` cumulative sorting comparisons. A finite test budget does **not** establish asymptotic complexity. The software track does not validate academic aptitude or programming proficiency.

Interest ranking continues to use **only** the three self-reported ratings. Performance never changes the ranking, and a skipped mission remains absent. The chatbot receives server-recomputed practice diagnostics alongside an instruction to use them solely for educational explanations.

## Persistence and privacy

The conversation's optional `softwareDraft` retains the most recent valid AST and seed. Completed software attempts optionally carry `game`. The existing browser guest storage and authenticated Supabase JSON conversation storage handle both, with the same owner checks, save consent and RLS. No database migration or extra table is required. Old saves without these fields still validate. Invalid/disconnected visual edits cannot be run or saved as a submission; reconnect or reset them first. The latest valid draft remains available after reload.

Telemetry is recomputed rather than trusted from browser-provided scores. Frames are not stored in a conversation; reopening an attempt reconstructs its program and a new test reproduces results. Export JSON contains the submitted program, deterministic diagnostics and trace, but no account or conversation text. This feature does not add training collection.

## Validation

`npm test` covers deterministic reference solutions at both levels and multiple seeds, empty-loop bounds, collisions, incomplete runs, missing data, sorting comparisons, malformed/excessive trees, save compatibility, and unchanged interest ranking. `npm run test:e2e` covers visual editor mounting, native editing, run/replay, API validation, language changes, draft reload, accessibility and viewport widths. Tests disable AI credentials explicitly and use `.next-e2e`, so they do not consume Gemini calls. `npm run build -- --webpack` checks the production bundle.

Blockly is an Apache-2.0 dependency. Its editor is loaded on demand; native list mode offers a complete keyboard alternative without an incompatible Blockly keyboard plugin. See [Blockly serialization documentation](https://docs.blockly.com/guides/configure/serialization/).
