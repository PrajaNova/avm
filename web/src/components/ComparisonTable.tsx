import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check } from 'lucide-react';
import { COMPETITOR_COMPARISONS } from '../data/comparisons';
import type { HeadToHeadRow } from '../data/comparisons';
import {
  InfoTooltip,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TooltipProvider,
} from './ui/RadixPrimitives';

/**
 * Capability explanations surfaced via Radix Tooltips so each table stays scannable.
 */
const FEATURE_HINTS: Record<string, string> = {
  'Download verification': 'AVM checks SHA-256 hashes by default and fails closed when checksums are missing.',
  'Existing version files': 'AVM reads .nvmrc, .node-version, .python-version, .java-version, .sdkmanrc, and .tool-versions automatically.',
  'Config trust': 'Cloned project aliases and env vars stay disabled until you review and approve them with avm trust.',
  'Lockfile': 'Commit .avm.lock to enforce exact versions and per-platform SHA-256 archives in CI.',
  'Frozen CI lockfile': 'Commit .avm.lock to enforce exact versions and per-platform SHA-256 archives in CI.',
  'Global npm packages across switches': 'CLIs installed via npm install -g remain available when switching local Node versions.',
};

interface HeadToHeadTableProps {
  competitorName: string;
  rows: HeadToHeadRow[];
}

/**
 * Clean 3-column head-to-head comparison table (Capability | avm | Competitor).
 * Avoids horizontal overflow and cramped multi-column text wrapping on all screen sizes.
 */
export const HeadToHeadTable: React.FC<HeadToHeadTableProps> = ({ competitorName, rows }) => (
  <TooltipProvider>
    <div className="w-full overflow-x-auto rounded-lg border border-line bg-surface shadow-sm">
      <table className="w-full table-fixed border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-muted/70">
            <th className="w-[28%] p-4 font-mono font-medium text-secondary">Capability</th>
            <th className="w-[36%] border-l border-line bg-accent/15 p-4 font-mono font-bold text-accent">
              avm
            </th>
            <th className="w-[36%] border-l border-line p-4 font-mono font-medium text-secondary">
              {competitorName}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const hint = FEATURE_HINTS[row.feature];
            return (
              <tr key={row.feature} className="border-t border-line transition-colors hover:bg-muted/30">
                <td className="align-top p-4 font-mono text-xs font-medium text-ink sm:text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <span>{row.feature}</span>
                    {hint && <InfoTooltip label={`About ${row.feature}`} content={hint} />}
                  </span>
                </td>
                <td className="align-top border-l border-line bg-accent/10 p-4 font-medium text-ink">
                  <span className="inline-flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span>{row.avm}</span>
                  </span>
                </td>
                <td className="align-top border-l border-line p-4 text-secondary">{row.other}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </TooltipProvider>
);

interface ComparisonTableProps {
  /** Optional initial competitor slug; defaults to nvm. */
  defaultCompetitor?: string;
  /** When true, renders a compact link to the dedicated /compare/:slug page. */
  compact?: boolean;
}

/**
 * Interactive 1-to-1 competitor switcher built on Radix UI Tabs.
 * Displays one competitor at a time so every column has plenty of breathing room.
 */
export const ComparisonTable: React.FC<ComparisonTableProps> = ({
  defaultCompetitor = 'nvm',
  compact = false,
}) => {
  return (
    <Tabs defaultValue={defaultCompetitor} className="w-full">
      <TabsList aria-label="Select a tool to compare with AVM" className="mb-5 w-full justify-start">
        {COMPETITOR_COMPARISONS.map((comp) => (
          <TabsTrigger key={comp.slug} value={comp.slug}>
            vs. {comp.name}
          </TabsTrigger>
        ))}
      </TabsList>

      {COMPETITOR_COMPARISONS.map((comp) => (
        <TabsContent key={comp.slug} value={comp.slug} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-5 py-3.5">
            <p className="max-w-2xl text-sm text-secondary">{comp.tagline}</p>
            <Link
              to={`/compare/${comp.slug}`}
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              {compact ? `Full AVM vs. ${comp.name}` : `Open dedicated AVM vs. ${comp.name} page`}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <HeadToHeadTable competitorName={comp.name} rows={comp.rows} />
        </TabsContent>
      ))}
    </Tabs>
  );
};
