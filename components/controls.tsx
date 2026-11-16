'use client';
import { Moon, Sun, Translate } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/contracts';
export function Controls({ locale, onLocale }: { locale: Locale; onLocale: (l: Locale) => void }) {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const saved = localStorage.getItem('orientation-theme');
    if (saved) {
      const value = saved === 'dark';
      setDark(value);
      document.documentElement.dataset.theme = saved;
    }
  }, []);
  function toggle() {
    const next = !(dark ?? matchMedia('(prefers-color-scheme: dark)').matches);
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    localStorage.setItem('orientation-theme', next ? 'dark' : 'light');
  }
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <div className="controls">
      <button
        className="icon-button locale"
        onClick={() => onLocale(locale === 'fr' ? 'en' : 'fr')}
        aria-label={locale === 'fr' ? 'Switch to English' : 'Passer en français'}
      >
        <Translate size={18} />
        {locale === 'fr' ? 'EN' : 'FR'}
      </button>
      <button
        className="icon-button"
        onClick={toggle}
        aria-label={locale === 'fr' ? 'Changer le thème' : 'Change theme'}
      >
        {dark ? <Sun size={20} /> : <Moon size={20} />}
      </button>
    </div>
  );
}
