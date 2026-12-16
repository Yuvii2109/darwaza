import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { GuestPassCreated } from './api.ts';
import { COPY } from './copy.ts';
import { hashPath, matchRoute } from './routes.ts';
import type { DarwazaScreen, RouteMatch } from './routes.ts';
import { GuestPass } from './screens/GuestPass.tsx';
import { Home } from './screens/Home.tsx';
import { Landing } from './screens/Landing.tsx';
import { NotFound } from './screens/NotFound.tsx';
import { PayDues } from './screens/PayDues.tsx';
import { PreapproveGuest } from './screens/PreapproveGuest.tsx';
import { SignIn } from './screens/SignIn.tsx';
import { SignUp } from './screens/SignUp.tsx';
import { getUserId, subscribeSession } from './session.ts';
import { SignedOut } from './ui.tsx';
import './styles.css';

export interface AppProps {
  /** Rendered at the bottom of the landing screen. */
  landingExtra?: ReactNode;
  /**
   * Rendered at the bottom of every signed-in screen (Home, PayDues, PreapproveGuest, GuestPass),
   * but not on their signed-out view.
   */
  signedInExtra?: ReactNode;
  /**
   * What a hash that matches no Darwaza route shows.
   * - Left out (undefined): the app header, "Page not found." and a link back to the start.
   * - `null`: nothing at all, and the hash is left alone, so a host page can own other routes.
   * - Any other node: that node, in place of the whole app.
   */
  notFound?: ReactNode;
}

/** The screens that need a session, with the heading their signed-out view shows. */
const SIGNED_IN_SCREENS: ReadonlyMap<DarwazaScreen, string> = new Map<DarwazaScreen, string>([
  ['Home', COPY.homeTitle],
  ['PayDues', COPY.payDuesTitle],
  ['PreapproveGuest', COPY.guestTitle],
  ['GuestPass', COPY.passTitle],
]);

function subscribeToHash(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function readHash(): string {
  return window.location.hash;
}

function readServerHash(): string {
  return '';
}

function readServerUserId(): string | null {
  return null;
}

/**
 * The Darwaza app: a hash router over the routes of `routes.ts`.
 * The session (`session.ts`) is read as a store, so signing in or out anywhere,
 * a host page included, re-renders the app.
 * A signed-in screen with no session shows the signed-out view (never a redirect).
 * A hash that matches no route shows `notFound` (see AppProps).
 */
export function App({ landingExtra, signedInExtra, notFound }: AppProps): ReactNode {
  const hash = useSyncExternalStore(subscribeToHash, readHash, readServerHash);
  const userId = useSyncExternalStore(subscribeSession, getUserId, readServerUserId);
  const path = hashPath(hash);
  const match = matchRoute(hash);
  // The last pass created in this tab, with the user who created it, so another user never sees it.
  const [lastPass, setLastPass] = useState<{ userId: string; pass: GuestPassCreated } | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const shownPath = useRef(path);

  // After a navigation (not on first load), move focus to the new screen's heading.
  useEffect(() => {
    if (shownPath.current === path) return;
    shownPath.current = path;
    mainRef.current?.querySelector<HTMLElement>('h1')?.focus();
  }, [path]);

  if (match === null && notFound !== undefined) return notFound;

  const signedIn = userId !== null;
  const ownPass = lastPass !== null && lastPass.userId === userId ? lastPass.pass : null;
  const onCreated = (pass: GuestPassCreated): void => {
    if (userId !== null) setLastPass({ userId, pass });
  };
  let screen: ReactNode;
  let extra: ReactNode = null;
  // A signed-in screen is keyed by its user too, so a change of user starts it afresh (Home loads /me again).
  let screenKey = path;
  if (match === null) {
    screen = <NotFound />;
  } else {
    const signedInTitle = SIGNED_IN_SCREENS.get(match.screen);
    if (signedInTitle === undefined) {
      screen = renderScreen(match, ownPass, onCreated);
      if (match.screen === 'Landing') extra = landingExtra;
    } else if (signedIn) {
      screen = renderScreen(match, ownPass, onCreated);
      extra = signedInExtra;
      screenKey = `${path}|${userId}`;
    } else {
      screen = <SignedOut title={signedInTitle} />;
    }
  }

  return (
    <div className="darwaza">
      <header className="header">
        <div className="header-inner">
          <a className="brand" href={signedIn ? '#/home' : '#/'} data-testid="app-brand" aria-label={COPY.appName}>
            {COPY.appName}
          </a>
        </div>
      </header>
      <main className="main" ref={mainRef}>
        <Fragment key={screenKey}>{screen}</Fragment>
        {extra === undefined || extra === null ? null : <div className="slot">{extra}</div>}
      </main>
    </div>
  );
}

function renderScreen(
  match: RouteMatch,
  lastPass: GuestPassCreated | null,
  onCreated: (pass: GuestPassCreated) => void,
): ReactNode {
  switch (match.screen) {
    case 'Landing':
      return <Landing />;
    case 'SignUp':
      return <SignUp />;
    case 'SignIn':
      return <SignIn />;
    case 'Home':
      return <Home />;
    case 'PayDues':
      return <PayDues />;
    case 'PreapproveGuest':
      return <PreapproveGuest onCreated={onCreated} />;
    case 'GuestPass':
      return <GuestPass passId={match.params.id ?? ''} lastPass={lastPass} />;
  }
}
