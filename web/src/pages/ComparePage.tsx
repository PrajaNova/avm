import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check, Copy, Terminal } from 'lucide-react';
import { COMPETITOR_COMPARISONS } from '../data/comparisons';
import type { CompetitorComparison } from '../data/comparisons';
import { HeadToHeadTable } from '../components/ComparisonTable';

interface ComparePageProps {
  comparison: CompetitorComparison;
  onCopy: (text: string) => void;
}

/**
 * Dedicated 1-to-1 comparison subpage (/compare/:tool) with clean 3-column layout,
 * honest "When to pick" trade-offs, and copyable migration commands.
 */
export const ComparePage: React.FC<ComparePageProps> = ({ comparison, onCopy }) => {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12 pb-20 sm:px-8">
      {/* Competitor switcher bar */}
      <nav aria-label="Choose a tool to compare" className="mb-10">
        <p className="eyebrow mb-3">Compare AVM 1-to-1</p>
        <div className="flex flex-wrap gap-2">
          {COMPETITOR_COMPARISONS.map((item) => {
            const isActive = item.slug === comparison.slug;
            return (
              <Link
                key={item.slug}
                to={`/compare/${item.slug}`}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex min-h-10 items-center rounded-md border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-line bg-surface text-secondary hover:border-accent hover:text-ink'
                }`}
              >
                vs. {item.name}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Header */}
      <header className="mb-10 border-b border-line pb-8">
        <span className="mb-3 inline-block rounded border border-line bg-surface px-2.5 py-0.5 font-mono text-xs text-secondary">
          {comparison.category}
        </span>
        <h1 className="mb-4 text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
          AVM vs. <span className="text-accent">{comparison.name}</span>
        </h1>
        <p className="max-w-3xl text-lg text-secondary">{comparison.summary}</p>
      </header>

      {/* Spacious 3-column head-to-head table */}
      <section className="mb-12">
        <HeadToHeadTable competitorName={comparison.name} rows={comparison.rows} />
      </section>

      {/* Honest decision guide */}
      <section className="mb-12 grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-accent/40 bg-surface p-6">
          <h2 className="mb-4 text-lg font-semibold text-ink">When to choose AVM</h2>
          <ul className="space-y-3 text-sm text-ink">
            {comparison.pickAvm.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-line bg-surface p-6">
          <h2 className="mb-4 text-lg font-semibold text-ink">When to stick with {comparison.name}</h2>
          <ul className="space-y-3 text-sm text-secondary">
            {comparison.pickOther.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Quick migration card */}
      <section className="mb-12 overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-medium text-ink">
            <Terminal className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{comparison.migrationTitle}</span>
          </div>
          <button
            type="button"
            onClick={() => onCopy(comparison.migrationCommand)}
            className="inline-flex items-center gap-1.5 rounded border border-line bg-page px-3 py-1.5 font-mono text-xs text-secondary transition-colors hover:border-accent hover:text-ink"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy commands
          </button>
        </div>
        <pre className="terminal-surface p-5 font-mono text-sm leading-7">
          <code>{comparison.migrationCommand}</code>
        </pre>
      </section>

      {/* CTA footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
        <div>
          <h2 className="text-xl font-semibold text-ink">Try AVM alongside your existing setup.</h2>
          <p className="mt-1 text-sm text-secondary">
            AVM installs under <code className="font-mono text-xs text-ink">~/.avm</code> and never deletes your existing version manager.
          </p>
        </div>
        <Link to="/docs/guide/getting-started" className="button-primary">
          Get started <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
};
