'use client';
import Link from 'next/link';
import {
  ArrowUpRight,
  ArrowRight,
  Compass,
  Bridge,
  Factory,
  Code,
  Lightning,
  Cpu,
  ChartLine,
  Check,
} from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/contracts';
import { Controls } from './controls';
const names = {
  fr: [
    'Génie civil',
    'Génie industriel',
    'Informatique & réseaux',
    'Génie électrique',
    'Automatisme industriel',
    'Génie financier',
  ],
  en: [
    'Civil engineering',
    'Industrial engineering',
    'Computing & networks',
    'Electrical engineering',
    'Industrial automation',
    'Financial engineering',
  ],
};
const icons = [Bridge, Factory, Code, Lightning, Cpu, ChartLine];
export function Landing() {
  const [locale, setLocale] = useState<Locale>('fr');
  useEffect(() => {
    if (localStorage.getItem('orientation-locale') === 'en') setLocale('en');
  }, []);
  function lang(l: Locale) {
    setLocale(l);
    localStorage.setItem('orientation-locale', l);
  }
  const fr = locale === 'fr';
  return (
    <main className="landing">
      <a href="#main" className="skip-link">
        {fr ? 'Aller au contenu' : 'Skip to content'}
      </a>
      <header className="site-header">
        <Link className="brand" href="/">
          <Compass size={28} weight="duotone" />
          <span>
            EMSI <span className="muted">Orientation</span>
          </span>
        </Link>
        <div className="header-end">
          <a href="#approach" className="plain-link">
            {fr ? 'Le parcours' : 'How it works'}
          </a>
          <Controls locale={locale} onLocale={lang} />
        </div>
      </header>
      <section className="hero" id="main">
        <div className="hero-copy">
          <div className="eyebrow">
            {fr ? 'Ton avenir mérite une exploration' : 'Your future deserves exploration'}
          </div>
          <h1>
            {fr ? (
              <>
                Trouve ta façon
                <br />
                d’être ingénieur
              </>
            ) : (
              <>
                Find your way
                <br />
                into engineering
              </>
            )}
          </h1>
          <p className="hero-sub">
            {fr
              ? 'Essaie six univers, découvre ce qui te plaît et pose tes questions sur les formations EMSI.'
              : 'Try six fields, discover what you enjoy, and ask about EMSI programmes.'}
          </p>
          <Link className="button primary" href="/explore">
            {fr ? 'Explorer' : 'Start exploring'}
            <ArrowUpRight size={20} />
          </Link>
        </div>
        <div
          className="hero-lab"
          aria-label={
            fr ? 'Aperçu de la mission de génie civil' : 'Preview of the civil engineering mission'
          }
        >
          <div className="lab-top">
            <span>
              <Bridge size={20} />
              {fr ? 'Dans l’atelier' : 'Inside the workshop'}
            </span>
            <span className="quiet-label">{fr ? 'Génie civil' : 'Civil engineering'}</span>
          </div>
          <div className="bridge-scene">
            <div className="river" />
            <div className="land left" />
            <div className="land right" />
            <div className="bridge-deck" />
            <div className="bridge-beam beam-one" />
            <div className="bridge-beam beam-two" />
            <div className="bridge-beam beam-three" />
            <div className="bridge-beam beam-four" />
            <div className="bridge-pier pier-one" />
            <div className="bridge-pier pier-two" />
            <div className="load-block" />
            <span className="span-measure">20 m</span>
          </div>
          <div className="lab-caption">
            <h2>{fr ? 'Et si on construisait un passage ?' : 'What if we built a crossing?'}</h2>
            <p>
              {fr
                ? 'Une structure. Quelques contraintes. Plusieurs façons de réfléchir.'
                : 'One structure. A few constraints. Different ways to think.'}
            </p>
          </div>
          <div className="lab-bottom">
            <span>
              <Check size={16} />
              {fr ? 'Pas de prérequis' : 'No prerequisites'}
            </span>
            <span>{fr ? 'Simulation pédagogique' : 'Educational simulation'}</span>
          </div>
        </div>
      </section>
      <section className="field-strip" aria-label={fr ? 'Les six domaines' : 'The six fields'}>
        {names[locale].map((name, i) => {
          const Icon = icons[i];
          return (
            <span key={name}>
              <Icon size={20} />
              {name}
            </span>
          );
        })}
      </section>
      <section id="approach" className="approach">
        <div>
          <h2>{fr ? 'Comprendre ce qui te donne envie' : 'Understand what makes you curious'}</h2>
          <p>
            {fr
              ? 'Tu n’as pas besoin d’avoir déjà choisi. Commence par essayer.'
              : 'You do not need to have chosen yet. Start by trying.'}
          </p>
        </div>
        <ol>
          <li>
            <span className="step-mark">
              <Compass size={22} />
            </span>
            <div>
              <h3>{fr ? 'Raconte ton point de départ' : 'Tell us where you are'}</h3>
              <p>
                {fr
                  ? 'Ton niveau, tes envies et ce que tu as déjà essayé.'
                  : 'Your level, interests and what you have already tried.'}
              </p>
            </div>
          </li>
          <li>
            <span className="step-mark">
              <Cpu size={22} />
            </span>
            <div>
              <h3>{fr ? 'Entre dans les missions' : 'Explore the missions'}</h3>
              <p>
                {fr
                  ? 'Six défis courts, puis ton ressenti. Environ 15 à 20 minutes, à ton rythme.'
                  : 'Six short challenges, followed by your reflection. Around 15 to 20 minutes, at your pace.'}
              </p>
            </div>
          </li>
          <li>
            <span className="step-mark">
              <ArrowRight size={22} />
            </span>
            <div>
              <h3>{fr ? 'Discute de tes pistes' : 'Talk through your paths'}</h3>
              <p>
                {fr
                  ? 'Un bilan expliqué, les programmes et des réponses avec leurs sources.'
                  : 'An explained report, programmes and answers with their sources.'}
              </p>
            </div>
          </li>
        </ol>
      </section>
      <footer className="site-footer">
        <span>EMSI Orientation</span>
        <p>
          {fr
            ? 'Projet indépendant d’aide à l’orientation. Les missions explorent tes intérêts, pas tes aptitudes.'
            : 'Independent orientation project. Missions explore your interests, not your aptitude.'}
        </p>
        <a href="https://emsi.ma/" target="_blank" rel="noreferrer">
          {fr ? 'Site officiel EMSI' : 'Official EMSI website'}
          <ArrowUpRight size={16} />
        </a>
      </footer>
    </main>
  );
}
