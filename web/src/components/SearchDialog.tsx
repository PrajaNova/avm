import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { BookOpen, CornerDownLeft, Package, Scale, Search, Terminal, X } from 'lucide-react';
import { ASDF_SIDEBAR_CONFIG } from '../data/docsNav';
import { CLI_COMMANDS } from '../data/cliReference';
import { SEO_GUIDES } from '../data/seoGuides';
import { COMPETITOR_COMPARISONS } from '../data/comparisons';
import { registry } from '../data/registry';
import { commandAnchor } from './CliReference';

interface SearchEntry {
  id: string;
  kind: 'Docs' | 'Command' | 'Plugin' | 'Guide' | 'Compare';
  title: string;
  subtitle: string;
  to: string;
  searchBlob: string;
}

const LISTBOX_ID = 'avm-search-listbox';

/**
 * Builds the static client-side search index from docs, comparisons, plugins, guides, and CLI commands.
 */
function buildSearchIndex(): SearchEntry[] {
  const make = (entry: Omit<SearchEntry, 'searchBlob'>): SearchEntry => ({
    ...entry,
    searchBlob: `${entry.title} ${entry.subtitle} ${entry.kind}`.toLowerCase(),
  });

  const docs = ASDF_SIDEBAR_CONFIG.flatMap((group) =>
    group.items
      .filter((item) => !item.external)
      .map((item) =>
        make({
          id: `doc-${item.id}`,
          kind: 'Docs',
          title: item.text,
          subtitle: group.text,
          to: item.link,
        })
      )
  );

  const comparisons = COMPETITOR_COMPARISONS.map((comp) =>
    make({
      id: `compare-${comp.slug}`,
      kind: 'Compare',
      title: `AVM vs. ${comp.name}`,
      subtitle: comp.tagline,
      to: `/compare/${comp.slug}`,
    })
  );

  const plugins = registry.plugins.map((plugin) =>
    make({
      id: `plugin-${plugin.name}`,
      kind: 'Plugin',
      title: `${plugin.section_label} (${plugin.name})`,
      subtitle: plugin.description,
      to: `/marketplace/${plugin.name}`,
    })
  );

  const commands = CLI_COMMANDS.map((cmd) =>
    make({
      id: `cmd-${cmd.command}`,
      kind: 'Command',
      title: cmd.args ? `${cmd.command} ${cmd.args}` : cmd.command,
      subtitle: cmd.description,
      to: `/docs/manage/commands#${commandAnchor(cmd.command)}`,
    })
  );

  const guides = SEO_GUIDES.map((guide) =>
    make({
      id: `guide-${guide.slug}`,
      kind: 'Guide',
      title: guide.title,
      subtitle: guide.description,
      to: `/guides/${guide.slug}`,
    })
  );

  return [...docs, ...comparisons, ...plugins, ...guides, ...commands];
}

const SEARCH_INDEX = buildSearchIndex();

/**
 * Curated starter entries shown when the query is empty so users see a mix of categories.
 */
const STARTER_IDS = [
  'doc-getting-started',
  'cmd-avm install',
  'cmd-avm init',
  'compare-nvm',
  'compare-mise',
  'plugin-node',
  'plugin-java',
  'plugin-python',
];

const STARTER_ENTRIES: SearchEntry[] = STARTER_IDS.map((id) =>
  SEARCH_INDEX.find((entry) => entry.id === id)
).filter((entry): entry is SearchEntry => Boolean(entry));

/**
 * Tokenizes multi-word queries (e.g. "install node") and ranks title matches ahead of subtitle matches.
 */
