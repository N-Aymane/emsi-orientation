# Civil engineering reference track — Truss & Span

This is the second interactive track following LogicFlow. Students connect seven fixed joints on a six-metre span, choose square hollow tube sections, adjust the upper chord height from one to three metres, and compare load cases. A starter deck is intentionally unstable. The guided example adds diagonals but leaves two upper-chord members for the student to complete. Every canvas operation has native buttons/select controls; dragging is not required.

## Model and limits

`lib/games/truss.ts` implements a planar, pin-jointed, linear-elastic axial-member model using the direct stiffness method: each member contributes `(EA/L) × tᵀt` to the global stiffness matrix, with `t = [-cos θ, -sin θ, cos θ, sin θ]`. A is restrained horizontally and vertically; D is restrained vertically. All seven joints must be stabilized. A disconnected or singular structure is diagnosed as unstable rather than accepted with zero deflection. See the [NPTEL direct stiffness lesson](https://archive.nptel.ac.in/content/storage2/courses/105105109/pdf/m4l24.pdf).

The server assembles a maximum 14×14 matrix, solves the 11 free degrees of freedom using partial-pivot Gaussian elimination, recovers member axial force and support reactions, then checks yield stress, ideal pinned-end Euler buckling and displacement. The compression ceiling is the smaller of `A × yieldStress` and `π²EI/L²`. Euler buckling assumes an ideal straight elastic member; see [MIT Mechanics and Materials II, lecture 2](https://ocw.mit.edu/courses/2-002-mechanics-and-materials-ii-spring-2004/bc25a56b5a91ad29ca5c7419616686f7_lec2.pdf).

The hypothetical steel parameters are E=200 GPa, density=7850 kg/m³ and yield stress=250 MPa. The selectable tube dimensions are 40×40×2, 60×60×3 and 80×80×4 mm, with area `b²−(b−2t)²` and inertia `[b⁴−(b−2t)⁴]/12`. Dead load is divided between each member's endpoints. Cost is a fictional 2 credits/kg, rounded to one decimal. These constants are educational inputs, not a material specification, price quotation, certified design rule or EMSI curriculum fact.

Four deterministic **static** cases apply a downward nodal load at B, then C, a 40% overload at B, then a horizontal load of 15% at C with its vertical load. Bac mode uses 10 kN and 220 credits; preparatory mode uses 20 kN and 280 credits. Every case must remain within budget, member utilization ≤1 and maximum nodal displacement magnitude ≤7.5 mm (L/800). The two load positions are a discrete vehicle-loading approximation; no continuous crossing, inertia, earthquake, harmonic resonance, shear, joint failure, local tube buckling, imperfections or design-code factors are simulated. Matter.js or another rigid-body engine alone would not establish structural stress validity, so no such equivalence is claimed.

The canvas labels supports and member ends; blue denotes tension, ochre compression and thick red an exceeded member limit. The numeric table also names the force state, so color is not the only signal. The optional displaced overlay is explicitly exaggerated ×50 and is not an animation or a physical collapse prediction.

## Evaluation, persistence and orientation

- `POST /api/games/truss` applies the existing origin validation, rate limiter and 12 KB body limit. A versioned Zod schema bounds height, member count (21), endpoints and tube sizes, rejecting self-links and reversed duplicate pairs. The server rebuilds coordinates, supports, loads, sections, budgets and limits. Browser-supplied physical constants or scores are stripped.
- Shared `useSimulation<Submission, Result>` supplies cancellation, reset, API failure recovery and inspection cursor to both tracks. Shared `MissionReflection` preserves the three original interest questions.
- Optional `Conversation.trussDraft` and `MissionAttempt.truss` store the design within the existing browser/Supabase JSON conversation. Old saves still validate; no database migration is required. This track introduced mission content version 3; the current aggregate version is 7 with OptiLine, CurrentCraft, LadderLogic Grid and finance. Results are recomputed, not persisted as trusted client telemetry.
- Accuracy is 100 only when both base load positions pass. Economy is then `round(100 × max(0, 1−cost/budget))`, otherwise zero. Resilience is the percentage of the two extra cases passed. The practice score uses weights 40/30/20 normalized by 90. Velocity is null. This is untimed, exploratory practice and never changes interest ranking or constitutes a validated aptitude score.
- The chatbot receives recomputed, bounded diagnostics from completed civil attempts and is instructed to explain their educational meaning without inferring aptitude. Unstable solutions return null for displacement/utilization and empty member/reaction arrays rather than reporting numerical placeholders as measurements.

## Verification

Unit tests check a known analytical linear-system solution, singularity detection, deterministic successful solutions at both levels, horizontal/vertical equilibrium including self weight, stiffness/cost effects, missing members, invalid topology, save compatibility and independence of interest ranking. Browser tests cover native and node-based construction, duplicates, load inspection, the displaced overlay, force tables, both themes, language change, reload, responsive widths and the existing six-mission journey. Tests run on port 3200, separate from the user-facing development server on 3100.

Industrial engineering has a [serial production simulation](FACTORY.md), electrical engineering an [ideal RC circuit workshop](CIRCUIT.md), automation a [sorting-cell state machine](AUTOMATION.md), and finance a [fictional portfolio and option simulation](FINANCE.md).
