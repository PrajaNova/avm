import { Link } from 'react-router';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  FileCode2,
  GitBranch,
  Layers,
  Puzzle,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { version } from '../../../package.json';
import { Platforms } from '../components/OsIcons';
import { TerminalInstallBox } from '../components/TerminalInstallBox';
import { WorkflowShowcase } from '../components/WorkflowShowcase';
import { WalkthroughVideo } from '../components/WalkthroughVideo';
import { ComparisonTable } from '../components/ComparisonTable';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../components/ui/RadixPrimitives';

const VERSION_FILES = [
  '.nvmrc',
  '.node-version',
  '.python-version',
  '.java-version',
  '.sdkmanrc',
  '.tool-versions',
  'package.json',
];

const BEFORE_AFTER_ITEMS = [
  {
    before: 'Separate tools: nvm/fnm for Node, sdkman for Java, pyenv for Python, manual Android SDK setup',
    after: 'One Rust binary for Node.js, Java, Python, Android SDK + AVD, and community asdf plugins',
  },
  {
    before: 'direnv + hand-edited shell profiles for JAVA_HOME, ANDROID_HOME, and project env vars',
    after: 'Project-scoped env vars and AVM_ENV profiles in .avm.json, automatically restored on exit',
  },
  {
    before: 'Outdated README commands and global npm -g CLIs breaking whenever you switch Node versions',
    after: 'Shared project aliases, package.json script shortcuts, interactive TUI picker, and persistent globals',
  },
  {
    before: 'Unverified curl installers and subtle "works on my machine" drift between laptops and CI',
    after: 'Fail-closed SHA-256 verification, hash-pinned avm trust, and frozen .avm.lock installs in CI',
  },
];

const RUNTIMES = [
  {
    id: 'node',
    title: 'Node.js',
    description: 'Runtime versions, package.json script aliases, and global npm CLIs preserved across switches.',
    capability: 'Verified lockfiles',
  },
  {
    id: 'java',
    title: 'Java',
    description: 'Any JDK distribution (Temurin, Zulu, Corretto, Microsoft) with automatic JAVA_HOME setup.',
    capability: 'Verified lockfiles',
  },
  {
    id: 'python',
    title: 'Python',
    description: 'Relocatable CPython builds with zero compilation that read .python-version automatically.',
    capability: 'Verified lockfiles',
  },
  {
    id: 'android',
    title: 'Android SDK',
    description: 'SDK tools, system images, ANDROID_HOME, and AVD emulator creation and launch.',
    capability: 'Standard installs',
  },
];

const CI_WORKFLOW_SNIPPET = `- uses: PrajaNova/avm/action@main
  with:
    plugins: "node java python"
    env: ci
- run: avm run test`;

const FAQ_ITEMS = [
  {
    id: 'existing-files',
    question: 'Do I need to migrate away from .nvmrc, .python-version, or .tool-versions?',
    answer:
      'No. AVM reads .nvmrc, .node-version, .python-version, .java-version, .sdkmanrc, .tool-versions, and package.json (volta.node / engines.node) automatically by default. Add .avm.json only when you want shared aliases, environment profiles, or multi-runtime pins.',
  },
  {
    id: 'other-languages',
    question: 'What if my project uses Go, Ruby, Terraform, or another runtime?',
    answer:
      'AVM includes a permanent compatibility adapter for community asdf plugins, and you can build or install native third-party plugins from any GitHub repo via avm plugin install owner/repo using AVM’s typed JSON-over-stdio protocol.',
  },
  {
    id: 'vs-mise-asdf',
    question: 'How is AVM different from mise or asdf?',
    answer:
      'AVM focuses on out-of-the-box ergonomics and fail-closed security: idiomatic version files are enabled by default, downloads require SHA-256 verification, global npm packages stay reachable across Node switches, Windows + PowerShell work natively, and Android SDK + AVD management is first-class.',
  },
  {
    id: 'security-trust',
    question: 'Is it safe to cd into an untrusted repository that has an .avm.json?',
    answer:
      'Yes. Project aliases and environment variables stay inactive until you review what they enable and run avm trust. Trust is hash-pinned—if the file changes outside AVM, it blocks again until re-trusted.',
  },
];

