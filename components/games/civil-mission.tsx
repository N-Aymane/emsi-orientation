'use client';
import { useState } from 'react';
import type { MissionAttempt, StudentProfile } from '@/lib/contracts';
import {
  TrussSubmission,
  trussNodes,
  starterTruss,
  referenceTruss,
  type TrussResult,
} from '@/lib/games/truss';
import { useSimulation } from './game-engine-context';
import { MissionReflection } from './mission-reflection';
type Props = {
  profile: StudentProfile;
  previous?: MissionAttempt;
  trussDraft?: TrussSubmission;
  onTrussDraft?: (draft: TrussSubmission) => void;
  onComplete: (a: MissionAttempt) => void;
  onSkip: () => void;
};
const letter = (i: number) => 'ABCDEFG'[i];
const messages: Record<string, [string, string]> = {
  complete: ['Cas réussi.', 'Case passed.'],
  unstable: [
    'Structure instable : il manque des liaisons ou des triangles.',
    'Unstable structure: connections or triangles are missing.',
  ],
  budget: ['La structure dépasse le budget.', 'The structure exceeds the budget.'],
  overstress: [
    'Une barre dépasse la limite de traction ou de compression.',
    'A member exceeds its tension or compression limit.',
  ],
  deflection: ['Le déplacement dépasse 7,5 mm.', 'Displacement exceeds 7.5 mm.'],
};
export function CivilMission({
  profile,
  previous,
  trussDraft,
  onTrussDraft,
  onComplete,
  onSkip,
}: Props) {
  const fr = profile.locale === 'fr';
  const saved =
    trussDraft?.difficulty === profile.level
      ? trussDraft
      : previous?.truss?.difficulty === profile.level
        ? previous.truss
        : starterTruss(profile.level);
  const [design, setDesign] = useState<TrussSubmission>(saved),
    [selected, setSelected] = useState<number | null>(null);
  const [from, setFrom] = useState(4),
    [to, setTo] = useState(5),
    [section, setSection] = useState<'light' | 'medium' | 'heavy'>('light');
  const [error, setError] = useState(''),
    [help, setHelp] = useState(previous?.helpUsed ?? false),
    [deformed, setDeformed] = useState(false);
  const engine = useSimulation<TrussSubmission, TrussResult>('/api/games/truss');
  const nodes = trussNodes(design.height),
    result = engine.result,
    current = result?.cases[engine.frame];
  const budget = profile.level === 'bac' ? 220 : 280,
    load = profile.level === 'bac' ? 10 : 20;
  function update(next: TrussSubmission) {
    const parsed = TrussSubmission.safeParse(next);
    if (!parsed.success) return;
    engine.reset();
    setDesign(parsed.data);
    onTrussDraft?.(parsed.data);
    setError('');
  }
  function add(a: number, b: number) {
    if (
      a === b ||
      design.members.some((m) => (m.a === a && m.b === b) || (m.a === b && m.b === a))
    ) {
      setError(
        fr
          ? 'Choisis deux nœuds distincts sans barre existante entre eux.'
          : 'Choose two different nodes without an existing member between them.',
      );
      return;
    }
    update({ ...design, members: [...design.members, { a, b, section }] });
    setSelected(null);
  }
  const names = fr
    ? { light: '40 × 40 × 2 mm', medium: '60 × 60 × 3 mm', heavy: '80 × 80 × 4 mm' }
    : { light: '40 × 40 × 2 mm', medium: '60 × 60 × 3 mm', heavy: '80 × 80 × 4 mm' };
  const caseNames = fr
    ? ['Charge en B', 'Charge en C', 'Surcharge en B (+40 %)', 'Effort latéral en C (15 %)']
    : ['Load at B', 'Load at C', 'Overload at B (+40%)', 'Lateral load at C (15%)'];
  const plot = (i: number, moved = false) => ({
    x: 40 + 60 * (nodes[i].x + (moved ? (current?.displacement[2 * i] ?? 0) * 50 : 0)),
    y: 225 - 55 * (nodes[i].y + (moved ? (current?.displacement[2 * i + 1] ?? 0) * 50 : 0)),
  });
  return (
    <section className="mission-panel truss-mission" aria-labelledby="truss-title">
      <span className="eyebrow">
        {fr ? 'Génie civil · Atelier de treillis' : 'Civil engineering · Truss workshop'}
      </span>
      <h2 id="truss-title">{fr ? 'Faire tenir le passage' : 'Make the crossing work'}</h2>
      <p>
        {fr
          ? 'Relie les sept nœuds pour construire un pont de 6 m. Compare les triangles et les sections : une barre plus épaisse résiste mieux, mais pèse et coûte davantage.'
          : 'Connect all seven nodes to build a 6 m bridge. Compare triangles and tube sizes: thicker members resist more load, but weigh and cost more.'}
      </p>
      <div className="truss-brief">
        <span>
          {fr ? 'Charge mobile' : 'Moving load'} <strong>{load} kN</strong>
        </span>
        <span>
          {fr ? 'Budget fictif' : 'Fictional budget'}{' '}
          <strong>
            {budget} {fr ? 'crédits' : 'credits'}
          </strong>
        </span>
        <span>
          {fr ? 'Déplacement maximal' : 'Maximum displacement'} <strong>7.5 mm</strong>
        </span>
      </div>
      <details>
        <summary>{fr ? 'Exemple guidé et règles' : 'Guided example and rules'}</summary>
        <p>
          {fr
            ? 'Une barre relie deux articulations. Les triangles empêchent le treillis de se déformer comme un quadrilatère. Clique deux nœuds ou utilise les listes ci-dessous. Le modèle impose un appui fixe en A et un appui roulant en D ; les sept nœuds doivent être stabilisés. Des barres qui se croisent ne sont liées qu’à leurs extrémités.'
            : 'A member connects two pin joints. Triangles prevent a truss from folding like a quadrilateral. Select two nodes or use the lists below. The model has a pin at A and a roller at D; all seven nodes must be stabilized. Crossing bars only connect at their endpoints.'}
        </p>
        <button
          className="button quiet"
          onClick={() => {
            const example = referenceTruss(profile.level);
            update({
              ...example,
              members: example.members.filter(
                (m) => !((m.a === 4 && m.b === 5) || (m.a === 5 && m.b === 6)),
              ),
            });
            setSelected(null);
          }}
        >
          {fr ? 'Charger l’exemple à compléter' : 'Load an example to complete'}
        </button>
        <p>
          {fr
            ? 'Cet exemple comporte des diagonales. Observe ce qu’il manque entre les nœuds du haut.'
            : 'This example includes diagonals. Look for missing connections between the upper nodes.'}
        </p>
      </details>
      <div className="truss-canvas">
        <svg
          viewBox="0 0 440 280"
          role="img"
          aria-label={
            fr
              ? 'Treillis de 6 mètres, nœuds A B C D sur le tablier et E F G au-dessus. Utilise les boutons ou listes pour créer les barres.'
              : 'Six-metre truss, nodes A B C D along the deck and E F G above. Use the buttons or lists to create members.'
          }
        >
          <path d="M40 248 Q100 236 160 248 T280 248 T400 248" className="truss-river" />
          <path
            d="M29 240 L40 225 L51 240 Z M389 240 L400 225 L411 240 Z"
            className="truss-support"
          />
          {design.members.map((m, i) => {
            const a = plot(m.a),
              b = plot(m.b),
              metric = current?.members[i];
            return (
              <line
                key={`${m.a}:${m.b}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                className={`truss-bar ${metric && metric.utilization > 1 ? 'overloaded' : metric && metric.forceKN < -0.001 ? 'compression' : metric && metric.forceKN > 0.001 ? 'tension' : ''}`}
                strokeWidth={m.section === 'light' ? 3 : m.section === 'medium' ? 5 : 7}
              />
            );
          })}
          {deformed &&
            current &&
            current.diagnostic !== 'unstable' &&
            design.members.map((m) => {
              const a = plot(m.a, true),
                b = plot(m.b, true);
              return (
                <line
                  key={`moved-${m.a}:${m.b}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className="truss-displaced"
                />
              );
            })}
          {current && (
            <text
              x={plot(current.node).x - 12}
              y={plot(current.node).y + 33}
              className="truss-load"
            >
              ↓ {current.loadKN} kN
            </text>
          )}
          <text x="220" y="275" textAnchor="middle" className="truss-dimension">
            6 m
          </text>
        </svg>
        {nodes.map((node, i) => {
          const p = plot(i);
          return (
            <button
              key={i}
              type="button"
              className="truss-node"
              style={{ left: `${(p.x / 440) * 100}%`, top: `${(p.y / 280) * 100}%` }}
              aria-pressed={selected === i}
              aria-label={`${fr ? 'Nœud' : 'Node'} ${letter(i)}, x ${node.x} m, y ${node.y} m`}
              onClick={() =>
                selected === null
                  ? setSelected(i)
                  : selected === i
                    ? setSelected(null)
                    : add(selected, i)
              }
            >
              {letter(i)}
            </button>
          );
        })}
      </div>
      <p className="truss-caption">
        {selected !== null
          ? fr
            ? `Nœud ${letter(selected)} choisi : sélectionne l’autre extrémité.`
            : `Node ${letter(selected)} selected: choose the other endpoint.`
          : fr
            ? 'Sélectionne deux nœuds pour ajouter une barre, ou utilise les listes.'
            : 'Select two nodes to add a member, or use the lists.'}
      </p>
      <div className="truss-geometry">
        <label>
          {fr ? 'Hauteur du treillis' : 'Truss height'}
          <select
            value={design.height}
            onChange={(e) => update({ ...design, height: Number(e.target.value) })}
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n} m
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="truss-builder">
        <legend>
          {fr ? 'Ajouter une barre au clavier ou à la souris' : 'Add a member by keyboard or mouse'}
        </legend>
        <div className="truss-form-grid">
          <label>
            {fr ? 'Départ' : 'From'}
            <select value={from} onChange={(e) => setFrom(Number(e.target.value))}>
              {nodes.map((_, i) => (
                <option key={i} value={i}>
                  {letter(i)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {fr ? 'Arrivée' : 'To'}
            <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
              {nodes.map((_, i) => (
                <option key={i} value={i}>
                  {letter(i)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {fr ? 'Section de la nouvelle barre' : 'New member size'}
            <select value={section} onChange={(e) => setSection(e.target.value as typeof section)}>
              {Object.entries(names).map(([key, name]) => (
                <option value={key} key={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button className="button quiet" onClick={() => add(from, to)}>
            {fr ? 'Ajouter la barre' : 'Add member'}
          </button>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <details className="truss-member-list">
        <summary>
          {fr ? 'Modifier les barres' : 'Edit members'} ({design.members.length}/21)
        </summary>
        {design.members.length === 0 && (
          <p>
            {fr
              ? 'Aucune barre. Relie deux nœuds pour commencer.'
              : 'No members. Connect two nodes to start.'}
          </p>
        )}
        {design.members.map((m, i) => (
          <div className="truss-member-row" key={`${m.a}:${m.b}`}>
            <label>
              {fr ? 'Section' : 'Size'} {letter(m.a)}–{letter(m.b)}
              <select
                value={m.section}
                onChange={(e) =>
                  update({
                    ...design,
                    members: design.members.map((item, index) =>
                      index === i ? { ...item, section: e.target.value as typeof section } : item,
                    ),
                  })
                }
              >
                {Object.entries(names).map(([key, name]) => (
                  <option value={key} key={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="button quiet"
              aria-label={`${fr ? 'Supprimer' : 'Delete'} ${letter(m.a)}–${letter(m.b)}`}
              onClick={() =>
                update({ ...design, members: design.members.filter((_, index) => index !== i) })
              }
            >
              ×
            </button>
          </div>
        ))}
      </details>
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
        <button
          className="button quiet"
          onClick={() => {
            update(starterTruss(profile.level));
            setSelected(null);
          }}
        >
          {fr ? 'Recommencer le défi' : 'Reset challenge'}
        </button>
      </div>
      {help && (
        <p className="hint">
          {fr
            ? 'Un tablier seul ne suffit pas dans ce modèle articulé. Relie E–F et F–G, puis forme des triangles vers le tablier. Essaie une section légère et compare les efforts avant d’épaissir toutes les barres.'
            : 'A deck alone is not stable in this pin-jointed model. Connect E–F and F–G, then form triangles down to the deck. Try light tubes and compare member forces before making every member thicker.'}
        </p>
      )}
      {engine.failed && (
        <p className="error" role="alert">
          {fr
            ? 'Évaluation indisponible. Ton pont est conservé ; réessaie.'
            : 'Evaluation unavailable. Your bridge is preserved; try again.'}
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
            {fr ? 'Coût' : 'Cost'} : {result.cost.toFixed(1)}/{result.budget}{' '}
            {fr ? 'crédits' : 'credits'} · {result.massKG.toFixed(1)} kg ·{' '}
            {result.cases.filter((c) => c.success).length}/4 {fr ? 'cas réussis' : 'cases passed'}.
          </p>
          <label>
            {fr ? 'Cas de charge à examiner' : 'Load case to inspect'}
            <select value={engine.frame} onChange={(e) => engine.setFrame(Number(e.target.value))}>
              {result.cases.map((c, i) => (
                <option key={c.id} value={i}>
                  {caseNames[i]}
                </option>
              ))}
            </select>
          </label>
          {current && current.diagnostic !== 'unstable' && (
            <>
              <p>
                {fr ? 'Déplacement' : 'Displacement'} : {current.deflectionMM?.toFixed(2)}/7.5 mm ·{' '}
                {fr ? 'Utilisation maximale' : 'Maximum utilization'} :{' '}
                {((current.utilization ?? 0) * 100).toFixed(0)} %.
              </p>
              <label className="truss-toggle">
                <input
                  type="checkbox"
                  checked={deformed}
                  onChange={(e) => setDeformed(e.target.checked)}
                />
                {fr
                  ? 'Afficher les déplacements amplifiés ×50 (pointillés)'
                  : 'Show displacement amplified ×50 (dashed)'}
              </label>
            </>
          )}
          <p className="truss-legend">
            {fr
              ? 'Bleu : traction · ocre : compression · rouge épais : limite dépassée. Les valeurs sont détaillées ci-dessous.'
              : 'Blue: tension · ochre: compression · thick red: limit exceeded. Numeric values are listed below.'}
          </p>
          <details>
            <summary>{fr ? 'Efforts dans les barres' : 'Member forces'}</summary>
            {current?.diagnostic === 'unstable' ? (
              <p>
                {fr
                  ? 'Les efforts ne sont pas définis pour cette structure instable.'
                  : 'Forces are undefined for this unstable structure.'}
              </p>
            ) : (
              <div className="truss-table-scroll">
                <table>
                  <caption>{caseNames[engine.frame]}</caption>
                  <thead>
                    <tr>
                      <th>{fr ? 'Barre' : 'Member'}</th>
                      <th>{fr ? 'Effort (kN)' : 'Force (kN)'}</th>
                      <th>{fr ? 'État' : 'State'}</th>
                      <th>{fr ? 'Utilisation' : 'Utilization'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current?.members.map((m) => (
                      <tr key={`${m.a}:${m.b}`}>
                        <th scope="row">
                          {letter(m.a)}–{letter(m.b)}
                        </th>
                        <td>{Math.abs(m.forceKN).toFixed(2)}</td>
                        <td>
                          {Math.abs(m.forceKN) < 0.001
                            ? fr
                              ? 'Neutre'
                              : 'Neutral'
                            : m.forceKN > 0
                              ? fr
                                ? 'Traction'
                                : 'Tension'
                              : 'Compression'}
                        </td>
                        <td>{(m.utilization * 100).toFixed(0)} %</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
          <details>
            <summary>
              {fr ? 'Bilan technique de cet essai' : 'Technical results for this run'}
            </summary>
            <ul>
              {result.cases.map((c, i) => (
                <li key={c.id}>
                  {caseNames[i]} : {messages[c.diagnostic]?.[fr ? 0 : 1]}
                </li>
              ))}
            </ul>
            <p>
              {fr ? 'Score de pratique' : 'Practice score'} : {result.telemetry.score}/100.{' '}
              {fr
                ? 'Réussite 40 %, économie 30 %, cas limites 20 %, normalisés sans chronomètre. Ces résultats ne changent pas ton classement d’intérêts.'
                : 'Accuracy 40%, economy 30%, edge cases 20%, normalized without a timer. These results do not change your interest ranking.'}
            </p>
          </details>
        </div>
      )}
      <MissionReflection
        locale={profile.locale}
        missionId="GC"
        previous={previous}
        onSave={(reflection) =>
          onComplete({
            missionId: 'GC',
            difficulty: profile.level,
            answers: [],
            helpUsed: help,
            skipped: false,
            reflection,
            truss: design,
          })
        }
      />
      <div className="mission-foot">
        <button className="text-button" onClick={onSkip}>
          {fr ? 'Passer cette mission' : 'Skip this mission'}
        </button>
        <small>
          {fr
            ? 'Treillis idéal en statique, sans simulation de séisme ni validation de construction. Simulation pédagogique, sans valeur de test d’aptitude.'
            : 'Ideal static truss, without earthquake simulation or construction validation. Educational simulation, not an aptitude test.'}
        </small>
      </div>
    </section>
  );
}
