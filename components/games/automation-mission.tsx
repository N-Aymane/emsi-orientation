'use client';
import { useState } from 'react';
import { Package, ShieldCheck, ArrowBendUpLeft, ArrowBendUpRight } from '@phosphor-icons/react';
import type { MissionAttempt, StudentProfile } from '@/lib/contracts';
import {
  AutomationSubmission,
  starterAutomation,
  automationRules,
  type AutomationResult,
} from '@/lib/games/automation';
import { useSimulation } from './game-engine-context';
import { MissionReflection } from './mission-reflection';
type Props = {
  profile: StudentProfile;
  previous?: MissionAttempt;
  automationDraft?: AutomationSubmission;
  onAutomationDraft?: (draft: AutomationSubmission) => void;
  onComplete: (a: MissionAttempt) => void;
  onSkip: () => void;
};
const messages: Record<string, [string, string]> = {
  complete: ['Cas réussi.', 'Case passed.'],
  emergency: [
    'Des mouvements sont encore commandés pendant l’arrêt d’urgence.',
    'Motion is still commanded during the emergency stop.',
  ],
  restart: [
    'La cellule redémarre sans commande de départ distincte.',
    'The cell restarts without a separate start command.',
  ],
  recovery: [
    'La position n’est pas confirmée après le cycle interrompu.',
    'Position is not confirmed after the interrupted cycle.',
  ],
  interlock: [
    'Les deux poussoirs sont commandés simultanément.',
    'Both pushers are commanded simultaneously.',
  ],
  collision: [
    'Des colis entrent alors que la cellule est occupée.',
    'Items enter while the cell is occupied.',
  ],
  stroke: [
    'La poussée est trop courte pour terminer le tri.',
    'The push is too short to complete sorting.',
  ],
  deadlock: [
    'La cellule reste bloquée et ne termine pas le lot.',
    'The cell remains blocked and does not finish the batch.',
  ],
  routing: ['Certains colis arrivent dans le mauvais bac.', 'Some items reach the wrong bin.'],
};
const stateNames: Record<string, [string, string]> = {
  idle: ['Attente', 'Idle'],
  qualifying: ['Validation des capteurs', 'Validating sensors'],
  pushing: ['Poussée', 'Pushing'],
  retracting: ['Retour du poussoir', 'Retracting'],
  homing: ['Recherche de référence', 'Homing'],
  stopped: ['Arrêt verrouillé', 'Stop latched'],
  ready: ['Acquitté, attente départ', 'Reset, awaiting start'],
};
const eventNames: Record<string, [string, string]> = {
  emergency_pressed: ['Arrêt d’urgence demandé', 'Emergency stop requested'],
  emergency_released: ['Arrêt relâché', 'Emergency stop released'],
  outputs_stopped: ['Sorties coupées et arrêt mémorisé', 'Outputs off and stop latched'],
  reset_ignored: ['Acquittement ignoré pendant l’arrêt', 'Reset ignored while stop is active'],
  reset_accepted: ['Acquittement accepté, sans départ', 'Reset accepted, without starting'],
  start_accepted: ['Commande de départ acceptée', 'Start command accepted'],
  unexpected_restart: ['Redémarrage sans départ', 'Restart without start command'],
  homing: ['Retour à la référence', 'Returning to home reference'],
  position_unconfirmed: ['Reprise sans position confirmée', 'Resuming without confirmed position'],
  parcel_admitted: ['Colis admis', 'Item admitted'],
  sensor_conflict: ['Capteurs contradictoires', 'Conflicting sensors'],
  interlock_blocked: ['Commandes opposées bloquées', 'Opposed commands blocked'],
  opposed_commands: ['Deux poussoirs commandés', 'Both pushers commanded'],
  push_started: ['Début de poussée', 'Push started'],
  infeed_collision: ['Collision à l’entrée', 'Infeed collision'],
  motion_during_stop: ['Mouvement commandé pendant l’arrêt', 'Motion commanded during stop'],
  stroke_incomplete: ['Poussée incomplète', 'Incomplete stroke'],
  wrong_bin: ['Mauvais bac', 'Wrong bin'],
};
export function AutomationMission({
  profile,
  previous,
  automationDraft,
  onAutomationDraft,
  onComplete,
  onSkip,
}: Props) {
  const fr = profile.locale === 'fr',
    language = fr ? 0 : 1;
  const saved =
    automationDraft?.difficulty === profile.level
      ? automationDraft
      : previous?.automation?.difficulty === profile.level
        ? previous.automation
        : starterAutomation(profile.level);
  const [design, setDesign] = useState(saved),
    [help, setHelp] = useState(previous?.helpUsed ?? false),
    [cursor, setCursor] = useState(-1);
  const engine = useSimulation<AutomationSubmission, AutomationResult>('/api/games/automation');
  const rules = automationRules(profile.level),
    result = engine.result,
    current = result?.cases[engine.frame];
  const index = current
    ? Math.min(cursor < 0 ? current.frames.length - 1 : cursor, current.frames.length - 1)
    : 0;
  const frame = current?.frames[index];
  function update(next: AutomationSubmission) {
    const parsed = AutomationSubmission.safeParse(next);
    if (!parsed.success) return;
    engine.reset();
    setCursor(-1);
    setDesign(parsed.data);
    onAutomationDraft?.(parsed.data);
  }
  const caseNames = fr
    ? [
        'Cadence nominale',
        'Colis rapprochés et capteur instable',
        'Arrêt pendant une poussée et reprise',
        'Signaux contradictoires et poussoir ralenti',
      ]
    : [
        'Nominal flow',
        'Closely spaced items and noisy sensor',
        'Stop during a push and recovery',
        'Conflicting signals and slower actuator',
      ];
  const routes = fr
    ? { left: 'Envoyer à gauche', right: 'Envoyer à droite', hold: 'Ne rien commander' }
    : { left: 'Send left', right: 'Send right', hold: 'Do not command motion' };
  const bit = (value: boolean | null | undefined) =>
    value === null || value === undefined ? '—' : value ? '1' : '0';
  return (
    <section className="mission-panel automation-mission" aria-labelledby="automation-title">
      <span className="eyebrow">
        {fr
          ? 'Automatisme industriel · LadderLogic Grid'
          : 'Industrial automation · LadderLogic Grid'}
      </span>
      <h2 id="automation-title">
        {fr ? 'Donner la bonne consigne' : 'Give the right instruction'}
      </h2>
      <p>
        {fr
          ? 'Configure une cellule de tri : les colis métalliques vont à gauche, les autres à droite. Fais dialoguer capteurs, temporisations et poussoirs pour terminer le lot sans collision.'
          : 'Configure a sorting cell: metal items go left, other items go right. Coordinate sensors, timers and pushers to finish the batch without collisions.'}
      </p>
      <div className="automation-brief">
        <span>
          {fr ? 'Lot' : 'Batch'}
          <strong>
            {rules.batch} {fr ? 'colis' : 'items'}
          </strong>
        </span>
        <span>
          {fr ? 'Cycle simulé' : 'Simulated scan'}
          <strong>100 ms</strong>
        </span>
        <span>
          {fr ? 'Objectif' : 'Target'}
          <strong>100 % {fr ? 'bien triés' : 'correct'}</strong>
        </span>
      </div>
      <details>
        <summary>{fr ? 'Exemple guidé et règles' : 'Guided example and rules'}</summary>
        <p>
          {fr
            ? 'Le capteur de présence doit rester actif plusieurs cycles avant la décision. Une seule poussée est ensuite déclenchée pour ce colis. L’entrée doit attendre la fin de la poussée et du retour, sinon deux colis occupent la même zone.'
            : 'The presence sensor must remain active for several scans before a decision. One push then starts for that item. Infeed must wait for both the push and retraction, otherwise two items occupy the same zone.'}
        </p>
        <p>
          {fr
            ? `La poussée nominale demande ${rules.requiredPulse * 100} ms et le cas ralenti ${rules.robustPulse * 100} ms. Le retour prend 200 ms. Les rebonds synthétiques demandent ici ${rules.recommendedDebounce * 100} ms de validation. Ces durées sont des règles de jeu, pas des réglages conseillés pour une machine réelle.`
            : `A nominal push needs ${rules.requiredPulse * 100} ms and the slow case ${rules.robustPulse * 100} ms. Retraction takes 200 ms. Synthetic bounce in this game requires ${rules.recommendedDebounce * 100} ms of validation. These are game rules, not recommended settings for real machinery.`}
        </p>
        <p>
          {fr
            ? 'Dans le test d’arrêt, une demande d’acquittement arrive d’abord pendant l’arrêt : elle doit être ignorée. Après relâchement, un acquittement valide est suivi plus tard d’un départ distinct. Un cycle interrompu demande aussi un retour de référence. Le simulateur injecte ces commandes ; tu configures la réaction.'
            : 'The stop test first sends a reset request while the stop is active: it must be ignored. After release, a valid reset is followed later by a separate start command. An interrupted cycle also needs homing. The simulator injects these commands; you configure the response.'}
        </p>
      </details>
      <div
        className="automation-cell"
        aria-label={fr ? 'Cellule de tri simulée' : 'Simulated sorting cell'}
      >
        <div className="automation-cell-top">
          <span>{fr ? 'ZONE DE TRI' : 'SORTING ZONE'}</span>
          <strong>{stateNames[frame?.state ?? 'idle'][language]}</strong>
        </div>
        <div className="automation-conveyor">
          <span className="automation-feed">
            {fr ? 'Entrée' : 'Infeed'}
            <small>
              {frame?.pending ?? 0} {fr ? 'en attente' : 'waiting'}
            </small>
          </span>
          <div
            className="automation-parcel"
            data-present={frame?.parcel !== null && frame?.parcel !== undefined}
          >
            <Package size={38} aria-hidden="true" />
            <span>
              {frame?.parcel !== null && frame?.parcel !== undefined ? `#${frame.parcel + 1}` : '—'}
            </span>
          </div>
          <span className="automation-belt-state">
            {fr ? 'Tapis' : 'Belt'} {bit(frame?.belt)}
          </span>
        </div>
        <div className="automation-bins">
          <div data-active={Boolean(frame?.left)}>
            <ArrowBendUpLeft size={22} aria-hidden="true" />
            <strong>{fr ? 'Gauche : métal' : 'Left: metal'}</strong>
            <span>
              {fr ? 'Poussoir' : 'Pusher'} {bit(frame?.left)}
            </span>
          </div>
          <div data-active={Boolean(frame?.right)}>
            <ArrowBendUpRight size={22} aria-hidden="true" />
            <strong>{fr ? 'Droite : autres' : 'Right: others'}</strong>
            <span>
              {fr ? 'Poussoir' : 'Pusher'} {bit(frame?.right)}
            </span>
          </div>
        </div>
        <div className="automation-inputs">
          <span>
            {fr ? 'Présence' : 'Presence'} <b>{bit(frame?.presence)}</b>
          </span>
          <span>
            {fr ? 'Métal' : 'Metal'} <b>{bit(frame?.metal)}</b>
          </span>
          <span>
            {fr ? 'Autre' : 'Other'} <b>{bit(frame?.other)}</b>
          </span>
          <span>
            {fr ? 'Arrêt' : 'Stop'} <b>{bit(frame?.emergency)}</b>
          </span>
        </div>
        <p className="automation-caption">
          {fr
            ? 'Signaux affichés : 1 actif, 0 inactif, — aucune mesure. La relecture montre les sorties réellement demandées par ce modèle.'
            : 'Displayed signals: 1 active, 0 inactive, — no reading. Replay shows the outputs actually requested by this model.'}
        </p>
      </div>
      <fieldset className="automation-rules">
        <legend>{fr ? 'Règles capteur → actionneur' : 'Sensor → actuator rules'}</legend>
        {(['metalRoute', 'otherRoute'] as const).map((key, i) => (
          <label className="automation-rung" key={key}>
            <span className="automation-contact">
              {i === 0
                ? fr
                  ? 'Si métal'
                  : 'If metal'
                : fr
                  ? 'Si autre matériau'
                  : 'If other material'}
            </span>
            <select
              value={design[key]}
              onChange={(e) =>
                update({ ...design, [key]: e.target.value as AutomationSubmission[typeof key] })
              }
            >
              {Object.entries(routes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="automation-check">
          <input
            type="checkbox"
            checked={design.interlock}
            onChange={(e) => update({ ...design, interlock: e.target.checked })}
          />
          {fr ? 'Interdire deux poussoirs simultanés' : 'Prevent simultaneous pushers'}
        </label>
        <label>
          {fr ? 'Admission des colis' : 'Item admission'}
          <select
            value={design.gate}
            onChange={(e) =>
              update({ ...design, gate: e.target.value as AutomationSubmission['gate'] })
            }
          >
            <option value="hold">
              {fr ? 'Attendre une cellule libre' : 'Wait for an empty cell'}
            </option>
            <option value="free">
              {fr ? 'Laisser entrer en continu' : 'Allow continuous infeed'}
            </option>
          </select>
        </label>
      </fieldset>
      <fieldset className="automation-rules">
        <legend>{fr ? 'Temporisations' : 'Timers'}</legend>
        <div className="automation-timing">
          <label>
            {fr ? 'Validation de présence' : 'Presence validation'}
            <select
              value={design.debounceScans}
              onChange={(e) => update({ ...design, debounceScans: Number(e.target.value) })}
            >
              {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n * 100} ms
                </option>
              ))}
            </select>
          </label>
          <label>
            {fr ? 'Durée de poussée' : 'Push duration'}
            <select
              value={design.pulseScans}
              onChange={(e) => update({ ...design, pulseScans: Number(e.target.value) })}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n * 100} ms
                </option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>
      <fieldset className="automation-rules automation-stop">
        <legend>
          <ShieldCheck size={18} aria-hidden="true" />{' '}
          {fr ? 'Arrêt et reprise' : 'Stop and recovery'}
        </legend>
        <label className="automation-check">
          <input
            type="checkbox"
            checked={design.emergencyPriority}
            onChange={(e) => update({ ...design, emergencyPriority: e.target.checked })}
          />
          {fr ? 'Arrêt prioritaire sur toutes les sorties' : 'Stop overrides every output'}
        </label>
        <label>
          {fr ? 'Après relâchement de l’arrêt' : 'After the stop is released'}
          <select
            value={design.restart}
            onChange={(e) =>
              update({ ...design, restart: e.target.value as AutomationSubmission['restart'] })
            }
          >
            <option value="manual">
              {fr ? 'Acquittement puis départ distinct' : 'Reset then separate start'}
            </option>
            <option value="automatic">
              {fr ? 'Redémarrage automatique' : 'Automatic restart'}
            </option>
          </select>
        </label>
        <label>
          {fr ? 'Cycle interrompu' : 'Interrupted cycle'}
          <select
            value={design.recovery}
            onChange={(e) =>
              update({ ...design, recovery: e.target.value as AutomationSubmission['recovery'] })
            }
          >
            <option value="home">
              {fr ? 'Revenir à la référence avant le tri' : 'Home before sorting again'}
            </option>
            <option value="resume">
              {fr ? 'Reprendre sans confirmer la position' : 'Resume without confirming position'}
            </option>
          </select>
        </label>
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
        <button className="button quiet" onClick={() => update(starterAutomation(profile.level))}>
          {fr ? 'Recommencer le défi' : 'Reset challenge'}
        </button>
      </div>
      {help && (
        <p className="hint">
          {fr
            ? `Commence par métal → gauche et autres → droite. Essaie ${rules.recommendedDebounce * 100} ms de validation et ${rules.robustPulse * 100} ms de poussée, avec entrée contrôlée et interverrouillage. Dans le journal, distingue arrêt relâché, acquittement et départ : ce sont trois événements.`
            : `Start with metal → left and others → right. Try ${rules.recommendedDebounce * 100} ms validation and ${rules.robustPulse * 100} ms pushing, controlled infeed and interlocking. In the log, distinguish stop release, reset and start: these are three events.`}
        </p>
      )}
      {engine.failed && (
        <p className="error" role="alert">
          {fr
            ? 'Évaluation indisponible. Tes règles sont conservées ; réessaie.'
            : 'Evaluation unavailable. Your rules are preserved; try again.'}
        </p>
      )}
      {result && (
        <div className="feedback" role="status">
          <strong>
            {result.success
              ? fr
                ? 'Les quatre cas sont réussis.'
                : 'All four cases passed.'
              : messages[result.diagnostic]?.[language]}
          </strong>
          <p>
            {result.cases.filter((c) => c.success).length}/4 {fr ? 'cas réussis' : 'cases passed'}.
          </p>
          <label className="automation-case">
            {fr ? 'Scénario à examiner' : 'Scenario to inspect'}
            <select
              value={engine.frame}
              onChange={(e) => {
                engine.setFrame(Number(e.target.value));
                setCursor(-1);
              }}
            >
              {caseNames.map((name, i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {current && (
            <>
              <div className="automation-measures">
                <span>
                  {fr ? 'Bien triés' : 'Correctly sorted'}
                  <strong>
                    {current.correct}/{rules.batch}
                  </strong>
                </span>
                <span>
                  {fr ? 'Collisions d’entrée' : 'Infeed collisions'}
                  <strong>{current.collisions}</strong>
                </span>
                <span>
                  {fr ? 'Commandes opposées' : 'Opposed commands'}
                  <strong>{current.overlaps}</strong>
                </span>
                <span>
                  {fr ? 'Scans en mouvement pendant l’arrêt' : 'Scans moving during stop'}
                  <strong>{current.unsafeScans}</strong>
                </span>
              </div>
              <label className="automation-replay">
                {fr ? 'Revoir les capteurs et sorties' : 'Replay sensors and outputs'} :{' '}
                {frame?.timeS.toFixed(1)} s
                <input
                  type="range"
                  min="0"
                  max={current.frames.length - 1}
                  value={index}
                  onChange={(e) => setCursor(Number(e.target.value))}
                />
              </label>
              <p>
                {stateNames[frame?.state ?? 'idle'][language]} · {frame?.correct}/{rules.batch}{' '}
                {fr ? 'bien triés à cet instant' : 'correct at this moment'}
              </p>
              <p className="automation-scan-bits">
                {fr ? 'Arrêt mémorisé' : 'Stop latched'} {bit(frame?.latched)} ·{' '}
                {fr ? 'Acquittement' : 'Reset'} {bit(frame?.reset)} · {fr ? 'Départ' : 'Start'}{' '}
                {bit(frame?.start)} · {fr ? 'Retour référence' : 'Home'} {bit(frame?.home)}
              </p>
              <details>
                <summary>
                  {fr ? 'Journal des événements du scénario' : 'Scenario event log'}
                </summary>
                <div
                  className="automation-table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label={fr ? 'Journal défilant du scénario' : 'Scrollable scenario log'}
                >
                  <table>
                    <caption>{caseNames[engine.frame]}</caption>
                    <thead>
                      <tr>
                        <th>{fr ? 'Temps simulé' : 'Simulated time'}</th>
                        <th>{fr ? 'Événement' : 'Event'}</th>
                        <th>{fr ? 'Colis' : 'Item'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {current.events.map((event, i) => (
                        <tr key={i}>
                          <td>{(event.scan / 10).toFixed(1)} s</td>
                          <td>{eventNames[event.code]?.[language] ?? event.code}</td>
                          <td>{event.parcel === null ? '—' : event.parcel + 1}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
          <details>
            <summary>{fr ? 'Comparer les quatre scénarios' : 'Compare all four scenarios'}</summary>
            <ul>
              {result.cases.map((c, i) => (
                <li key={i}>
                  <strong>{caseNames[i]}</strong> — {messages[c.diagnostic]?.[language]} {c.correct}
                  /{rules.batch} {fr ? 'bien triés' : 'correct'}.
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
                ? 'Réussite 40 %, économie d’activation 30 %, cas limites 20 %, normalisés sans chronomètre. Une poussée inutilement longue consomme davantage de temps d’actionneur. Ces résultats ne modifient pas ton classement d’intérêts.'
                : 'Accuracy 40%, actuation economy 30%, edge cases 20%, normalized without a timer. An unnecessarily long push uses more actuator time. These results do not change your interest ranking.'}
            </p>
          </details>
        </div>
      )}
      <MissionReflection
        locale={profile.locale}
        missionId="IAII"
        previous={previous}
        onSave={(reflection) =>
          onComplete({
            missionId: 'IAII',
            difficulty: profile.level,
            answers: [],
            skipped: false,
            helpUsed: help,
            reflection,
            automation: design,
          })
        }
      />
      <div className="mission-foot">
        <button className="text-button" onClick={onSkip}>
          {fr ? 'Passer cette mission' : 'Skip this mission'}
        </button>
        <small>
          {fr
            ? 'Machine à états fictive, sans code PLC exécutable, validation de sécurité d’une machine réelle ni test d’aptitude.'
            : 'Fictional state machine, not executable PLC code, real machine safety validation or an aptitude test.'}
        </small>
      </div>
    </section>
  );
}
