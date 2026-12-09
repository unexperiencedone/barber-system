import { contrastRatio, TEXT_PAIRS, AA_BODY } from '@barber/ui/tokens';
import { tokens } from '@/lib/tokens';
import { Button, Card, CountdownRing, StatusBadge } from '@barber/ui';
import { notFound } from 'next/navigation';
import { PRIVATE } from '@/lib/seo';

export const metadata = { ...PRIVATE, title: 'Tokens' }; // never in search (M0-X)

/** Every colour token, live from tokens.css, with its contrast pairs. Edit tokens.css and this page changes. */
export default function Tokens() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Design tokens</h1>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(tokens).map(([name, value]) => (
          <li key={name} className="overflow-hidden rounded-card border">
            <div className="h-14" style={{ background: `var(--color-${name})` }} />
            <p className="px-2 pt-1 text-sm font-semibold">{name}</p>
            <p className="px-2 pb-2 font-mono text-xs text-text-muted">{value}</p>
          </li>
        ))}
      </ul>
      <section className="space-y-2">
        <h2 className="text-lg font-bold">Contrast (AA ≥ {AA_BODY}:1)</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {TEXT_PAIRS.map(([fg, bg]) => {
            const r = contrastRatio(tokens[fg]!, tokens[bg]!);
            return (
              <li
                key={`${fg}/${bg}`}
                className="flex items-center justify-between rounded-md p-3"
                style={{ color: `var(--color-${fg})`, background: `var(--color-${bg})` }}
              >
                <span>
                  {fg} on {bg}
                </span>
                <strong className="tabular-nums">
                  {r.toFixed(2)} {r >= AA_BODY ? '✓' : '✗'}
                </strong>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Components</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="action">Book</Button>
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button size="counter" variant="action">
            Start next
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="ok">On time</StatusBadge>
          <StatusBadge tone="warn">5 min late</StatusBadge>
          <StatusBadge tone="late">20 min late</StatusBadge>
          <StatusBadge tone="neutral">Break</StatusBadge>
        </div>
        <Card className="w-fit">
          <CountdownRing fraction={0.6} label="11" caption="minutes until you leave" />
        </Card>
      </section>
    </main>
  );
}
