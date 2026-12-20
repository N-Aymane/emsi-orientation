'use client';
import type { Instruction } from '@/lib/games/logicflow';
import { labels } from './block-labels';
export function ProgramList({
  program,
  locale,
  onChange,
  depth = 0,
}: {
  program: Instruction[];
  locale: 'fr' | 'en';
  onChange: (v: Instruction[]) => void;
  depth?: number;
}) {
  const fr = locale === 'fr';
  const update = (i: number, node: Instruction) =>
    onChange(program.map((n, index) => (i === index ? node : n)));
  return (
    <div className="logicflow-list">
      {program.map((node, i) => (
        <div className="logicflow-node" key={i}>
          <div className="logicflow-node-controls">
            <span>{i + 1}.</span>
            <strong>{labels[locale][node.op]}</strong>
            <button
              className="button quiet"
              aria-label={`${fr ? 'Monter' : 'Move up'} ${i + 1}`}
              disabled={i === 0}
              onClick={() => {
                const next = [...program];
                [next[i - 1], next[i]] = [next[i], next[i - 1]];
                onChange(next);
              }}
            >
              ↑
            </button>
            <button
              className="button quiet"
              aria-label={`${fr ? 'Descendre' : 'Move down'} ${i + 1}`}
              disabled={i === program.length - 1}
              onClick={() => {
                const next = [...program];
                [next[i], next[i + 1]] = [next[i + 1], next[i]];
                onChange(next);
              }}
            >
              ↓
            </button>
            <button
              className="button quiet"
              aria-label={`${fr ? 'Supprimer' : 'Delete'} ${i + 1}`}
              onClick={() => onChange(program.filter((_, index) => i !== index))}
            >
              ×
            </button>
          </div>
          {node.op === 'repeat' && (
            <label>
              {fr ? 'Répétitions' : 'Repetitions'}{' '}
              <input
                type="number"
                min="0"
                max="12"
                value={node.count}
                onChange={(e) =>
                  update(i, { ...node, count: Math.max(0, Math.min(12, Number(e.target.value))) })
                }
              />
            </label>
          )}
          {'body' in node && (
            <fieldset>
              <legend>{fr ? 'Faire' : 'Do'}</legend>
              <ProgramList
                program={node.body}
                locale={locale}
                depth={depth + 1}
                onChange={(body) => update(i, { ...node, body })}
              />
            </fieldset>
          )}
          {'otherwise' in node && (
            <fieldset>
              <legend>{fr ? 'Sinon' : 'Otherwise'}</legend>
              <ProgramList
                program={node.otherwise}
                locale={locale}
                depth={depth + 1}
                onChange={(otherwise) => update(i, { ...node, otherwise })}
              />
            </fieldset>
          )}
        </div>
      ))}
      {depth <= 6 && (
        <label className="logicflow-add">
          {fr ? 'Ajouter une instruction' : 'Add an instruction'}
          <select
            value=""
            onChange={(e) => {
              const op = e.target.value as Instruction['op'];
              if (!op) return;
              const n: Instruction =
                op === 'repeat'
                  ? { op, count: 2, body: [] }
                  : op === 'while_clear' || op === 'until_goal'
                    ? { op, body: [] }
                    : op === 'if_clear' || op === 'if_sample'
                      ? { op, body: [], otherwise: [] }
                      : { op };
              onChange([...program, n]);
            }}
          >
            <option value="">{fr ? 'Choisir un bloc…' : 'Choose a block…'}</option>
            {Object.entries(labels[locale]).map(([op, name]) => (
              <option key={op} value={op}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
