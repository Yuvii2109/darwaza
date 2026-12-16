import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { signUp } from '../api.ts';
import type { ApiError } from '../api.ts';
import { COPY } from '../copy.ts';
import { setUserId } from '../session.ts';
import { FormError, Title, useMountedRef } from '../ui.tsx';

export function SignUp(): ReactNode {
  const id = useId();
  const mounted = useMountedRef();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await signUp({ email, name });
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
      <Title>{COPY.signUpTitle}</Title>
      <p className="banner">{COPY.demoBanner}</p>
      <form className="card form" noValidate onSubmit={submit}>
        <div className="field">
          <label htmlFor={`${id}-email`}>{COPY.emailLabel}</label>
          <input
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            name="email"
            data-testid="signup-email"
            aria-label={COPY.emailLabel}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-name`}>{COPY.nameLabel}</label>
          <input
            id={`${id}-name`}
            type="text"
            autoComplete="name"
            name="name"
            data-testid="signup-name"
            aria-label={COPY.nameLabel}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <button
          className="btn"
          type="submit"
          data-testid="signup-submit"
          aria-label={COPY.signUpButton}
          disabled={busy}
        >
          {busy ? COPY.signingUp : COPY.signUpButton}
        </button>
        <FormError error={error} />
      </form>
    </section>
  );
}
