# LadderLogic Grid — industrial automation track

The automation activity is now a deterministic sorting-cell state machine. Students map sensor readings to left/right pushers, configure presence validation and pulse duration, control infeed, enable exclusive outputs, and choose stop/recovery behavior. The interface includes a cell view, binary input/output readings, scenario replay and a keyboard-scrollable event log. It is a constrained rule editor, not an IEC ladder-language compiler or a deployable PLC program.

## Goals and scenarios

Metal parcels must go left; other parcels must go right. Every parcel must be correctly sorted without infeed collisions, simultaneous opposed outputs, incomplete strokes, motion commands during the injected stop, unintended restart or unconfirmed recovery. Four cases reuse the same submitted settings:

| Case | Events |
|---|---|
| Nominal | Regular arrivals, stable sensors and nominal actuator duration |
| Close spacing / bounce | Arrivals every three scans; initially misleading material signal and bouncing presence |
| Stop / recovery | Emergency request during a push, early reset during stop, later release, valid reset and separate start |
| Conflicting sensors / slow actuator | Synthetic simultaneous metal/other readings on selected parcels, input bounce and one extra scan needed to complete a push |

The batch is 24 parcels for bac and 36 for preparatory mode. Every third parcel follows a fixed material pattern; two thirds are metal. There is no random admission decision. Supplier parcels wait outside the cell when infeed is controlled, and are not silently dropped. Continuous infeed allows a second parcel to enter an occupied zone; it is counted as a collision and rejection.

## Deterministic execution

`lib/games/automation.ts` defines `automation-v1`, all level/scenario inputs and the bounded interpreter. Each simulated scan represents 100 ms. These deliberately visible scan/filter settings are **game timing**, not recommended real-machine settings. Each case stops after completion or 2,000 scans (200 simulated seconds); no wall-clock limit is imposed on the student.

The internal cycle is idle → qualifying → pushing → retracting → idle. Qualification requires consecutive active presence samples. One push is triggered per qualified parcel, with direction held for its configured pulse. The nominal stroke needs two scans for bac or three for preparatory mode; the slow case needs one more. Retraction takes two scans. The robust reference uses three/four scans of presence validation and three/four scans of pushing for bac/prepa respectively. Longer pulses remain possible but use more actuator time.

The noisy case initially produces two (bac) or three (prepa) consecutive misleading samples, then one false presence sample, then stable material/presence. The conflict case activates both material requests on the first eligible decision for parcel IDs divisible by four. When exclusive interlocking is enabled, both opposing commands are suppressed for that scan, allowing a later unambiguous decision. Otherwise both commands are recorded as an opposed-output fault. This is a synthetic fault model, not a sensor reliability calculation.

The stop scenario starts after scan 15 while a push is active. The emergency input remains active for six scans. Reset requests occur two and nine scans after the stop request; the first is ignored while the emergency input is active. A separate start arrives thirteen scans after the stop request. With priority enabled, every modeled motion output is off while the stop is latched. Release alone does not clear the latch; accepting reset alone permits a later start but does not start motion. This distinction is consistent with [PLCopen's emergency-stop function-block discussion](https://plcopen.org/system/files/downloads/plcopen_safety_part_1_version_2.10.pdf), without claiming that this game implements or complies with that specification.

When the interrupted cycle restarts, the reference returns the actuator to an idealized home state for two scans before reevaluating the retained parcel. A parcel already counted at the end of a push is not counted twice if recovery occurs during retraction. Choosing blind resume is explicitly diagnosed as unconfirmed position. Choosing automatic restart is diagnosed as unexpected restart. Disabling stop priority permits motion commands during the emergency input and fails the case.

Input handling, controller decisions, output capture and plant advancement use a fixed order. Event scan indices identify the start of a scan; replay timestamps identify captured scan-end observations. Frames include raw presence/material signals, stop/reset/start, latch state, requested left/right/belt/home outputs and cumulative counts. Frames are sampled every five scans and at state/stop/reset/start changes, capped at 420 plus one final observation; event logs are capped at 160 entries. All four traces are returned so the emergency sequence can be inspected. Persisted conversations store settings, not a trusted copy of these traces.

## Assumptions and limits

This is an ideal single-cell model, with fixed discrete timers and guaranteed modeled homing completion. It does not model stopping distance, inertia, pneumatic pressure, real axis position sensors, wiring faults, electrical safety functions, certified safety hardware, PLC runtime jitter, robot kinematics, safety integrity/performance levels or risk assessment. Outputs are only booleans in a simulated response; no machine is controlled and no executable controller code is generated. A completed case is not real machinery safety validation or an aptitude diagnosis.

All parcels must be correctly sorted and all fault counters must be zero. Fault priority is motion during stop, unexpected restart, unconfirmed recovery, opposed outputs, infeed collision, incomplete stroke, incomplete batch/deadlock, then wrong-bin routing. Metrics for every case remain visible even when another case determines the headline. An apparently high aggregate practice score never overrides a failed case.

Practice accuracy is 100 if nominal requirements pass, otherwise zero. Nominal actuation economy is `round(100 × min(1, batch × (robustPulseScans + 2) / actuatorOnScans))` on success, otherwise zero. A scan with a push or home/retract request counts once; this is an actuation-time proxy, not measured energy. Resilience is the percentage of the three perturbed cases passed. The score normalizes 40/30/20 by 90; velocity is null. Orientation ranking continues to use only enjoyment, curiosity and willingness to try again.

## Contracts and integration

`POST /api/games/automation` uses the existing origin check and rate limiter (30), an 8 KB body bound, and a Zod schema restricting routes, controller modes, debounce to 0–6 scans and pulse duration to 1–8 scans. Scenario timings, parcel counts, validation thresholds and reported metrics are rebuilt by the server; forged client results/limits are stripped. There is no arbitrary code evaluation or new dependency.

`components/games/automation-mission.tsx` reuses `useSimulation` for abort/reset/error recovery and `MissionReflection` for the original interest ratings. Optional `Conversation.automationDraft` and `MissionAttempt.automation` use existing browser storage and consent-based Supabase JSON saving, owner checks, RLS and sign-out cleanup. Older saves remain valid, no SQL migration is needed, and this track introduced aggregate mission version 6; new conversations now use version 7 with finance. The chatbot receives recomputed, bounded fault counters from completed attempts with instructions not to infer aptitude or claim machine-safety certification.

Unit tests cover complete reference runs at both levels, reproducibility, stop latch and separate-start behavior, ignored early reset, homing order, noisy input, close infeed, opposed commands, short stroke, unsafe modes, bounded deadlock, forged/invalid settings, save round trips and unchanged interest ranking. Browser tests cover native keyboard controls, journal scrolling, replay, both languages/themes, reload, failure/retry, API validation and responsive widths. Test traffic uses 3200 and the user-facing server remains on 3100.

Finance now has a [fictional portfolio and option simulation](FINANCE.md). All six domains have interactive reference tracks, with educational results kept separate from interest ranking.
