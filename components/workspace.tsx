'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import {
  Compass,
  ArrowUp,
  ArrowRight,
  Check,
  BookmarkSimple,
  ChatCircle,
  SignOut,
  Plus,
  Trash,
  X,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  Conversation as Schema,
  newConversation,
  domainIds,
  type Conversation,
  type DomainId,
  type MissionAttempt,
  type Locale,
} from '@/lib/contracts';
import { rankInterests } from '@/lib/orientation';
import { browserDb, authConfigured } from '@/lib/supabase';
import { Controls } from './controls';
import { AuthDialog } from './auth-dialog';
import { MissionPanel, missions } from './mission-panel';
import { ReportPanel, SourceLinks } from './report';
const storageKey = 'emsi-orientation-session-v1';
type Saved = { id: string; title: string; updated_at: string };
export function Workspace() {
  const [session, setSession] = useState<Conversation | null>(null),
    [user, setUser] = useState<string | null>(null),
    [authOpen, setAuthOpen] = useState(false),
    [saved, setSaved] = useState(false),
    [saveState, setSaveState] = useState(''),
    [history, setHistory] = useState<Saved[]>([]),
    [text, setText] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [tab, setTab] = useState('activity'),
    [config, setConfig] = useState<{ ai: boolean; auth: boolean } | null>(null),
    [mobileNav, setMobileNav] = useState(false);
  const [partial, setPartial] = useState('');
  const [partialSources, setPartialSources] = useState<string[]>([]);
  const abort = useRef<AbortController | null>(null),
    chatEnd = useRef<HTMLDivElement>(null),
    sessionRef = useRef(session),
    saveQueue = useRef(Promise.resolve()),
    userRef = useRef<string | null>(null);
  sessionRef.current = session;
  const locale = session?.profile.locale ?? 'fr',
    fr = locale === 'fr';
  useEffect(() => {
    let initial = newConversation();
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = Schema.safeParse(JSON.parse(raw));
        if (parsed.success) initial = parsed.data;
      }
    } catch {}
    if (localStorage.getItem('orientation-locale') === 'en') initial.profile.locale = 'en';
    const priorOwner = localStorage.getItem('orientation-owner');
    if (!priorOwner) setSession(initial);
    fetch('/api/config')
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setConfig({ ai: false, auth: false }));
    if (new URLSearchParams(location.search).has('authError'))
      setError('Authentication failed / Échec de connexion');
    if (!authConfigured()) {
      if (priorOwner) {
        localStorage.removeItem(storageKey);
        localStorage.removeItem('orientation-owner');
        setSession(newConversation());
      }
      return;
    }
    const db = browserDb();
    db.auth.getUser().then(({ data }) => {
      const id = data.user?.id ?? null;
      userRef.current = id;
      setUser(id);
      const owner = localStorage.getItem('orientation-owner');
      if (owner && owner === id) {
        setSession(initial);
        setSaved(true);
      }
      if (owner && owner !== id) {
        localStorage.removeItem(storageKey);
        setSession(newConversation());
        localStorage.removeItem('orientation-owner');
      }
    });
    const { data } = db.auth.onAuthStateChange((event, auth) => {
      const id = auth?.user.id ?? null;
      userRef.current = id;
      setUser(id);
      if (event === 'SIGNED_OUT') {
        abort.current?.abort();
        abort.current = null;
        setText('');
        setPartial('');
        setPartialSources([]);
        setBusy(false);
        setError('');
        localStorage.removeItem(storageKey);
        localStorage.removeItem('orientation-owner');
        setSession(newConversation());
        setSaved(false);
        setHistory([]);
      }
    });
    return () => {
      data.subscription.unsubscribe();
      abort.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (session) {
      localStorage.setItem(storageKey, JSON.stringify(session));
      localStorage.setItem('orientation-locale', locale);
    }
  }, [session, locale]);
  useEffect(() => {
    const messages = chatEnd.current?.parentElement;
    messages?.scrollTo({ top: messages.scrollHeight, behavior: 'instant' });
  }, [session?.messages.length, partial]);
  useEffect(() => {
    if (user) loadHistory();
  }, [user]);
  useEffect(() => {
    if (!saved || !user || !session) return;
    setSaveState('pending');
    const snapshot = session;
    const owner = user;
    const timer = setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        if (userRef.current !== owner) return;
        const ok = await persist(snapshot);
        if (ok) loadHistory();
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [session, saved, user]);
  async function loadHistory() {
    const owner = userRef.current;
    try {
      const r = await fetch('/api/conversations');
      if (r.ok) {
        const records = await r.json();
        if (owner && owner === userRef.current) setHistory(records);
      }
    } catch {}
  }
  async function persist(data: Conversation) {
    setSaveState('saving');
    try {
      const r = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw Error();
      setSaveState('saved');
      return true;
    } catch {
      setSaveState('error');
      return false;
    }
  }
  async function save() {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!session) return;
    localStorage.setItem('orientation-owner', user);
    const snapshot = session;
    const owner = user;
    let ok = false;
    saveQueue.current = saveQueue.current.then(async () => {
      if (userRef.current === owner) ok = await persist(snapshot);
    });
    await saveQueue.current;
    if (ok && userRef.current === owner) {
      setSaved(true);
      loadHistory();
    }
  }
  async function openConversation(id: string) {
    if (busy) return;
    try {
      const r = await fetch('/api/conversations?id=' + id);
      if (!r.ok) throw Error();
      const records = await r.json();
      const parsed = Schema.safeParse(records[0]?.data);
      if (!parsed.success) throw Error();
      setSession(parsed.data);
      setSaved(true);
      localStorage.setItem('orientation-owner', user!);
      setError('');
      setMobileNav(false);
    } catch {
      setError(
        fr ? 'Impossible de charger cette sauvegarde.' : 'Could not load this conversation.',
      );
    }
  }
  async function remove(id: string) {
    const deletingCurrent = session?.id === id;
    if (deletingCurrent) setSaved(false);
    try {
      // Finish already-started writes before deleting, so a late save cannot recreate the row.
      await saveQueue.current;
      const r = await fetch('/api/conversations', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!r.ok) throw Error();
      if (deletingCurrent) {
        setSaved(false);
        setSession(newConversation());
        localStorage.removeItem('orientation-owner');
      }
      loadHistory();
    } catch {
      if (deletingCurrent) setSaved(true);
      setError(fr ? 'La suppression a échoué.' : 'Deletion failed.');
    }
  }
  function fresh() {
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setPartial('');
    setSaved(false);
    setSaveState('');
    const next = newConversation();
    next.profile.locale = locale;
    setSession(next);
    localStorage.removeItem('orientation-owner');
    setError('');
  }
  function changeLocale(l: Locale) {
    setSession((s) =>
      s
        ? {
            ...s,
            profile: { ...s.profile, locale: l },
            report: s.report ? rankInterests(s.attempts, l) : null,
          }
        : s,
    );
  }
  async function complete(a: MissionAttempt) {
    const current = sessionRef.current;
    if (!current) return;
    const attempts = [...current.attempts.filter((x) => x.missionId !== a.missionId), a];
    const next = domainIds.find((id) => !attempts.some((x) => x.missionId === id));
    const updated: Conversation = {
      ...current,
      attempts,
      activeMission: next ?? a.missionId,
      stage: next ? 'missions' : 'report',
      report: next ? null : rankInterests(attempts, current.profile.locale),
    };
    setSession(updated);
    setTab('activity');
    if (!a.skipped && !busy) {
      let aiAvailable = config?.ai;
      if (aiAvailable === undefined) {
        try {
          const response = await fetch('/api/config', { signal: AbortSignal.timeout(5000) });
          if (response.ok) aiAvailable = (await response.json()).ai === true;
        } catch {
          /* The saved reflection remains available for a manual debrief. */
        }
      }
      if (aiAvailable && sessionRef.current?.id === updated.id && !abort.current) {
        void send(undefined, { conversation: updated, domain: a.missionId });
      }
    }
    if (!next) {
      try {
        const response = await fetch('/api/orientation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profile: updated.profile,
            attempts,
            messages: updated.messages.slice(-40),
          }),
        });
        if (response.ok) {
          const report = await response.json();
          setSession((s) =>
            s &&
            s.id === updated.id &&
            JSON.stringify(s.attempts) === JSON.stringify(attempts) &&
            JSON.stringify(s.messages) === JSON.stringify(updated.messages) &&
            s.profile.locale === updated.profile.locale
              ? { ...s, report }
              : s,
          );
        }
      } catch {
        /* The local deterministic report is preserved. */
      }
    }
  }
  async function report() {
    if (!session) return;
    setError('');
    try {
      const r = await fetch('/api/orientation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: session.profile,
          attempts: session.attempts,
          messages: session.messages.slice(-40),
        }),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      setSession((s) =>
        s?.id === session.id &&
        JSON.stringify(s.attempts) === JSON.stringify(session.attempts) &&
        JSON.stringify(s.messages) === JSON.stringify(session.messages) &&
        s.profile.locale === session.profile.locale
          ? { ...s, stage: 'report', report: data }
          : s,
      );
    } catch {
      setError(
        fr
          ? 'Bilan indisponible. Tes retours sont conservés.'
          : 'Report unavailable. Your reflections are preserved.',
      );
    }
  }
  async function send(
    question?: string,
    debrief?: { conversation: Conversation; domain: DomainId },
  ) {
    const current = debrief?.conversation ?? sessionRef.current;
    if (!current || busy || abort.current) return;
    const content = (question ?? text).trim();
    if (!content && !debrief) return;
    if (!debrief) setText('');
    setError('');
    setBusy(true);
    setPartial('');
    setPartialSources([]);
    setTab('chat');
    const messages = debrief
      ? current.messages
      : [
          ...current.messages,
          {
            id: crypto.randomUUID(),
            role: 'user' as const,
            content,
            sourceIds: [],
          },
        ].slice(-79);
    setSession((s) => (s ? { ...s, messages } : s));
    let generated = '',
      ids: string[] = [],
      done = false;
    const controller = new AbortController();
    abort.current = controller;
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: current.profile,
          attempts: current.attempts,
          messages: messages.slice(-40),
          followUpDomain: debrief?.domain,
        }),
        signal: controller.signal,
      });
      if (!r.ok) throw Error(r.status === 503 ? 'NOT_CONFIGURED' : 'REQUEST_FAILED');
      const reader = r.body!.getReader(),
        decoder = new TextDecoder();
      let pending = '';
      while (true) {
        const { done: finished, value } = await reader.read();
        pending += decoder.decode(value, { stream: !finished });
        const lines = pending.split('\n');
        pending = lines.pop() ?? '';
        for (const line of lines) {
          if (!line) continue;
          const event = JSON.parse(line);
          if (event.type === 'sources') {
            ids = event.ids;
            setPartialSources(ids);
          }
          if (event.type === 'delta') {
            generated += event.text;
            setPartial(generated);
          }
          if (event.type === 'error') throw Error('INTERRUPTED');
          if (event.type === 'done') {
            done = true;
            setSession((s) =>
              s?.id === current.id
                ? { ...s, versions: { ...s.versions, model: event.model ?? 'unknown' } }
                : s,
            );
          }
        }
        if (finished) break;
      }
      if (!done || !generated.trim()) throw Error('INTERRUPTED');
      setSession((s) =>
        s?.id === current.id
          ? {
              ...s,
              messages: [
                ...s.messages,
                {
                  id: crypto.randomUUID(),
                  role: 'assistant' as const,
                  content: generated,
                  sourceIds: ids,
                },
              ].slice(-80),
            }
          : s,
      );
    } catch (e) {
      if (abort.current !== controller) return;
      if (!debrief) setText(content);
      setError(
        e instanceof Error && e.message === 'NOT_CONFIGURED'
          ? fr
            ? 'Le service IA doit être configuré. Les missions restent disponibles.'
            : 'The AI service needs configuration. Missions remain available.'
          : debrief
            ? fr
              ? 'Le débrief est indisponible. Ton retour est conservé ; utilise « Discuter d’une mission » pour réessayer.'
              : 'Debrief unavailable. Your reflection is preserved; use “Discuss a mission” to retry.'
            : fr
              ? 'Réponse interrompue ou service indisponible. Ta question est conservée pour réessayer.'
              : 'Response interrupted or service unavailable. Your question is preserved for retry.',
      );
    } finally {
      if (abort.current === controller) {
        setBusy(false);
        setPartial('');
        abort.current = null;
      }
    }
  }
  if (!session)
    return (
      <main className="loading-shell" aria-busy="true">
        <div className="skeleton" />
        <div className="skeleton" />
        <p>EMSI Orientation</p>
      </main>
    );
  const active = missions.find((m) => m.id === session.activeMission)!;
  const saveLabel =
    saveState === 'saving'
      ? fr
        ? 'Sauvegarde…'
        : 'Saving…'
      : saveState === 'saved'
        ? fr
          ? 'Sauvegardé'
          : 'Saved'
        : saveState === 'error'
          ? fr
            ? 'Réessayer la sauvegarde'
            : 'Retry saving'
          : fr
            ? 'Sauvegarder'
            : 'Save';
  return (
    <div className="app-shell">
      <a href="#workspace-main" className="skip-link">
        {fr ? 'Aller au contenu' : 'Skip to content'}
      </a>
      <aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <Link href="/" className="brand">
            <Compass size={28} weight="duotone" />
            <span>
              EMSI <span className="muted">Orientation</span>
            </span>
          </Link>
          <button
            className="icon-button mobile-only"
            onClick={() => setMobileNav(false)}
            aria-label={fr ? 'Fermer le menu' : 'Close menu'}
          >
            <X size={20} />
          </button>
        </div>
        <button className="button secondary full" onClick={fresh} disabled={busy}>
          <Plus size={18} />
          {fr ? 'Nouvelle exploration' : 'New exploration'}
        </button>
        <div className="sidebar-section">
          <p>{fr ? 'Ton parcours' : 'Your journey'}</p>
          <button
            className={`nav-row ${session.stage === 'profile' ? 'active' : ''}`}
            onClick={() => setSession({ ...session, stage: 'profile' })}
          >
            {fr ? 'Point de départ' : 'Starting point'}
          </button>
          {missions.map((m) => {
            const attempt = session.attempts.find((a) => a.missionId === m.id);
            return (
              <button
                className={`nav-row ${session.stage === 'missions' && session.activeMission === m.id ? 'active' : ''}`}
                key={m.id}
                disabled={session.stage === 'profile'}
                onClick={() => {
                  setSession({ ...session, stage: 'missions', activeMission: m.id });
                  setTab('activity');
                  setMobileNav(false);
                }}
              >
                <span>{m.name[locale]}</span>
                {attempt && (
                  <span
                    className="completion"
                    aria-label={
                      attempt.skipped ? (fr ? 'Passée' : 'Skipped') : fr ? 'Terminée' : 'Completed'
                    }
                  >
                    {attempt.skipped ? '−' : <Check size={16} />}
                  </span>
                )}
              </button>
            );
          })}
          <button
            className={`nav-row ${session.stage === 'report' ? 'active' : ''}`}
            onClick={() => {
              report();
              setTab('activity');
            }}
            disabled={!session.attempts.length}
          >
            {fr ? 'Mes pistes' : 'My paths'}
          </button>
        </div>
        {user && (
          <div className="sidebar-section history">
            <p>{fr ? 'Conversations sauvegardées' : 'Saved conversations'}</p>
            {!history.length && (
              <span className="muted small">
                {fr ? 'Aucune sauvegarde pour le moment' : 'No saved conversations yet'}
              </span>
            )}
            {history.map((h) => (
              <div className="history-row" key={h.id}>
                <button onClick={() => openConversation(h.id)} disabled={busy}>
                  {h.title}
                </button>
                <button
                  className="icon-button"
                  aria-label={(fr ? 'Supprimer ' : 'Delete ') + h.title}
                  onClick={() => remove(h.id)}
                >
                  <Trash size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="sidebar-footer">
          <span className="small muted">
            {user
              ? fr
                ? 'Compte connecté'
                : 'Signed in'
              : fr
                ? 'Session invitée'
                : 'Guest session'}
          </span>
          {user ? (
            <button
              className="text-button"
              onClick={async () => {
                const result = await browserDb().auth.signOut();
                if (result.error) setError(fr ? 'Déconnexion impossible.' : 'Sign-out failed.');
              }}
            >
              <SignOut size={18} />
              {fr ? 'Se déconnecter' : 'Sign out'}
            </button>
          ) : (
            <button className="text-button" onClick={() => setAuthOpen(true)}>
              {fr ? 'Se connecter' : 'Sign in'}
            </button>
          )}
          <small>
            {fr ? 'Projet indépendant · sources EMSI' : 'Independent project · EMSI sources'}
          </small>
        </div>
      </aside>
      <div className="workspace">
        <header className="workspace-header">
          <button
            className="icon-button mobile-only"
            onClick={() => setMobileNav(true)}
            aria-label={fr ? 'Ouvrir le menu' : 'Open menu'}
          >
            <Compass size={24} />
          </button>
          <div>
            <span className="quiet-label">
              {fr ? 'Exploration personnelle' : 'Personal exploration'}
            </span>
            <h1>
              {session.stage === 'profile'
                ? fr
                  ? 'Commençons par toi'
                  : 'Start with you'
                : session.stage === 'report'
                  ? fr
                    ? 'Ta prochaine direction'
                    : 'Your next direction'
                  : fr
                    ? 'Essaie, observe, découvre'
                    : 'Try, observe, discover'}
            </h1>
          </div>
          <div className="header-end">
            <Controls locale={locale} onLocale={changeLocale} />
            <button className="button secondary save-button" onClick={save} disabled={busy}>
              <BookmarkSimple size={18} />
              <span>{saveLabel}</span>
            </button>
          </div>
        </header>
        <main id="workspace-main">
          {saveState === 'error' && (
            <p role="alert" className="notice">
              {fr
                ? 'Sauvegarde en ligne échouée. Le brouillon reste dans ce navigateur.'
                : 'Cloud save failed. Your draft remains in this browser.'}
            </p>
          )}
          <Tabs.Root value={tab} onValueChange={setTab} className="workspace-tabs">
            <Tabs.List className="mobile-tabs" aria-label={fr ? 'Espace de travail' : 'Workspace'}>
              <Tabs.Trigger value="activity">{fr ? 'Exploration' : 'Explore'}</Tabs.Trigger>
              <Tabs.Trigger value="chat">{fr ? 'Conversation' : 'Conversation'}</Tabs.Trigger>
            </Tabs.List>
            <div className="workspace-columns">
              <Tabs.Content value="activity" forceMount className="activity-column">
                <div className="activity-inner">
                  {session.stage === 'profile' ? (
                    <section className="profile-panel">
                      <span className="quiet-label">
                        {fr
                          ? 'Un point de départ, pas une étiquette'
                          : 'A starting point, not a label'}
                      </span>
                      <h2>{fr ? 'Qu’est-ce qui t’intéresse ?' : 'What interests you?'}</h2>
                      <p>
                        {fr
                          ? 'Quelques repères pour adapter les missions. Tu peux encore découvrir ce que tu aimes.'
                          : 'A few details to adapt the missions. It is fine to still be discovering what you enjoy.'}
                      </p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setSession({ ...session, stage: 'missions' });
                        }}
                      >
                        <fieldset>
                          <legend>{fr ? 'Ton niveau actuel' : 'Your current level'}</legend>
                          <div className="level-options">
                            {(['bac', 'prepa'] as const).map((level) => (
                              <label key={level} data-selected={session.profile.level === level}>
                                <input
                                  type="radio"
                                  name="level"
                                  value={level}
                                  checked={session.profile.level === level}
                                  onChange={() =>
                                    setSession({
                                      ...session,
                                      profile: { ...session.profile, level },
                                    })
                                  }
                                />
                                <strong>
                                  {level === 'bac'
                                    ? fr
                                      ? 'Lycée / après le bac'
                                      : 'High school / after graduation'
                                    : fr
                                      ? 'Cycle préparatoire'
                                      : 'Preparatory studies'}
                                </strong>
                                <span>
                                  {level === 'bac'
                                    ? fr
                                      ? 'Découvrir sans prérequis'
                                      : 'Explore without prerequisites'
                                    : fr
                                      ? 'Approfondir les compromis'
                                      : 'Explore deeper trade-offs'}
                                </span>
                              </label>
                            ))}
                          </div>
                        </fieldset>
                        {(['interests', 'experiences', 'constraints'] as const).map((key, i) => (
                          <label key={key}>
                            {
                              [
                                fr ? 'Les activités qui te plaisent' : 'Activities you enjoy',
                                fr ? 'Ce que tu as déjà essayé' : 'Things you have tried',
                                fr
                                  ? 'Tes contraintes, si tu le souhaites'
                                  : 'Constraints, if you wish',
                              ][i]
                            }
                            <textarea
                              maxLength={1200}
                              rows={i === 0 ? 3 : 2}
                              value={session.profile[key]}
                              onChange={(e) =>
                                setSession({
                                  ...session,
                                  profile: { ...session.profile, [key]: e.target.value },
                                })
                              }
                              placeholder={
                                [
                                  fr
                                    ? 'Construire, coder, organiser, comprendre…'
                                    : 'Building, coding, organising, understanding…',
                                  fr
                                    ? 'Un projet, un club, une activité personnelle…'
                                    : 'A project, a club, a personal activity…',
                                  fr
                                    ? 'Ville, mobilité, budget, besoins particuliers…'
                                    : 'Location, mobility, budget, access needs…',
                                ][i]
                              }
                            />
                          </label>
                        ))}
                        <button className="button primary">
                          {fr ? 'Entrer dans l’atelier' : 'Enter the workshop'}
                          <ArrowRight size={18} />
                        </button>
                      </form>
                      <p className="privacy-note">
                        {fr
                          ? 'Ton brouillon reste dans ce navigateur. Les questions au chatbot sont envoyées au fournisseur IA. La sauvegarde en ligne demande une connexion.'
                          : 'Your draft stays in this browser. Chat questions are sent to the AI provider. Cloud saving requires sign-in.'}
                      </p>
                    </section>
                  ) : session.stage === 'missions' ? (
                    <MissionPanel
                      key={session.id + active.id + session.profile.level}
                      mission={active}
                      profile={session.profile}
                      previous={session.attempts.find((a) => a.missionId === active.id)}
                      draft={session.softwareDraft}
                      trussDraft={session.trussDraft}
                      factoryDraft={session.factoryDraft}
                      circuitDraft={session.circuitDraft}
                      automationDraft={session.automationDraft}
                      financeDraft={session.financeDraft}
                      onFinanceDraft={(financeDraft) =>
                        setSession((current) =>
                          current?.id === session.id ? { ...current, financeDraft } : current,
                        )
                      }
                      onAutomationDraft={(automationDraft) =>
                        setSession((current) =>
                          current?.id === session.id ? { ...current, automationDraft } : current,
                        )
                      }
                      onCircuitDraft={(circuitDraft) =>
                        setSession((current) =>
                          current?.id === session.id ? { ...current, circuitDraft } : current,
                        )
                      }
                      onFactoryDraft={(factoryDraft) =>
                        setSession((current) =>
                          current?.id === session.id ? { ...current, factoryDraft } : current,
                        )
                      }
                      onTrussDraft={(trussDraft) =>
                        setSession((current) =>
                          current?.id === session.id ? { ...current, trussDraft } : current,
                        )
                      }
                      onDraft={(softwareDraft) =>
                        setSession((current) =>
                          current?.id === session.id ? { ...current, softwareDraft } : current,
                        )
                      }
                      onComplete={complete}
                      onSkip={() =>
                        complete({
                          missionId: active.id,
                          difficulty: session.profile.level,
                          answers: active.fields.map((f) => f.initial),
                          helpUsed: false,
                          skipped: true,
                          reflection: { enjoyment: null, curiosity: null, repeat: null },
                        })
                      }
                    />
                  ) : (
                    <ReportPanel
                      report={session.report ?? rankInterests(session.attempts, locale)}
                      locale={locale}
                      onEdit={(id) =>
                        setSession({ ...session, stage: 'missions', activeMission: id })
                      }
                      onAsk={(q) => send(q)}
                    />
                  )}
                </div>
              </Tabs.Content>
              <Tabs.Content value="chat" forceMount className="chat-column">
                <div className="chat-heading">
                  <ChatCircle size={20} />
                  <h2>{fr ? 'On en parle ?' : 'Let’s talk it through'}</h2>
                  <span>{fr ? 'Programmes & matières' : 'Programmes & subjects'}</span>
                </div>
                <div className="chat-messages" aria-live="polite" aria-relevant="additions text">
                  {session.attempts.some((a) => !a.skipped) && (
                    <details className="chat-intro">
                      <summary>{fr ? 'Discuter d’une mission' : 'Discuss a mission'}</summary>
                      <p>
                        {fr
                          ? 'Après ton retour, le conseiller te pose une question sur ton expérience. Tu peux passer la question et continuer les missions. Pour intégrer tes réponses au bilan, ouvre « Mes pistes ».'
                          : 'After your reflection, the guide asks about your experience. You can skip the question and continue the missions. Open “My paths” to include your answers in the report.'}
                      </p>
                      <div className="suggestions">
                        {session.attempts
                          .filter((a) => !a.skipped)
                          .map((a) => (
                            <button
                              key={a.missionId}
                              disabled={busy}
                              onClick={() =>
                                send(undefined, { conversation: session, domain: a.missionId })
                              }
                            >
                              {missions.find((m) => m.id === a.missionId)!.name[locale]}
                            </button>
                          ))}
                      </div>
                    </details>
                  )}
                  {!session.messages.length && (
                    <div className="chat-intro">
                      <Compass size={32} weight="duotone" />
                      <h3>
                        {fr ? 'Une question ouvre souvent une piste' : 'A question can open a path'}
                      </h3>
                      <p>
                        {fr
                          ? 'Je peux t’aider à comprendre les filières, les matières et les bases utiles pour commencer.'
                          : 'I can help you understand the fields, subjects and useful foundations.'}
                      </p>
                      <div className="suggestions">
                        {[
                          fr
                            ? 'Quelle différence entre génie civil et industriel ?'
                            : 'How do civil and industrial engineering differ?',
                          fr ? 'C’est quoi la géotechnique ?' : 'What is geotechnics?',
                          fr
                            ? 'Quelles bases pour apprendre à programmer ?'
                            : 'What foundations help with programming?',
                        ].map((q) => (
                          <button key={q} onClick={() => send(q)} disabled={busy}>
                            {q}
                            <ArrowUp size={16} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {session.messages.map((m) => (
                    <article key={m.id} className={`message message-${m.role}`}>
                      <span className="message-author">
                        {m.role === 'user' ? (fr ? 'Toi' : 'You') : fr ? 'Conseiller' : 'Guide'}
                      </span>
                      <p>{m.content.replace(/https?:\/\/\S+/g, '')}</p>
                      {m.role === 'assistant' && <SourceLinks ids={m.sourceIds} locale={locale} />}
                    </article>
                  ))}
                  {busy && (
                    <article className="message message-assistant" aria-busy="true">
                      <span className="message-author">{fr ? 'Conseiller' : 'Guide'}</span>
                      {partial ? (
                        <p>{partial.replace(/https?:\/\/\S+/g, '')}</p>
                      ) : (
                        <div className="response-skeleton">
                          <span />
                          <span />
                          <span />
                        </div>
                      )}
                      <SourceLinks ids={partialSources} locale={locale} />
                    </article>
                  )}
                  <div ref={chatEnd} />
                </div>
                {error && (
                  <div role="alert" className="chat-error">
                    <WarningCircle size={20} />
                    <span>{error}</span>
                    <button
                      className="icon-button"
                      onClick={() => setError('')}
                      aria-label={fr ? 'Fermer le message' : 'Dismiss message'}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
                <form
                  className="chat-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send();
                  }}
                >
                  <label className="sr-only" htmlFor="chat-question">
                    {fr ? 'Ta question' : 'Your question'}
                  </label>
                  <textarea
                    id="chat-question"
                    rows={2}
                    maxLength={3000}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={
                      fr
                        ? 'Une matière, un métier, une hésitation…'
                        : 'A subject, a career, a question…'
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                  />
                  {busy ? (
                    <button
                      type="button"
                      className="send-button"
                      onClick={() => abort.current?.abort()}
                      aria-label={fr ? 'Arrêter la réponse' : 'Stop response'}
                    >
                      <X size={20} />
                    </button>
                  ) : (
                    <button
                      className="send-button"
                      disabled={!text.trim()}
                      aria-label={fr ? 'Envoyer' : 'Send'}
                    >
                      <ArrowUp size={20} />
                    </button>
                  )}
                </form>
                <p className="chat-disclaimer">
                  {config && !config.ai
                    ? fr
                      ? 'API IA à configurer. Les missions sont disponibles.'
                      : 'AI API needs configuration. Missions are available.'
                    : fr
                      ? 'Réponses à vérifier avec les sources. Aucun choix n’est définitif.'
                      : 'Check answers against sources. No choice is final.'}
                </p>
              </Tabs.Content>
            </div>
          </Tabs.Root>
        </main>
      </div>
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} locale={locale} />
    </div>
  );
}
