import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { DUES_HEADS } from '../constants.ts';
import { payDues } from '../api.ts';
import type { ApiError, Payment } from '../api.ts';
import { COPY } from '../copy.ts';
import { formatAmountInput, paidText } from '../dues.ts';
import { BackHome, FormError, Title } from '../ui.tsx';

type DuesHead = (typeof DUES_HEADS)[number];

const HEAD_TEXT: Record<DuesHead, string> = {
  maintenance: COPY.headMaintenance,
  corpus: COPY.headCorpus,
};

export function PayDues(): ReactNode {
  const id = useId();
  const [head, setHead] = useState<string>(DUES_HEADS[0]);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [paid, setPaid] = useState<Payment | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setPaid(null);
    // The amount goes exactly as the box shows it, for example "1,00,000".
    const result = await payDues({ head, amount });
    setBusy(false);
    if (result.ok) setPaid(result.data);
    else setError(result.error);
  }

  return (
    <section className="screen">
      <BackHome />
      <Title>{COPY.payDuesTitle}</Title>
      <form className="card form" noValidate onSubmit={submit}>
        <div className="field">
          <label htmlFor={`${id}-head`}>{COPY.whatForLabel}</label>
          <select
            id={`${id}-head`}
            name="head"
            data-testid="dues-head"
            aria-label={COPY.whatForLabel}
            value={head}
            onChange={(event) => setHead(event.target.value)}
          >
            {DUES_HEADS.map((value) => (
              <option key={value} value={value}>
                {HEAD_TEXT[value]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-amount`}>{COPY.amountLabel}</label>
          <div className="affix">
            <span className="affix-text">{COPY.rupee}</span>
            <input
              id={`${id}-amount`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              name="amount"
              data-testid="dues-amount"
              aria-label={COPY.amountLabel}
              value={amount}
              onChange={(event) => setAmount(formatAmountInput(event.target.value))}
            />
          </div>
        </div>
        <button className="btn" type="submit" data-testid="dues-submit" aria-label={COPY.payButton} disabled={busy}>
          {busy ? COPY.paying : COPY.payButton}
        </button>
        {/* Always present, so screen readers announce the receipt when it appears. */}
        <div className="live" role="status" aria-live="polite">
          {paid !== null && (
            <p className="success" data-testid="dues-paid">
              {paidText(paid.amountPaise)}
            </p>
          )}
        </div>
        <FormError error={error} />
      </form>
    </section>
  );
}
