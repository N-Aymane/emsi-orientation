import type { DomainId, Locale, MissionAttempt } from './contracts';
type Pair = { fr: string; en: string };
const b = (fr: string, en: string): Pair => ({ fr, en });
type Field = { label: Pair; options?: Pair[]; min?: number; max?: number; initial: number };
export type Mission = {
  id: DomainId;
  name: Pair;
  title: Pair;
  intro: Pair;
  example: Pair;
  hint: Pair;
  fields: Field[];
  advanced: Pair;
  next: Pair;
};
export const missions: Mission[] = [
  {
    id: 'GC',
    name: b('Génie civil', 'Civil engineering'),
    title: b('Faire tenir le passage', 'Make the crossing work'),
    intro: b(
      'Choisis une structure pour franchir une rivière de 20 m. Dans cette simulation, chaque solution a une capacité et un coût.',
      'Choose a structure to cross a 20 m river. In this simulation, each solution has a capacity and cost.',
    ),
    example: b(
      'Une poutre renforcée accepte 3 unités de charge et coûte 6 crédits. Ajouter un renfort apporte 1 unité et coûte 2 crédits.',
      'A reinforced beam supports 3 load units and costs 6 credits. An extra support adds 1 unit and costs 2 credits.',
    ),
    hint: b(
      'Additionne le coût et la capacité de la structure et des renforts. Une solution moins chère peut demander plus de renforts.',
      'Add the cost and capacity of the structure and supports. A cheaper design may need more support.',
    ),
    advanced: b('Objectif : charge 5, budget 10 crédits', 'Target: load 5, budget 10 credits'),
    fields: [
      {
        label: b('Structure', 'Structure'),
        options: [
          b('Poutre légère : capacité 2, coût 4', 'Light beam: capacity 2, cost 4'),
          b('Poutre renforcée : capacité 3, coût 6', 'Reinforced beam: capacity 3, cost 6'),
          b('Arche : capacité 5, coût 10', 'Arch: capacity 5, cost 10'),
        ],
        initial: 0,
      },
      { label: b('Nombre de renforts', 'Additional supports'), min: 0, max: 3, initial: 0 },
    ],
    next: b(
      'Dessine deux façons de franchir la même rivière et compare les compromis.',
      'Sketch two ways to cross the same river and compare trade-offs.',
    ),
  },
  {
    id: 'GI',
    name: b('Génie industriel', 'Industrial engineering'),
    title: b('Débloquer la production', 'Unblock production'),
    intro: b(
      'Trois postes fabriquent un objet : découpe, assemblage, contrôle. Répartis ton équipe pour améliorer le débit.',
      'Three stations make an item: cutting, assembly, inspection. Allocate your team to improve throughput.',
    ),
    example: b(
      'Le débit de la ligne est celui du poste le plus lent, même si les autres travaillent plus vite.',
      'The line throughput equals that of the slowest station, even when the others work faster.',
    ),
    hint: b(
      'L’assemblage est plus lent par personne. Essaie de lui attribuer davantage de personnes.',
      'Assembly is slower per person. Try allocating more people there.',
    ),
    advanced: b(
      'Débits par personne : 6, 3, 6 objets/h. Atteins 9 objets/h avec 7 personnes.',
      'Rates per person: 6, 3, 6 items/h. Reach 9 items/h with 7 people.',
    ),
    fields: [
      { label: b('Personnes à la découpe', 'People cutting'), min: 1, max: 4, initial: 2 },
      { label: b('Personnes à l’assemblage', 'People assembling'), min: 1, max: 4, initial: 2 },
      { label: b('Personnes au contrôle', 'People inspecting'), min: 1, max: 4, initial: 2 },
    ],
    next: b(
      'Observe une file d’attente et propose une modification pour réduire le temps d’attente.',
      'Observe a queue and suggest a change to reduce waiting time.',
    ),
  },
  {
    id: 'IIR',
    name: b('Informatique et réseaux', 'Computing & networks'),
    title: b('Trouver le chemin logique', 'Find the logical path'),
    intro: b(
      'Un robot part de 0 et doit atteindre exactement 6. Choisis ses trois instructions. Les opérations sont exécutées dans l’ordre.',
      'A robot starts at 0 and must reach exactly 6. Choose its three instructions. Operations run in order.',
    ),
    example: b(
      '« +1, ×2, +1 » donne 3. Tu peux changer une instruction et tester à nouveau.',
      '“+1, ×2, +1” gives 3. Change an instruction and test again.',
    ),
    hint: b(
      'Commence par construire un nombre, puis utilise la multiplication.',
      'Start by building a number, then use multiplication.',
    ),
    advanced: b(
      'Objectif préparatoire : atteindre 10 avec trois instructions',
      'Preparatory target: reach 10 with three instructions',
    ),
    fields: [0, 1, 2].map((n) => ({
      label: b(`Instruction ${n + 1}`, `Instruction ${n + 1}`),
      options: [b('+1', '+1'), b('+2', '+2'), b('×2', '×2'), b('×3', '×3'), b('+3', '+3')],
      initial: n === 1 ? 2 : 0,
    })),
    next: b(
      'Écris les étapes d’une tâche quotidienne, puis cherche un cas qui les fait échouer.',
      'Write the steps of an everyday task, then find an input that breaks them.',
    ),
  },
  {
    id: 'GESI',
    name: b('Génie électrique', 'Electrical engineering'),
    title: b('Équilibrer l’énergie', 'Balance the energy'),
    intro: b(
      'Un petit quartier doit recevoir 10 unités d’énergie. Combine solaire, batterie et réseau sans dépasser le budget.',
      'A small neighbourhood needs 10 energy units. Combine solar, battery and grid power within budget.',
    ),
    example: b(
      'Une unité solaire coûte 1 crédit, une unité batterie 2 et une unité réseau 3. Ce modèle ignore les pertes réelles.',
      'One solar unit costs 1 credit, one battery unit 2 and one grid unit 3. This model ignores real losses.',
    ),
    hint: b(
      'Utilise d’abord le solaire disponible, puis compare batterie et réseau.',
      'Use the available solar first, then compare battery and grid power.',
    ),
    advanced: b(
      'Limites : solaire 4, batterie 3. Budget 20 crédits.',
      'Limits: solar 4, battery 3. Budget 20 credits.',
    ),
    fields: [
      { label: b('Unités solaires', 'Solar units'), min: 0, max: 4, initial: 2 },
      { label: b('Unités batterie', 'Battery units'), min: 0, max: 3, initial: 1 },
      { label: b('Unités réseau', 'Grid units'), min: 0, max: 10, initial: 3 },
    ],
    next: b(
      'Repère les moments où ton foyer consomme le plus d’électricité.',
      'Identify when your household uses the most electricity.',
    ),
  },
  {
    id: 'IAII',
    name: b('Automatisme industriel', 'Industrial automation'),
    title: b('Donner la bonne consigne', 'Give the right instruction'),
    intro: b(
      'Configure une ligne de tri. Un objet métallique va à gauche, les autres à droite. Un obstacle doit toujours arrêter le tapis.',
      'Configure a sorting line. Metal objects go left, other objects go right. An obstacle must always stop the belt.',
    ),
    example: b(
      'Une règle relie une information de capteur à une action. Une règle de sécurité reste prioritaire.',
      'A rule connects sensor information to an action. A safety rule always takes priority.',
    ),
    hint: b(
      'Choisis l’action pour chaque situation séparément, puis vérifie la sécurité.',
      'Choose the action for each situation, then check safety.',
    ),
    advanced: b(
      'En préparatoire, le redémarrage demande aussi un acquittement manuel.',
      'At preparatory level, restarting also requires manual acknowledgement.',
    ),
    fields: [
      {
        label: b('Objet métallique', 'Metal detected'),
        options: [b('Envoyer à gauche', 'Send left'), b('Envoyer à droite', 'Send right')],
        initial: 1,
      },
      {
        label: b('Objet non métallique', 'Non-metal detected'),
        options: [b('Envoyer à gauche', 'Send left'), b('Envoyer à droite', 'Send right')],
        initial: 0,
      },
      {
        label: b('Obstacle détecté', 'Obstacle detected'),
        options: [b('Continuer', 'Continue'), b('Arrêter', 'Stop')],
        initial: 0,
      },
      {
        label: b('Après disparition de l’obstacle', 'After the obstacle clears'),
        options: [
          b('Redémarrer automatiquement', 'Restart automatically'),
          b('Attendre une confirmation manuelle', 'Wait for manual acknowledgement'),
        ],
        initial: 0,
      },
    ],
    next: b(
      'Décris les capteurs et règles nécessaires pour une porte automatique.',
      'Describe the sensors and rules an automatic door needs.',
    ),
  },
  {
    id: 'GF',
    name: b('Génie financier', 'Financial engineering'),
    title: b('Choisir sous incertitude', 'Choose under uncertainty'),
    intro: b(
      'Compare trois projets fictifs. Le budget est de 10 crédits et le risque accepté est limité. Choisis un projet et sa réserve.',
      'Compare three fictional projects. The budget is 10 credits and acceptable risk is limited. Choose a project and a reserve.',
    ),
    example: b(
      'A : coût 6, gain espéré 2, risque 1. B : coût 8, gain 4, risque 2. C : coût 10, gain 7, risque 4. Le gain n’est jamais garanti.',
      'A: cost 6, expected gain 2, risk 1. B: cost 8, gain 4, risk 2. C: cost 10, gain 7, risk 4. Gains are never guaranteed.',
    ),
    hint: b(
      'Vérifie coût + réserve, puis le risque. Le gain le plus élevé n’est pas toujours admissible.',
      'Check cost + reserve, then risk. The highest gain is not always eligible.',
    ),
    advanced: b(
      'Préparatoire : réserve minimale 2, risque maximal 2.',
      'Preparatory: minimum reserve 2, maximum risk 2.',
    ),
    fields: [
      {
        label: b('Projet', 'Project'),
        options: [
          b('Projet A', 'Project A'),
          b('Projet B', 'Project B'),
          b('Projet C', 'Project C'),
        ],
        initial: 2,
      },
      { label: b('Réserve en crédits', 'Reserve in credits'), min: 0, max: 4, initial: 0 },
    ],
    next: b(
      'Compare deux projets fictifs en expliquant ce que tu accepterais de risquer.',
      'Compare two fictional projects and explain what you would be willing to risk.',
    ),
  },
];
export function evaluate(a: MissionAttempt, locale: Locale) {
  const m = missions.find((m) => m.id === a.missionId)!;
  if (
    a.answers.length !== m.fields.length ||
    a.answers.some(
      (v, i) =>
        v < (m.fields[i].min ?? 0) ||
        v > (m.fields[i].options ? m.fields[i].options!.length - 1 : m.fields[i].max!),
    )
  )
    throw new Error('Invalid mission answers');
  const x = a.answers,
    advanced = a.difficulty === 'prepa';
  let success = false;
  let detail = '';
  switch (a.missionId) {
    case 'GC': {
      const capacity = [2, 3, 5][x[0]] + x[1],
        cost = [4, 6, 10][x[0]] + 2 * x[1];
      success = capacity >= (advanced ? 5 : 4) && cost <= 10;
      detail = `${capacity} / ${advanced ? 5 : 4} ${locale === 'fr' ? 'unités de charge' : 'load units'}; ${cost} / 10 ${locale === 'fr' ? 'crédits' : 'credits'}`;
      break;
    }
    case 'GI': {
      const rate = Math.min(x[0] * 6, x[1] * 3, x[2] * 6);
      success = x.reduce((a, b) => a + b, 0) === (advanced ? 7 : 6) && rate >= (advanced ? 9 : 6);
      detail = `${x.reduce((a, b) => a + b, 0)} / ${advanced ? 7 : 6} ${locale === 'fr' ? 'personnes' : 'people'}; ${rate} ${locale === 'fr' ? 'objets/h' : 'items/h'}`;
      break;
    }
    case 'IIR': {
      const value = x.reduce((v, op) => [v + 1, v + 2, v * 2, v * 3, v + 3][op], 0);
      success = value === (advanced ? 10 : 6);
      detail = `${locale === 'fr' ? 'Position finale' : 'Final position'}: ${value} / ${advanced ? 10 : 6}`;
      break;
    }
    case 'GESI': {
      const power = x.reduce((a, b) => a + b, 0),
        cost = x[0] + 2 * x[1] + 3 * x[2];
      success = power === 10 && cost <= (advanced ? 20 : 24);
      detail = `${power} / 10 ${locale === 'fr' ? 'unités' : 'units'}; ${cost} / ${advanced ? 20 : 24} ${locale === 'fr' ? 'crédits' : 'credits'}`;
      break;
    }
    case 'IAII': {
      const correct = x[0] === 0 && x[1] === 1 && x[2] === 1;
      success = correct && (!advanced || x[3] === 1);
      detail =
        locale === 'fr'
          ? 'La sécurité est prioritaire sur le tri.'
          : 'Safety takes priority over sorting.';
      break;
    }
    case 'GF': {
      const cost = [6, 8, 10][x[0]] + x[1],
        risk = [1, 2, 4][x[0]];
      success = cost <= 10 && risk <= 2 && (!advanced || x[1] >= 2);
      detail = `${cost} / 10 ${locale === 'fr' ? 'crédits' : 'credits'}; ${locale === 'fr' ? 'risque' : 'risk'} ${risk} / 2`;
      break;
    }
  }
  return {
    success,
    detail,
    explanation: success
      ? b(
          'Les contraintes de ce défi sont respectées. Qu’as-tu aimé dans la recherche ?',
          'The challenge constraints are met. What did you enjoy about exploring it?',
        )[locale]
      : b(
          'Cette proposition ne respecte pas encore toutes les contraintes. Tu peux ajuster ou passer à la réflexion.',
          'This proposal does not yet meet every constraint. Adjust it or continue to reflection.',
        )[locale],
  };
}
