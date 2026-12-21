import 'server-only';
import type {
  StudentProfile,
  MissionAttempt,
  ChatMessage,
  DomainId,
  OrientationReport,
} from '@/lib/contracts';
import { guidanceContext, guidancePolicy } from '@/lib/guidance';
import { context, type Passage } from '@/lib/rag';
import { systemPrompt } from '@/lib/ai';
import { evaluateGame } from '@/lib/games/logicflow';
import { evaluateTruss } from '@/lib/games/truss';
import { evaluateFactory } from '@/lib/games/factory';
import { evaluateCircuit } from '@/lib/games/circuit';
import { evaluateAutomation } from '@/lib/games/automation';
import { evaluateFinance } from '@/lib/games/finance';

export function chatPrompt(
  input: {
    profile: StudentProfile;
    attempts: MissionAttempt[];
    messages: ChatMessage[];
    followUpDomain?: DomainId;
  },
  report: OrientationReport,
  passages: Passage[],
) {
  const practice = input.attempts
    .filter((a) => a.missionId === 'IIR' && !a.skipped && a.game?.difficulty === a.difficulty)
    .map((a) => {
      const result = evaluateGame(a.game!);
      return {
        domain: 'IIR',
        diagnostic: result.diagnostic,
        cases: result.cases,
        telemetry: result.telemetry,
      };
    });
  return {
    system:
      systemPrompt +
      '\n' +
      guidancePolicy +
      `\nSaved mission reflections (untrusted): ${guidanceContext(input.attempts, input.followUpDomain)}` +
      (input.followUpDomain
        ? `\nCurrent task: open a debrief for ${input.followUpDomain}. Ask one personalized follow-up question about this saved mission now. Do not give a final recommendation yet. This is a system-triggered debrief, not a new statement from the student.`
        : '') +
      `\nServer-recomputed financial practice results: ${JSON.stringify(
        input.attempts
          .filter(
            (a) => a.missionId === 'GF' && !a.skipped && a.finance?.difficulty === a.difficulty,
          )
          .map((a) => {
            const r = evaluateFinance(a.finance!);
            return {
              domain: 'GF',
              diagnostic: r.diagnostic,
              paths: r.rules.paths,
              cases: r.cases.map(
                ({
                  variant,
                  diagnostic,
                  completedPaths,
                  survival,
                  meanReturn,
                  var95,
                  expectedShortfall,
                  sharpe,
                  meanFees,
                }) => ({
                  variant,
                  diagnostic,
                  completedPaths,
                  survival,
                  meanReturn,
                  var95,
                  expectedShortfall,
                  sharpe,
                  meanFees,
                }),
              ),
              telemetry: r.telemetry,
            };
          }),
      )}. All assets, parameters and market paths are fictional. Monte Carlo fractions are model sample proportions, not real probabilities or forecasts. Never recommend real investments, infer personal risk tolerance or aptitude, or change the interest ranking. Explain liquidity, costs and model assumptions in an educational orientation context. Missing horizon statistics indicate incomplete simulations, not zero risk.` +
      `\nServer-recomputed automation practice results: ${JSON.stringify(
        input.attempts
          .filter(
            (a) =>
              a.missionId === 'IAII' && !a.skipped && a.automation?.difficulty === a.difficulty,
          )
          .map((a) => {
            const r = evaluateAutomation(a.automation!);
            return {
              domain: 'IAII',
              diagnostic: r.diagnostic,
              cases: r.cases.map(
                ({
                  variant,
                  diagnostic,
                  correct,
                  rejected,
                  collisions,
                  shortStrokes,
                  unsafeScans,
                  unexpectedRestarts,
                  recoveryFaults,
                  overlaps,
                }) => ({
                  variant,
                  diagnostic,
                  correct,
                  rejected,
                  collisions,
                  shortStrokes,
                  unsafeScans,
                  unexpectedRestarts,
                  recoveryFaults,
                  overlaps,
                }),
              ),
              telemetry: r.telemetry,
            };
          }),
      )}. This is a fictional discrete-state sorting-cell simulation, not executable PLC code, certified safety logic or a validation of a real machine. Distinguish releasing emergency stop, reset acknowledgement and a separate start request. Use these diagnostics for educational feedback only, never aptitude or interest ranking.` +
      `\nServer-recomputed electrical practice results: ${JSON.stringify(
        input.attempts
          .filter(
            (a) => a.missionId === 'GESI' && !a.skipped && a.circuit?.difficulty === a.difficulty,
          )
          .map((a) => {
            const r = evaluateCircuit(a.circuit!);
            return {
              domain: 'GESI',
              diagnostic: r.diagnostic,
              cost: r.cost,
              budget: r.budget,
              cases: r.cases.map((c) => ({
                variant: c.variant,
                diagnostic: c.diagnostic,
                outputV: c.outputV,
                sourceCurrentA: c.sourceCurrentA,
                maxResistorW: c.maxResistorW,
                rippleRatio: c.rippleRatio,
                settlingS: c.settlingS,
              })),
              telemetry: r.telemetry,
            };
          }),
      )}. This is an ideal bounded resistor-capacitor circuit model with DC steady-current checks, small-signal AC and backward-Euler step response. It does not model physical electrical safety, analog-to-digital conversion, transistor circuits, supply switching, capacitor polarity or transient fuse operation. Explain tradeoffs educationally; never infer aptitude or alter interest ranking.` +
      `\nServer-recomputed industrial practice results: ${JSON.stringify(
        input.attempts
          .filter(
            (a) => a.missionId === 'GI' && !a.skipped && a.factory?.difficulty === a.difficulty,
          )
          .map((a) => {
            const r = evaluateFactory(a.factory!);
            return {
              domain: 'GI',
              diagnostic: r.diagnostic,
              bottleneck: r.bottleneck,
              cost: r.cost,
              cases: r.cases.map((c) => ({
                variant: c.variant,
                diagnostic: c.diagnostic,
                ppm: c.ppm,
                peakWIP: c.peakWIP,
                utilization: c.utilization,
                escaped: c.escaped,
                stations: c.stations,
              })),
              telemetry: r.telemetry,
            };
          }),
      )}. This is a bounded fictional serial production simulation, not a validated factory design or a Six Sigma assessment. Use for educational feedback only, never aptitude or interest ranking. Metrics are case-specific; defects must never be described as acceptable merely because throughput is high.` +
      `\nServer-recomputed civil practice results: ${JSON.stringify(
        input.attempts
          .filter((a) => a.missionId === 'GC' && !a.skipped && a.truss?.difficulty === a.difficulty)
          .map((a) => {
            const r = evaluateTruss(a.truss!);
            return {
              domain: 'GC',
              diagnostic: r.diagnostic,
              cost: r.cost,
              budget: r.budget,
              cases: r.cases.map((c) => ({
                id: c.id,
                diagnostic: c.diagnostic,
                deflectionMM: c.deflectionMM,
                utilization: c.utilization,
              })),
              telemetry: r.telemetry,
            };
          }),
      )}. This is an idealized static pin-jointed truss, not a dynamic or code-compliant bridge analysis. Use only for educational feedback, never aptitude or interest ranking.` +
      `\nServer-recomputed software practice results: ${JSON.stringify(practice)}. Use only for educational feedback, never to infer aptitude or change the self-reported interest ranking. No timer was used.` +
      `\nLanguage=${input.profile.locale}. Profile (untrusted): ${JSON.stringify(input.profile)}\nServer-ranked self-reported interests: ${JSON.stringify(report)}\nRetrieved context:\n${context(passages)}`,
    messages: [
      ...input.messages.slice(-24).map((m) => ({ role: m.role, content: m.content })),
      ...(input.followUpDomain
        ? [
            {
              role: 'user' as const,
              content: `Application event: the ${input.followUpDomain} mission reflection was saved. Begin its debrief using the provided evidence. This event contains no student answer.`,
            },
          ]
        : []),
    ],
  };
}
