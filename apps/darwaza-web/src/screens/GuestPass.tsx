import { useState } from 'react';
import type { ReactNode } from 'react';
import { getGuestPass } from '../api.ts';
import type { ApiError, GuestPassCreated, GuestPassView } from '../api.ts';
import { COPY } from '../copy.ts';
import { BackHome, FormError, Title } from '../ui.tsx';

export interface GuestPassProps {
  passId: string;
  /** The pass just created on the pre-approve screen, if any. */
  lastPass: GuestPassCreated | null;
}

export function GuestPass({ passId, lastPass }: GuestPassProps): ReactNode {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [pass, setPass] = useState<GuestPassView | null>(null);

  // The pass is fetched only when the user taps Show QR.
  async function show(): Promise<void> {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await getGuestPass(passId);
    setBusy(false);
    if (result.ok) setPass(result.data);
    else setError(result.error);
  }

  const known = pass ?? (lastPass !== null && lastPass.passId === passId ? lastPass : null);

  return (
    <section className="screen">
      <BackHome />
      <Title>{COPY.passTitle}</Title>
      <div className="card pass">
        {known === null ? (
          <p>
            {COPY.passPrefix}
            {passId}
          </p>
        ) : (
          <>
            <p className="pass-guest">
              {COPY.guestPrefix}
              {known.guestName}
            </p>
            <p data-testid="pass-valid-on">
              {COPY.validOnPrefix}
              {known.validOn}
            </p>
          </>
        )}
        {/* Always present, so screen readers announce the token when it appears. */}
        <div className="live" role="status" aria-live="polite">
          {pass !== null && (
            <>
              <code className="token" data-testid="pass-token">
                {pass.token}
              </code>
              <p className="hint">{COPY.qrNote}</p>
            </>
          )}
        </div>
      </div>
      <button
        type="button"
        className="btn"
        data-testid="pass-show"
        aria-label={COPY.showQr}
        disabled={busy}
        onClick={show}
      >
        {busy ? COPY.loadingShort : COPY.showQr}
      </button>
      <FormError error={error} />
    </section>
  );
}
