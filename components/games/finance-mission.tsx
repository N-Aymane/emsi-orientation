'use client';
import { useState } from 'react';
import { ChartLine, ShieldCheck, Coins } from '@phosphor-icons/react';
import type { MissionAttempt, StudentProfile } from '@/lib/contracts';
import {
  FinanceSubmission,
  financeRules,
  starterFinance,
  type FinanceResult,
} from '@/lib/games/finance';
import { useSimulation } from './game-engine-context';
import { MissionReflection } from './mission-reflection';
type Props = {
  profile: StudentProfile;
  previous?: MissionAttempt;
  financeDraft?: FinanceSubmission;
  onFinanceDraft?: (draft: FinanceSubmission) => void;
  onComplete: (a: MissionAttempt) => void;
  onSkip: () => void;
};
const messages: Record<string, [string, string]> = {
  complete: ['Cas réussi dans ce modèle.', 'Case passed in this model.'],
  funding: [
    'La trésorerie ne couvre pas les primes et les frais du portefeuille.',
    'Cash does not cover portfolio premiums and costs.',
  ],
  leverage: [
    'Le levier est réservé au mode préparatoire.',
    'Leverage is reserved for preparatory mode.',
  ],
  liquidity: [
    'Au moins une trajectoire ne peut pas financer le retrait demandé.',
    'At least one path cannot fund the required withdrawal.',
  ],
  margin: [
    'Au moins une trajectoire atteint la limite de marge.',
    'At least one path reaches the margin limit.',
  ],
  preservation: [
    'Trop de trajectoires dépassent la perte ou la baisse maximale admise.',
    'Too many paths exceed the permitted capital loss or drawdown.',
  ],
  risk: [
    'La perte VaR à 95 % dépasse la limite du jeu.',
    'The 95% VaR loss exceeds the game limit.',
  ],
  growth: [
    'Le rendement nominal moyen reste inférieur à l’objectif du jeu.',
    'Nominal mean return remains below the game target.',
  ],
};
const events: Record<string, [string, string]> = {
  allocation: ['Allocation initiale', 'Initial allocation'],
  market: ['Variation de marché', 'Market movement'],
  rebalance: ['Rééquilibrage et couverture renouvelée', 'Rebalance and renewed hedge'],
  withdrawal: ['Retrait payé avec la trésorerie', 'Withdrawal funded from cash'],
  forced_sale: ['Retrait financé par vente forcée', 'Withdrawal funded by forced sale'],
  rates: ['Choc de taux', 'Rate shock'],
  crash: ['Chute des actions et liquidité réduite', 'Equity crash and reduced liquidity'],
  volatility: ['Hausse de volatilité', 'Volatility increase'],
};
export function FinanceMission({
  profile,
  previous,
  financeDraft,
  onFinanceDraft,
  onComplete,
  onSkip,
}: Props) {
  const fr = profile.locale === 'fr',
    language = fr ? 0 : 1;
  const saved =
    financeDraft?.difficulty === profile.level
      ? financeDraft
      : previous?.finance?.difficulty === profile.level
        ? previous.finance
        : starterFinance(profile.level);
  const [design, setDesign] = useState(saved),
    [help, setHelp] = useState(previous?.helpUsed ?? false),
    [error, setError] = useState(''),
    [month, setMonth] = useState(-1);
  const engine = useSimulation<FinanceSubmission, FinanceResult>('/api/games/finance');
  const rules = financeRules(profile.level),
    result = engine.result,
    current = result?.cases[engine.frame];
  const index = current
      ? Math.min(month < 0 ? current.trace.length - 1 : month, current.trace.length - 1)
      : 0,
    frame = current?.trace[index];
  const cashPct = 100 - design.equityPct - design.bondPct;
  const scenarioNames = fr
    ? [
        'Marché nominal',
        'Hausse des taux',
        'Chute de marché et liquidité réduite',
        'Volatilité élevée',
      ]
    : ['Nominal market', 'Rising rates', 'Market crash and reduced liquidity', 'High volatility'];
  function update(next: FinanceSubmission) {
    const parsed = FinanceSubmission.safeParse(next);
    if (!parsed.success) {
      setError(
        fr
          ? 'Actions et obligations ne doivent pas dépasser 100 % au total.'
          : 'Equities and bonds must total no more than 100%.',
      );
      return;
    }
    engine.reset();
    setMonth(-1);
    setError('');
    setDesign(parsed.data);
    onFinanceDraft?.(parsed.data);
  }
  const percent = (n: number | null | undefined) =>
    n === null || n === undefined ? '—' : `${(n * 100).toFixed(1)} %`;
  const chartValues = current
    ? [
        ...current.trace.map((p) => p.capital),
        ...current.bands.flatMap((p) => [p.low, p.high]),
        90,
        100,
      ]
    : [90, 100];
  const low = Math.floor(Math.min(...chartValues) / 10) * 10 - 5,
    high = Math.ceil(Math.max(...chartValues) / 10) * 10 + 5;
  const plotX = (m: number) => 40 + (m / 12) * 280,
    plotY = (v: number) => 170 - ((v - low) / (high - low)) * 145;
  return (
    <section className="mission-panel finance-mission" aria-labelledby="finance-title">
      <span className="eyebrow">
        {fr
          ? 'Génie financier · QuantStochastic Sandtable'
          : 'Financial engineering · QuantStochastic Sandtable'}
      </span>
      <h2 id="finance-title">{fr ? 'Choisir sous incertitude' : 'Choose under uncertainty'}</h2>
      <p>
        {fr
          ? 'Compose un portefeuille fictif, protège une partie des actions si tu le souhaites et teste ses réactions. Il faut aussi financer un retrait au mois 6 : une valeur élevée ne garantit pas que l’argent soit disponible.'
          : 'Build a fictional portfolio, optionally protect some equities and test its reactions. You must also fund a withdrawal in month 6: high value does not guarantee available cash.'}
      </p>
      <div className="finance-brief">
        <span>
          {fr ? 'Capital fictif' : 'Fictional capital'}
          <strong>100 {fr ? 'crédits' : 'credits'}</strong>
        </span>
        <span>
          {fr ? 'Horizon simulé' : 'Simulated horizon'}
          <strong>12 {fr ? 'mois' : 'months'}</strong>
        </span>
        <span>
          {fr ? 'Retrait au mois 6' : 'Month 6 withdrawal'}
          <strong>
            {rules.cashNeed} {fr ? 'crédits' : 'credits'}
          </strong>
        </span>
      </div>
      <p className="finance-caption">
        {fr
          ? `Objectifs du jeu : rendement moyen nominal ≥ ${percent(rules.minNominalReturn)}, capital retourné inclus ≥ 90 crédits et baisse maximale ≤ 20 % dans au moins 90 % des trajectoires. VaR à 95 % ≤ ${percent(rules.maxVaR)}.`
          : `Game targets: nominal mean return ≥ ${percent(rules.minNominalReturn)}, capital including returned cash ≥90 credits and maximum drawdown ≤20% in at least 90% of paths. 95% VaR ≤${percent(rules.maxVaR)}.`}
      </p>
      <details>
        <summary>{fr ? 'Exemple guidé et règles' : 'Guided example and rules'}</summary>
        <p>
          {fr
            ? 'Les trois poches sont des paniers fictifs, sans titre ni prix réel. Le solde non placé devient de la trésorerie. Les achats et rééquilibrages ont des frais, et une protection par option demande une prime : conserve du cash au-delà du seul montant du retrait.'
            : 'The three allocations are fictional baskets, with no real securities or prices. Unallocated funds remain cash. Purchases and rebalancing have costs, and an option hedge requires a premium: keep cash beyond the withdrawal alone.'}
        </p>
        <p>
          {fr
            ? 'La protection est une option de vente européenne : elle apporte une valeur quand l’action baisse sous son prix d’exercice. Sa valeur varie avant l’échéance. Un rééquilibrage renouvelle la protection au prix courant, jusqu’à la même fin d’année ; cela peut coûter davantage. En mode préparatoire, le levier emprunte pour augmenter les actions et impose un seuil de marge.'
            : 'Protection is a European put: it has value when the underlying falls below its strike. Its value changes before expiry. Rebalancing renews the hedge at the current price, to the same year-end expiry; this may increase costs. In preparatory mode, leverage borrows to increase equity exposure and adds a margin threshold.'}
        </p>
        <p>
          {fr
            ? 'Les scénarios partagent les mêmes tirages pour faciliter la comparaison. Les 128 trajectoires et leurs fréquences sont synthétiques, sans probabilité réelle ni promesse de rendement. Si un besoin de cash ou un appel de marge interrompt une trajectoire, ses résultats annuels ne sont pas inventés.'
            : 'Scenarios share the same random draws for comparison. The 128 paths and their frequencies are synthetic, with no real-world probability or return promise. If a cash shortfall or margin event interrupts a path, annual results are not invented.'}
        </p>
      </details>
      <div className="finance-allocation">
        <div className="finance-allocation-heading">
          <Coins size={22} aria-hidden="true" />
          <h3>{fr ? 'Répartir les 100 crédits' : 'Allocate the 100 credits'}</h3>
        </div>
        <div
          className="finance-stack"
          role="img"
          aria-label={`${fr ? 'Actions' : 'Equities'} ${design.equityPct} %, ${fr ? 'obligations' : 'bonds'} ${design.bondPct} %, ${fr ? 'trésorerie' : 'cash'} ${cashPct} %`}
        >
          <span className="equities" style={{ width: `${design.equityPct}%` }} />
          <span className="bonds" style={{ width: `${design.bondPct}%` }} />
          <span className="cash" style={{ width: `${cashPct}%` }} />
        </div>
        <div className="finance-alloc-controls">
          <label>
            {fr ? 'Actions fictives (%)' : 'Fictional equities (%)'}
            <input
              type="number"
              min="0"
              max="90"
              value={design.equityPct}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 0 && n <= 90) update({ ...design, equityPct: n });
              }}
            />
          </label>
          <label>
            {fr ? 'Obligations fictives (%)' : 'Fictional bonds (%)'}
            <input
              type="number"
              min="0"
              max="90"
              value={design.bondPct}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 0 && n <= 90) update({ ...design, bondPct: n });
              }}
            />
          </label>
        </div>
        <p>
          {fr ? 'Trésorerie brute, avant primes et frais' : 'Gross cash, before premiums and costs'}{' '}
          : <strong>{cashPct} %</strong>
        </p>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <fieldset className="finance-strategy">
        <legend>
          <ShieldCheck size={18} aria-hidden="true" />{' '}
          {fr ? 'Protection et gestion' : 'Protection and management'}
        </legend>
        <label>
          {fr ? 'Part des actions protégée par option' : 'Equity share protected by puts'}
          <select
            value={design.hedge}
            onChange={(e) =>
              update({ ...design, hedge: Number(e.target.value) as FinanceSubmission['hedge'] })
            }
          >
            <option value="0">{fr ? 'Aucune' : 'None'}</option>
            <option value="0.5">50 %</option>
            <option value="1">100 %</option>
          </select>
        </label>
        <label>
          {fr ? 'Rééquilibrage' : 'Rebalancing'}
          <select
            value={design.rebalance}
            onChange={(e) =>
              update({ ...design, rebalance: e.target.value as FinanceSubmission['rebalance'] })
            }
          >
            <option value="never">{fr ? 'Conserver les positions' : 'Hold positions'}</option>
            <option value="quarterly">{fr ? 'Tous les trois mois' : 'Every three months'}</option>
            <option value="monthly">{fr ? 'Chaque mois' : 'Every month'}</option>
          </select>
        </label>
        <label>
          {fr ? 'Si la trésorerie manque au mois 6' : 'If cash is insufficient in month 6'}
          <select
            value={design.liquidity}
            onChange={(e) =>
              update({ ...design, liquidity: e.target.value as FinanceSubmission['liquidity'] })
            }
          >
            <option value="reserve">
              {fr ? 'Utiliser uniquement la réserve' : 'Use reserve only'}
            </option>
            <option value="sell">
              {fr ? 'Autoriser des ventes avec frais' : 'Allow sales with costs'}
            </option>
          </select>
        </label>
        <label>
          {fr ? 'Levier — mode préparatoire' : 'Leverage — preparatory mode'}
          <select
            disabled={profile.level === 'bac'}
            value={design.leverage}
            onChange={(e) =>
              update({
                ...design,
                leverage: Number(e.target.value) as FinanceSubmission['leverage'],
              })
            }
          >
            <option value="1">1×</option>
            <option value="1.5">1.5×</option>
            <option value="2">2×</option>
          </select>
        </label>
        <p className="finance-caption">
          {fr ? 'Exposition initiale aux actions' : 'Initial equity exposure'} :{' '}
          {design.equityPct * design.leverage} {fr ? 'crédits' : 'credits'} ·{' '}
          {fr ? 'emprunt initial' : 'initial borrowing'} :{' '}
          {(design.equityPct * (design.leverage - 1)).toFixed(1)}.
        </p>
      </fieldset>
      <div className="mission-actions">
        <button
          className="button primary"
          disabled={engine.busy}
          onClick={() => engine.run(design)}
        >
          {engine.busy ? (fr ? 'Vérification…' : 'Checking…') : fr ? 'Tester' : 'Test'}
        </button>
        <button className="button quiet" aria-expanded={help} onClick={() => setHelp(!help)}>
          {fr ? 'Un indice' : 'Hint'}
        </button>
        <button className="button quiet" onClick={() => update(starterFinance(profile.level))}>
          {fr ? 'Recommencer le défi' : 'Reset challenge'}
        </button>
      </div>
      {help && (
        <p className="hint">
          {fr
            ? 'Dans ce jeu, essaie 20 % d’actions, 40 % d’obligations, 50 % de protection et conserve les positions sans levier. Compare ensuite en retirant la protection ou en augmentant les actions. Observe aussi le cash disponible au mois 6 : ce n’est pas le capital total.'
            : 'In this game, try 20% equities, 40% bonds, 50% protection and hold positions without leverage. Then compare by removing protection or increasing equities. Also observe available cash in month 6: it is not total capital.'}
        </p>
      )}
      {engine.failed && (
        <p className="error" role="alert">
          {fr
            ? 'Évaluation indisponible. Ton portefeuille est conservé ; réessaie.'
            : 'Evaluation unavailable. Your portfolio is preserved; try again.'}
        </p>
      )}
      {result && current && (
        <div className="feedback" role="status">
          <strong>
            {result.success
              ? fr
                ? 'Les quatre cas sont réussis dans ce modèle.'
                : 'All four cases passed in this model.'
              : messages[result.diagnostic]?.[language]}
          </strong>
          <p>
            {result.cases.filter((c) => c.success).length}/4 {fr ? 'cas réussis' : 'cases passed'} ·
            128 {fr ? 'trajectoires synthétiques par cas' : 'synthetic paths per case'}.
          </p>
          <label className="finance-case">
            {fr ? 'Scénario à examiner' : 'Scenario to inspect'}
            <select
              value={engine.frame}
              onChange={(e) => {
                engine.setFrame(Number(e.target.value));
                setMonth(-1);
              }}
            >
              {scenarioNames.map((name, i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <div className="finance-measures">
            <span>
              {fr ? 'Trajectoires au terme' : 'Completed paths'}
              <strong>{current.completedPaths}/128</strong>
            </span>
            <span>
              {fr ? 'Capital et baisse dans les limites' : 'Capital and drawdown within limits'}
              <strong>{percent(current.survival)}</strong>
            </span>
            <span>
              {fr ? 'Rendement moyen simulé' : 'Mean simulated return'}
              <strong>{percent(current.meanReturn)}</strong>
            </span>
            <span>
              {fr ? 'Perte VaR 95 % à 12 mois' : '12-month 95% VaR loss'}
              <strong>{percent(current.var95)}</strong>
            </span>
            <span>
              {fr ? 'Perte moyenne de la queue (ES)' : 'Mean tail loss (ES)'}
              <strong>{percent(current.expectedShortfall)}</strong>
            </span>
            <span>
              {fr ? 'Frais moyens' : 'Mean costs'}
              <strong>
                {current.meanFees.toFixed(2)} {fr ? 'crédits' : 'credits'}
              </strong>
            </span>
          </div>
          {current.meanReturn === null && (
            <p>
              {fr
                ? 'Statistiques annuelles indisponibles : au moins une trajectoire est interrompue. Le tiret ne signifie pas un risque nul.'
                : 'Annual statistics unavailable: at least one path is interrupted. A dash does not mean zero risk.'}
            </p>
          )}
          <div className="finance-chart">
            <h3>
              <ChartLine size={18} aria-hidden="true" />{' '}
              {fr ? 'Capital, retraits inclus' : 'Capital, including withdrawals'}
            </h3>
            <svg
              viewBox="0 0 360 205"
              role="img"
              aria-label={
                fr
                  ? 'Évolution synthétique du capital sur douze mois. La ligne pleine montre une trajectoire témoin fixe, pas une prévision. La bande éventuelle va des percentiles 5 à 95 du modèle.'
                  : 'Synthetic capital over twelve months. The solid line is a fixed example path, not a forecast. The optional band spans model percentiles 5 to 95.'
              }
            >
              <path d="M40 20 V170 H325" className="finance-axis" />
              <line x1="40" x2="320" y1={plotY(90)} y2={plotY(90)} className="finance-floor" />
              {current.bands.length > 0 && (
                <>
                  <path
                    d={`${current.bands.map((p, i) => `${i ? 'L' : 'M'}${plotX(p.month)} ${plotY(p.high)}`).join(' ')} ${[
                      ...current.bands,
                    ]
                      .reverse()
                      .map((p) => `L${plotX(p.month)} ${plotY(p.low)}`)
                      .join(' ')} Z`}
                    className="finance-band"
                  />
                  <path
                    d={current.bands
                      .map((p, i) => `${i ? 'L' : 'M'}${plotX(p.month)} ${plotY(p.median)}`)
                      .join(' ')}
                    className="finance-median"
                  />
                </>
              )}
              <path
                d={current.trace
                  .map((p, i) => `${i ? 'L' : 'M'}${plotX(p.month)} ${plotY(p.capital)}`)
                  .join(' ')}
                className="finance-example"
              />
              <text x="4" y="28" className="finance-chart-label">
                {high}
              </text>
              <text x="4" y="173" className="finance-chart-label">
                {low}
              </text>
              <text x="40" y="194" className="finance-chart-label">
                0
              </text>
              <text x="303" y="194" className="finance-chart-label">
                12 {fr ? 'mois' : 'mo'}
              </text>
            </svg>
            <p className="finance-caption">
              {fr
                ? 'Trait plein : trajectoire témoin n°1 · pointillés : médiane · bande : percentiles 5–95, uniquement si toutes les trajectoires terminent. Ce ne sont pas des prévisions ni un intervalle de confiance.'
                : 'Solid: example path #1 · dashed: median · band: 5th–95th percentiles, only when all paths complete. These are neither forecasts nor a confidence interval.'}
            </p>
          </div>
          <label className="finance-replay">
            {fr ? 'Examiner la trajectoire témoin, mois' : 'Inspect the example path, month'}{' '}
            {frame?.month}
            <input
              type="range"
              min="0"
              max={current.trace.length - 1}
              value={index}
              onChange={(e) => setMonth(Number(e.target.value))}
            />
          </label>
          {frame && (
            <>
              <p>
                {events[frame.event]?.[language] ??
                  messages[frame.event]?.[language] ??
                  frame.event}
              </p>
              <div className="finance-example-values">
                <span>
                  {fr ? 'Trésorerie disponible' : 'Available cash'}{' '}
                  <strong>{frame.cash.toFixed(2)}</strong>
                </span>
                <span>
                  {fr ? 'Valeur nette détenue' : 'Held net value'}{' '}
                  <strong>{frame.net.toFixed(2)}</strong>
                </span>
                <span>
                  {fr ? 'Déjà retiré' : 'Already withdrawn'}{' '}
                  <strong>{frame.returned.toFixed(2)}</strong>
                </span>
                <span>
                  {fr ? 'Baisse maximale observée' : 'Observed maximum drawdown'}{' '}
                  <strong>{percent(frame.drawdown)}</strong>
                </span>
              </div>
              <details>
                <summary>
                  {fr
                    ? 'Positions et sensibilités de la trajectoire témoin'
                    : 'Example path positions and sensitivities'}
                </summary>
                <div
                  className="finance-table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label={fr ? 'Valeurs du portefeuille' : 'Portfolio values'}
                >
                  <table>
                    <caption>
                      {fr ? 'Mois' : 'Month'} {frame.month} ·{' '}
                      {fr ? 'crédits fictifs' : 'fictional credits'}
                    </caption>
                    <tbody>
                      {[
                        fr ? 'Actions' : 'Equities',
                        fr ? 'Obligations' : 'Bonds',
                        fr ? 'Option de vente' : 'Put option',
                        fr ? 'Dette' : 'Debt',
                        'Delta',
                        'Gamma',
                        'Vega / 1%',
                      ].map((label, i) => (
                        <tr key={label}>
                          <th scope="row">{label}</th>
                          <td>
                            {[
                              frame.stocks,
                              frame.bonds,
                              frame.puts,
                              frame.debt,
                              frame.delta,
                              frame.gamma,
                              frame.vega,
                            ][i].toFixed(i > 3 ? 4 : 2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  {fr
                    ? 'Delta : sensibilité au prix des actions. Gamma : variation du delta. Vega : variation pour un point de volatilité. Ces mesures locales ne couvrent pas tous les risques du modèle.'
                    : 'Delta: sensitivity to equity price. Gamma: change in delta. Vega: change for one volatility percentage point. These local measures do not cover every model risk.'}
                </p>
                <p>
                  Sharpe {fr ? 'annualisé simulé' : 'simulated annualized'} :{' '}
                  {current.sharpe?.toFixed(2) ?? '—'}.{' '}
                  {fr
                    ? 'Indisponible si variance quasi nulle ou trajectoires incomplètes; jamais utilisé seul pour réussir.'
                    : 'Unavailable for near-zero variance or incomplete paths; never used alone to pass.'}
                </p>
              </details>
            </>
          )}
          <details>
            <summary>{fr ? 'Comparer les quatre scénarios' : 'Compare all four scenarios'}</summary>
            <ul>
              {result.cases.map((c, i) => (
                <li key={i}>
                  <strong>{scenarioNames[i]}</strong> — {messages[c.diagnostic]?.[language]}{' '}
                  {fr ? 'Moyenne' : 'Mean'} {percent(c.meanReturn)} · VaR {percent(c.var95)}.
                </li>
              ))}
            </ul>
          </details>
          <details>
            <summary>
              {fr ? 'Score de pratique' : 'Practice score'} : {result.telemetry.score}/100
            </summary>
            <p>
              {fr
                ? 'Réussite 40 %, économie de frais 30 %, cas limites 20 %, normalisés sans chronomètre. Un scénario échoué reste un échec même si la moyenne est élevée. Ce score ne détermine ni ton profil d’investisseur ni ton classement d’intérêts.'
                : 'Accuracy 40%, cost economy 30%, edge cases 20%, normalized without a timer. A failed scenario remains failed even with a high average. This score determines neither an investor profile nor your interest ranking.'}
            </p>
          </details>
        </div>
      )}
      <MissionReflection
        locale={profile.locale}
        missionId="GF"
        previous={previous}
        onSave={(reflection) =>
          onComplete({
            missionId: 'GF',
            difficulty: profile.level,
            answers: [],
            skipped: false,
            helpUsed: help,
            reflection,
            finance: design,
          })
        }
      />
      <div className="mission-foot">
        <button className="text-button" onClick={onSkip}>
          {fr ? 'Passer cette mission' : 'Skip this mission'}
        </button>
        <small>
          {fr
            ? 'Simulation pédagogique entièrement fictive, sans prix réels, conseil de placement, profilage d’investisseur ni test d’aptitude.'
            : 'Entirely fictional educational simulation, without real prices, investment advice, investor profiling or an aptitude test.'}
        </small>
      </div>
    </section>
  );
}
