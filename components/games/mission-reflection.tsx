'use client';
import { useState } from 'react';
import type { Locale, MissionAttempt, DomainId } from '@/lib/contracts';
export function MissionReflection({
  locale,
  missionId,
  previous,
  onSave,
  disabled = false,
}: {
  locale: Locale;
  missionId: DomainId;
  previous?: MissionAttempt;
  onSave: (ratings: MissionAttempt['reflection']) => void;
  disabled?: boolean;
}) {
  const fr = locale === 'fr';
  const [open, setOpen] = useState(Boolean(previous && !previous.skipped));
  const [ratings, setRatings] = useState(
    previous?.reflection ?? { enjoyment: null, curiosity: null, repeat: null },
  );
  if (!open)
    return (
      <button className="text-button next-reflection" onClick={() => setOpen(true)}>
        {fr ? 'Parler de mon ressenti' : 'Reflect on the experience'}
      </button>
    );
  return (
    <div className="reflection">
      <h3>{fr ? 'Et toi, qu’en as-tu pensé ?' : 'How did it feel?'}</h3>
      <p>
        {fr
          ? 'Ton ressenti compte, quel que soit le résultat. Une réponse peut rester vide.'
          : 'Your experience matters, whatever the result. Answers can remain blank.'}
      </p>
      {(['enjoyment', 'curiosity', 'repeat'] as const).map((key, i) => (
        <fieldset key={key}>
          <legend>
            {
              (fr
                ? [
                    'J’ai aimé chercher une solution',
                    'J’ai envie de comprendre davantage',
                    'J’aimerais refaire ce type d’activité',
                  ]
                : [
                    'I enjoyed looking for a solution',
                    'I am curious to learn more',
                    'I would try this kind of activity again',
                  ])[i]
            }
          </legend>
          <div className="rating-row">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} data-checked={ratings[key] === n}>
                <input
                  type="radio"
                  name={`${missionId}-${key}`}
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
      <button className="button primary" disabled={disabled} onClick={() => onSave(ratings)}>
        {fr ? 'Garder mon retour' : 'Keep my reflection'}
      </button>
    </div>
  );
}
