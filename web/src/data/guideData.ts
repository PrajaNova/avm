import { ComparisonItem, StackComparisonItem } from '../types';

// Checked against each project's docs, September 2026 (sources in the avm
// README). "Not documented" = we couldn't find it, not confirmed absent.
export const COMPARISONS: ComparisonItem[] = [
  {
    feature: 'Implementation',
    avm: 'Rust',
    asdf: 'Go (rewritten from Bash in v0.16)',
    vfox: 'Go',
    mise: 'Rust',
    proto: 'Rust'
  },
  {
    feature: 'Plugin model',
    avm: 'Compiled executable per tool, separate process, typed JSON-over-stdio; asdf plugins via an adapter',
    asdf: 'Bash scripts',
    vfox: 'Lua',
    mise: 'asdf and vfox plugins plus backends (aqua, npm, cargo, …)',
    proto: 'WASM plugins, or TOML/JSON/YAML definitions'
  },
  {
    feature: 'Download verification',
    avm: 'sha256 on by default for plugins, avm itself and first-party runtimes (fails closed); build provenance attestations',
    asdf: 'Left to each plugin',
    vfox: 'Plugin-supplied checksum',
    mise: 'aqua backend: checksums, cosign/minisign/SLSA/attestations',
    proto: 'Checksums, minisign, GPG'
  },
  {
    feature: 'Existing version files',
    avm: '.tool-versions, .nvmrc, .node-version, package.json, .java-version, .sdkmanrc, .python-version, on by default',
    asdf: '.tool-versions; others opt-in',
    vfox: '.tool-versions, .nvmrc, .node-version, .sdkmanrc',
    mise: 'Opt-in per tool',
    proto: '.nvmrc etc. on by default'
  },
  {
    feature: 'Config trust',
    avm: 'avm trust (hash-pinned; editing re-blocks)',
    asdf: 'Not documented',
    vfox: 'Not documented',
    mise: 'mise trust',
    proto: 'Not documented'
  },
  {
    feature: 'Windows',
    avm: 'Native plugins and .exe shims; PowerShell integration and cmd.exe forwarding',
    asdf: 'WSL only',
    vfox: 'Native',
    mise: 'Native',
    proto: 'Native'
  },
  {
    feature: 'Lockfile',
    avm: '.avm.lock for Node/Java/Python; exact versions, archive SHA-256 and frozen installs',
    asdf: 'No',
    vfox: 'Not documented',
    mise: 'mise.lock (mise lock / mise install --locked; checksums & provenance)',
    proto: '.protolock (opt-in; --immutable-lockfile)'
  },
  {
    feature: 'Tasks',
    avm: 'Aliases + package.json scripts (no dependency graph yet, #33)',
    asdf: 'No',
    vfox: 'No',
    mise: 'Yes',
    proto: 'No (moon is separate)'
  },
  {
    feature: 'Pinned version missing',
    avm: 'Falls back to the system binary with a warning',
    asdf: 'Error',
    vfox: 'Not documented',
    mise: 'Auto-install',
    proto: 'Error (auto-install opt-in)'
  },
  {
    feature: 'Plugin subcommands',
    avm: 'Yes (e.g. avm android avd create/start)',
    asdf: 'Yes',
    vfox: 'No',
    mise: 'Not documented',
    proto: 'Not documented'
  },
  {
    feature: 'Android SDK & AVD',
    avm: 'First-party plugin (SDK, system images, AVD lifecycle)',
    asdf: 'Community plugins',
    vfox: 'No',
    mise: 'SDK via third-party backends',
    proto: 'No'
  },
  {
    feature: 'Global npm packages across switches',
    avm: 'Built in (global fallback)',
    asdf: 'Per plugin (default-packages file)',
    vfox: 'Not documented',
    mise: 'Default-packages file (deprecated)',
    proto: 'Shared globals dir'
  }
];

/**
 * Comparison against the common single-purpose tool stack (nvm/fnm, Volta, SDKMAN, pyenv + direnv).
 */
