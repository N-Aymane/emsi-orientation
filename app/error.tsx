'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="loading-shell">
      <h1>Exploration interrompue / Exploration interrupted</h1>
      <p>Ton brouillon reste dans ce navigateur. Your draft remains in this browser.</p>
      <button className="button primary" onClick={reset}>
        Réessayer / Try again
      </button>
    </main>
  );
}
