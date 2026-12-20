# QuantStochastic Sandtable — financial engineering track

The final introductory finance activity is now a fictional portfolio workshop. Students allocate 100 credits between equities, bonds and cash, optionally purchase protective puts, choose a rebalancing schedule and manage a required cash withdrawal. Preparatory mode also permits borrowing to increase equity exposure. There are no real securities, quotes, accounts, trades or personalized investment recommendations.

## Student goals and assumptions

Each of four scenarios evaluates 128 deterministic synthetic paths over 12 monthly steps. The same normal draws are reused across scenarios so comparisons do not depend on unrelated random samples. Scenario paths are game examples, not market probabilities or forecasts:

| Scenario | Model change |
|---|---|
| Nominal | Equity drift 8%/year, volatility 18%, short rate 1% |
| Rising rates | Short rate increases by four percentage points in month 4 |
| Crash / reduced liquidity | Equity price drops 35% in month 5, volatility becomes 35%, rate becomes 1.5%; bonds take an extra 4% mark-down |
| High volatility | Equity volatility becomes 45% in month 4; drift is 3% throughout this scenario |

Synthetic equity prices use geometric Brownian increments, with fixed versioned seeds. Bonds use a simplified 4% annual accrual plus a duration-three linear rate-shock approximation; this is not a term-structure bond-pricing model. Cash accrues the current short rate monthly and borrowing accrues the short rate plus three percentage points. Prices and all parameters are rebuilt by the server.

Bac mode requires a 15-credit withdrawal in month 6, preparatory mode 20. The withdrawal must be funded in every path. When sales are allowed, the model sells bonds, then equities, then puts until the need is covered. During the liquidity-stress case from month 5, bonds cannot be sold, equity sales are capped at 25% of the position for this withdrawal, and transaction costs rise from 0.1% to 2%. Put liquidation is allowed in this simplified model; there is no order book, settlement delay or counterparty model.

The nominal mean total return target is 1.5% for bac and 2% for preparatory mode. In every scenario, at least 90% of the 128 paths must finish with capital of at least 90 and maximum drawdown of at most 20%. The 12-month 95% VaR loss ceiling is 20% for bac and 12% for preparatory mode. These are fictional game targets, not suitable investment limits for a real person.

## Options, borrowing and accounting

