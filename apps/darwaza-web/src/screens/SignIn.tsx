import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { signIn } from '../api.ts';
import type { ApiError } from '../api.ts';
import { COPY } from '../copy.ts';
import { setUserId } from '../session.ts';
import { FormError, Title, useMountedRef } from '../ui.tsx';

export function SignIn(): ReactNode {
  const id = useId();
  const mounted = useMountedRef();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    // The email goes exactly as typed: no trimming, no lowercasing.
    const result = await signIn({ email });
    if (result.ok) {
      setUserId(result.data.userId);
      // Left already (Back, or a host changed the hash): keep the session, do not navigate.
      if (mounted.current) window.location.hash = '#/home';
      return;
    }
    setBusy(false);
    setError(result.error);
  }

  return (
    <section className="screen">
      <Title>{COPY.signInTitle}</Title>
      <p className="banner">{COPY.demoBanner}</p>
      <form className="card form" noValidate onSubmit={submit}>
        <div className="field">
          <label htmlFor={`${id}-email`}>{COPY.emailLabel}</label>
          <input
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            name="email"
            data-testid="signin-email"
            aria-label={COPY.emailLabel}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <button
          className="btn"
          type="submit"
          data-testid="signin-submit"
          aria-label={COPY.signInButton}
          disabled={busy}
        >
          {busy ? COPY.signingIn : COPY.signInButton}
        </button>
        <FormError error={error} />
      </form>
    </section>
  );
}
