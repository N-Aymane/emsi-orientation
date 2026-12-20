'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import type { MissionAttempt, StudentProfile } from '@/lib/contracts';
import { GameSubmission, level, type Instruction } from '@/lib/games/logicflow';
import { MissionReflection } from './mission-reflection';
import { ProgramList } from './program-list';
import { UnifiedGameEngineProvider, useGameEngine } from './game-engine-context';
const BlocklyEditor = dynamic(() => import('./blockly-editor'), {
  ssr: false,
  loading: () => <p>Loading Blockly…</p>,
});
type Props = {
  profile: StudentProfile;
  previous?: MissionAttempt;
  draft?: GameSubmission;
  onDraft?: (draft: GameSubmission) => void;
  onComplete: (a: MissionAttempt) => void;
  onSkip: () => void;
};
const diagnostics: Record<string, [string, string]> = {
  complete: ['Objectif atteint', 'Goal reached'],
  collision: ['Le rover a rencontré un mur.', 'The rover hit a wall.'],
  'step-limit': [
    'Limite de 400 étapes : vérifie les boucles.',
    '400-step limit: check your loops.',
  ],
  'memory-limit': ['Mémoire dépassée.', 'Memory limit exceeded.'],
  'not-at-goal': [
    'Le rover n’a pas encore atteint l’arrivée.',
    'The rover has not reached the goal yet.',
  ],
  'missing-data': ['Il reste des données à collecter.', 'Some data has not been collected.'],
  unsorted: ['Le registre doit être trié.', 'The registry must be sorted.'],
  'sort-budget': [
    'Trop de comparaisons : essaie un autre tri.',
    'Too many comparisons: try another sort.',
  ],
};
export function SoftwareMission(props: Props) {
  return (
    <UnifiedGameEngineProvider>
      <SoftwareGame {...props} />
    </UnifiedGameEngineProvider>
  );
}
function SoftwareGame({ profile, previous, draft, onDraft, onComplete, onSkip }: Props) {
  const fr = profile.locale === 'fr',
    locale = profile.locale;
  const saved =
    draft?.difficulty === profile.level
      ? draft
      : previous?.game?.difficulty === profile.level
        ? previous.game
        : undefined;
  const [program, setProgram] = useState<Instruction[]>(saved?.program ?? [{ op: 'forward' }]);
  const [seed, setSeed] = useState(saved?.seed ?? 42),
    [editor, setEditor] = useState<'blocks' | 'list'>('blocks'),
    [valid, setValid] = useState(true);
  const [help, setHelp] = useState(previous?.helpUsed ?? false);
  const engine = useGameEngine(),
    map = level(seed),
    frame = engine.result?.frames[engine.frame];
  const submission: GameSubmission = {
    engine: 'logicflow-v1',
    difficulty: profile.level,
    seed,
    program,
  };
  function change(next: Instruction[] | null) {
    // Blockly emits creation and layout events after mounting. An unchanged AST
    // must not cancel a run that the student has already started.
    if (next && valid && JSON.stringify(next) === JSON.stringify(program)) return;
    engine.reset();
    const parsed = GameSubmission.safeParse({ ...submission, program: next });
    setValid(parsed.success);
    if (next) setProgram(next);
    if (parsed.success) onDraft?.(parsed.data);
  }
  return (
    <section className="mission-panel logicflow">
      <span className="eyebrow">
        {fr
          ? 'Informatique et réseaux · Mission interactive'
          : 'Computing and networks · Interactive mission'}
      </span>
      <h2>LogicFlow Debugger</h2>
      <p>
        {fr
          ? 'Programme un rover : relie les blocs pour rejoindre la case verte. Il démarre en bas à gauche, vers la droite.'
          : 'Program a rover: connect blocks to reach the green goal. It starts at the bottom left, facing right.'}
      </p>
      {profile.level === 'prepa' && (
        <p>
          {fr
            ? 'Collecte aussi les données ◆ et trie le registre. Budget : 16 cases mémoire et au plus ⌈N log₂(N)⌉ comparaisons de tri. N est le nombre de valeurs collectées.'
            : 'Also collect ◆ data and sort the registry. Budget: 16 memory slots and at most ⌈N log₂(N)⌉ sorting comparisons. N is the number of collected values.'}
        </p>
      )}
      <details>
        <summary>{fr ? 'Exemple guidé et règles' : 'Guided example and rules'}</summary>
        <p>
          {fr
            ? 'Un bloc Avancer déplace le rover d’une case. Tourner change seulement sa direction. Glisse un bloc sous le précédent pour les relier. Une boucle répète son contenu ; un test choisit une branche. La vue Liste permet tout faire au clavier. Le rover s’arrête après 400 étapes, sans limite de temps pour réfléchir.'
            : 'Move forward travels one square. Turning only changes direction. Drag a block below another to connect them. A loop repeats its contents; a condition selects a branch. List view supports all editing by keyboard. The rover stops after 400 steps, with no time limit for thinking.'}
        </p>
      </details>
      {profile.level === 'prepa' && (
        <details>
          <summary>{fr ? 'Comprendre les deux tris' : 'Understand the two sorts'}</summary>
          <p>
            {fr
              ? 'Le tri à bulles compare les valeurs voisines et les échange. Le tri fusion divise le registre en parties triées puis les rassemble : il fait généralement moins de comparaisons sur les grands registres, mais utilise un espace temporaire supplémentaire. Les cas limites incluent des doublons et un registre vide.'
              : 'Bubble sort compares and swaps adjacent values. Merge sort divides the registry into sorted parts and combines them: it generally uses fewer comparisons on large registries, but needs additional temporary storage. Edge cases include duplicates and an empty registry.'}
          </p>
        </details>
      )}
      <div
        className="logicflow-map"
        role="img"
        aria-label={
          fr
            ? `Labyrinthe 8 sur 8. Départ colonne 2, ligne 7 vers l’est. Couloir vers la colonne ${map.goal.x + 1}, puis vers le nord jusqu’à la ligne ${map.goal.y + 1}.`
            : `8 by 8 maze. Start column 2, row 7 facing east. Corridor to column ${map.goal.x + 1}, then north to row ${map.goal.y + 1}.`
        }
      >
        {map.cells.map((open, i) => {
          const x = i % 8,
            y = Math.floor(i / 8),
            rover = (frame?.x ?? 1) === x && (frame?.y ?? 6) === y;
          return (
            <span
              key={i}
              className={`logicflow-cell ${open ? 'open' : ''} ${x === map.goal.x && y === map.goal.y ? 'goal' : ''}`}
              aria-hidden="true"
            >
              {rover
                ? ['→', '↓', '←', '↑'][frame?.direction ?? 0]
                : x === map.goal.x && y === map.goal.y
                  ? '◎'
                  : profile.level === 'prepa' && map.samples.some((s) => s.x === x && s.y === y)
                    ? '◆'
                    : ''}
            </span>
          );
        })}
      </div>
      <p className="logicflow-caption">
        {fr
          ? '◎ arrivée · ◆ données · 400 étapes · 64 blocs maximum'
          : '◎ goal · ◆ data · 400 steps · maximum 64 blocks'}
      </p>
      {frame && (
        <p className="logicflow-caption">
          {fr ? 'Rover : colonne' : 'Rover: column'} {frame.x + 1}, {fr ? 'ligne' : 'row'}{' '}
          {frame.y + 1},{' '}
          {fr
            ? ['est', 'sud', 'ouest', 'nord'][frame.direction]
            : ['east', 'south', 'west', 'north'][frame.direction]}
          .
        </p>
      )}
      <div className="mission-actions" aria-label={fr ? 'Mode d’édition' : 'Editor mode'}>
        <button
          className="button quiet"
          aria-pressed={editor === 'blocks'}
          onClick={() => setEditor('blocks')}
        >
          {fr ? 'Blocs visuels' : 'Visual blocks'}
        </button>
        <button
          className="button quiet"
          disabled={!valid}
          aria-pressed={editor === 'list'}
          onClick={() => setEditor('list')}
        >
          {fr ? 'Liste accessible' : 'Accessible list'}
        </button>
      </div>
      {editor === 'blocks' ? (
        <BlocklyEditor key={locale + seed} program={program} locale={locale} onChange={change} />
      ) : (
        <ProgramList program={program} locale={locale} onChange={change} />
      )}
      {!valid && (
        <p role="alert">
          {fr
            ? 'Relie tous les blocs en une seule chaîne. Maximum : 64 blocs, 6 niveaux imbriqués.'
            : 'Connect all blocks in a single chain. Maximum: 64 blocks, 6 nested levels.'}
        </p>
      )}
      <div className="mission-actions">
        <button
          className="button primary"
          disabled={engine.busy || !valid}
          onClick={() => engine.run(submission)}
        >
          {engine.busy ? (fr ? 'Vérification…' : 'Checking…') : fr ? 'Tester' : 'Test'}
        </button>
        <button className="button quiet" aria-expanded={help} onClick={() => setHelp(!help)}>
          {fr ? 'Un indice' : 'Hint'}
        </button>
        <button
          className="button quiet"
          disabled={!valid}
          onClick={() => {
            const nextSeed = (seed + 1) % 1000000;
            engine.reset();
            setSeed(nextSeed);
            onDraft?.({ ...submission, seed: nextSeed });
          }}
        >
          {fr ? 'Autre parcours' : 'New layout'}
        </button>
        <button
          className="button quiet"
          onClick={() => {
            change([{ op: 'forward' }]);
            setEditor('list');
          }}
        >
          {fr ? 'Recommencer le défi' : 'Reset challenge'}
        </button>
      </div>
      {help && (
        <p className="hint">
          {fr
            ? 'Compare une suite de déplacements à une boucle « Tant que la voie est libre ». Au virage, change de direction. En préparatoire, vérifie la présence d’une donnée avant chaque déplacement, puis compare les deux tris.'
            : 'Compare repeated moves with a “While path is clear” loop. Turn at the corner. In preparatory mode, check for data before each move, then compare both sorts.'}
        </p>
      )}
      {engine.failed && (
        <p className="error" role="alert">
          {fr
            ? 'Évaluation indisponible. Ton programme est conservé ; réessaie.'
            : 'Evaluation unavailable. Your program is preserved; try again.'}
        </p>
      )}
      {engine.result && (
        <div className="feedback" role="status">
          <strong>
            {diagnostics[engine.result.diagnostic]?.[fr ? 0 : 1] ?? engine.result.diagnostic}
          </strong>
          <p>
            {fr ? 'Cas réussis' : 'Cases passed'} :{' '}
            {engine.result.cases.filter((c) => c.success).length}/4 · {engine.result.ticks}{' '}
            {fr ? 'étapes' : 'steps'} · {engine.result.comparisons}{' '}
            {fr ? 'comparaisons' : 'comparisons'} · {engine.result.peakMemory}/16{' '}
            {fr ? 'mémoire' : 'memory'}
          </p>
          <label>
            {fr ? 'Revoir l’exécution, étape' : 'Replay execution, step'} {frame?.tick}
            <input
              type="range"
              min="0"
              max={engine.result.frames.length - 1}
              value={engine.frame}
              onChange={(e) => engine.setFrame(Number(e.target.value))}
            />
          </label>
          <p>
            {fr ? 'Registre' : 'Registry'} : [{frame?.registry.join(', ')}]
          </p>
          <details>
            <summary>
              {fr ? 'Résultats techniques de cet essai' : 'Technical results for this run'}
            </summary>
            <p>
              {fr ? 'Réussite / économie / cas limites' : 'Accuracy / economy / edge cases'} :{' '}
              {engine.result.telemetry.accuracy} / {engine.result.telemetry.economy} /{' '}
              {engine.result.telemetry.resilience}. {fr ? 'Score de pratique' : 'Practice score'} :{' '}
              {engine.result.telemetry.score}/100.
            </p>
            <p>
              {fr
                ? 'Pondérations 40/30/20, normalisées sans chronomètre. Ces résultats ne classent pas tes intérêts et ne mesurent pas ton aptitude. Le budget fini de comparaisons n’est pas une preuve de complexité asymptotique.'
                : 'Weights 40/30/20, normalized without a timer. These results do not rank your interests or measure aptitude. A finite comparison budget is not a proof of asymptotic complexity.'}
            </p>
            <ul>
              {engine.result.cases.map((c) => (
                <li key={c.variant}>
                  {fr ? 'Cas' : 'Case'} {c.variant + 1}: {diagnostics[c.diagnostic]?.[fr ? 0 : 1]}
                </li>
              ))}
            </ul>
            <button
              className="button quiet"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob([JSON.stringify({ submission, result: engine.result }, null, 2)], {
                    type: 'application/json',
                  }),
                );
                const a = document.createElement('a');
                a.href = url;
                a.download = 'logicflow-run.json';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              {fr ? 'Exporter cet essai (JSON)' : 'Export run (JSON)'}
            </button>
          </details>
        </div>
      )}
      <MissionReflection
        locale={locale}
        missionId="IIR"
        previous={previous}
        disabled={!valid}
        onSave={(reflection) =>
          onComplete({
            missionId: 'IIR',
            difficulty: profile.level,
            answers: [],
            helpUsed: help,
            skipped: false,
            reflection,
            game: submission,
          })
        }
      />
      <div className="mission-foot">
        <button className="text-button" onClick={onSkip}>
          {fr ? 'Passer cette mission' : 'Skip this mission'}
        </button>
        <small>
          {fr
            ? 'Simulation pédagogique, sans valeur de test d’aptitude'
            : 'Educational simulation, not an aptitude test'}
        </small>
      </div>
    </section>
  );
}
