import { domainIds, type MissionAttempt, type OrientationReport, type Locale } from './contracts';
import { missions } from './missions';
export function rankInterests(attempts: MissionAttempt[], locale: Locale): OrientationReport {
  const tracks = domainIds
    .flatMap((domain) => {
      const a = attempts.find((a) => a.missionId === domain);
      if (!a || a.skipped) return [];
      const values = Object.values(a.reflection).filter((v): v is number => v !== null);
      if (!values.length) return [];
      const interest = values.reduce((a, b) => a + b, 0) / values.length;
      return [
        {
          domain,
          rank: 0,
          interest,
          observations: [
            locale === 'fr'
              ? `Ton retour sur cette activité : ${values.length} réponse(s) sur 3.`
              : `Your reflection on this activity: ${values.length} of 3 responses.`,
          ],
          nextActivity: missions.find((m) => m.id === domain)!.next[locale],
          sourceIds: [domain],
        },
      ];
    })
    .sort((a, b) => b.interest - a.interest);
  for (const track of tracks) {
    const a = attempts.find((a) => a.missionId === track.domain)!;
    const labels =
      locale === 'fr'
        ? {
            enjoyment: 'Plaisir de chercher',
            curiosity: 'Curiosité pour approfondir',
            repeat: 'Envie de recommencer',
          }
        : {
            enjoyment: 'Enjoyment of exploring',
            curiosity: 'Curiosity to learn more',
            repeat: 'Interest in trying again',
          };
    track.observations = Object.entries(a.reflection)
      .filter(([, v]) => v !== null)
      .map(([key, v]) => `${labels[key as keyof typeof labels]} : ${v}/5`);
  }
  tracks.forEach(
    (t, i) =>
      (t.rank =
        i && Math.abs(t.interest - tracks[i - 1].interest) < 1e-8 ? tracks[i - 1].rank : i + 1),
  );
  const cutoff = tracks[2]?.interest;
  return {
    provisional: tracks.length < 3,
    tracks: tracks.filter(
      (t, i) => i < 3 || (cutoff !== undefined && Math.abs(t.interest - cutoff) < 1e-8),
    ),
    uncertainties:
      locale === 'fr'
        ? [
            'Ces pistes reflètent tes intérêts déclarés, pas une probabilité de réussite.',
            'La disponibilité par campus et les conditions d’admission restent à confirmer.',
          ]
        : [
            'These paths reflect self-reported interests, not a probability of success.',
            'Campus availability and admission requirements still need confirmation.',
          ],
    narrative: '',
    model: 'rules-v1',
  };
}
