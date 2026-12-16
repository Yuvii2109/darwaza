import list from 'disposable-email-domains/index.json' with { type: 'json' };

const DISPOSABLE_DOMAINS: ReadonlySet<string> = new Set(list);

/** True when the domain is on the disposable-email-domains list (exact, lowercase match). */
export function isDisposableDomain(domain: string): boolean {
  return DISPOSABLE_DOMAINS.has(domain);
}
