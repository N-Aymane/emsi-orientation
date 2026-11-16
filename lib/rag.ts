import programmes from '../emsi_orientation/programmes.json';
import practical from '../emsi_orientation/informations_pratiques.json';
import registry from '../emsi_orientation/sources.json';
import { glossary } from './glossary';
export const sources = registry.filter(
  (s) => !['QWEN35', 'QWEN3', 'MINISTRAL', 'TRL'].includes(s.id),
);
export type Passage = { id: string; kind: 'emsi' | 'general'; text: string; sourceIds: string[] };
export const corpus: Passage[] = [
  ...programmes.map((p) => ({
    id: p.id,
    kind: 'emsi' as const,
    text: JSON.stringify(p),
    sourceIds: p.source_ids,
  })),
  {
    id: 'practical',
    kind: 'emsi',
    text: JSON.stringify(practical),
    sourceIds: ['FRAIS', 'CAMPUS', 'ACCUEIL', 'CANDIDATURE', 'CURSUS', 'MINISTERE'],
  },
  ...glossary.map((g, i) => ({
    id: `glossary-${i}`,
    kind: 'general' as const,
    text: `${g[0]} ${g[1]} FR: ${g[2]} EN: ${g[3]}`,
    sourceIds: [],
  })),
];
const synonymGroups = [
  'civil construction building batiment pont bridge structure geotechnique geotechnics geotechnical soil',
  'industrial industriel production supply logistique maintenance qualite',
  'computing informatique programming logiciel reseaux networks cybersecurity cybersecurite data donnees',
  'electrical electrique energy energie electricity electricite',
  'automation automatisme automates capteurs sensors PLC',
  'financial financier finance insurance assurance actuarial actuariat',
  'fees cost budget tuition frais scolarite cout bourse scholarship',
  'campus cities ville admission accreditation deadline inscription',
];
const stop = new Set(
  'what is the a an of to in and for how can i it do my you me que est le la les des de du un une et en pour je tu il ce qui comment quoi avec dans sur mon mes'.split(
    ' ',
  ),
);
export function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
function tokens(s: string) {
  return (
    normalize(s)
      .match(/[a-z0-9]+/g)
      ?.filter((t) => t.length > 1 && !stop.has(t)) ?? []
  );
}
export function retrieve(query: string, limit = 5): Passage[] {
  const ts = new Set(tokens(query));
  for (const g of synonymGroups) {
    const words = g.split(' ');
    if (words.some((w) => ts.has(w))) words.forEach((w) => ts.add(w));
  }
  return corpus
    .map((p) => {
      const text = normalize(p.text),
        words = new Set(tokens(p.text));
      return {
        p,
        score:
          [...ts].reduce((s, t) => s + (words.has(t) ? 1 : 0), 0) +
          (p.kind === 'general' &&
          normalize(query).includes(
            normalize(glossary[Number(p.id.split('-')[1])]?.[0] ?? 'NEVERMATCH'),
          )
            ? 6
            : 0),
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}
export function context(passages: Passage[]) {
  return passages
    .map(
      (p) =>
        `[${p.id}] TYPE=${p.kind}; SOURCES=${p.sourceIds.join(',') || 'general educational explanation'}\n${p.text}`,
    )
    .join('\n\n');
}
