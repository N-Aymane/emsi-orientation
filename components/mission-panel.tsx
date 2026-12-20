'use client';
import { useState } from 'react';
import {
  ArrowRight,
  ArrowCounterClockwise,
  Lightbulb,
  Check,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import type { Locale, MissionAttempt, StudentProfile } from '@/lib/contracts';
import { missions, type Mission } from '@/lib/missions';
import { SoftwareMission } from './games/software-mission';
import type { GameSubmission } from '@/lib/games/logicflow';
import type { TrussSubmission } from '@/lib/games/truss';
import { CivilMission } from './games/civil-mission';
import type { FactorySubmission } from '@/lib/games/factory';
import { IndustrialMission } from './games/industrial-mission';
import type { CircuitSubmission } from '@/lib/games/circuit';
import { ElectricalMission } from './games/electrical-mission';
import type { AutomationSubmission } from '@/lib/games/automation';
import { AutomationMission } from './games/automation-mission';
import type { FinanceSubmission } from '@/lib/games/finance';
import { FinanceMission } from './games/finance-mission';
type PanelProps = {
  mission: Mission;
  profile: StudentProfile;
  previous?: MissionAttempt;
  draft?: GameSubmission;
  onDraft?: (draft: GameSubmission) => void;
  trussDraft?: TrussSubmission;
  onTrussDraft?: (draft: TrussSubmission) => void;
  factoryDraft?: FactorySubmission;
  onFactoryDraft?: (draft: FactorySubmission) => void;
  circuitDraft?: CircuitSubmission;
  onCircuitDraft?: (draft: CircuitSubmission) => void;
  automationDraft?: AutomationSubmission;
  onAutomationDraft?: (draft: AutomationSubmission) => void;
  financeDraft?: FinanceSubmission;
  onFinanceDraft?: (draft: FinanceSubmission) => void;
  onComplete: (a: MissionAttempt) => void;
  onSkip: () => void;
};
export function MissionPanel(props: PanelProps) {
  if (props.mission.id === 'IIR') return <SoftwareMission {...props} />;
  if (props.mission.id === 'GC') return <CivilMission {...props} />;
  if (props.mission.id === 'GI') return <IndustrialMission {...props} />;
  if (props.mission.id === 'GESI') return <ElectricalMission {...props} />;
  if (props.mission.id === 'IAII') return <AutomationMission {...props} />;
  if (props.mission.id === 'GF') return <FinanceMission {...props} />;
  return <ClassicMissionPanel {...props} />;
}
type Feedback = { success: boolean; detail: string; explanation: string };
function ClassicMissionPanel({
  mission,
  profile,
  previous,
  onComplete,
  onSkip,
}: {
  mission: Mission;
  profile: StudentProfile;
  previous?: MissionAttempt;
  onComplete: (a: MissionAttempt) => void;
  onSkip: () => void;
}) {
  const locale: Locale = profile.locale,
    fr = locale === 'fr';
  const [answers, setAnswers] = useState(previous?.answers ?? mission.fields.map((f) => f.initial));
  const [help, setHelp] = useState(previous?.helpUsed ?? false),
    [feedback, setFeedback] = useState<Feedback | null>(null),
    [reflect, setReflect] = useState(Boolean(previous && !previous.skipped)),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [ratings, setRatings] = useState(
    previous?.reflection ?? { enjoyment: null, curiosity: null, repeat: null },
  );
  function attempt(): MissionAttempt {
    return {
      missionId: mission.id,
      difficulty: profile.level,
      answers,
      helpUsed: help,
      skipped: false,
      reflection: ratings,
    };
  }
  async function test() {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/missions/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attempt: attempt(), locale }),
      });
      if (!r.ok) throw Error();
      setFeedback(await r.json());
    } catch {
      setError(
        fr
          ? 'Évaluation indisponible. Tes choix sont conservés.'
          : 'Evaluation unavailable. Your choices are preserved.',
      );
    } finally {
      setBusy(false);
    }
  }
  const target =
    mission.id === 'GC'
      ? profile.level === 'prepa'
        ? 5
        : 4
      : mission.id === 'IIR'
        ? profile.level === 'prepa'
          ? 10
          : 6
        : null;
  return (
    <section className="mission-panel" aria-labelledby="mission-title">
      <div className="mission-heading">
        <span className="quiet-label">{mission.name[locale]}</span>
        <span className="quiet-label">
          {profile.level === 'prepa'
            ? fr
              ? 'Préparatoire'
              : 'Preparatory'
            : fr
              ? 'Découverte'
              : 'Discovery'}
        </span>
      </div>
      <h2 id="mission-title">{mission.title[locale]}</h2>
      <p>{mission.intro[locale]}</p>
      <div className={`mission-visual visual-${mission.id}`} aria-hidden="true">
        {mission.id === 'GC' ? (
          <>
            <div className="mini-river" />
            <div className="mini-bridge" data-type={answers[0]}>
              <span />
              <span />
              <span />
            </div>
            <div className="visual-note">
              {answers[1]} {fr ? 'renfort(s)' : 'support(s)'}
            </div>
          </>
        ) : mission.id === 'GI' ? (
          <div className="production-line">
            {answers.map((v, i) => (
              <div key={i}>
                <div className="machine-block">{v}</div>
                <span>
                  {
                    [
                      fr ? 'Découpe' : 'Cut',
                      fr ? 'Assemblage' : 'Assemble',
                      fr ? 'Contrôle' : 'Inspect',
                    ][i]
                  }
                </span>
              </div>
            ))}
          </div>
        ) : mission.id === 'IIR' ? (
          <div className="code-path">
            <span>0</span>
            {answers.map((v, i) => (
              <span key={i}>{['+1', '+2', '×2', '×3', '+3'][v]}</span>
            ))}
            <span>?</span>
          </div>
        ) : mission.id === 'GESI' ? (
          <div className="energy-visual">
            {answers.map((v, i) => (
              <div key={i}>
                <div
                  className="energy-stack"
                  style={{ '--level': `${v * 10}%` } as React.CSSProperties}
                />
                <strong>{v}</strong>
                <span>
                  {
                    [fr ? 'Solaire' : 'Solar', fr ? 'Batterie' : 'Battery', fr ? 'Réseau' : 'Grid'][
                      i
                    ]
                  }
                </span>
              </div>
            ))}
          </div>
        ) : mission.id === 'IAII' ? (
          <div className="sorter">
            <div className="sensor" />
            <div className="conveyor">
              <span />
              <span />
              <span />
            </div>
            <span className="sort-left">L</span>
            <span className="sort-right">R</span>
            <div className="visual-note">
              {answers[2] === 1
                ? fr
                  ? 'Obstacle → arrêt'
                  : 'Obstacle → stop'
                : fr
                  ? 'Obstacle → marche'
                  : 'Obstacle → run'}
            </div>
          </div>
        ) : (
          <div className="finance-visual">
            {['A', 'B', 'C'].map((v, i) => (
              <div key={v} data-selected={answers[0] === i}>
                <span>{v}</span>
                <strong>{[2, 4, 7][i]}</strong>
                <small>{fr ? 'gain espéré' : 'expected gain'}</small>
              </div>
            ))}
          </div>
        )}
      </div>
      <details className="example">
        <summary>{fr ? 'Voir un exemple guidé' : 'See a guided example'}</summary>
        <p>{mission.example[locale]}</p>
      </details>
      <div className="mission-target">
        <SlidersHorizontal size={18} />
        <span>
          {profile.level === 'prepa'
            ? mission.advanced[locale]
            : mission.id === 'GC'
              ? `${fr ? 'Charge' : 'Load'} ${target}, budget 10`
              : mission.id === 'IIR'
                ? `${fr ? 'Cible' : 'Target'} ${target}`
                : mission.id === 'GI'
                  ? fr
                    ? '6 personnes, au moins 6 objets/h'
                    : '6 people, at least 6 items/h'
                  : mission.id === 'GESI'
                    ? fr
                      ? '10 unités, budget 24 crédits'
                      : '10 units, budget 24 credits'
                    : mission.id === 'GF'
                      ? fr
                        ? 'Budget 10, risque maximal 2'
                        : 'Budget 10, maximum risk 2'
                      : fr
                        ? 'Le tapis s’arrête devant un obstacle'
                        : 'The belt stops when an obstacle is detected'}
        </span>
      </div>
      <fieldset className="mission-fields" disabled={busy}>
        <legend className="sr-only">{fr ? 'Tes choix' : 'Your choices'}</legend>
        {mission.fields.map((f, i) => (
          <label key={i}>
            <span>{f.label[locale]}</span>
            {f.options ? (
              <select
                value={answers[i]}
                onChange={(e) => {
                  setAnswers(answers.map((v, n) => (n === i ? Number(e.target.value) : v)));
                  setFeedback(null);
                }}
              >
                {f.options.map((o, n) => (
                  <option key={n} value={n}>
                    {o[locale]}
                  </option>
                ))}
              </select>
            ) : (
              <div className="range-row">
                <input
                  aria-label={f.label[locale]}
                  type="range"
                  min={f.min}
                  max={f.max}
                  value={answers[i]}
                  onChange={(e) => {
                    setAnswers(answers.map((v, n) => (n === i ? Number(e.target.value) : v)));
                    setFeedback(null);
                  }}
                />
                <output>{answers[i]}</output>
              </div>
            )}
          </label>
        ))}
      </fieldset>
      <div className="mission-actions">
        <button className="button primary" onClick={test} disabled={busy}>
          {busy ? (fr ? 'Vérification…' : 'Checking…') : fr ? 'Tester' : 'Test'}
          <Check size={18} />
        </button>
        <button className="button quiet" onClick={() => setHelp(!help)} aria-expanded={help}>
          <Lightbulb size={18} />
          {fr ? 'Un indice' : 'Hint'}
        </button>
        <button
          className="icon-button"
          aria-label={fr ? 'Recommencer le défi' : 'Reset challenge'}
          onClick={() => {
            setAnswers(mission.fields.map((f) => f.initial));
            setFeedback(null);
          }}
        >
          <ArrowCounterClockwise size={18} />
        </button>
      </div>
      {help && <p className="hint">{mission.hint[locale]}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {feedback && (
        <div className="feedback" role="status">
          <strong>{feedback.detail}</strong>
          <p>{feedback.explanation}</p>
        </div>
      )}
      {!reflect ? (
        <button className="text-button next-reflection" onClick={() => setReflect(true)}>
          {fr ? 'Parler de mon ressenti' : 'Reflect on the experience'}
          <ArrowRight size={18} />
        </button>
      ) : (
        <div className="reflection">
          <h3>{fr ? 'Et toi, qu’en as-tu pensé ?' : 'How did it feel?'}</h3>
          <p>
            {fr
              ? 'Ton ressenti compte, quel que soit le résultat. Tu peux laisser une réponse vide.'
              : 'Your experience matters, whatever the result. You can leave an answer blank.'}
          </p>
          {(['enjoyment', 'curiosity', 'repeat'] as const).map((key, i) => (
            <fieldset key={key}>
              <legend>
                {
                  [
                    fr ? 'J’ai aimé chercher une solution' : 'I enjoyed looking for a solution',
                    fr ? 'J’ai envie de comprendre davantage' : 'I am curious to learn more',
                    fr
                      ? 'J’aimerais refaire ce type d’activité'
                      : 'I would try this kind of activity again',
                  ][i]
                }
              </legend>
              <div className="rating-row">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} data-checked={ratings[key] === n}>
                    <input
                      type="radio"
                      name={`${mission.id}-${key}`}
                      value={n}
                      checked={ratings[key] === n}
                      onChange={() => setRatings({ ...ratings, [key]: n })}
                    />
                    <span>{n}</span>
                  </label>
                ))}
                <button
                  className="text-button"
                  aria-label={fr ? 'Effacer cette réponse' : 'Clear this answer'}
                  onClick={() => setRatings({ ...ratings, [key]: null })}
                >
                  ×
                </button>
              </div>
              <span className="rating-caption">
                {fr ? '1 : pas du tout · 5 : beaucoup' : '1: not at all · 5: very much'}
              </span>
            </fieldset>
          ))}
          <button className="button primary" onClick={() => onComplete(attempt())}>
            {fr ? 'Garder mon retour' : 'Keep my reflection'}
            <ArrowRight size={18} />
          </button>
        </div>
      )}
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
export { missions };
