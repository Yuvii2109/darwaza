// Small pieces shared by the screens.

import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { messageOf } from './api.ts';
import type { ApiError } from './api.ts';
import { ERROR_MESSAGES } from './constants.ts';
import { COPY } from './copy.ts';

/** The screen's level-1 heading. It can take focus, so App moves focus to it after navigation. */
export function Title({ children }: { children: ReactNode }): ReactNode {
  return (
    <h1 className="title" tabIndex={-1}>
      {children}
    </h1>
  );
}

/** The error paragraph of every form, or nothing when there is no error. */
export function FormError({ error }: { error: ApiError | null }): ReactNode {
  if (error === null) return null;
  return (
    <p role="alert" className="error" data-testid="form-error">
      {messageOf(error)}
    </p>
  );
}

export function BackHome(): ReactNode {
  return (
    <a className="link back" href="#/home" data-testid="back-home" aria-label={COPY.backHome}>
      {COPY.backHome}
    </a>
  );
}

/** What every signed-in screen shows when there is no session: the message and a link to sign in. */
export function SignedOut({ title }: { title: string }): ReactNode {
  return (
    <section className="screen">
      <Title>{title}</Title>
      <p className="error" role="alert">
        {ERROR_MESSAGES.NO_SESSION}
      </p>
      <a className="btn" href="#/signin" data-testid="home-signin" aria-label={COPY.homeSignIn}>
        {COPY.homeSignIn}
      </a>
    </section>
  );
}

/**
 * A ref that is true while the component is mounted, so code after an `await` can tell
 * whether the screen is still shown. Set in the effect body, so StrictMode's
 * mount, unmount, mount leaves it true.
 */
export function useMountedRef(): RefObject<boolean> {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}
