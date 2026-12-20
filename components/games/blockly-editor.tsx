'use client';
import { useEffect, useRef } from 'react';
import * as Blockly from 'blockly/core';
import * as French from 'blockly/msg/fr';
import * as English from 'blockly/msg/en';
import type { Instruction } from '@/lib/games/logicflow';

import { labels } from './block-labels';
export default function BlocklyEditor({
  program,
  locale,
  onChange,
}: {
  program: Instruction[];
  locale: 'fr' | 'en';
  onChange: (program: Instruction[] | null) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    initial = useRef(program),
    callback = useRef(onChange);
  callback.current = onChange;
  initial.current = program;
  useEffect(() => {
    if (!host.current) return;
    const messages: Record<string, string> = {};
    for (const [key, value] of Object.entries(locale === 'fr' ? French : English)) {
      if (typeof value === 'string') messages[key] = value;
    }
    Blockly.setLocale(messages);
    const names = labels[locale];
    const type = (op: string) => `lf_${locale}_${op}`;
    Blockly.common.defineBlocksWithJsonArray(
      Object.entries(names)
        .filter(([op]) => !Blockly.Blocks[type(op)])
        .map(([op, name]) => {
          const args: Record<string, unknown>[] = [];
          let message = name;
          if (op === 'repeat') {
            args.push({
              type: 'field_number',
              name: 'COUNT',
              value: 2,
              min: 0,
              max: 12,
              precision: 1,
            });
            message += ' %1';
          }
          if (['repeat', 'while_clear', 'until_goal', 'if_clear', 'if_sample'].includes(op)) {
            args.push({ type: 'input_statement', name: 'BODY' });
            message += ` %${args.length}`;
          }
          if (op.startsWith('if_')) {
            args.push({ type: 'input_statement', name: 'ELSE' });
            message += ` ${locale === 'fr' ? 'sinon' : 'else'} %${args.length}`;
          }
          return {
            type: type(op),
            message0: message,
            args0: args,
            previousStatement: null,
            nextStatement: null,
            colour: op.includes('if')
              ? 210
              : op.includes('while') || op === 'repeat' || op === 'until_goal'
                ? 260
                : 150,
            tooltip: name,
          };
        }),
    );
    const workspace = Blockly.inject(host.current, {
      toolbox: {
        kind: 'flyoutToolbox',
        contents: Object.keys(names).map((op) => ({ kind: 'block', type: type(op) })),
      },
      trashcan: true,
      scrollbars: true,
      maxBlocks: 64,
      sounds: false,
      zoom: { controls: true, startScale: 0.8 },
    });
    type State = Blockly.serialization.blocks.State;
    function serialize(nodes: Instruction[]): State | undefined {
      if (!nodes.length) return;
      const [n, ...rest] = nodes;
      const state: State = { type: type(n.op) };
      if (n.op === 'repeat') state.fields = { COUNT: n.count };
      if ('body' in n) {
        state.inputs = {};
        const body = serialize(n.body);
        if (body) state.inputs.BODY = { block: body };
      }
      if ('otherwise' in n) {
        const body = serialize(n.otherwise);
        if (body) state.inputs!.ELSE = { block: body };
      }
      const next = serialize(rest);
      if (next) state.next = { block: next };
      return state;
    }
    const saved = serialize(initial.current);
    if (saved) Blockly.serialization.blocks.append(saved, workspace);
    function compile(block: Blockly.Block | null): Instruction[] {
      const out: Instruction[] = [];
      while (block) {
        if (!block.isEnabled()) {
          block = block.getNextBlock();
          continue;
        }
        const op = block.type.replace(`lf_${locale}_`, '') as Instruction['op'];
        const body = () => compile(block!.getInputTargetBlock('BODY'));
        if (op === 'repeat')
          out.push({ op, count: Number(block.getFieldValue('COUNT')), body: body() });
        else if (op === 'while_clear' || op === 'until_goal') out.push({ op, body: body() });
        else if (op === 'if_clear' || op === 'if_sample')
          out.push({ op, body: body(), otherwise: compile(block.getInputTargetBlock('ELSE')) });
        else out.push({ op });
        block = block.getNextBlock();
      }
      return out;
    }
    let active = true;
    workspace.addChangeListener((event) => {
      if (!active || event.isUiEvent) return;
      const roots = workspace.getTopBlocks(true);
      callback.current(roots.length > 1 ? null : compile(roots[0] ?? null));
    });
    const observer = new ResizeObserver(() => Blockly.svgResize(workspace));
    observer.observe(host.current);
    return () => {
      active = false;
      observer.disconnect();
      workspace.dispose();
    };
  }, [locale]);
  return (
    <div
      ref={host}
      className="logicflow-blockly"
      aria-label={
        locale === 'fr'
          ? 'Éditeur visuel. Une vue liste accessible est disponible.'
          : 'Visual editor. An accessible list view is available.'
      }
    />
  );
}