export const STACK_COMPARISONS: StackComparisonItem[] = [
  {
    feature: 'Runtimes covered',
    avm: 'Node.js, Java, Python, Android SDK + asdf plugins',
    nvmFnm: 'Node.js only',
    volta: 'Node.js, npm, pnpm, Yarn',
    sdkman: 'JVM ecosystem (Java, Gradle, Maven, Kotlin…)',
    pyenvDirenv: 'Python only (pyenv) + env loading (direnv)'
  },
  {
    feature: 'Existing version files',
    avm: '.nvmrc, .node-version, .python-version, .java-version, .sdkmanrc, .tool-versions, package.json',
    nvmFnm: '.nvmrc (fnm also .node-version)',
    volta: 'package.json (volta block)',
    sdkman: '.sdkmanrc',
    pyenvDirenv: '.python-version, .envrc'
  },
  {
    feature: 'Project env vars & profiles',
    avm: 'Built in (.avm.json, AVM_ENV profiles, auto-restore)',
    nvmFnm: 'No',
    volta: 'No',
    sdkman: 'JAVA_HOME / SDK paths only',
    pyenvDirenv: 'Built in via direnv (.envrc)'
  },
  {
    feature: 'Project aliases & scripts',
    avm: 'Built in (avm <alias>, package.json scripts, TUI picker)',
    nvmFnm: 'No',
    volta: 'No',
    sdkman: 'No',
    pyenvDirenv: 'Shell functions in .envrc'
  },
  {
    feature: 'Global npm packages across switches',
    avm: 'Built in (global fallback)',
    nvmFnm: 'Reinstall per Node version',
    volta: 'Built in (pinned per tool)',
    sdkman: 'N/A',
    pyenvDirenv: 'N/A'
  },
  {
    feature: 'Config trust for cloned repos',
    avm: 'avm trust (hash-pinned; edits re-block)',
    nvmFnm: 'N/A',
    volta: 'N/A',
    sdkman: 'Opt-in auto-env',
    pyenvDirenv: 'direnv allow'
  },
  {
    feature: 'Windows support',
    avm: 'Native .exe shims, PowerShell & cmd',
    nvmFnm: 'fnm native; nvm needs separate nvm-windows',
    volta: 'Native',
    sdkman: 'WSL / Git Bash / Cygwin',
    pyenvDirenv: 'Separate pyenv-win; direnv via WSL/Bash'
  },
  {
    feature: 'Frozen CI lockfile',
    avm: '.avm.lock with per-platform SHA-256 + GitHub Action',
    nvmFnm: 'No',
    volta: 'No (pins in package.json)',
    sdkman: 'No',
    pyenvDirenv: 'No'
  }
];

export const INSTALL_METHODS = [
  {
    id: 'curl',
    name: 'Shell Script',
    tag: 'Recommended',
    command: 'curl -fsSL https://raw.githubusercontent.com/prajanova/avm/main/install.sh | bash',
    description: 'Detects OS and CPU (Apple Silicon Mac / Linux amd64 & arm64), verifies the sha256 against the release, and installs avm-bin.'
  },
  {
    id: 'brew',
    name: 'Homebrew',
    tag: 'macOS / Linux',
    command: 'brew install prajanova/tap/avm',
    description: 'Installs from the PrajaNova Homebrew tap (Apple Silicon Macs and Linux).'
  },
  {
    id: 'npm',
    name: 'npm / npx',
    tag: 'Node ecosystem',
    command: 'npm install -g @prajanova/avm',
    description: 'Downloads the prebuilt, checksum-verified binary for your platform (macOS, Linux, Windows).'
  },
  {
    id: 'powershell',
    name: 'PowerShell',
    tag: 'Windows',
    command: 'irm https://raw.githubusercontent.com/PrajaNova/avm/main/install.ps1 | iex',
    description: 'Installs avm-bin to %LOCALAPPDATA%\\avm\\bin after verifying its sha256, and adds the shell hook to your PowerShell profile.'
  },
  {
    id: 'cargo',
    name: 'Cargo',
    tag: 'Rust developers',
    command: 'cargo install --git https://github.com/PrajaNova/avm.git avm-cli',
    description: 'Builds and installs directly from source using the latest Rust compiler.'
  }
];

export const SHELL_SETUP_GUIDE = [
  {
    shell: 'zsh',
    file: '~/.zshrc',
    snippet: `echo 'eval "$(avm shell-init)"' >> ~/.zshrc\nsource ~/.zshrc`
  },
  {
    shell: 'bash',
    file: '~/.bashrc',
    snippet: `echo 'eval "$(avm shell-init)"' >> ~/.bashrc\nsource ~/.bashrc`
  },
  {
    shell: 'pwsh',
    file: '$PROFILE',
    snippet: `Add-Content $PROFILE 'Invoke-Expression ((& avm-bin shell-init pwsh) -join "\`n")'`
  }
];
