'use client';
import { useState } from 'react';
import { Scissors, Wrench, ShieldCheck, ArrowUp, ArrowDown } from '@phosphor-icons/react';
import type { MissionAttempt, StudentProfile } from '@/lib/contracts';
import {
  FactorySubmission,
  factoryRules,
  starterFactory,
  type FactoryResult,
  type StationId,
} from '@/lib/games/factory';
import { useSimulation } from './game-engine-context';
import { MissionReflection } from './mission-reflection';
type Props = {
  profile: StudentProfile;
  previous?: MissionAttempt;
  factoryDraft?: FactorySubmission;
  onFactoryDraft?: (draft: FactorySubmission) => void;
  onComplete: (a: MissionAttempt) => void;
  onSkip: () => void;
};
const names = {
  fr: { cut: 'Découpe', assembly: 'Assemblage', quality: 'Contrôle qualité' },
  en: { cut: 'Cutting', assembly: 'Assembly', quality: 'Quality control' },
};
const icons = { cut: Scissors, assembly: Wrench, quality: ShieldCheck };
const messages: Record<string, [string, string]> = {
  complete: ['Cas réussi.', 'Case passed.'],
  team: ['L’équipe dépasse la limite disponible.', 'The team exceeds the available workers.'],
  budget: ['Le coût dépasse le budget.', 'Cost exceeds the budget.'],
  routing: [
    'L’ordre des postes est incorrect : découpe, puis assemblage, puis contrôle.',
    'The station order is incorrect: cut, then assemble, then inspect.',
  ],
  timeout: [
    'Le lot n’est pas terminé dans la durée simulée maximale.',
    'The batch did not finish within the maximum simulated duration.',
  ],
  quality: [
    'Des pièces défectueuses ont échappé au contrôle.',
    'Defective items escaped inspection.',
  ],
  wip: ['Trop de pièces sont présentes dans la ligne.', 'Too many items are present in the line.'],
  throughput: ['Le débit est inférieur à l’objectif.', 'Throughput is below the target.'],
  utilization: [
    'Une partie trop importante de l’équipe reste inoccupée : rééquilibre ou réduis les effectifs.',
    'Too much of the team remains idle: rebalance or reduce staffing.',
  ],
};
export function IndustrialMission({
  profile,
  previous,
  factoryDraft,
  onFactoryDraft,
  onComplete,
  onSkip,
}: Props) {
  const fr = profile.locale === 'fr',
    locale = profile.locale;
  const saved =
    factoryDraft?.difficulty === profile.level
      ? factoryDraft
      : previous?.factory?.difficulty === profile.level
        ? previous.factory
        : starterFactory(profile.level);
  const [design, setDesign] = useState(saved),
    [help, setHelp] = useState(previous?.helpUsed ?? false);
  const engine = useSimulation<FactorySubmission, FactoryResult>(
    '/api/games/factory',
    (r) => r.frames.length - 1,
  );
  const rules = factoryRules(profile.level),
    result = engine.result,
    current = result?.cases[0],
    frame = result?.frames[engine.frame];
  const team = Object.values(design.workers).reduce((sum, n) => sum + n, 0),
    cost = team * 12 + design.buffers[0] + design.buffers[1];
  const caseNames = fr
    ? [
        'Production nominale',
        'Arrêt assemblage : 120 secondes',
        'Cycles irréguliers : +2 secondes sur certaines pièces',
        'Espace réduit : 16 pièces maximum et autres défauts',
      ]
    : [
        'Nominal production',
        'Assembly outage: 120 seconds',
        'Variable cycles: +2 seconds on selected items',
        'Reduced floor space: maximum 16 items and different defects',
      ];
  function update(next: FactorySubmission) {
    const parsed = FactorySubmission.safeParse(next);
    if (!parsed.success) return;
    engine.reset();
    setDesign(parsed.data);
    onFactoryDraft?.(parsed.data);
  }
  function move(index: number, delta: number) {
    const order = [...design.order];
    [order[index], order[index + delta]] = [order[index + delta], order[index]];
    update({ ...design, order });
  }
  return (
    <section className="mission-panel factory-mission" aria-labelledby="factory-title">
      <span className="eyebrow">
        {fr ? 'Génie industriel · OptiLine Factory' : 'Industrial engineering · OptiLine Factory'}
      </span>
      <h2 id="factory-title">{fr ? 'Débloquer la production' : 'Unblock production'}</h2>
      <p>
        {fr
          ? 'Organise une ligne de 1 000 pièces. Choisis les effectifs, l’ordre des postes et la capacité des files. Lance la simulation, puis cherche ce qui limite la production.'
          : 'Organize a 1,000-item production line. Choose staffing, station order and queue capacity. Run the simulation, then find what limits production.'}
      </p>
      <div className="factory-brief">
        <span>
          {fr ? 'Objectif' : 'Target'}
          <strong>
            ≥ {rules.targetPPM} {fr ? 'pièces/min' : 'items/min'}
          </strong>
        </span>
        <span>
          {fr ? 'Équipe' : 'Team'}
          <strong>
            {team}/{rules.workers}
          </strong>
        </span>
        <span>
          {fr ? 'Budget fictif' : 'Fictional budget'}
          <strong>
            {cost}/{rules.budget}
          </strong>
        </span>
      </div>
      <p className="factory-caption">
        {fr
          ? 'Occupation moyenne pondérée ≥ 82 % · encours ≤ 18 pièces (16 dans le cas espace réduit) · défauts expédiés ≤ 0,05 %.'
          : 'Weighted average utilization ≥ 82% · work in progress ≤ 18 items (16 in the reduced-space case) · escaped defects ≤ 0.05%.'}
      </p>
      <details>
        <summary>{fr ? 'Exemple guidé et règles' : 'Guided example and rules'}</summary>
        <p>
          {fr
            ? 'La découpe et le contrôle prennent 6 secondes par pièce et par personne ; l’assemblage en prend 12. Deux personnes à l’assemblage peuvent traiter en parallèle. Si la file suivante est pleine, le poste garde la pièce et se bloque. Une file vide laisse le poste suivant en attente. Le stock fournisseur n’entre pas dans l’encours de la ligne.'
            : 'Cutting and full inspection each take 6 seconds per item per worker; assembly takes 12. Two assembly workers can work in parallel. A full downstream queue blocks a station holding its finished item. An empty queue leaves the next station waiting. Supplier stock is excluded from work in progress.'}
        </p>
        <p>
          {fr
            ? 'Une personne coûte 12 crédits et chaque place de file 1 crédit. Le contrôle intégral détecte tous les défauts du modèle. L’échantillonnage vérifie une pièce sur cinq ; les autres passent en 1 seconde, avec un risque de défaut non détecté. Les flèches permettent de déplacer les postes au clavier.'
            : 'Each worker costs 12 credits and each queue slot 1 credit. Full inspection detects every defect in this model. Sampling inspects one item in five; the others pass in 1 second, risking undetected defects. Arrow buttons let you move stations by keyboard.'}
        </p>
      </details>
      <div className="factory-board" aria-label={fr ? 'Ligne de production' : 'Production line'}>
        <p className="factory-board-label">
          {fr ? 'ENTRÉE · LOT DE 1 000 PIÈCES' : 'INPUT · 1,000-ITEM BATCH'}
        </p>
        <ol className="factory-line">
          {design.order.map((id, index) => {
            const Icon = icons[id];
            const metric = current?.stations.find((s) => s.id === id);
            return (
              <li key={id}>
                <div className="factory-station" data-bottleneck={result?.bottleneck === id}>
                  <div className="factory-station-top">
                    <Icon size={24} aria-hidden="true" />
                    <span>{index + 1}</span>
                  </div>
                  <h3>{names[locale][id]}</h3>
                  <p>
                    {fr ? 'Personnes' : 'Workers'} : {design.workers[id]}
                  </p>
                  <p>
                    {frame
                      ? `${fr ? 'Pièces au poste' : 'Items at station'} : ${frame.active[index]}`
                      : `${id === 'assembly' ? 12 : 6} s/${fr ? 'pièce/personne' : 'item/worker'}`}
                  </p>
                  {metric && (
                    <span className="factory-occupancy">
                      {fr ? 'Occupation' : 'Utilization'} {Math.round(metric.utilization * 100)} %
                    </span>
                  )}
                  <div className="factory-reorder">
                    <button
                      className="icon-button"
                      disabled={index === 0}
                      aria-label={`${fr ? 'Avancer' : 'Move earlier'} ${names[locale][id]}`}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      className="icon-button"
                      disabled={index === 2}
                      aria-label={`${fr ? 'Reculer' : 'Move later'} ${names[locale][id]}`}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown size={16} />
                    </button>
                  </div>
                </div>
                {index < 2 && (
                  <div className="factory-buffer">
                    <span>
                      {fr ? 'File' : 'Queue'} {index + 1} : {frame?.queues[index] ?? 0}/
                      {design.buffers[index]}
                    </span>
                    <div className="factory-parts" aria-hidden="true">
                      {Array.from({ length: Math.min(6, frame?.queues[index] ?? 0) }, (_, i) => (
                        <span key={i} />
                      ))}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <p className="factory-board-label">
          {fr ? 'SORTIE' : 'OUTPUT'} ·{' '}
          {frame
            ? `${frame.produced} ${fr ? 'expédiées' : 'shipped'} · ${frame.rejected} ${fr ? 'rejetées' : 'rejected'}`
            : fr
              ? 'Produire, contrôler, observer'
              : 'Produce, inspect, observe'}
        </p>
      </div>
      <fieldset className="factory-controls">
        <legend>{fr ? 'Répartir les personnes' : 'Allocate workers'}</legend>
        <div className="factory-staffing">
          {(['cut', 'assembly', 'quality'] as const).map((id) => (
            <label key={id}>
              {names[locale][id]}
              <input
                type="number"
                min="1"
                max="4"
                value={design.workers[id]}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isInteger(n) && n >= 1 && n <= 4)
                    update({ ...design, workers: { ...design.workers, [id]: n } });
                }}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="factory-controls">
        <legend>{fr ? 'Dimensionner les files' : 'Size the queues'}</legend>
        <div className="factory-queues">
          {([0, 1] as const).map((index) => (
            <label key={index}>
              {fr ? 'Capacité après' : 'Capacity after'} {names[locale][design.order[index]]}
              <input
                type="number"
                min="1"
                max="20"
                value={design.buffers[index]}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isInteger(n) && n >= 1 && n <= 20) {
                    const buffers: [number, number] = [...design.buffers];
                    buffers[index] = n;
                    update({ ...design, buffers });
                  }
                }}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <label className="factory-inspection">
        {fr ? 'Politique de contrôle' : 'Inspection policy'}
        <select
          value={design.inspection}
          onChange={(e) =>
            update({ ...design, inspection: e.target.value as FactorySubmission['inspection'] })
          }
        >
          <option value="all">{fr ? 'Contrôle de chaque pièce' : 'Inspect every item'}</option>
          <option value="sample">{fr ? 'Une pièce sur cinq' : 'One item in five'}</option>
        </select>
      </label>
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
        <button className="button quiet" onClick={() => update(starterFactory(profile.level))}>
          {fr ? 'Recommencer le défi' : 'Reset challenge'}
        </button>
      </div>
      {help && (
        <p className="hint">
          {fr
            ? 'L’assemblage est deux fois plus lent. Compare ses effectifs avec ceux des autres postes. Tu n’es pas obligé d’utiliser toute l’équipe : retirer une personne à un poste souvent inoccupé peut économiser du budget. Une grande file ne rend pas une machine plus rapide.'
            : 'Assembly is twice as slow. Compare its staffing with the other stations. You do not have to use every available worker: removing one from a frequently idle station may save budget. A bigger queue does not make a machine faster.'}
        </p>
      )}
      {engine.failed && (
        <p className="error" role="alert">
          {fr
            ? 'Évaluation indisponible. Ta ligne est conservée ; réessaie.'
            : 'Evaluation unavailable. Your line is preserved; try again.'}
        </p>
      )}
      {result && (
        <div className="feedback" role="status">
          <strong>
            {result.success
              ? fr
                ? 'Les quatre cas sont réussis.'
                : 'All four cases passed.'
              : messages[result.diagnostic]?.[fr ? 0 : 1]}
          </strong>
          <p>
            {result.cases.filter((c) => c.success).length}/4 {fr ? 'cas réussis' : 'cases passed'} ·{' '}
            {fr ? 'Coût' : 'Cost'} {result.cost}/{result.rules.budget} ·{' '}
            {fr ? 'Poste le plus occupé' : 'Busiest station'} :{' '}
            {names[locale][result.bottleneck as StationId]}.
          </p>
          {current && current.routingValid && (
            <>
              <div className="factory-results">
                <span>
                  {fr ? 'Débit expédié' : 'Shipped throughput'}
                  <strong>{current.ppm.toFixed(2)}/min</strong>
                </span>
                <span>
                  {fr ? 'Encours maximal' : 'Peak work in progress'}
                  <strong>{current.peakWIP}</strong>
                </span>
                <span>
                  {fr ? 'Occupation moyenne' : 'Average utilization'}
                  <strong>{Math.round(current.utilization * 100)} %</strong>
                </span>
                <span>
                  {fr ? 'Défauts expédiés' : 'Escaped defects'}
                  <strong>
                    {current.escaped}/{current.produced}
                  </strong>
                </span>
              </div>
              <label className="factory-replay">
                {fr ? 'Revoir la production nominale' : 'Replay nominal production'} : {frame?.tick}{' '}
                s
                <input
                  type="range"
                  min="0"
                  max={result.frames.length - 1}
                  value={engine.frame}
                  onChange={(e) => engine.setFrame(Number(e.target.value))}
                />
              </label>
              <p>
                {fr ? 'Encours à cet instant' : 'Work in progress at this moment'} : {frame?.wip} ·{' '}
                {fr ? 'Durée simulée totale' : 'Total simulated duration'} :{' '}
                {(current.tick / 60).toFixed(1)} min.
              </p>
              <details>
                <summary>
                  {fr ? 'Où part le temps des postes ?' : 'Where does station time go?'}
                </summary>
                <div className="factory-table-scroll">
                  <table>
                    <caption>
                      {fr
                        ? 'Cas nominal · moyennes par personne'
                        : 'Nominal case · per-worker averages'}
                    </caption>
                    <thead>
                      <tr>
                        <th>{fr ? 'Poste' : 'Station'}</th>
                        <th>{fr ? 'Occupé' : 'Working'}</th>
                        <th>{fr ? 'Bloqué' : 'Blocked'}</th>
                        <th>{fr ? 'En attente' : 'Waiting'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {current.stations.map((s) => (
                        <tr key={s.id}>
                          <th scope="row">{names[locale][s.id]}</th>
                          <td>{Math.round(s.utilization * 100)} %</td>
                          <td>{Math.round(s.blocked * 100)} %</td>
                          <td>{Math.round(s.starved * 100)} %</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  {fr
                    ? 'Lors d’un arrêt, le temps indisponible n’est compté ni comme travail, ni comme attente. Les arrondis peuvent empêcher les pourcentages d’atteindre exactement 100.'
                    : 'During an outage, unavailable time counts as neither work nor waiting. Rounding may prevent percentages from totaling exactly 100.'}
                </p>
              </details>
            </>
          )}
          <details>
            <summary>{fr ? 'Comparer les quatre scénarios' : 'Compare all four scenarios'}</summary>
            <ul>
              {result.cases.map((c, i) => (
                <li key={c.variant}>
                  <strong>{caseNames[i]}</strong> — {messages[c.diagnostic]?.[fr ? 0 : 1]}{' '}
                  {c.routingValid &&
                    `${c.ppm.toFixed(2)}/min · ${fr ? 'encours' : 'WIP'} ${c.peakWIP}/${c.wipLimit} · ${fr ? 'défauts expédiés' : 'escaped defects'} ${c.escaped}`}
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
                ? 'Réussite 40 %, économie 30 %, cas limites 20 %, normalisés sans chronomètre. L’occupation est une moyenne pondérée de l’équipe, pas une exigence de 82 % pour chaque poste. Ces mesures décrivent cet essai et ne modifient pas tes pistes d’orientation.'
                : 'Accuracy 40%, economy 30%, edge cases 20%, normalized without a timer. Utilization is a weighted team average, not an 82% requirement for every station. These measures describe this run and do not change your orientation recommendations.'}
            </p>
          </details>
        </div>
      )}
      <MissionReflection
        locale={locale}
        missionId="GI"
        previous={previous}
        onSave={(reflection) =>
          onComplete({
            missionId: 'GI',
            difficulty: profile.level,
            answers: [],
            skipped: false,
            helpUsed: help,
            reflection,
            factory: design,
          })
        }
      />
      <div className="mission-foot">
        <button className="text-button" onClick={onSkip}>
          {fr ? 'Passer cette mission' : 'Skip this mission'}
        </button>
        <small>
          {fr
            ? 'Simulation pédagogique déterministe : ligne série, défauts synthétiques, sans dimensionnement d’usine ni test d’aptitude.'
            : 'Deterministic educational simulation: serial line, synthetic defects, not factory design or an aptitude test.'}
        </small>
      </div>
    </section>
  );
}
