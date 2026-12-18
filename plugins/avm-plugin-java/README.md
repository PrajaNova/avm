# avm-plugin-java

avm's native Java provider: install and switch JDKs from every
distribution on the foojay Disco API (Temurin, Zulu, Corretto, Microsoft,
Oracle, Liberica, SAP Machine, GraalVM, Semeru, ...), with automatic
`JAVA_HOME`. Works with [avm](https://github.com/PrajaNova/avm) via avm's
plugin marketplace — install with:

```bash
avm plugin add java
```

That fetches the compiled release selected by the marketplace for your platform from
GitHub — no Rust toolchain or network access needed beyond the one
download. See [Development and releases](#development-and-releases) below if you're
building or publishing this workspace plugin.

## Features

- **Every JDK distribution** — `avm java versions` reads the
  [foojay Disco API](https://api.foojay.io) and asks for the distribution
  first, then the version. One request returns every distribution's patch
  history for your platform. Temurin (Eclipse Adoptium's vendor-neutral
  OpenJDK build) is the default when a version names no distribution.
- **Checksum-verified installs** — the archive is checked against the sha256
  foojay lists, inline or as a vendor checksum file. Only distributions known
  to publish a sha256 are listed: Temurin, Zulu, Microsoft, Oracle, Oracle
  OpenJDK, Semeru, SAP Machine, GraalVM and Mandrel. The rest (Corretto,
  Liberica, JetBrains, Kona, Dragonwell, ...) are hidden and refused before
  downloading unless `AVM_ALLOW_UNVERIFIED=1`.
- **Cached index** — the package index is reused from `~/.avm/cache` for 10
  minutes, so browsing then installing downloads it once.
- **Version install & switching** — per-project (local) and machine-wide
  (global) pins, same model as jenv/asdf-java/sdkman.
- **Automatic `JAVA_HOME`** — computed directly from the selected version,
  in-process, every time you run a command — no stale/incorrectly-cached
  value possible (see the main repo's
  [`docs/plugins/CREATING_A_PLUGIN.md`](https://github.com/PrajaNova/avm/blob/main/docs/plugins/CREATING_A_PLUGIN.md)
  for why that mattered enough to be the reason this provider exists).

## Commands

Once installed (`avm plugin add java`), everything is under `avm java`:

| Command | What it does |
| --- | --- |
| `avm java` | Interactive menu (list / browse versions / install latest / uninstall / help) |
| `avm java list` | Show the selected and installed versions |
| `avm java versions` | Pick a distribution, then a version, then where to pin it |
| `avm java <major> versions` | e.g. `avm java 17 versions` — the same picker, limited to that major line |
| `avm java latest versions` | Just the newest release |
| `avm java use <version> [-g\|--global]` | Select an installed version, locally (default) or globally |
| `avm java set <version> [-g\|--global]` | Alias for `use` |
| `avm java install` | Same picker as `versions`: distribution, then version |
| `avm java install <version\|latest\|N>` | Install (if missing) + auto-pin: local, and global too if nothing's pinned globally yet |
| `avm java install <version> --global` | Install + pin globally only |
| `avm java install <version> --no-pin` | Install without touching any pin |
| `avm java uninstall <version>` | Remove a managed version |

Versions are named `<distribution>-<java version>` and install under
`~/.avm/tools/java/<version>`. `<version>` accepts:

- an exact version: `zulu-21.0.5+11`, `temurin-17.0.13+11`
- a distribution and major: `zulu-21`, `sap_machine-17` (that line's newest)
- a bare major or `latest` with no distribution: Temurin
  (`21` → `temurin-21.x`); if Temurin has no build for that major on your
  platform, avm says so rather than picking another vendor

A distribution typo (`zlu-21`) is an error listing the distributions that
have a match.

The older `openjdk-` prefix still means Temurin, so existing
`openjdk-17.0.13+11` pins and installs keep working: a `temurin-` version
uses an existing `openjdk-` install instead of downloading it again.

## Environment

`JAVA_HOME` is exported automatically to the selected version's install
root whenever it's the active pin (local overriding global, same as every
other avm tool) — nothing extra to configure.

## Development and releases

From the AVM workspace root:

```bash
cargo build --package avm-plugin-java
cargo test --package avm-plugin-java
./target/debug/avm-plugin-java manifest
```

Release through **Actions → Release workspace plugins** in `PrajaNova/avm`, selecting
`java` and the version from this plugin's `Cargo.toml`. Releases use
`avm-plugin-java-v<version>` tags. See [Releasing](../../docs/ops/RELEASE.md).
