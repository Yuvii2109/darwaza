import type { ReactNode } from 'react';
import { COPY } from '../copy.ts';
import { Title } from '../ui.tsx';

export function Landing(): ReactNode {
  return (
    <section className="screen landing">
      <Title>{COPY.appName}</Title>
      <p className="lead">{COPY.tagline}</p>
      <div className="actions">
        <a className="btn" href="#/signin" data-testid="landing-signin" aria-label={COPY.landingSignIn}>
          {COPY.landingSignIn}
        </a>
        <a
          className="btn btn-secondary"
          href="#/signup"
          data-testid="landing-signup"
          aria-label={COPY.landingSignUp}
        >
          {COPY.landingSignUp}
        </a>
      </div>
    </section>
  );
}
