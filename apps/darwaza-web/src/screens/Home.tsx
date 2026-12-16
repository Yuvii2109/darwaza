import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { getMe } from '../api.ts';
import type { ApiError, Me } from '../api.ts';
import { COPY, flatText, vehicleText, welcomeText } from '../copy.ts';
import { clearUserId } from '../session.ts';
import { FormError, SignedOut, Title } from '../ui.tsx';

type HomeState =
  | { kind: 'loading' }
  | { kind: 'ready'; me: Me }
  | { kind: 'signed-out' }
  | { kind: 'failed'; error: ApiError };

export function Home(): ReactNode {
  const [state, setState] = useState<HomeState>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    void getMe().then((result) => {
      if (!active) return;
      if (result.ok) {
        setState({ kind: 'ready', me: result.data });
      } else if (result.error.code === 'NO_SESSION') {
        // Clearing the session re-renders App, which shows its signed-out view;
        // the state below covers a storage that cannot be cleared.
        clearUserId();
        setState({ kind: 'signed-out' });
      } else {
        setState({ kind: 'failed', error: result.error });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  function signOut(): void {
    // The hash first: the re-render that clearing the session causes then shows Landing,
    // not this screen's signed-out view.
    window.location.hash = '#/';
    clearUserId();
  }

  if (state.kind === 'signed-out') return <SignedOut title={COPY.homeTitle} />;

  return (
    <section className="screen">
      <Title>{state.kind === 'ready' ? welcomeText(state.me.name) : COPY.homeTitle}</Title>
      {state.kind === 'loading' && (
        <p className="muted" role="status">
          {COPY.loading}
        </p>
      )}
      {state.kind === 'ready' && <Profile me={state.me} />}
      {state.kind === 'failed' && <FormError error={state.error} />}
      <div className="actions">
        <a className="btn" href="#/dues" data-testid="home-dues" aria-label={COPY.payDuesLink}>
          {COPY.payDuesLink}
        </a>
        <a className="btn" href="#/guests/new" data-testid="home-guest" aria-label={COPY.homeGuestLink}>
          {COPY.homeGuestLink}
        </a>
        <button
          type="button"
          className="btn btn-secondary"
          data-testid="home-signout"
          aria-label={COPY.signOut}
          onClick={signOut}
        >
          {COPY.signOut}
        </button>
      </div>
    </section>
  );
}

function Profile({ me }: { me: Me }): ReactNode {
  const vehicles = Array.isArray(me.vehicles) ? me.vehicles : [];
  return (
    <div className="card profile">
      <p className="flat">{flatText(me.flat)}</p>
      <h2>{COPY.vehiclesTitle}</h2>
      {vehicles.length === 0 ? (
        <p className="muted">{COPY.noVehicles}</p>
      ) : (
        <ul className="list">
          {vehicles.map((vehicle, index) => (
            <li key={`${index}-${vehicle.type}-${vehicle.slot}`}>{vehicleText(vehicle.type, vehicle.slot)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