`lib/games/finance.ts` prices European puts with the no-dividend Black–Scholes formula and a normal-CDF approximation. It calculates put delta, gamma and vega; vega is reported per one percentage point of volatility. At expiry price equals intrinsic payoff and gamma/vega are set to zero. Zero-volatility pricing uses discounted intrinsic value. See [Columbia's Black–Scholes notes](https://www.columbia.edu/~mh2078/FoundationsFE/BlackScholes.pdf) for the theoretical model. The game applies the formula with current snapshot rate/volatility held constant to expiry, even though its future scenario parameters can change; this is an explicit valuation approximation, not calibrated stochastic-volatility pricing.

The hedge purchases puts on zero, half or all of the equity shares. The premium is deducted from cash while the option becomes a portfolio asset: it is not deducted twice from wealth. The initial strike equals the initial stock price of 100. A scheduled rebalance liquidates the existing option position and purchases puts at the current spot strike, retaining year-end expiry. Trading fees apply to stock/bond turnover and both sides of the option replacement. No transaction occurs after month 12; long puts are valued at intrinsic payoff then.

Allocation percentages refer to net wealth before premiums/fees. Equity exposure is `net wealth × equity allocation × leverage`; borrowing is `net wealth × equity allocation × (leverage−1)`. Remaining cash funds premiums and costs. A negative cash requirement is an unfunded allocation and interrupts the path. Leverage choices are 1, 1.5 or 2; values above 1 fail in bac mode. A leveraged path stops on a maintenance breach when net wealth is less than 25% of gross assets, checked before and after trading/withdrawal, including the final month. The model reports the breach; it does not simulate a subsequent broker liquidation process.

For each month, the model evolves market prices, marks positions, accrues cash/debt, checks margin, optionally rebalances, handles the cash need, checks margin again and records the result. Net wealth equals cash + equities + bonds + puts − debt. The reported capital is net wealth **plus cash already withdrawn**. A withdrawal therefore does not count as a market loss. The total return uses this final capital relative to the starting 100; it is not an investor-specific or money-weighted return. Drawdown uses the running peak of this cumulative returned-capital measure.

## Risk summaries and interpretation

The representative curve always uses path #1, across all scenarios, rather than selecting a favorable path or the worst path. When all paths finish, the fan band shows the 5th–95th percentiles and the dashed curve the median at each month. This is a synthetic sample distribution, not a confidence interval. The trace lets students inspect cash, net wealth, returned cash, costs, debt and local Greeks month by month.

If even one path is interrupted, horizon mean return, VaR, expected shortfall, Sharpe and bands are unavailable. They are not computed only from survivors. Completion count and path diagnostics still explain why the configuration failed. The representative path can finish even if another path failed, so its curve alone does not determine success.

For complete paths, VaR uses the nearest-rank 95th percentile of twelve-month losses, floored at zero. Expected shortfall is the mean of the seven worst losses (the upper `ceil(128 × 5%)` observations), also floored at zero. See [MathWorks' VaR estimation explanation](https://www.mathworks.com/help/risk/value-at-risk-estimation-and-backtesting.html) for quantile-based risk terminology. This game uses generated paths rather than historical simulation or real returns.

Sharpe is an illustrative annualized ratio of pooled monthly excess-return mean to sample standard deviation, multiplied by √12. Monthly returns account for the withdrawal in that month and subtract the current monthly cash rate. It is unavailable for incomplete paths or near-zero variance. It is **not** a pass requirement. The specification's fixed Sharpe >1.2 threshold is deliberately not treated as proof of skill or a universal investment target. Tax, dividends, realistic liquidity, discrete contract lots, volatility surfaces, market impact, yield curves and empirical calibration are omitted.

Practice accuracy is 100 if the nominal scenario passes, otherwise zero. Cost economy is then `round(100 × max(0,1−mean nominal fees/2))`, otherwise zero. Resilience is the fraction of the three other scenarios passed. The score normalizes weights 40/30/20 by 90; velocity is null. A failed case remains failed even if aggregate score is high. Technical results never change the orientation ranking based on enjoyment, curiosity and willingness to try again; no investor profile is inferred.

## Integration and validation

`finance-v1` bounds each base asset allocation to 0–90%, their sum to 100%, protection to 0/50/100%, and controls to known modes. `POST /api/games/finance` applies origin checks, the shared limiter (30), an 8 KB body bound and server reconstruction of scenarios, seeds, paths and scores. No market data service or extra dependency is used.

`components/games/finance-mission.tsx` reuses the shared simulation and reflection components. Optional `Conversation.financeDraft` and `MissionAttempt.finance` use the existing browser and consent-based Supabase JSON saves, owner checks, RLS and sign-out cleanup; no SQL migration is needed. New conversations use aggregate mission version 7, and old saves still parse. The chatbot receives recomputed bounded risk summaries with instructions to explain only the educational model and preserve self-reported interest rankings.

Tests verify known option prices, Greek finite differences, expiry, complete references at both levels, deterministic paths, portfolio accounting and withdrawal treatment, cash-only undefined Sharpe, protection effects, margin and funding failures, suppressed statistics on interrupted runs, bounded inputs, forged rules, draft compatibility and independent orientation ranking. Browser checks cover portfolio editing, liquidity failure, month inspection, Greeks, both themes/languages, reload, failed evaluation/retry, API validation and 375/768/1440 layouts. Test traffic uses port 3200; the user-facing server uses 3100.

All six domains now have interactive reference tracks. Their results remain educational practice telemetry, not a validated six-domain competency or psychometric assessment.
