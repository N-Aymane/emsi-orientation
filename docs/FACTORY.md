# OptiLine Factory — industrial engineering track

The industrial activity is now a deterministic serial-line workshop. Students reorder three stations, allocate parallel workers, size two intermediate FIFO queues, choose full or sampled inspection, then inspect production metrics and replay snapshots. All actions use native buttons, number fields and selects; dragging and timed input are unnecessary. The existing French/English profile, reflection, draft, authenticated save and interest-report paths are preserved.

## Educational scope

The activity introduces capacity balancing, blocked workstations, starvation, work in progress (WIP), fictional resource economy and the difference between shipping quickly and controlling defects. These concepts are consistent with the discussion of finite-buffer manufacturing lines in [MIT's manufacturing systems design material](https://web.mit.edu/manuf-sys/www/buffer-optimization.html). The numeric settings below are **game rules**, not EMSI-specific facts, factory design recommendations, production guarantees or a Six Sigma certification assessment.

This is a bounded **discrete-time**, one-second-step model, not a continuous-time stochastic factory solver. It implements a single serial route (cut → assemble → inspect), not arbitrary conveyor graphs, rework loops, branching robotic cells or mixed products. Invalid process order is explicitly diagnosed instead of pretending the incorrectly routed product is complete. Staff represent abstract parallel processing capacity; the simulation does not model human fatigue, breaks, labor scheduling, material supply constraints or real factory staffing requirements.

## Versioned contract and engine

`lib/games/factory.ts` defines `FactorySubmission`, level rules, the interpreter and canonical results. The `factory-v1` schema bounds each station to 1–4 workers, each queue to 1–20 slots, and the route to a permutation of the three known station IDs. Browser-provided cycle times, limits, defects and scores are stripped. `POST /api/games/factory` uses origin validation, the shared request limiter (budget 30), and an 8 KB body limit. No AI call or new dependency is required.

Each scenario processes 1,000 numbered pieces. The supplier has the complete batch available outside the line; its stock is excluded from WIP. One worker processes one piece at a time, with cycle times of 6 seconds for cutting, 12 for assembly, and 6 for full inspection. Processing completions transfer downstream first; a completed part that cannot enter a full queue remains on its machine, occupying that resource. Empty input queues leave downstream workers waiting. Only after transfers are new jobs assigned and one second of processing executed. This defined order makes identical inputs reproducible.

Part defects are produced by a fixed integer hash of part ID and case seed. Full inspection rejects every defective part in this simplified model. Sampling checks IDs divisible by five; other IDs pass the quality station in one second and may escape. Rejected parts leave the line; they are not replaced or reworked. The simulation is capped at 30,000 seconds. Snapshots occur every 120 simulated seconds plus the initial and final states; only the nominal case's snapshots are returned for replay.

Four scenarios use the same submitted configuration:

| Scenario | Perturbation |
|---|---|
| Nominal | Fixed cycles and deterministic defect pattern |
| Outage | Assembly processing pauses during seconds 1,200–1,319; completed output can still transfer |
| Variable cycles | Selected jobs take an additional two seconds at each station |
| Reduced space | WIP ceiling decreases from 18 to 16; defect pattern also changes |

Case seeds are 17–20; counts need not differ when part assignments differ. The engine models no random physical failure probabilities. Inspection settings do not change a given part's defect status.

## Rules and metrics

| Rule | Bac | Preparatory |
|---|---:|---:|
| Available workers, maximum | 6 | 7 |
| Fictional budget | 90 | 102 |
| Shipped throughput target | 9 items/min | 13 items/min |
| Weighted working utilization | ≥82% | ≥82% |
| Peak WIP | ≤18 (16 in reduced-space case) | Same |
| Escaped defects / shipped parts | ≤0.05% | Same |

Cost is `12 × workers + queue1Slots + queue2Slots`. Workers need not all be used. WIP includes queued parts, processing parts and finished parts blocked on machines; it excludes supplier stock, shipped parts and rejected parts. Throughput is shipped parts divided by simulated minutes, **including escaped defects**; quality is checked separately, so high throughput cannot hide poor quality. Average utilization is working worker-seconds divided by all configured worker-seconds; blocked, starved and unavailable time do not count as work. The 82% rule is a weighted team average, an explicit simplification of the specification's per-machine wording. Individual station percentages are also displayed. The highlighted station is the one with the highest nominal working utilization, a diagnostic hint rather than a proof of a unique bottleneck; ties choose the first station.

A valid case must finish the batch and satisfy team, budget, route, quality, WIP, throughput and utilization rules. With at most 1,000 shipped pieces, even one escaped defect exceeds the 0.05% threshold. Case diagnostics return the first failed rule in that order. All case metrics remain available for inspection.

Practice accuracy is 100 when the nominal case passes, else zero. Economy is then `round(100 × max(0, 1−cost/budget))`, else zero. Resilience is the fraction of the three perturbed cases passed, expressed as a percentage. The practice score normalizes the 40/30/20 weights by 90; velocity is null. Simulated elapsed production time is a process metric, never a timer on the student. This score never affects orientation ranking, which still depends only on enjoyment, curiosity and willingness to try again.

## Integration and persistence

`components/games/industrial-mission.tsx` reuses `useSimulation` for abort/reset/failure recovery and `MissionReflection` for interest ratings. `Conversation.factoryDraft` preserves the latest validated design; completed `MissionAttempt.factory` stores its submission. The existing browser storage, consent-based Supabase JSON saves, owner checks, RLS and sign-out cleanup apply unchanged. Old conversations remain valid. No SQL migration is required; this track introduced aggregate mission version 4; the current version is 7 with CurrentCraft, LadderLogic Grid and finance. Reopening an attempt restores its design; a new test reconstructs telemetry instead of trusting client scores.

The chatbot receives server-recomputed, bounded case metrics from completed industrial attempts, with instructions to explain production tradeoffs without inferring aptitude or changing interest rankings. No new training collection, analytics logs or remote storage is introduced.

## Validation

Unit tests cover successful reference lines at both levels, determinism, full batch accounting, snapshot WIP conservation, queue bounds, blocking/starvation, outage effects, excessive staffing, incorrect route, escaped defects, malformed inputs, stripped forged rules, saved drafts and interest-ranking independence. Browser tests cover staffing, replay, quality failure, native keyboard reordering, interrupted evaluation and retry, both languages/themes, draft reload, API validation and 375/768/1440 layouts. Test traffic stays on 3200; the user's development server stays on 3100. Build checks use `.next-build-check` to avoid overwriting its dev output.

Electrical engineering has an [ideal RC circuit workshop](CIRCUIT.md), automation a [sorting-cell state machine](AUTOMATION.md), and finance a [fictional portfolio and option simulation](FINANCE.md).
