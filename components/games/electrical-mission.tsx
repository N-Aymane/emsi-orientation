'use client';
import { useState } from 'react';
import { Lightning, WaveSine } from '@phosphor-icons/react';
import type { MissionAttempt, StudentProfile } from '@/lib/contracts';
import {
  CircuitSubmission,
  starterCircuit,
  circuitCost,
  type CircuitResult,
  type CircuitComponent,
} from '@/lib/games/circuit';
import { useSimulation } from './game-engine-context';
import { MissionReflection } from './mission-reflection';
type Props = {
  profile: StudentProfile;
  previous?: MissionAttempt;
  circuitDraft?: CircuitSubmission;
  onCircuitDraft?: (draft: CircuitSubmission) => void;
  onComplete: (a: MissionAttempt) => void;
  onSkip: () => void;
};
const nodeNames = {
  fr: ['Source', 'Masse', 'Sortie', 'Auxiliaire'],
  en: ['Supply', 'Ground', 'Output', 'Auxiliary'],
};
const positions = [
  { x: 50, y: 50 },
  { x: 310, y: 210 },
  { x: 310, y: 50 },
  { x: 50, y: 210 },
];
const diagnostics: Record<string, [string, string]> = {
  complete: ['Cas réussi.', 'Case passed.'],
  short: [
    'Court-circuit direct entre la source et la masse.',
    'Direct short circuit between supply and ground.',
  ],
  floating: [
    'Un nœud n’a pas de référence continue : vérifie ses liaisons résistives.',
    'A node has no DC reference: check its resistive connections.',
  ],
  current: ['Le courant continu dépasse 50 mA.', 'Steady DC current exceeds 50 mA.'],
  thermal: ['Une résistance dissipe plus de 0,25 W.', 'A resistor dissipates more than 0.25 W.'],
  voltage: [
    'La tension de sortie doit rester entre 5 et 7 V.',
    'Output voltage must remain between 5 and 7 V.',
  ],
  filter: [
    'Le signal à 10 Hz n’est pas assez atténué.',
    'The 10 Hz signal is not attenuated enough.',
  ],
  settling: [
    'La sortie met trop longtemps à se stabiliser.',
    'The output takes too long to settle.',
  ],
  budget: ['Le circuit dépasse le budget.', 'The circuit exceeds the budget.'],
};
function valueLabel(part: CircuitComponent, fr: boolean) {
  return part.kind === 'wire'
    ? fr
      ? 'Fil'
      : 'Wire'
    : part.kind === 'capacitor'
      ? `${part.value} µF`
      : part.value >= 1000
        ? `${part.value / 1000} kΩ`
        : `${part.value} Ω`;
}
export function ElectricalMission({
  profile,
  previous,
  circuitDraft,
  onCircuitDraft,
  onComplete,
  onSkip,
}: Props) {
  const fr = profile.locale === 'fr',
    locale = profile.locale,
    labels = nodeNames[locale];
  const saved =
    circuitDraft?.difficulty === profile.level
      ? circuitDraft
      : previous?.circuit?.difficulty === profile.level
        ? previous.circuit
        : starterCircuit(profile.level);
  const [design, setDesign] = useState(saved),
    [selected, setSelected] = useState<number | null>(null);
  const [kind, setKind] = useState<'resistor' | 'capacitor' | 'wire'>('resistor'),
    [value, setValue] = useState(1000),
    [from, setFrom] = useState(2),
    [to, setTo] = useState(1);
  const [help, setHelp] = useState(previous?.helpUsed ?? false),
    [error, setError] = useState(''),
    [sample, setSample] = useState(-1);
  const engine = useSimulation<CircuitSubmission, CircuitResult>('/api/games/circuit');
  const result = engine.result,
    current = result?.cases[engine.frame],
    budget = profile.level === 'bac' ? 12 : 14;
  const sampleIndex = result?.trace.length
    ? Math.min(sample < 0 ? result.trace.length - 1 : sample, result.trace.length - 1)
    : 0;
  const reading = result?.trace[sampleIndex];
  function update(next: unknown) {
    const parsed = CircuitSubmission.safeParse(next);
    if (!parsed.success) return false;
    engine.reset();
    setSample(-1);
    setDesign(parsed.data);
    onCircuitDraft?.(parsed.data);
    setError('');
    return true;
  }
  function add(a: number, b: number) {
    if (a === b || design.components.length >= 12) {
      setError(
        fr
          ? 'Choisis deux nœuds distincts et au plus 12 composants.'
          : 'Choose two different nodes and at most 12 components.',
      );
      return;
    }
    const part = kind === 'wire' ? { kind, a, b } : { kind, a, b, value };
    if (update({ ...design, components: [...design.components, part] })) setSelected(null);
  }
  const caseNames = fr
    ? [
        'Nominal : 12 V · charge 10 kΩ',
        'Source faible : 10,8 V · charge 10 kΩ',
        'Source haute : 13,2 V · charge 20 kΩ',
        'Charge plus forte : 12 V · 4,7 kΩ',
      ]
    : [
        'Nominal: 12 V · 10 kΩ load',
        'Low supply: 10.8 V · 10 kΩ load',
        'High supply: 13.2 V · 20 kΩ load',
        'Heavier load: 12 V · 4.7 kΩ',
      ];
  const kindNames = fr
    ? { resistor: 'Résistance', capacitor: 'Condensateur', wire: 'Fil idéal' }
    : { resistor: 'Resistor', capacitor: 'Capacitor', wire: 'Ideal wire' };
  return (
    <section className="mission-panel circuit-mission" aria-labelledby="circuit-title">
      <span className="eyebrow">
        {fr ? 'Génie électrique · CurrentCraft' : 'Electrical engineering · CurrentCraft'}
      </span>
      <h2 id="circuit-title">{fr ? 'Équilibrer l’énergie' : 'Balance the energy'}</h2>
      <p>
        {fr
          ? 'Construis un circuit qui alimente une charge entre 5 et 7 V à partir d’une source de 12 V. Relie les bornes, compare les résistances et observe ce qui change quand la source ou la charge varie.'
          : 'Build a circuit that supplies a load with 5–7 V from a 12 V source. Connect terminals, compare resistors and observe what changes when supply or load varies.'}
      </p>
      <div className="circuit-brief">
        <span>
          {fr ? 'Sortie visée' : 'Output target'}
          <strong>5–7 V</strong>
        </span>
        <span>
          {fr ? 'Courant continu' : 'Steady DC current'}
          <strong>≤ 50 mA</strong>
        </span>
        <span>
          {fr ? 'Budget fictif' : 'Fictional budget'}
          <strong>
            {circuitCost(design)}/{budget}
          </strong>
        </span>
      </div>
      {profile.level === 'prepa' && (
        <p className="circuit-caption">
          {fr
            ? 'Défi préparatoire : gain relatif à 10 Hz ≤ 0,40 et stabilisation à ±5 % en 0,40 s maximum.'
            : 'Preparatory challenge: relative gain at 10 Hz ≤0.40 and settling within ±5% in at most 0.40 s.'}
        </p>
      )}
      <details>
        <summary>{fr ? 'Exemple guidé et règles' : 'Guided example and rules'}</summary>
        <p>
          {fr
            ? 'Le montage commence avec une résistance entre Source et Sortie. La charge est déjà branchée entre Sortie et Masse. Ajoute une résistance entre Sortie et Masse pour créer un diviseur de tension. Deux résistances égales ne donnent pas exactement la moitié de la tension : la charge consomme aussi du courant.'
            : 'The circuit starts with a resistor between Supply and Output. The load is already connected between Output and Ground. Add a resistor between Output and Ground to create a voltage divider. Equal resistors do not give exactly half the supply voltage because the load also draws current.'}
        </p>
        <p>
          {fr
            ? 'Choisis le composant et sa valeur avant de cliquer deux bornes, ou utilise les listes. Résistance : 2 crédits ; fil : 1 ; condensateur : 2 à 12 selon sa capacité. Chaque résistance est limitée à 0,25 W. Les fils sont idéaux et les connexions ne se font qu’aux bornes.'
            : 'Choose the component and its value before selecting two terminals, or use the lists. Resistors cost 2 credits, wires 1, capacitors 2–12 depending on capacity. Each resistor is limited to 0.25 W. Wires are ideal and connections occur only at terminals.'}
        </p>
        <p>
          {fr
            ? 'Un condensateur est ouvert en régime continu. Entre Sortie et Masse, il peut réduire les variations rapides, mais une capacité trop grande ralentit le démarrage. Le gain relatif compare l’amplitude à 10 Hz à celle d’une variation très lente. Ce modèle est un circuit, pas un outil de répartition de puissance d’un réseau réel.'
            : 'A capacitor is open at DC steady state. Between Output and Ground it can reduce rapid variations, but too much capacitance slows startup. Relative gain compares amplitude at 10 Hz with that of a very slow variation. This is a circuit model, not a real power-grid dispatch tool.'}
        </p>
      </details>
      <div className="circuit-board">
        <svg
          viewBox="0 0 360 260"
          role="img"
          aria-label={
            fr
              ? 'Circuit à quatre bornes : Source et Sortie en haut, Auxiliaire et Masse en bas. La charge est intégrée entre Sortie et Masse.'
              : 'Four-terminal circuit: Supply and Output above, Auxiliary and Ground below. A load is built in between Output and Ground.'
          }
        >
          <path d="M310 50 L340 50 L340 210 L310 210" className="circuit-load-line" />
          <text
            x="335"
            y="132"
            className="circuit-load-label"
            textAnchor="middle"
            transform="rotate(-90 335 132)"
          >
            {current ? `${current.loadOhms / 1000} kΩ` : '10 kΩ'} · {fr ? 'charge' : 'load'}
          </text>
          {design.components.map((p, i) => {
            const a = positions[p.a],
              b = positions[p.b],
              pair = (v: CircuitComponent) =>
                Math.min(v.a, v.b) === Math.min(p.a, p.b) &&
                Math.max(v.a, v.b) === Math.max(p.a, p.b);
            const siblings = design.components.filter(pair),
              ordinal = design.components.slice(0, i).filter(pair).length;
            const offset = (ordinal - (siblings.length - 1) / 2) * 24;
            const length = Math.hypot(b.x - a.x, b.y - a.y),
              nx = -(b.y - a.y) / length,
              ny = (b.x - a.x) / length;
            const mx = (a.x + b.x) / 2 + nx * offset,
              my = (a.y + b.y) / 2 + ny * offset;
            return (
              <g key={i}>
                <path
                  d={`M${a.x} ${a.y} L${a.x + nx * offset} ${a.y + ny * offset} L${b.x + nx * offset} ${b.y + ny * offset} L${b.x} ${b.y}`}
                  className={`circuit-link ${p.kind}`}
                />
                <rect
                  x={mx - 32}
                  y={my - 12}
                  width="64"
                  height="24"
                  rx="4"
                  className="circuit-part-label"
                />
                <text x={mx} y={my + 4} textAnchor="middle" className="circuit-part-text">
                  {valueLabel(p, fr)}
                </text>
              </g>
            );
          })}
          <text x="50" y="24" textAnchor="middle" className="circuit-node-caption">
            {current?.sourceV ?? 12} V
          </text>
          <text x="310" y="24" textAnchor="middle" className="circuit-node-caption">
            OUT
          </text>
          <text x="50" y="245" textAnchor="middle" className="circuit-node-caption">
            AUX
          </text>
          <text x="310" y="245" textAnchor="middle" className="circuit-node-caption">
            GND
          </text>
        </svg>
        {positions.map((p, i) => (
          <button
            key={i}
            className="circuit-node"
            style={{ left: `${(p.x / 360) * 100}%`, top: `${(p.y / 260) * 100}%` }}
            aria-label={`${fr ? 'Borne' : 'Terminal'} ${labels[i]}`}
            aria-pressed={selected === i}
            onClick={() =>
              selected === null
                ? setSelected(i)
                : selected === i
                  ? setSelected(null)
                  : add(selected, i)
            }
          >
            {i === 0 ? (
              <Lightning size={16} aria-hidden="true" />
            ) : i === 2 ? (
              'V'
            ) : i === 1 ? (
              '0'
            ) : (
              'A'
            )}
          </button>
        ))}
      </div>
      <p className="circuit-caption">
        {selected === null
          ? fr
            ? 'Sélectionne deux bornes pour ajouter le composant choisi. Les listes offrent la même action au clavier.'
            : 'Select two terminals to add the chosen component. The lists provide the same action by keyboard.'
          : `${labels[selected]} — ${fr ? 'choisis l’autre borne.' : 'choose the other terminal.'}`}
      </p>
      <fieldset className="circuit-builder">
        <legend>{fr ? 'Ajouter un composant' : 'Add a component'}</legend>
        <div className="circuit-form-grid">
          <label>
            {fr ? 'Composant' : 'Component'}
            <select
              value={kind}
              onChange={(e) => {
                const next = e.target.value as typeof kind;
                setKind(next);
                setValue(next === 'capacitor' ? 100 : 1000);
              }}
            >
              {Object.entries(kindNames).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {kind !== 'wire' && (
            <label>
              {fr ? 'Valeur' : 'Value'}
              <select value={value} onChange={(e) => setValue(Number(e.target.value))}>
                {(kind === 'resistor'
                  ? [100, 220, 470, 1000, 2200, 4700, 10000]
                  : [1, 10, 100, 470, 1000]
                ).map((n) => (
                  <option key={n} value={n}>
                    {n} {kind === 'resistor' ? 'Ω' : 'µF'}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {fr ? 'Première borne' : 'First terminal'}
            <select value={from} onChange={(e) => setFrom(Number(e.target.value))}>
              {labels.map((label, i) => (
                <option key={i} value={i}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            {fr ? 'Deuxième borne' : 'Second terminal'}
            <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
              {labels.map((label, i) => (
                <option key={i} value={i}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button quiet"
            onClick={() => add(from, to)}
            disabled={design.components.length >= 12}
          >
            {fr ? 'Connecter le composant' : 'Connect component'}
          </button>
        </div>
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <details className="circuit-parts">
        <summary>
          {fr ? 'Modifier les composants' : 'Edit components'} ({design.components.length}/12)
        </summary>
        {design.components.map((p, i) => (
          <div className="circuit-part-row" key={i}>
            <div>
              <strong>
                {i + 1}. {kindNames[p.kind]}
              </strong>
              <p>
                {labels[p.a]} → {labels[p.b]}
              </p>
              {p.kind !== 'wire' && (
                <label>
                  {fr ? 'Valeur du composant' : 'Component value'} {i + 1}
                  <select
                    value={p.value}
                    onChange={(e) =>
                      update({
                        ...design,
                        components: design.components.map((part, index) =>
                          index === i ? { ...part, value: Number(e.target.value) } : part,
                        ),
                      })
                    }
                  >
                    {(p.kind === 'resistor'
                      ? [100, 220, 470, 1000, 2200, 4700, 10000]
                      : [1, 10, 100, 470, 1000]
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n} {p.kind === 'resistor' ? 'Ω' : 'µF'}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <button
              className="button quiet"
              aria-label={`${fr ? 'Supprimer le composant' : 'Delete component'} ${i + 1}`}
              onClick={() =>
                update({
                  ...design,
                  components: design.components.filter((_, index) => index !== i),
                })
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
            update(starterCircuit(profile.level));
            setSelected(null);
          }}
        >
          {fr ? 'Recommencer le défi' : 'Reset challenge'}
        </button>
      </div>
      {help && (
        <p className="hint">
          {fr
            ? 'Essaie deux résistances de 1 kΩ : Source–Sortie, puis Sortie–Masse. Compare avec des valeurs plus petites ou plus grandes. En préparatoire, ajoute un condensateur entre Sortie et Masse ; compare 10, 100 et 470 µF.'
            : 'Try two 1 kΩ resistors: Supply–Output, then Output–Ground. Compare smaller and larger values. In preparatory mode, add a capacitor between Output and Ground; compare 10, 100 and 470 µF.'}
        </p>
      )}
      {engine.failed && (
        <p className="error" role="alert">
          {fr
            ? 'Évaluation indisponible. Ton circuit est conservé ; réessaie.'
            : 'Evaluation unavailable. Your circuit is preserved; try again.'}
        </p>
      )}
      {result && (
        <div className="feedback" role="status">
          <strong>
            {result.success
              ? fr
                ? 'Les quatre cas sont réussis.'
                : 'All four cases passed.'
              : diagnostics[result.diagnostic]?.[fr ? 0 : 1]}
          </strong>
          <p>
            {result.cases.filter((c) => c.success).length}/4 {fr ? 'cas réussis' : 'cases passed'} ·{' '}
            {fr ? 'Coût' : 'Cost'} {result.cost}/{result.budget}.
          </p>
          <label className="circuit-case">
            {fr ? 'Cas à sonder' : 'Case to probe'}
            <select value={engine.frame} onChange={(e) => engine.setFrame(Number(e.target.value))}>
              {caseNames.map((name, i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {current?.outputV !== null && current && (
            <div className="circuit-measures">
              <span>
                {fr ? 'Tension de sortie' : 'Output voltage'}
                <strong>{current.outputV.toFixed(2)} V</strong>
              </span>
              <span>
                {fr ? 'Courant continu source' : 'Supply steady DC current'}
                <strong>{((current.sourceCurrentA ?? 0) * 1000).toFixed(2)} mA</strong>
              </span>
              <span>
                {fr ? 'Puissance résistive maximale' : 'Maximum resistor power'}
                <strong>{(current.maxResistorW ?? 0).toFixed(3)} W</strong>
              </span>
              <span>
                {fr ? 'Gain relatif à 10 Hz' : 'Relative gain at 10 Hz'}
                <strong>{current.rippleRatio?.toFixed(3) ?? '—'}</strong>
              </span>
              <span>
                {fr ? 'Stabilisation ±5 %' : 'Settling within ±5%'}
                <strong>
                  {current.settlingS === null ? '> 1.5 s' : `${current.settlingS.toFixed(3)} s`}
                </strong>
              </span>
              <span>
                {fr ? 'Puissance fournie en continu' : 'Steady supplied power'}
                <strong>{current.inputPowerW?.toFixed(3)} W</strong>
              </span>
            </div>
          )}
          {result.trace.length > 0 && (
            <details className="circuit-transient">
              <summary>
                <WaveSine size={18} aria-hidden="true" />{' '}
                {fr ? 'Observer le démarrage nominal' : 'Observe nominal startup'}
              </summary>
              <svg
                viewBox="0 0 360 200"
                role="img"
                aria-label={
                  fr
                    ? 'Courbe de tension nominale pendant les 1,5 premières secondes. La lecture numérique est disponible sous la courbe.'
                    : 'Nominal voltage during the first 1.5 seconds. Numeric readings are available below the plot.'
                }
              >
                <path d="M36 18 V168 H335" className="circuit-axis" />
                <path
                  d={result.trace
                    .map(
                      (p, i) =>
                        `${i === 0 ? 'M' : 'L'}${36 + (p.timeS / 1.5) * 294} ${168 - (p.outputV / 15) * 145}`,
                    )
                    .join(' ')}
                  className="circuit-response"
                />
                <text x="3" y="23" className="circuit-node-caption">
                  15 V
                </text>
                <text x="6" y="171" className="circuit-node-caption">
                  0 V
                </text>
                <text x="36" y="192" className="circuit-node-caption">
                  0 s
                </text>
                <text x="294" y="192" className="circuit-node-caption">
                  1.5 s
                </text>
              </svg>
              <label>
                {fr ? 'Lire la courbe' : 'Read the curve'}
                <input
                  type="range"
                  min="0"
                  max={result.trace.length - 1}
                  value={sampleIndex}
                  onChange={(e) => setSample(Number(e.target.value))}
                />
              </label>
              <p>
                {reading?.timeS.toFixed(2)} s · {reading?.outputV.toFixed(2)} V
              </p>
              <p>
                {fr
                  ? 'Source idéale de 0 à 12 V, condensateurs initialement déchargés. Cette courbe décrit uniquement le cas nominal.'
                  : 'Ideal 0-to-12 V supply step, initially discharged capacitors. This plot describes only the nominal case.'}
              </p>
            </details>
          )}
          <details>
            <summary>
              {fr
                ? 'Mesures et résultats des quatre cas'
                : 'Measurements and results for all four cases'}
            </summary>
            <ul>
              {result.cases.map((c, i) => (
                <li key={i}>
                  <strong>{caseNames[i]}</strong> — {diagnostics[c.diagnostic]?.[fr ? 0 : 1]}{' '}
                  {c.outputV !== null &&
                    `${c.outputV.toFixed(2)} V · ${((c.sourceCurrentA ?? 0) * 1000).toFixed(2)} mA`}
                </li>
              ))}
            </ul>
            {current && current.parts.length > 0 && (
              <div className="circuit-table-scroll">
                <table>
                  <caption>
                    {fr ? 'Résistances du cas sondé' : 'Resistors in the probed case'}
                  </caption>
                  <thead>
                    <tr>
                      <th>{fr ? 'Composant' : 'Component'}</th>
                      <th>{fr ? 'Courant' : 'Current'}</th>
                      <th>{fr ? 'Puissance' : 'Power'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.parts.map((p) => (
                      <tr key={p.index}>
                        <th scope="row">{p.index + 1}</th>
                        <td>{(p.currentA * 1000).toFixed(2)} mA</td>
                        <td>{p.powerW.toFixed(3)} W</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
          <details>
            <summary>
              {fr ? 'Score de pratique' : 'Practice score'} : {result.telemetry.score}/100
            </summary>
            <p>
              {fr
                ? 'Réussite 40 %, économie 30 %, cas limites 20 %, normalisés sans chronomètre. Ce résultat ne change pas ton classement d’intérêts.'
                : 'Accuracy 40%, economy 30%, edge cases 20%, normalized without a timer. This result does not change your interest ranking.'}
            </p>
          </details>
        </div>
      )}
      <MissionReflection
        locale={locale}
        missionId="GESI"
        previous={previous}
        onSave={(reflection) =>
          onComplete({
            missionId: 'GESI',
            difficulty: profile.level,
            answers: [],
            skipped: false,
            helpUsed: help,
            reflection,
            circuit: design,
          })
        }
      />
      <div className="mission-foot">
        <button className="text-button" onClick={onSkip}>
          {fr ? 'Passer cette mission' : 'Skip this mission'}
        </button>
        <small>
          {fr
            ? 'Circuit RC idéal, sans validation de câblage réel, simulation de protection transitoire ni test d’aptitude.'
            : 'Ideal RC circuit, not real wiring validation, transient protection simulation or an aptitude test.'}
        </small>
      </div>
    </section>
  );
}