function filterAndRank(query: string): SearchEntry[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return STARTER_ENTRIES;

  return SEARCH_INDEX.filter((entry) => tokens.every((token) => entry.searchBlob.includes(token)))
    .map((entry) => {
      const titleLower = entry.title.toLowerCase();
      // Score entries higher when tokens match directly in the title.
      const titleHits = tokens.filter((t) => titleLower.includes(t)).length;
      return { entry, score: titleHits * 2 + (titleLower.startsWith(tokens[0]) ? 1 : 0) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map(({ entry }) => entry);
}

/**
 * Keyboard-accessible Cmd+K / Ctrl+K quick search dialog built with Radix UI Dialog
 * and a valid WAI-ARIA combobox + listbox pattern.
 */
export const SearchDialog: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const navigate = useNavigate();

  // Global Cmd+K / Ctrl+K keyboard shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const results = useMemo(() => filterAndRank(query), [query]);

  // Reset highlight index when filter or dialog state changes
  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  // Keep the active option scrolled into view, but only for keyboard moves (hover must not make the list jump)
  const scrollOnChange = useRef(false);
  useEffect(() => {
    if (!scrollOnChange.current) return;
    scrollOnChange.current = false;
    document.getElementById(`search-opt-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const selectEntry = (entry: SearchEntry) => {
    setOpen(false);
    setQuery('');
    navigate(entry.to);
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      scrollOnChange.current = true;
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      scrollOnChange.current = true;
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault();
      selectEntry(results[activeIndex]);
    }
  };

  const iconFor = (kind: SearchEntry['kind']) => {
    if (kind === 'Command') return <Terminal className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />;
    if (kind === 'Plugin') return <Package className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />;
    if (kind === 'Compare') return <Scale className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />;
    return <BookOpen className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />;
  };

  const activeOptionId = results[activeIndex] ? `search-opt-${activeIndex}` : undefined;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label="Search documentation and commands"
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface/60 px-3 py-1.5 text-sm text-secondary transition-colors hover:border-accent hover:text-ink"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">Search docs…</span>
          <kbd className="hidden rounded border border-line bg-muted px-1.5 py-0.5 font-mono text-[11px] text-secondary sm:inline">
            ⌘K
          </kbd>
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[12vh] z-50 w-[min(92vw,38rem)] -translate-x-1/2 overflow-hidden rounded-3xl border border-line bg-surface shadow-xl focus:outline-none"
        >
          <Dialog.Title className="sr-only">Search AVM documentation and commands</Dialog.Title>

          {/* Combobox search input bar */}
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
            <input
              type="text"
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls={results.length > 0 ? LISTBOX_ID : undefined}
              aria-autocomplete="list"
              aria-activedescendant={activeOptionId}
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search docs, commands (e.g. install node), plugins, comparisons…"
              className="w-full bg-transparent text-sm text-ink placeholder:text-secondary focus:outline-none"
            />
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close search"
                className="rounded p-1 text-secondary hover:bg-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {/* Results listbox */}
          <div className="max-h-[55vh] overflow-y-auto p-2">
            {results.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-secondary">
                No matches for <span className="font-mono text-ink">&ldquo;{query}&rdquo;</span>.
              </div>
            ) : (
              <ul id={LISTBOX_ID} role="listbox" aria-label="Search results" className="space-y-1">
                {results.map((entry, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li
                      key={entry.id}
                      id={`search-opt-${idx}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => selectEntry(entry)}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                        isActive ? 'bg-accent/15 text-ink' : 'text-secondary hover:bg-muted/60'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5">{iconFor(entry.kind)}</span>
                        <div className="min-w-0">
                          <div className="truncate font-mono text-xs font-semibold text-ink sm:text-sm">
                            {entry.title}
                          </div>
                          <div className="truncate text-xs text-secondary">{entry.subtitle}</div>
                        </div>
                      </div>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded border border-line bg-page px-1.5 py-0.5 font-mono text-[11px] text-secondary">
                          {entry.kind}
                        </span>
                        {isActive && <CornerDownLeft className="h-3.5 w-3.5 text-accent" aria-hidden="true" />}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Footer hints */}
          <div className="flex items-center justify-between border-t border-line bg-muted/40 px-4 py-2 text-xs text-secondary">
            <span>Use ↑ ↓ to navigate · Enter to open</span>
            <span className="font-mono">Esc to close</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
