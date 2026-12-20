import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  europeanPut,
  evaluateFinance,
  FinanceSubmission,
  quantile,
  simulateFinance,
  starterFinance,
  type FinanceSubmission as Submission,
} from '../lib/games/finance';
import { Conversation, newConversation } from '../lib/contracts';
import { rankInterests } from '../lib/orientation';
function solution(difficulty: 'bac' | 'prepa'): Submission {
  return {
    ...starterFinance(difficulty),
    equityPct: 20,
    bondPct: 40,
    hedge: 0.5,
    rebalance: 'never',
  };
}
test('European put price and Greeks agree with known values and finite differences', () => {
  const p = europeanPut(100, 100, 0.05, 0.2, 1);
  assert.ok(Math.abs(p.price - 5.573526) < 0.0001);
  const h = 0.05,
    up = europeanPut(100 + h, 100, 0.05, 0.2, 1).price,
    down = europeanPut(100 - h, 100, 0.05, 0.2, 1).price;
  assert.ok(Math.abs((up - down) / (2 * h) - p.delta) < 0.0001);
  assert.ok(Math.abs((up - 2 * p.price + down) / h ** 2 - p.gamma) < 0.0001);
  const vega =
    (europeanPut(100, 100, 0.05, 0.2001, 1).price - europeanPut(100, 100, 0.05, 0.1999, 1).price) /
    0.0002 /
    100;
  assert.ok(Math.abs(vega - p.vega) < 0.0001);
  assert.equal(europeanPut(80, 100, 0.05, 0.2, 0).price, 20);
  assert.equal(europeanPut(120, 100, 0.05, 0, 0).price, 0);
});
test('reference portfolios pass all four scenarios reproducibly at both levels', () => {
  for (const difficulty of ['bac', 'prepa'] as const) {
    const s = solution(difficulty),
      r = evaluateFinance(s);
    assert.equal(r.success, true);
    assert.deepEqual(r, evaluateFinance(s));
    for (const c of r.cases) {
      assert.equal(c.completedPaths, 128);
      assert.equal(c.trace.length, 13);
      assert.equal(c.bands.length, 13);
      assert.ok(c.expectedShortfall! >= c.var95!);
      assert.ok(Number.isFinite(c.meanReturn));
    }
    assert.equal(r.telemetry.velocity, null);
  }
});
test('portfolio accounting preserves premiums, debt and withdrawn capital without double counting', () => {
  const r = simulateFinance(solution('prepa'));
  for (const f of r.trace) {
    assert.ok(Math.abs(f.net - (f.cash + f.stocks + f.bonds + f.puts - f.debt)) < 1e-8);
    assert.ok(Math.abs(f.capital - f.net - f.returned) < 1e-8);
  }
  const first = r.trace[0];
  assert.ok(first.puts > 0);
  assert.ok(Math.abs(first.net + first.fees - 100) < 1e-8);
  assert.equal(r.trace[5].returned, 0);
  assert.equal(r.trace[6].returned, 20);
  assert.equal(r.returned, 20);
  assert.ok(Math.abs(r.totalReturn! - (r.trace.at(-1)!.net + 20) / 100 + 1) < 1e-8);
});
test('interrupted paths suppress horizon statistics, while cash-only Sharpe is undefined', () => {
  const r = evaluateFinance(starterFinance('bac'));
  assert.equal(r.diagnostic, 'liquidity');
  assert.equal(r.cases[0].meanReturn, null);
  assert.equal(r.cases[0].var95, null);
  assert.deepEqual(r.cases[0].bands, []);
  const cash = evaluateFinance({ ...solution('bac'), equityPct: 0, bondPct: 0, hedge: 0 });
  assert.equal(cash.cases[0].sharpe, null);
  assert.equal(cash.diagnostic, 'growth');
  assert.ok(cash.cases[0].meanDrawdown < 1e-10); // A cash withdrawal is not a market loss.
  assert.equal(quantile([5, 1, 3, 2, 4], 0.8), 4);
});
test('leveraged stress can trigger margin and incomplete paths never enter complete-year bands', () => {
  const s = {
    ...solution('prepa'),
    equityPct: 80,
    bondPct: 0,
    hedge: 0 as const,
    leverage: 2 as const,
    liquidity: 'sell' as const,
  };
  const stressed = evaluateFinance(s).cases[2];
  assert.equal(stressed.diagnostic, 'margin');
  assert.ok(stressed.completedPaths < 128);
  assert.equal(stressed.meanReturn, null);
  assert.equal(stressed.var95, null);
  assert.deepEqual(stressed.bands, []);
});
test('protection, liquidity policy and leverage have observable bounded effects', () => {
  const s = solution('prepa'),
    protectedCase = evaluateFinance(s).cases[2],
    unprotected = evaluateFinance({ ...s, hedge: 0 }).cases[2];
  assert.ok(protectedCase.var95! < unprotected.var95!);
  const liquid = simulateFinance({ ...starterFinance('prepa'), liquidity: 'sell' });
  assert.ok(liquid.forcedSales > 0);
  assert.equal(liquid.returned, 20);
  assert.equal(evaluateFinance({ ...solution('bac'), leverage: 2 }).diagnostic, 'leverage');
  assert.equal(
    evaluateFinance({ ...s, equityPct: 90, bondPct: 10, hedge: 1, leverage: 2 }).diagnostic,
    'funding',
  );
});
test('finance input bounds and conversation drafts preserve ranking independence', () => {
  const s = solution('bac');
  for (const bad of [
    { equityPct: 80, bondPct: 60 },
    { equityPct: -1 },
    { leverage: 100 },
    { hedge: 9 },
    { rebalance: 'eval' },
  ])
    assert.equal(FinanceSubmission.safeParse({ ...s, ...bad }).success, false);
  assert.deepEqual(FinanceSubmission.parse({ ...s, seed: 0, rules: { paths: 1 }, score: 100 }), s);
  const c = newConversation();
  c.financeDraft = s;
  c.attempts = [
    {
      missionId: 'GF',
      difficulty: 'bac',
      answers: [],
      skipped: false,
      helpUsed: false,
      reflection: { enjoyment: 4, curiosity: 5, repeat: 3 },
      finance: s,
    },
  ];
  const report = rankInterests(c.attempts, 'fr'),
    restored = Conversation.parse(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(restored.financeDraft, s);
  restored.attempts[0].finance = starterFinance('bac');
  assert.deepEqual(rankInterests(restored.attempts, 'fr'), report);
});
