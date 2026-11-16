'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { X, GoogleLogo, EnvelopeSimple } from '@phosphor-icons/react';
import { useState } from 'react';
import { browserDb, authConfigured } from '@/lib/supabase';
import type { Locale } from '@/lib/contracts';
export function AuthDialog({
  open,
  onOpenChange,
  locale,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  locale: Locale;
}) {
  const fr = locale === 'fr';
  const [email, setEmail] = useState(''),
    [status, setStatus] = useState(''),
    [busy, setBusy] = useState(false);
  async function login(google = false) {
    setBusy(true);
    setStatus('');
    try {
      const db = browserDb();
      if (google) {
        const { error } = await db.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: location.origin + '/auth/callback' },
        });
        if (error) throw error;
      } else {
        const { error } = await db.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: location.origin + '/auth/callback' },
        });
        if (error) throw error;
        setStatus(
          fr
            ? 'Vérifie ta boîte email pour ouvrir le lien de connexion.'
            : 'Check your email for the sign-in link.',
        );
      }
    } catch {
      setStatus(
        fr
          ? 'Connexion indisponible. Ton brouillon reste dans ce navigateur.'
          : 'Sign-in unavailable. Your draft stays in this browser.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title>{fr ? 'Garder ton exploration' : 'Keep your exploration'}</Dialog.Title>
          <Dialog.Description>
            {fr
              ? 'Connecte-toi pour sauvegarder et retrouver tes conversations sur un autre appareil.'
              : 'Sign in to save and find your conversations on another device.'}
          </Dialog.Description>
          <Dialog.Close className="icon-button dialog-close" aria-label={fr ? 'Fermer' : 'Close'}>
            <X size={20} />
          </Dialog.Close>
          {!authConfigured() ? (
            <p className="notice">
              {fr
                ? 'La connexion nécessite la configuration Supabase. Tu peux poursuivre comme invité.'
                : 'Sign-in requires Supabase configuration. You can continue as a guest.'}
            </p>
          ) : (
            <>
              <button className="button secondary full" disabled={busy} onClick={() => login(true)}>
                <GoogleLogo size={20} />
                {fr ? 'Continuer avec Google' : 'Continue with Google'}
              </button>
              <div className="or">{fr ? 'ou par email' : 'or by email'}</div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  login();
                }}
              >
                <label>
                  {fr ? 'Adresse email' : 'Email address'}
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </label>
                <button className="button primary full" disabled={busy}>
                  <EnvelopeSimple size={18} />
                  {busy
                    ? fr
                      ? 'Envoi…'
                      : 'Sending…'
                    : fr
                      ? 'Recevoir un lien'
                      : 'Send sign-in link'}
                </button>
              </form>
            </>
          )}
          {status && <p role="status">{status}</p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
