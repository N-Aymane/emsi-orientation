'use client';
import type { Locale, OrientationReport, DomainId } from '@/lib/contracts';
import { missions } from '@/lib/missions';
import { sources } from '@/lib/rag';
export function SourceLinks({ ids, locale }: { ids: string[]; locale: Locale }) {
  const matched = sources.filter((s) => ids.includes(s.id));
  if (!matched.length) return null;
  return (
    <div className="sources">
      <span>{locale === 'fr' ? 'Sources consultées' : 'Sources consulted'}</span>
      {matched.map((s) => (
        <a key={s.id} href={s.url} target="_blank" rel="noreferrer">
          {s.titre}
        </a>
      ))}
    </div>
  );
}
export function ReportPanel({
  report,
  locale,
  onEdit,
  onAsk,
}: {
  report: OrientationReport;
  locale: Locale;
  onEdit: (id: DomainId) => void;
  onAsk: (q: string) => void;
}) {
  const fr = locale === 'fr';
  return (
    <section className="report-panel">
      <span className="quiet-label">{fr ? 'Ton exploration' : 'Your exploration'}</span>
      <h2>{fr ? 'Des pistes à approfondir' : 'Paths worth exploring'}</h2>
      <p>
        {report.provisional
          ? fr
            ? 'Ce bilan est provisoire : moins de trois domaines ont reçu un retour.'
            : 'This report is provisional: fewer than three fields have reflections.'
          : fr
            ? 'Ces pistes suivent ton ressenti après les missions. Elles peuvent évoluer avec tes découvertes.'
            : 'These paths follow your reflections after the missions. They can evolve as you explore.'}
      </p>
      {!report.tracks.length && (
        <div className="empty-state">
          {fr
            ? 'Donne ton ressenti sur une mission pour découvrir tes premières pistes.'
            : 'Reflect on a mission to discover your first paths.'}
        </div>
      )}
      {report.tracks.map((t) => {
        const m = missions.find((m) => m.id === t.domain)!;
        return (
          <article className="track" key={t.domain}>
            <span className="track-rank">{t.rank}</span>
            <div>
              <h3>{m.name[locale]}</h3>
              <p>{t.observations.join(' ')}</p>
              <p>
                {fr ? 'À essayer : ' : 'Try next: '}
                {t.nextActivity}
              </p>
              <div className="track-actions">
                <button className="text-button" onClick={() => onEdit(t.domain)}>
                  {fr ? 'Revoir mon retour' : 'Edit my reflection'}
                </button>
                <button
                  className="text-button"
                  onClick={() =>
                    onAsk(
                      fr
                        ? `Que vais-je étudier en ${m.name.fr} et quelles bases préparer ?`
                        : `What would I study in ${m.name.en}, and how can I prepare?`,
                    )
                  }
                >
                  {fr ? 'Comprendre le programme' : 'Explore the programme'}
                </button>
              </div>
              <SourceLinks ids={t.sourceIds} locale={locale} />
            </div>
          </article>
        );
      })}
      {report.narrative && (
        <div className="report-narrative">
          <h3>{fr ? 'Pour poursuivre ta réflexion' : 'To continue your exploration'}</h3>
          <p>{report.narrative.replace(/https?:\/\/\S+/g, '')}</p>
        </div>
      )}
      <div className="report-caveats">
        {report.uncertainties.map((s) => (
          <p key={s}>{s}</p>
        ))}
      </div>
    </section>
  );
}
