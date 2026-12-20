import { z } from 'zod';
export const FinanceSubmission = z
  .object({
    engine: z.literal('finance-v1'),
    difficulty: z.enum(['bac', 'prepa']),
    equityPct: z.number().int().min(0).max(90),
    bondPct: z.number().int().min(0).max(90),
    hedge: z.union([z.literal(0), z.literal(0.5), z.literal(1)]),
    leverage: z.union([z.literal(1), z.literal(1.5), z.literal(2)]),
    rebalance: z.enum(['never', 'quarterly', 'monthly']),
    liquidity: z.enum(['reserve', 'sell']),
  })
  .refine((s) => s.equityPct + s.bondPct <= 100, 'Allocations must leave nonnegative initial cash');
export type FinanceSubmission = z.infer<typeof FinanceSubmission>;
export function financeRules(difficulty: 'bac' | 'prepa') {
  return {
    initial: 100,
    months: 12,
    paths: 128,
    capitalFloor: 90,
    maxDrawdown: 0.2,
    maxVaR: difficulty === 'bac' ? 0.2 : 0.12,
    minSurvival: 0.9,
    minNominalReturn: difficulty === 'bac' ? 0.015 : 0.02,
    cashNeed: difficulty === 'bac' ? 15 : 20,
    cashMonth: 6,
    maintenance: 0.25,
  };
}
export function starterFinance(difficulty: 'bac' | 'prepa'): FinanceSubmission {
  return {
    engine: 'finance-v1',
    difficulty,
    equityPct: 70,
    bondPct: 20,
    hedge: 0,
    leverage: 1,
    rebalance: 'quarterly',
    liquidity: 'reserve',
  };
}
export function normalCDF(x: number) {
  const a = Math.abs(x),
    t = 1 / (1 + 0.2316419 * a),
    pdf = Math.exp((-a * a) / 2) / Math.sqrt(2 * Math.PI);
  const c =
    1 -
    pdf *
      t *
      (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? c : 1 - c;
}
export function europeanPut(
  spot: number,
  strike: number,
  rate: number,
  sigma: number,
  years: number,
) {
  if (years <= 1e-10)
    return { price: Math.max(0, strike - spot), delta: spot < strike ? -1 : 0, gamma: 0, vega: 0 };
  if (sigma <= 0)
    return {
      price: Math.max(0, strike * Math.exp(-rate * years) - spot),
      delta: spot < strike * Math.exp(-rate * years) ? -1 : 0,
      gamma: 0,
      vega: 0,
    };
  const rootT = Math.sqrt(years),
    d1 = (Math.log(spot / strike) + (rate + (sigma * sigma) / 2) * years) / (sigma * rootT),
    d2 = d1 - sigma * rootT,
    density = Math.exp((-d1 * d1) / 2) / Math.sqrt(2 * Math.PI);
  return {
    price: Math.max(0, strike * Math.exp(-rate * years) * normalCDF(-d2) - spot * normalCDF(-d1)),
    delta: normalCDF(d1) - 1,
    gamma: density / (spot * sigma * rootT),
    vega: (spot * density * rootT) / 100,
  };
}
function randomNormal(seed: number) {
  let state = seed >>> 0;
  const uniform = () => {
    state += 0x6d2b79f5;
    let n = state;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
  return () =>
    Math.sqrt(-2 * Math.log(Math.max(1e-12, uniform()))) * Math.cos(2 * Math.PI * uniform());
}
export type FinanceFrame = {
  month: number;
  spot: number;
  cash: number;
  stocks: number;
  bonds: number;
  puts: number;
  debt: number;
  net: number;
  returned: number;
  capital: number;
  fees: number;
  drawdown: number;
  delta: number;
  gamma: number;
  vega: number;
  event: string;
};
export function simulateFinance(input: FinanceSubmission, variant = 0, path = 0) {
  const rules = financeRules(input.difficulty),
    normal = randomNormal(87123 + path * 7919);
  let spot = 100,
    rate = 0.01,
    sigma = 0.18,
    shares = 0,
    bonds = 0,
    cash = 100,
    debt = 0,
    putUnits = 0,
    strike = 100;
  let returned = 0,
    fees = 0,
    peak = 100,
    maxDrawdown = 0,
    shortfall = 0,
    failure = '',
    forcedSales = 0;
  const trace: FinanceFrame[] = [],
    monthlyExcess: number[] = [];
  const quote = (month: number) =>
    europeanPut(spot, strike, rate, sigma, Math.max(0, 1 - month / 12));
  const net = (month: number) =>
    cash + shares * spot + bonds + putUnits * quote(month).price - debt;
  function capture(month: number, event: string) {
    const p = quote(month),
      value = net(month),
      capital = value + returned;
    peak = Math.max(peak, capital);
    maxDrawdown = Math.max(maxDrawdown, (peak - capital) / peak);
    trace.push({
      month,
      spot,
      cash,
      stocks: shares * spot,
      bonds,
      puts: putUnits * p.price,
      debt,
      net: value,
      returned,
      capital,
      fees,
      drawdown: maxDrawdown,
      delta: shares + putUnits * p.delta,
      gamma: putUnits * p.gamma,
      vega: putUnits * p.vega,
      event,
    });
  }
  function allocate(month: number, feeRate: number) {
    const value = net(month),
      oldStock = shares * spot,
      oldBonds = bonds,
      oldPut = putUnits * quote(month).price;
    const stock = ((value * input.equityPct) / 100) * input.leverage,
      targetBonds = (value * input.bondPct) / 100;
    const targetDebt = ((value * input.equityPct) / 100) * (input.leverage - 1);
    strike = spot;
    const units = (stock / spot) * input.hedge,
      premium = units * quote(month).price;
    const fee =
      feeRate * (Math.abs(stock - oldStock) + Math.abs(targetBonds - oldBonds) + oldPut + premium);
    fees += fee;
    shares = stock / spot;
    bonds = targetBonds;
    debt = targetDebt;
    putUnits = units;
    cash = value + targetDebt - stock - targetBonds - premium - fee;
    if (cash < -1e-8) {
      shortfall = -cash;
      failure = 'funding';
    }
  }
  allocate(0, 0.001);
  if (input.difficulty === 'bac' && input.leverage !== 1) failure = 'leverage';
  capture(0, failure || 'allocation');
  for (let month = 1; month <= 12 && !failure; month++) {
    const prior = net(month - 1),
      oldRate = rate;
    if (variant === 1 && month === 4) rate += 0.04;
    if (variant === 2 && month === 5) {
      sigma = 0.35;
      rate = 0.015;
    }
    if (variant === 3 && month === 4) sigma = 0.45;
    const drift = variant === 3 ? 0.03 : 0.08;
    spot *= Math.exp((drift - (sigma * sigma) / 2) / 12 + (sigma / Math.sqrt(12)) * normal());
    if (variant === 2 && month === 5) spot *= 0.65;
    bonds *= Math.max(
      0,
      1 + 0.04 / 12 - 3 * (rate - oldRate) - (variant === 2 && month === 5 ? 0.04 : 0),
    );
    cash *= 1 + rate / 12;
    debt *= 1 + (rate + 0.03) / 12;
    const stressed = variant === 2 && month >= 5,
      feeRate = stressed ? 0.02 : 0.001;
    let event =
      month === 4 && variant === 1
        ? 'rates'
        : month === 5 && variant === 2
          ? 'crash'
          : month === 4 && variant === 3
            ? 'volatility'
            : 'market';
    const gross = net(month) + debt;
    if (debt > 0 && (gross <= 0 || net(month) / gross < rules.maintenance)) {
      failure = 'margin';
      capture(month, failure);
      break;
    }
    if (
      month < 12 &&
      (input.rebalance === 'monthly' || (input.rebalance === 'quarterly' && month % 3 === 0))
    ) {
      allocate(month, feeRate);
      event = failure || 'rebalance';
    }
    let paid = 0;
    if (!failure && month === rules.cashMonth) {
      if (cash + 1e-9 < rules.cashNeed && input.liquidity === 'sell') {
        const take = (available: number, reduce: (amount: number) => void) => {
          if (cash >= rules.cashNeed) return;
          const amount = Math.min(available, (rules.cashNeed - cash) / (1 - feeRate));
          reduce(amount);
          cash += amount * (1 - feeRate);
          fees += amount * feeRate;
          if (amount > 0) forcedSales++;
        };
        take(stressed ? 0 : bonds, (v) => {
          bonds -= v;
        });
        take(shares * spot * (stressed ? 0.25 : 1), (v) => {
          shares -= v / spot;
        });
        const premium = quote(month).price;
        take(putUnits * premium, (v) => {
          if (premium > 0) putUnits -= v / premium;
        });
      }
      if (cash + 1e-8 < rules.cashNeed) {
        shortfall = rules.cashNeed - cash;
        failure = 'liquidity';
        event = failure;
      } else {
        cash -= rules.cashNeed;
        returned += rules.cashNeed;
        paid = rules.cashNeed;
        event = forcedSales ? 'forced_sale' : 'withdrawal';
      }
    }
    // Check margin after transactions and the withdrawal too, including month 12.
    if (!failure && debt > 0 && net(month) / Math.max(1e-9, net(month) + debt) < rules.maintenance)
      failure = 'margin';
    if (!failure)
      monthlyExcess.push((net(month) + paid - prior) / Math.max(prior, 1e-9) - rate / 12);
    capture(month, failure || event);
  }
  const last = trace.at(-1)!,
    complete = !failure && last.month === 12;
  return {
    complete,
    failure,
    shortfall,
    forcedSales,
    fees,
    returned,
    finalCapital: complete ? last.capital : null,
    totalReturn: complete ? last.capital / 100 - 1 : null,
    maxDrawdown,
    monthlyExcess,
    trace,
  };
}
export function quantile(values: number[], probability: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil(probability * sorted.length) - 1))] ??
    0
  );
}
export function evaluateFinance(raw: FinanceSubmission) {
  const input = FinanceSubmission.parse(raw),
    rules = financeRules(input.difficulty);
  const cases = [0, 1, 2, 3].map((variant) => {
    const runs = Array.from({ length: rules.paths }, (_, path) =>
      simulateFinance(input, variant, path),
    );
    const allComplete = runs.every((r) => r.complete),
      returns = runs.flatMap((r) => (r.totalReturn === null ? [] : [r.totalReturn]));
    const meanReturn = allComplete ? returns.reduce((a, b) => a + b, 0) / returns.length : null;
    const losses = returns.map((r) => -r).sort((a, b) => a - b),
      var95 = allComplete ? Math.max(0, quantile(losses, 0.95)) : null;
    const tail = losses.slice(-Math.ceil(rules.paths * 0.05)),
      expectedShortfall = allComplete
        ? Math.max(0, tail.reduce((a, b) => a + b, 0) / tail.length)
        : null;
    const excess = runs.flatMap((r) => r.monthlyExcess),
      meanExcess = excess.reduce((a, b) => a + b, 0) / Math.max(1, excess.length),
      variance =
        excess.reduce((a, b) => a + (b - meanExcess) ** 2, 0) / Math.max(1, excess.length - 1);
    const sharpe =
      allComplete && variance > 1e-12 ? (meanExcess / Math.sqrt(variance)) * Math.sqrt(12) : null;
    const survival =
      runs.filter(
        (r) =>
          r.complete && r.finalCapital! >= rules.capitalFloor && r.maxDrawdown <= rules.maxDrawdown,
      ).length / rules.paths;
    const failure = runs.find((r) => r.failure)?.failure;
    const diagnostic =
      failure ||
      (survival < rules.minSurvival
        ? 'preservation'
        : var95! > rules.maxVaR
          ? 'risk'
          : variant === 0 && meanReturn! < rules.minNominalReturn
            ? 'growth'
            : 'complete');
    const bands = allComplete
      ? Array.from({ length: 13 }, (_, month) => {
          const values = runs.map((r) => r.trace[month].capital);
          return {
            month,
            low: quantile(values, 0.05),
            median: quantile(values, 0.5),
            high: quantile(values, 0.95),
          };
        })
      : [];
    return {
      variant,
      success: diagnostic === 'complete',
      diagnostic,
      completedPaths: returns.length,
      survival,
      meanReturn,
      var95,
      expectedShortfall,
      sharpe,
      meanFees: runs.reduce((s, r) => s + r.fees, 0) / rules.paths,
      meanForcedSales: runs.reduce((s, r) => s + r.forcedSales, 0) / rules.paths,
      meanDrawdown: runs.reduce((s, r) => s + r.maxDrawdown, 0) / rules.paths,
      trace: runs[0].trace,
      exampleFailure: runs[0].failure,
      bands,
    };
  });
  const accuracy = cases[0].success ? 100 : 0,
    economy = cases[0].success ? Math.round(Math.max(0, 1 - cases[0].meanFees / 2) * 100) : 0,
    resilience = (cases.slice(1).filter((c) => c.success).length / 3) * 100;
  return {
    engine: 'finance-v1' as const,
    rules,
    success: cases.every((c) => c.success),
    diagnostic: cases.find((c) => !c.success)?.diagnostic ?? 'complete',
    cases,
    telemetry: {
      accuracy,
      economy,
      resilience: Math.round(resilience),
      velocity: null,
      score: Math.round((40 * accuracy + 30 * economy + 20 * resilience) / 90),
    },
  };
}
export type FinanceResult = ReturnType<typeof evaluateFinance>;
