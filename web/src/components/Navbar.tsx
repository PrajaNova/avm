import { useEffect, useState } from 'react';
import { NavLink, Link } from 'react-router';
import { Menu, X, Github, Moon, Sun, Terminal } from 'lucide-react';
import { SearchDialog } from './SearchDialog';

const NAV_ITEMS = [
  { to: '/docs', label: 'Documentation' },
  { to: '/marketplace', label: 'Plugins' },
  { to: '/compare/nvm', label: 'Compare' },
  { to: '/changelog', label: 'Changelog' },
];

/**
 * Sticky site navigation bar with Radix Cmd+K search, theme switcher, and mobile drawer.
 */
export const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => setDark(document.documentElement.dataset.theme === 'dark'), []);

  const toggleTheme = () => {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try {
      localStorage.setItem('avm-theme', theme);
    } catch {
      /* Theme still works when storage is unavailable. */
    }
  };

  return (
    <header className="chrome sticky top-0 z-40 border-b border-line bg-page/95 backdrop-blur-sm">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:h-[76px] sm:px-8">
        <Link to="/" aria-label="AVM home" className="flex items-center gap-3 text-ink">
          <span className="rounded-md bg-accent p-2 text-on-accent sm:p-1.5">
            <Terminal className="h-6 w-6 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <span className="text-3xl font-bold tracking-tight sm:text-2xl">
            avm<span className="text-accent">.</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-7 text-sm lg:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to !== '/docs'}
              className={({ isActive }) =>
                isActive ? 'font-medium text-accent' : 'text-secondary hover:text-ink'
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <SearchDialog />
          <a
            href="https://www.npmjs.com/package/@prajanova/avm"
            target="_blank"
            rel="noreferrer"
            className="hidden min-h-11 items-center px-3 text-sm text-secondary hover:text-ink sm:inline-flex"
          >
            npm
          </a>
          <a
            href="https://github.com/PrajaNova/avm"
            target="_blank"
            rel="noreferrer"
            className="hidden min-h-11 items-center gap-2 px-3 text-sm text-secondary hover:text-ink sm:inline-flex"
          >
            <Github className="h-4 w-4" aria-hidden="true" /> GitHub
          </a>
          <button
            type="button"
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={toggleTheme}
            className="rounded-md p-2.5 hover:bg-muted"
          >
            {dark ? (
              <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-md p-2.5 hover:bg-muted lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Menu className="h-6 w-6" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav aria-label="Mobile navigation" className="flex flex-col border-t border-line bg-surface px-5 py-3 lg:hidden">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className="py-3.5 text-lg font-semibold text-ink hover:text-accent"
            >
              {item.label}
            </Link>
          ))}
          <div className="mt-2 flex items-center gap-5 border-t border-line pt-3.5">
            <a
              href="https://github.com/PrajaNova/avm"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-base font-semibold text-ink hover:text-accent"
            >
              <Github className="h-4 w-4" aria-hidden="true" /> GitHub
            </a>
            <a
              href="https://www.npmjs.com/package/@prajanova/avm"
              target="_blank"
              rel="noreferrer"
              className="text-base font-semibold text-ink hover:text-accent"
            >
              npm
            </a>
          </div>
        </nav>
      )}
    </header>
  );
};
