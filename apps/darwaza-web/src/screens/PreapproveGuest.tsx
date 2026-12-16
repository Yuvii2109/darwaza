import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { GUEST_WHEN } from '../constants.ts';
import { preapproveGuest } from '../api.ts';
import type { ApiError, GuestPassCreated } from '../api.ts';
import { COPY } from '../copy.ts';
import { BackHome, FormError, Title, useMountedRef } from '../ui.tsx';

type GuestWhen = (typeof GUEST_WHEN)[number];

const WHEN_TEXT: Record<GuestWhen, string> = {
  today: COPY.today,
  tomorrow: COPY.tomorrow,
};

export interface PreapproveGuestProps {
  /** Called with the 201 body before the screen opens the new pass. */
  onCreated?: (pass: GuestPassCreated) => void;
}

export function PreapproveGuest({ onCreated }: PreapproveGuestProps): ReactNode {
  const id = useId();
  const mounted = useMountedRef();
  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [when, setWhen] = useState<string>(GUEST_WHEN[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    // Values go as typed: the server checks them.
    const result = await preapproveGuest({ guestName, phone, when });
    if (result.ok) {
      onCreated?.(result.data);
      // Left already (Back, or a host changed the hash): keep the pass, do not navigate.
      if (mounted.current) window.location.hash = `#/guests/${result.data.passId}/pass`;
      return;
    }
    setBusy(false);
    setError(result.error);
  }

  return (
    <section className="screen">
      <BackHome />
      <Title>{COPY.guestTitle}</Title>
      <form className="card form" noValidate onSubmit={submit}>
        <div className="field">
          <label htmlFor={`${id}-name`}>{COPY.guestNameLabel}</label>
          <input
            id={`${id}-name`}
            type="text"
            autoComplete="off"
            name="guestName"
            data-testid="guest-name"
            aria-label={COPY.guestNameLabel}
            value={guestName}
            onChange={(event) => setGuestName(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-phone`}>{COPY.phoneLabel}</label>
          <input
            id={`${id}-phone`}
            type="tel"
            autoComplete="off"
            name="phone"
            data-testid="guest-phone"
            aria-label={COPY.phoneLabel}
            aria-describedby={`${id}-phone-hint`}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
          <p className="hint" id={`${id}-phone-hint`}>
            {COPY.phoneHint}
          </p>
        </div>
        <div className="field">
          <label htmlFor={`${id}-when`}>{COPY.whenLabel}</label>
          <select
            id={`${id}-when`}
            name="when"
            data-testid="guest-when"
            aria-label={COPY.whenLabel}
            value={when}
            onChange={(event) => setWhen(event.target.value)}
          >
            {GUEST_WHEN.map((value) => (
              <option key={value} value={value}>
                {WHEN_TEXT[value]}
              </option>
            ))}
          </select>
        </div>
        <button
          className="btn"
          type="submit"
          data-testid="guest-submit"
          aria-label={COPY.preapproveButton}
          disabled={busy}
        >
          {busy ? COPY.saving : COPY.preapproveButton}
        </button>
        <FormError error={error} />
      </form>
    </section>
  );
}
