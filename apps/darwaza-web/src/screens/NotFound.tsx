import type { ReactNode } from 'react';
import { COPY } from '../copy.ts';
import { Title } from '../ui.tsx';

/** What a hash that matches no route shows, unless the host passes its own `notFound`. */
export function NotFound(): ReactNode {
  return (
    <section className="screen">
      <Title>{COPY.notFound}</Title>
      <div className="actions">
        <a className="btn" href="#/" data-testid="notfound-start" aria-label={COPY.goToStart}>
          {COPY.goToStart}
        </a>
      </div>
    </section>
  );
}