/**
 * Main landing page for getavm.dev.
 * Follows a conversion-focused hierarchy: Hero -> Install -> Before/After ->
 * Interactive Workflows -> 60s CLI Tour -> Runtimes + Ecosystem -> Competitor Comparison ->
 * Security & CI -> FAQ -> Final CTA.
 */
export const HomePage = ({ onCopy }: { onCopy: (text: string) => void }) => (
  <div>
    {/* Hero */}
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:pb-24 lg:pt-20">
      <div>
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-mono text-secondary">
          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          <span>v{version} · Rust-native · MIT Open Source</span>
        </div>
        <h1 className="mb-6 text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-ink sm:text-5xl lg:text-[62px]">
          One tool for runtimes, env vars, and{' '}
          <span className="text-accent">project commands.</span>
        </h1>
        <p className="mb-8 max-w-xl text-lg text-secondary">
          Replace <code className="font-mono text-sm text-ink">nvm</code>,{' '}
          <code className="font-mono text-sm text-ink">pyenv</code>,{' '}
          <code className="font-mono text-sm text-ink">sdkman</code>, and{' '}
          <code className="font-mono text-sm text-ink">direnv</code> with a single compiled binary.
          Pin Node.js, Java, Python, and Android SDK versions alongside your aliases and environment.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href="#install" className="button-primary">
            Install AVM <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
          <Link to="/docs/guide/getting-started" className="button-secondary">
            Read the docs
          </Link>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-secondary">
          <Platforms />
          <span className="flex items-center gap-1.5">
            <Check className="h-4 w-4 text-accent" aria-hidden="true" /> Zero shell startup bloat
          </span>
        </div>

        {/* Supported existing version files strip */}
        <div className="mt-6 border-t border-line pt-5">
          <p className="mb-2.5 text-xs font-mono uppercase tracking-wider text-secondary">
            Reads your existing version files automatically
          </p>
          <div className="flex flex-wrap gap-1.5">
            {VERSION_FILES.map((file) => (
              <span
                key={file}
                className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-xs text-ink"
              >
                {file}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Hero unified config + live workflow preview */}
      <div className="min-w-0">
        <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
          <div className="flex items-center justify-between border-b border-line px-5 py-3 text-sm text-secondary">
            <span className="flex items-center gap-2 font-mono text-ink">
              <FileCode2 className="h-4 w-4 text-accent" aria-hidden="true" /> .avm.json
            </span>
            <span className="font-mono text-xs">my-app /</span>
          </div>
          <pre className="p-5 font-mono text-xs leading-6 text-ink sm:text-sm">
            <code>{`{
  "tools": {
    "node": "22",
    "java": "21",
    "python": "3.12"
  },
  "env": {
    "NODE_ENV": "development"
  },
  "aliases": {
    "dev": "pnpm run dev"
  }
}`}</code>
          </pre>
          <div className="terminal-surface border-t border-line p-5 font-mono text-xs leading-7 sm:text-sm">
            <div className="mb-2.5 flex items-center gap-2 text-xs text-secondary">
              <Terminal className="h-4 w-4 text-accent" aria-hidden="true" /> Enter the folder and start building
            </div>
            <div>
              <span className="select-none text-accent">$ </span>cd my-app
            </div>
            <div>
              <span className="select-none text-accent">$ </span>avm which node
            </div>
            <div className="pl-4 text-secondary">tool &apos;node&apos;: 22.14.0 (from ./.avm.json)</div>
            <div>
              <span className="select-none text-accent">$ </span>avm dev
            </div>
            <div className="pl-4 text-secondary">✓ Node 22.14.0 + JAVA_HOME + env active</div>
          </div>
        </div>
        <p className="mt-3.5 flex items-center gap-2 text-sm text-secondary">
          <GitBranch className="h-4 w-4 text-accent" aria-hidden="true" /> Commit one file. Every teammate and CI runner stays in sync.
        </p>
      </div>
    </section>

    {/* Install strip (Radix Tabs) */}
    <section id="install" className="scroll-mt-20 border-y border-line bg-surface py-12">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow mb-2">Install in 10 seconds</p>
            <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              One binary. macOS, Linux, and Windows.
            </h2>
            <p className="mt-2 text-sm text-secondary">
              Prebuilt binaries are SHA-256 verified before install. Next, follow the{' '}
              <Link to="/docs/guide/shell-setup" className="text-accent underline underline-offset-4">
                shell setup guide
              </Link>
              .
            </p>
          </div>
          <Link to="/docs/guide/getting-started" className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
            Full quickstart <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <TerminalInstallBox onCopy={onCopy} />
      </div>
    </section>

    {/* Before vs After */}
    <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
      <div className="mb-12 max-w-2xl">
        <p className="eyebrow mb-3">Why switch</p>
        <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Stop gluing five tools together for one workspace.
        </h2>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-6 sm:p-8">
          <div className="mb-5 flex items-center justify-between border-b border-line pb-4">
            <h3 className="text-lg font-semibold text-ink">Without AVM</h3>
            <span className="rounded bg-muted px-2.5 py-0.5 font-mono text-xs text-secondary">5+ separate tools</span>
          </div>
          <ul className="space-y-4">
            {BEFORE_AFTER_ITEMS.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-secondary">
                <X className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                <span>{item.before}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-accent/40 bg-surface p-6 shadow-sm sm:p-8">
          <div className="mb-5 flex items-center justify-between border-b border-line pb-4">
            <h3 className="text-lg font-semibold text-ink">With AVM</h3>
            <span className="rounded bg-accent/15 px-2.5 py-0.5 font-mono text-xs font-medium text-accent">
              1 Rust binary
            </span>
          </div>
          <ul className="space-y-4">
            {BEFORE_AFTER_ITEMS.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-ink">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{item.after}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>

    {/* Interactive Workflow Showcase (Radix Tabs) */}
    <section className="border-y border-line bg-surface py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="eyebrow mb-3">More than versions</p>
          <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Runtimes, environment, aliases, and mobile tooling—unified.
          </h2>
          <p className="mt-3 text-secondary">
            Switch between scenarios below to see how one <code className="font-mono text-sm text-ink">.avm.json</code> handles daily development.
          </p>
        </div>
        <WorkflowShowcase onCopy={onCopy} />
      </div>
    </section>

    {/* Interactive 60-Second CLI Tour */}
    <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
      <div className="mb-10 max-w-2xl">
        <p className="eyebrow mb-3">See it in action</p>
        <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          From fresh install to running your app in 60 seconds.
        </h2>
        <p className="mt-3 text-secondary">
          Click any step below to jump straight to that command, or let the walkthrough play.
        </p>
      </div>
      <WalkthroughVideo onCopy={onCopy} className="w-full" />
    </section>

    {/* Runtimes + Ecosystem */}
    <section className="border-y border-line bg-surface py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow mb-3">Plugin ecosystem</p>
            <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              First-party runtimes—plus every asdf plugin.
            </h2>
          </div>
          <Link to="/marketplace" className="inline-flex items-center gap-2 text-sm font-medium text-accent">
            Browse marketplace <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {RUNTIMES.map((runtime) => (
            <Link
              key={runtime.id}
              to={`/marketplace/${runtime.id}`}
              className="group flex flex-col justify-between rounded-lg border border-line bg-page p-6 transition-colors hover:border-accent"
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-xl font-semibold text-ink">{runtime.title}</h3>
                  <ArrowUpRight className="h-5 w-5 text-secondary transition-colors group-hover:text-accent" aria-hidden="true" />
                </div>
                <p className="mb-5 text-sm text-secondary">{runtime.description}</p>
              </div>
              <div className="space-y-2 text-sm">
                <span className="block font-mono text-xs font-medium text-accent">{runtime.capability}</span>
                <Platforms className="text-secondary" />
              </div>
            </Link>
          ))}
        </div>

        {/* Ecosystem compatibility strip so visitors know AVM isn't limited to 4 languages */}
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-lg border border-line bg-page p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <span className="rounded-md bg-accent/15 p-2.5 text-accent">
              <Puzzle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-ink">
                Need Go, Ruby, Terraform, or a custom internal tool?
              </h3>
              <p className="mt-1 text-sm text-secondary">
                Install community <code className="font-mono text-xs text-ink">asdf</code> plugins directly via git URL, or ship a compiled native plugin in any language using AVM’s JSON-over-stdio protocol.
              </p>
            </div>
          </div>
          <Link to="/docs/manage/plugins" className="button-secondary shrink-0">
            <Layers className="h-4 w-4" aria-hidden="true" /> Plugin guide
          </Link>
        </div>
      </div>
    </section>

    {/* Competitor Comparison on Homepage */}
    <section id="compare" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl">
          <p className="eyebrow mb-3">How AVM compares</p>
          <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Built for teams that want defaults, safety, and Windows parity.
          </h2>
          <p className="mt-3 text-secondary">
            Hover any info icon for details. Every claim is verified against each project’s documentation.
          </p>
        </div>
        <Link to="/compare/nvm" className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
          Explore all 8 head-to-head pages <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <ComparisonTable compact />
    </section>

    {/* Security, Lockfiles & Zero-Drift CI */}
    <section className="border-y border-line bg-surface py-20 lg:py-24">
      <div className="mx-auto grid max-w-7xl items-start gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <ShieldCheck className="mb-4 h-7 w-7 text-accent" aria-hidden="true" />
          <p className="eyebrow mb-2">Security & CI</p>
          <h2 className="mb-5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Verified locally. Frozen in CI.
          </h2>
          <p className="mb-8 text-secondary">
            Commit <code className="font-mono text-sm text-ink">.avm.lock</code> alongside{' '}
            <code className="font-mono text-sm text-ink">.avm.json</code> so new teammates and CI runners install identical, SHA-256 verified archives.
          </p>
          <div className="space-y-5">
            {[
              [
                'Fail-closed download verification',
                'Native plugins, AVM itself, and supported runtimes verify SHA-256 checksums before extraction.',
              ],
              [
                'Hash-pinned avm trust',
                'Cloned project aliases and env vars stay disabled until you review and trust them. External edits re-block automatically.',
              ],
              [
                'Transparent limits',
                'Node.js, Java, and Python support frozen lockfiles today; Android and legacy asdf plugins use standard installs.',
              ],
            ].map(([title, body]) => (
              <div key={title} className="border-l-2 border-accent/40 pl-4">
                <h3 className="text-base font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm text-secondary">{body}</p>
              </div>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap gap-5 text-sm font-medium">
            <Link to="/docs/manage/lockfiles" className="inline-flex items-center gap-1.5 text-accent">
              Lockfiles & CI guide <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/docs/manage/security" className="inline-flex items-center gap-1.5 text-secondary hover:text-ink">
              Security model <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* GitHub Action card */}
        <div className="overflow-hidden rounded-lg border border-line bg-page shadow-sm">
          <div className="flex items-center justify-between border-b border-line bg-muted/50 px-5 py-3">
            <span className="font-mono text-xs font-medium text-ink">.github/workflows/ci.yml</span>
            <button
              type="button"
              onClick={() => onCopy(CI_WORKFLOW_SNIPPET)}
              className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1 font-mono text-xs text-secondary transition-colors hover:border-accent hover:text-ink"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy YAML
            </button>
          </div>
          <pre className="terminal-surface p-6 font-mono text-xs leading-7 sm:text-sm">
            <code>{CI_WORKFLOW_SNIPPET}</code>
          </pre>
          <div className="border-t border-line px-5 py-4 text-xs text-secondary">
            Automatically caches <code className="font-mono text-ink">~/.avm/tools</code> and{' '}
            <code className="font-mono text-ink">~/.avm/plugins</code>, enforces{' '}
            <code className="font-mono text-ink">--frozen</code> when <code className="font-mono text-ink">.avm.lock</code> exists, and exports <code className="font-mono text-ink">PATH</code> and env vars to later steps.
          </div>
        </div>
      </div>
    </section>

    {/* FAQ Accordion (Radix Accordion) */}
    <section className="mx-auto max-w-4xl px-5 py-20 sm:px-8">
      <div className="mb-8">
        <p className="eyebrow mb-2">Common questions</p>
        <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Everything you want to know before switching.
        </h2>
      </div>
      <Accordion type="single" collapsible defaultValue="existing-files" className="border-t border-line">
        {FAQ_ITEMS.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger>{item.question}</AccordionTrigger>
            <AccordionContent>{item.answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>

    {/* Final CTA */}
    <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-lg border border-line bg-surface p-8 sm:p-10">
        <div>
          <h2 className="mb-2 text-2xl font-semibold text-ink sm:text-3xl">
            Make your workspace feel settled.
          </h2>
          <p className="text-secondary">
            Start with one repository. Keep every version file you already have.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href="#install" className="button-primary">
            Install AVM <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
          <Link to="/docs/manage/architecture" className="button-secondary">
            Explore architecture
          </Link>
        </div>
      </div>
    </section>
  </div>
);
