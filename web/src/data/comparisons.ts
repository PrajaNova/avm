export interface HeadToHeadRow {
  feature: string;
  avm: string;
  other: string;
}

export interface CompetitorComparison {
  slug: string;
  name: string;
  category: 'Single-Tool Stack' | 'Polyglot Manager';
  tagline: string;
  summary: string;
  pickAvm: string[];
  pickOther: string[];
  migrationTitle: string;
  migrationCommand: string;
  rows: HeadToHeadRow[];
}

/**
 * Single source of truth for 1-to-1 competitor comparisons (used in both
 * the homepage/docs Radix Tabs switcher and dedicated /compare/:tool subpages).
 */
export const COMPETITOR_COMPARISONS: CompetitorComparison[] = [
  {
    slug: 'nvm',
    name: 'nvm / fnm',
    category: 'Single-Tool Stack',
    tagline: 'One Rust binary for Node.js, Java, Python, Android, env vars, and aliases.',
    summary:
      'nvm and fnm manage Node.js only. AVM reads your existing .nvmrc and .node-version files automatically while adding Java, Python, Android SDK, project env vars, aliases, and frozen CI lockfiles.',
    pickAvm: [
      'Your repositories mix Node.js with Java, Python, or Android SDK.',
      'You want global npm -g CLIs to keep working when switching local Node versions.',
      'You want project env vars, shared aliases, and SHA-256 locked CI installs in one file.',
    ],
    pickOther: [
      'You only ever manage Node.js and already have nvm or fnm standardized across your scripts.',
      'You do not need aliases, env profiles, or cross-language version pinning.',
    ],
    migrationTitle: 'Keep your .nvmrc and switch in 3 commands',
    migrationCommand: `avm plugin install node
avm node install 22
avm which node`,
    rows: [
      { feature: 'Runtimes covered', avm: 'Node.js, Java, Python, Android SDK + asdf plugins', other: 'Node.js only' },
      { feature: 'Existing version files', avm: '.nvmrc, .node-version, package.json, .tool-versions (on by default)', other: '.nvmrc (fnm also reads .node-version)' },
      { feature: 'Global npm packages across switches', avm: 'Built in (global fallback keeps CLIs reachable)', other: 'Reinstall global packages per Node version' },
      { feature: 'Project env vars & profiles', avm: 'Built in (.avm.json + AVM_ENV profiles, auto-restored)', other: 'Not included (requires direnv or shell scripts)' },
      { feature: 'Project aliases & scripts', avm: 'Built in (avm <alias>, package.json scripts, TUI picker)', other: 'Not included' },
      { feature: 'Windows support', avm: 'Native .exe shims, PowerShell & cmd', other: 'fnm is native; nvm requires separate nvm-windows' },
      { feature: 'Frozen CI lockfile', avm: '.avm.lock with per-platform SHA-256 + GitHub Action', other: 'No lockfile' },
    ],
  },
  {
    slug: 'mise',
    name: 'mise',
    category: 'Polyglot Manager',
    tagline: 'Defaults-on version files, fail-closed SHA-256 verification, and Android AVD management.',
    summary:
      'Both AVM and mise are Rust-native polyglot tools with env vars and tasks. AVM focuses on out-of-the-box idiomatic version files, fail-closed SHA-256 verification, persistent global npm CLIs, and first-party Android SDK + AVD tooling.',
    pickAvm: [
      'You want .nvmrc, .python-version, .java-version, and .sdkmanrc enabled by default without opt-in flags.',
      'You build mobile or full-stack apps needing first-party Android SDK + AVD lifecycle commands.',
      'You want global npm -g binaries to stay reachable across local Node version switches.',
    ],
    pickOther: [
      'You need hundreds of built-in backends (aqua, cargo, pipx, ubi) out of the box.',
      'You rely on a DAG task runner with dependency graphs and file-watching tasks.',
    ],
    migrationTitle: 'Use your existing .tool-versions or .nvmrc right away',
    migrationCommand: `avm plugin install node
avm plugin install java
avm -p install`,
    rows: [
      { feature: 'Implementation', avm: 'Rust binary + compiled standalone plugins', other: 'Rust binary + backends (aqua, asdf, vfox, npm, cargo…)' },
      { feature: 'Existing version files', avm: '.nvmrc, .node-version, .python-version, .java-version, .sdkmanrc, .tool-versions (on by default)', other: 'Opt-in per tool (idiomatic_version_file_enable_tools)' },
      { feature: 'Download verification', avm: 'SHA-256 on by default for plugins, AVM, and runtimes (fails closed)', other: 'aqua backend supports checksums, cosign, minisign, SLSA' },
      { feature: 'Config trust', avm: 'avm trust (hash-pinned; external edits re-block)', other: 'mise trust' },
      { feature: 'Android SDK & AVD', avm: 'First-party plugin (SDK, system images, avm android avd)', other: 'Third-party backends / plugins' },
      { feature: 'Global npm packages across switches', avm: 'Built in (global fallback)', other: 'Default-packages file (deprecated)' },
      { feature: 'Lockfile', avm: '.avm.lock for Node, Java, Python with frozen CI installs', other: 'mise.lock (mise lock / mise install --locked; checksums & provenance)' },
      { feature: 'Tasks & aliases', avm: 'Project aliases + package.json scripts + interactive picker', other: 'Full task runner with dependency graphs' },
    ],
  },
  {
    slug: 'asdf',
    name: 'asdf',
    category: 'Polyglot Manager',
    tagline: 'Native Windows support, precompiled plugins, lockfiles, and asdf plugin compatibility.',
    summary:
      'AVM keeps what developers like about asdf (.tool-versions and community plugins via its compatibility adapter) while adding native Windows support, precompiled SHA-256 verified binaries, env vars, aliases, and lockfiles.',
    pickAvm: [
      'Your team includes Windows developers who need native PowerShell and cmd support (not WSL-only).',
      'You want SHA-256 verified downloads, .avm.lock frozen CI installs, and hash-pinned config trust.',
      'You want project env vars and aliases in the same file as your runtime versions.',
    ],
    pickOther: [
      'You already depend heavily on custom Bash-based asdf workflows on macOS/Linux only.',
    ],
    migrationTitle: 'Keep .tool-versions and add native or asdf plugins',
    migrationCommand: `avm plugin install node
avm plugin install https://github.com/asdf-community/asdf-golang.git
avm which node`,
    rows: [
      { feature: 'Implementation', avm: 'Rust binary + compiled plugins (plus asdf adapter)', other: 'Go binary (rewritten from Bash in v0.16) + Bash plugins' },
      { feature: 'Windows support', avm: 'Native .exe shims, PowerShell & cmd', other: 'WSL only' },
      { feature: 'Existing version files', avm: '.tool-versions plus .nvmrc, .python-version, .java-version, .sdkmanrc on by default', other: '.tool-versions; legacy files require opt-in' },
      { feature: 'Download verification', avm: 'SHA-256 on by default (fails closed) + provenance attestations', other: 'Left to each individual plugin' },
      { feature: 'Config trust', avm: 'avm trust (hash-pinned; edits re-block)', other: 'Not built in' },
      { feature: 'Lockfile', avm: '.avm.lock with per-platform SHA-256 + frozen installs', other: 'No lockfile' },
      { feature: 'Env vars & aliases', avm: 'Built in (.avm.json + AVM_ENV profiles)', other: 'Not included' },
    ],
  },
  {
    slug: 'volta',
    name: 'Volta',
    category: 'Single-Tool Stack',
    tagline: 'Reads package.json volta.node pins and extends them to Java, Python, Android, and env.',
    summary:
      'Volta excels at fast, zero-friction Node.js pinning in package.json. AVM reads volta.node automatically and brings the same workflow to Java, Python, Android SDK, project env vars, and CI lockfiles.',
    pickAvm: [
      'Your projects need Java, Python, or Android SDK alongside Node.js.',
      'You want project-scoped environment variables, profiles, and shared team aliases.',
      'You want SHA-256 verified cross-platform lockfiles enforced in CI.',
    ],
    pickOther: [
      'Your team is 100% JavaScript/TypeScript and prefers pinning Node/Yarn/pnpm strictly inside package.json.',
    ],
    migrationTitle: 'AVM reads your existing package.json volta.node pin',
    migrationCommand: `avm plugin install node
avm which node
avm dev`,
    rows: [
      { feature: 'Runtimes covered', avm: 'Node.js, Java, Python, Android SDK + asdf plugins', other: 'Node.js, npm, pnpm, Yarn' },
      { feature: 'Existing version files', avm: 'Reads package.json (volta.node & engines.node), .nvmrc, .tool-versions', other: 'package.json (volta block)' },
      { feature: 'Global npm packages across switches', avm: 'Built in (global fallback)', other: 'Built in (pinned per tool)' },
      { feature: 'Project env vars & profiles', avm: 'Built in (.avm.json + AVM_ENV profiles)', other: 'Not included' },
      { feature: 'Project aliases & scripts', avm: 'Built in (avm <alias>, package.json scripts, TUI picker)', other: 'Not included' },
      { feature: 'Windows support', avm: 'Native .exe shims, PowerShell & cmd', other: 'Native' },
      { feature: 'Frozen CI lockfile', avm: '.avm.lock with per-platform SHA-256 + GitHub Action', other: 'Pins in package.json (no archive checksum lockfile)' },
    ],
  },
  {
    slug: 'sdkman',
    name: 'SDKMAN',
    category: 'Single-Tool Stack',
    tagline: 'Cross-platform JDK management (including native Windows) plus Node, Python, and Android.',
    summary:
      'SDKMAN is popular for JVM tools on Unix shells, while AVM reads .sdkmanrc and .java-version automatically, works natively on Windows/PowerShell, and adds Node.js, Python, Android AVD, and SHA-256 lockfiles.',
    pickAvm: [
      'You need native Windows + PowerShell support without WSL or Git Bash.',
      'Your repos combine Java/Android with Node.js or Python.',
      'You want automatic JAVA_HOME + ANDROID_HOME, env profiles, and frozen CI lockfiles.',
    ],
    pickOther: [
      'You need SDKMAN’s broad catalog of JVM build tools (Maven, Gradle, Groovy, Micronaut, sbt) on macOS/Linux.',
    ],
    migrationTitle: 'Keep .sdkmanrc or .java-version and install any JDK distribution',
    migrationCommand: `avm plugin install java
avm java install temurin-21
avm which java`,
    rows: [
      { feature: 'Runtimes covered', avm: 'Java (all foojay Disco JDKs), Node.js, Python, Android SDK + asdf plugins', other: 'JVM ecosystem (Java, Gradle, Maven, Kotlin…)' },
      { feature: 'Existing version files', avm: '.sdkmanrc, .java-version, .tool-versions (on by default)', other: '.sdkmanrc' },
      { feature: 'Windows support', avm: 'Native .exe shims, PowerShell & cmd', other: 'WSL / Git Bash / Cygwin' },
      { feature: 'Project env vars & profiles', avm: 'Automatic JAVA_HOME plus custom .avm.json env & AVM_ENV profiles', other: 'JAVA_HOME / SDK paths only' },
      { feature: 'Android SDK & AVD', avm: 'First-party plugin (SDK tools, images, avm android avd)', other: 'Not included' },
      { feature: 'Frozen CI lockfile', avm: '.avm.lock with per-platform SHA-256 + GitHub Action', other: 'No lockfile' },
    ],
  },
  {
    slug: 'pyenv',
    name: 'pyenv + direnv',
    category: 'Single-Tool Stack',
    tagline: 'Prebuilt relocatable CPython (zero compiling) + trusted env loading in one binary.',
    summary:
      'pyenv builds CPython from source and pairs with direnv for project env vars. AVM downloads SHA-256 verified relocatable CPython builds in seconds, reads .python-version automatically, and includes trusted env profiles natively.',
    pickAvm: [
      'You want fast prebuilt CPython installs without waiting for source compilation or system headers.',
      'You want one tool instead of configuring pyenv + pyenv-win + direnv separately.',
      'You also work with Node.js, Java, or Android in the same workspace.',
    ],
    pickOther: [
      'You need custom CPython compile flags or exotic Python implementations (PyPy, Anaconda, GraalPy).',
    ],
    migrationTitle: 'Keep .python-version and skip compiling Python from source',
    migrationCommand: `avm plugin install python
avm python install 3.12.3
avm which python`,
    rows: [
      { feature: 'Install speed', avm: 'Precompiled relocatable CPython (no compiler or dev headers)', other: 'Compiles CPython from source on macOS/Linux' },
      { feature: 'Runtimes covered', avm: 'Python, Node.js, Java, Android SDK + asdf plugins', other: 'Python only (pyenv) + env loading (direnv)' },
      { feature: 'Existing version files', avm: '.python-version, .tool-versions, .nvmrc, .java-version', other: '.python-version + .envrc' },
      { feature: 'Env vars & trust', avm: '.avm.json env + AVM_ENV profiles + hash-pinned avm trust', other: 'direnv .envrc + direnv allow' },
      { feature: 'Windows support', avm: 'Native .exe shims, PowerShell & cmd', other: 'Separate pyenv-win; direnv requires WSL/Bash' },
      { feature: 'Frozen CI lockfile', avm: '.avm.lock with per-platform SHA-256 + GitHub Action', other: 'No lockfile' },
    ],
  },
  {
    slug: 'proto',
    name: 'proto',
    category: 'Polyglot Manager',
    tagline: 'Built-in env profiles, project aliases, avm trust, and Android SDK + AVD.',
    summary:
      'Both AVM and proto are Rust-native and read existing version files by default. AVM bundles project env vars, aliases, hash-pinned trust, and Android AVD management directly instead of splitting them into a separate tool.',
    pickAvm: [
      'You want env vars, profiles, aliases, and runtime versions in one tool without adopting moon.',
      'You need hash-pinned avm trust for cloned repositories.',
      'You need first-party Android SDK and AVD management.',
    ],
    pickOther: [
      'You already use moonrepo’s moon build system and want tight proto + moon integration.',
      'You prefer WASM-sandboxed plugins.',
    ],
    migrationTitle: 'Pin tools, env, and aliases in one .avm.json',
    migrationCommand: `avm init
avm plugin install node
avm node use 22`,
    rows: [
      { feature: 'Plugin model', avm: 'Compiled executable per tool (JSON-over-stdio) + asdf adapter', other: 'WASM plugins or TOML/JSON/YAML definitions' },
      { feature: 'Project env vars & profiles', avm: 'Built in (.avm.json + AVM_ENV profiles)', other: 'Basic env vars; full task/workspace features live in moon' },
      { feature: 'Project aliases & tasks', avm: 'Built in (avm <alias>, package.json scripts, TUI picker)', other: 'No (separate moon CLI)' },
      { feature: 'Config trust', avm: 'avm trust (hash-pinned; edits re-block)', other: 'Not documented' },
      { feature: 'Android SDK & AVD', avm: 'First-party plugin (SDK, system images, avm android avd)', other: 'No' },
      { feature: 'Lockfile', avm: '.avm.lock for Node, Java, Python with frozen CI installs', other: '.protolock (opt-in via unstable-lockfile; --immutable-lockfile)' },
    ],
  },
  {
    slug: 'vfox',
    name: 'vfox',
    category: 'Polyglot Manager',
    tagline: 'Rust-native with hash-pinned trust, frozen SHA-256 lockfiles, aliases, and Android AVD.',
    summary:
      'Both AVM and vfox support Windows natively and read common version files. AVM adds fail-closed SHA-256 verification, cross-platform .avm.lock CI installs, project aliases/env profiles, and plugin subcommands like avm android avd.',
    pickAvm: [
      'You want frozen .avm.lock CI installs with per-platform SHA-256 checksums.',
      'You want project aliases, env profiles, and hash-pinned avm trust.',
      'You need plugin subcommands like Android AVD emulator management.',
    ],
    pickOther: [
      'You prefer authoring lightweight cross-platform plugins in Lua.',
    ],
    migrationTitle: 'Switch over while keeping .nvmrc, .sdkmanrc, and .tool-versions',
    migrationCommand: `avm plugin install node
avm plugin install java
avm -p install`,
    rows: [
      { feature: 'Implementation', avm: 'Rust binary + compiled plugins', other: 'Go binary + Lua plugins' },
      { feature: 'Download verification', avm: 'SHA-256 on by default (fails closed) + provenance attestations', other: 'Plugin-supplied checksum' },
      { feature: 'Config trust', avm: 'avm trust (hash-pinned; edits re-block)', other: 'Not documented' },
      { feature: 'Lockfile', avm: '.avm.lock for Node, Java, Python with frozen CI installs', other: 'Not documented' },
      { feature: 'Plugin subcommands', avm: 'Yes (e.g. avm android avd create/start)', other: 'No' },
      { feature: 'Project aliases & scripts', avm: 'Built in (avm <alias>, package.json scripts, TUI picker)', other: 'No' },
    ],
  },
];

export const comparisonBySlug = (slug?: string): CompetitorComparison | undefined =>
  COMPETITOR_COMPARISONS.find((item) => item.slug === slug);
