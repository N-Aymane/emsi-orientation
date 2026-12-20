# CurrentCraft — electrical engineering track

The electrical mini-game is now a four-terminal passive circuit workshop. It replaces the original abstract energy-allocation sliders with resistor/capacitor connections, measured output voltage, DC current and power, a frequency-response check, and a source-step trace. It remains untimed educational exploration; interest recommendations use only the original enjoyment, curiosity and repeat ratings.

## Student challenge

A fixed ideal 12 V source and a built-in resistive load are provided. The student connects components between Supply (0), Ground (1), Output (2) and Auxiliary (3). Ground is the reference, and a component crossing has no electrical effect unless its endpoints share a terminal. Parallel components are allowed. All canvas actions have equivalent native select/button controls, and every component can be deleted or its value edited.

The circuit must keep the load output between 5 and 7 V, limit **steady DC** source current to 50 mA and keep each resistor below 0.25 W. Bac mode explores a loaded voltage divider. Preparatory mode additionally requires normalized gain at 10 Hz ≤0.40 and settling within ±5% of final DC output within 0.40 seconds after the source step. A larger capacitor may improve filtering while slowing startup.

The same design is tested with four server-owned cases:

| Case | Supply | Load |
|---|---:|---:|
| Nominal | 12 V | 10 kΩ |
| Low supply | 10.8 V | 10 kΩ |
| High supply / lighter load | 13.2 V | 20 kΩ |
| Heavier load | 12 V | 4.7 kΩ |

A reference solution is 1 kΩ between Supply–Output and 1 kΩ between Output–Ground. Preparatory mode adds 100 µF between Output–Ground. The reference passes all cases at both levels. These are game settings, not EMSI-specific curriculum facts, a power-grid dispatch model, a hardware build specification or an electronics safety assessment.

## Numerical model

`lib/games/circuit.ts` builds conductance G and capacitance C matrices after ideal wires merge connected terminal groups. A direct Supply–Ground wire path is diagnosed as a short, without reporting infinite current. DC-floating subcircuits return null measurements and empty traces instead of fabricated voltages. Unused Auxiliary is excluded; a used Auxiliary must have a defined DC reference.

DC analysis solves `Guu × Vu = −Guk × Vk`. Resistor branch current is `(Va−Vb)/R`, dissipation is `(Va−Vb)²/R`, and source current follows the source-node current balance including the built-in load. Capacitors are open in DC steady state. The nodal stamping approach follows [MIT's nodal conductance matrix tutorial](https://circuits.mit.edu/S26/psets/01/nodes_G_matrix).

The 10 Hz analysis solves the complex admittance `Y = G + jωC` as a small real block system. The displayed ripple ratio is `|H(10 Hz)| / |H(0)|`, not the absolute output/input ratio. For a loaded first-order divider with output capacitor, the effective resistance is the parallel combination of the two divider resistors and the load. The normalized response agrees with `1/√(1+(2πfRC)²)`; see [MIT's passive low-pass filter exercise](https://courses.media.mit.edu/2022spring/mas836/problem_sets/ps2.pdf).

For startup, the ideal supply steps from 0 to its case voltage with initially uncharged capacitors. Backward Euler uses fixed 1 ms steps for 1.5 seconds, including capacitive coupling to the changing known source node. Settling time is the first sampled instant after the last sample outside ±5% of final DC output. Failure to settle within the observation window returns null. The UI uses “>1.5 s” in this case. Only nominal trace samples (every 10 ms, plus initial) are returned for the plot and manual replay. Probe selection changes case measurements; the startup plot is explicitly labeled nominal.

`lib/games/linear.ts` shares bounded partial-pivot Gaussian elimination with the civil truss solver. At most two unknown electrical node groups require a DC/transient solve, or four real unknowns for AC. The existing civil solver remains backward-compatible through a re-export. No arbitrary student code, external circuit simulator or additional package is executed.

## Bounds, assumptions and score

The `circuit-v1` Zod schema permits up to 12 components with distinct endpoints. Resistors are 100, 220, 470, 1000, 2200, 4700 or 10000 Ω; capacitors are 1, 10, 100, 470 or 1000 µF. A resistor costs 2 fictional credits, a wire 1, and capacitors cost 2/3/5/9/12 credits respectively. Budget is 12 credits for bac, 14 for preparatory mode. Browser-supplied sources, component limits, loads, scores and solver settings are stripped. Short/floating diagnostics take priority; otherwise over-budget designs report budget before other failures.

The source, wires, resistors and capacitors are ideal. The model omits source impedance, parasitics, temperature drift, component tolerances, capacitor polarity/rating, nonlinear devices, ADCs, op-amps, digital gates, switching, real power-grid operation, electromagnetic effects, transient source-current limits and fuse trip behavior. The 50 mA and 0.25 W checks concern **DC steady-state calculations only**. It does not replace SPICE validation or establish real electrical safety.

Practice accuracy is 100 when nominal requirements pass, otherwise zero. Economy is then `round(100 × max(0,1−cost/budget))`, otherwise zero. Resilience is the percentage of the three other cases passed. The total normalizes the 40/30/20 weights by 90; velocity is null. Simulated startup time is a circuit response metric, never a deadline on the student or an aptitude score.

## Integration and verification

`POST /api/games/circuit` uses origin checking, the shared request limiter (30) and a 10 KB body bound. The server reconstructs all physical/game rules. Optional `Conversation.circuitDraft` and `MissionAttempt.circuit` use the existing browser and consent-based Supabase JSON storage; no SQL migration is needed. Older saves still validate, sign-out cleanup applies, and this track introduced aggregate mission version 5; the current version is 7 with LadderLogic Grid and finance. Completed-attempt diagnostics supplied to the chatbot are recomputed on the server with explicit limitations and instructions never to change interest ranking.

Unit tests cover both levels, deterministic cases, loaded-divider voltage, current conservation, power balance, analytical RC attenuation/settling, large-capacitor delay, wire merging, short/floating measurements, current and heating failures, schema bounds, stripped client rules, save compatibility and ranking independence. Browser tests cover native and terminal-based construction, probing, replay, both languages/themes, reload, preparatory filtering, failed evaluation/retry, API limits and responsive widths. The test server uses port 3200; the user-facing server remains on 3100.

Automation has a [sorting-cell state machine](AUTOMATION.md), and finance a [fictional portfolio and option simulation](FINANCE.md). All six domains have interactive reference tracks.
