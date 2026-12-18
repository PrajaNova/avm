use serde::{Deserialize, Serialize};
use std::{collections::HashMap, path::PathBuf};

pub mod download;
pub mod process;
pub mod storage;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Manifest {
    pub name: String,
    pub version: String,
    #[serde(rename = "api_version")]
    pub api_version: Option<u32>,
    pub description: Option<String>,
    pub section_label: Option<String>,
    pub homepage: Option<String>,
    /// Set by plugins whose versions carry a `group` (see `ToolVersion::group`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub groups: Option<Groups>,
}

/// How a plugin's grouped versions resolve.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Groups {
    /// Group a spec with no `<group>-` prefix resolves in (Java: `temurin`).
    pub default: String,
    /// Older prefixes that also mean `default` (Java: `openjdk`).
    #[serde(default)]
    pub aliases: Vec<String>,
}

impl Manifest {
    /// Builds a manifest for the given plugin, pinned to plugin API version 1.
    pub fn new(name: &str, version: &str, description: &str, section_label: &str) -> Self {
        Self {
            name: name.to_string(),
            version: version.to_string(),
            api_version: Some(1),
            description: Some(description.to_string()),
            section_label: Some(section_label.to_string()),
            homepage: Some(format!("https://github.com/PrajaNova/avm-plugin-{name}")),
            groups: None,
        }
    }
}

#[derive(Debug, Clone)]
pub struct ResolvedAlias {
    pub command: String,
    pub description: Option<String>,
    pub plugin_name: String,
    pub section_name: String,
    pub source: Option<String>,
}

#[derive(Debug, Clone)]
pub enum ToolVersionQuery {
    Recent,
    Latest,
    Major(u64),
}

impl ToolVersionQuery {
    /// Wire form used as a plugin process's `--query` argument (see
    /// `docs/plugins/CREATING_A_PLUGIN.md`). Shared by the host (building the
    /// argument) and plugin executables (parsing it), so both sides always
    /// agree on the format without duplicating it.
    pub fn to_arg(&self) -> String {
        match self {
            ToolVersionQuery::Recent => "recent".to_string(),
            ToolVersionQuery::Latest => "latest".to_string(),
            ToolVersionQuery::Major(major) => format!("major:{major}"),
        }
    }

    /// Apply the query to a newest-first list; `major` extracts each item's major version.
    pub fn filter<T>(&self, items: Vec<T>, major: impl Fn(&T) -> u64) -> Vec<T> {
        match self {
            ToolVersionQuery::Recent => items,
            ToolVersionQuery::Latest => items.into_iter().take(1).collect(),
            ToolVersionQuery::Major(m) => items.into_iter().filter(|i| major(i) == *m).collect(),
        }
    }

    /// Parses a `--query` value (`recent`, `latest` or `major:<N>`); errors on anything else or a non-numeric major.
    pub fn parse_arg(arg: &str) -> anyhow::Result<Self> {
        match arg {
            "recent" => Ok(ToolVersionQuery::Recent),
            "latest" => Ok(ToolVersionQuery::Latest),
            _ => {
                let major = arg
                    .strip_prefix("major:")
                    .ok_or_else(|| anyhow::anyhow!("unknown --query value: {arg}"))?;
                Ok(ToolVersionQuery::Major(major.parse().map_err(|_| {
                    anyhow::anyhow!("invalid major version in --query: {arg}")
                })?))
            }
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolVersion {
    pub version: String,
    pub label: String,
    pub channel: Option<String>,
    pub is_lts: bool,
    pub is_security: bool,
    /// Family the version belongs to (a JDK distribution such as `zulu`).
    /// Grouped versions are named `<group>-<version>`; pickers ask for the
    /// group first and a spec without a group prefix means `Groups::default`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group: Option<String>,
}

/// The user's home: `$HOME`, else `%USERPROFILE%` (Windows).
pub fn home_dir() -> anyhow::Result<PathBuf> {
    std::env::var_os("HOME")
        .or_else(|| std::env::var_os("USERPROFILE"))
        .map(PathBuf::from)
        .ok_or_else(|| anyhow::anyhow!("HOME not set"))
}

/// `~/.avm/tools/<tool>` — where every provider keeps `<version>/` dirs.
pub fn tool_dir(tool: &str) -> anyhow::Result<PathBuf> {
    validate_name(tool)?;
    Ok(home_dir()?.join(".avm").join("tools").join(tool))
}

/// Names used as managed directory or executable names cannot contain paths.
pub fn validate_name(name: &str) -> anyhow::Result<()> {
    anyhow::ensure!(
        !name.is_empty()
            && name
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_'),
        "invalid managed name: {name}"
    );
    Ok(())
}

/// Rejects empty or path-unsafe version specs (traversal or separator characters), ignoring an `lts/` prefix.
pub fn validate_version_spec(spec: &str) -> anyhow::Result<()> {
    let selector = spec.strip_prefix("lts/").unwrap_or(spec);
    anyhow::ensure!(
        !selector.is_empty()
            && selector != "."
            && selector != ".."
            && !selector.contains(['/', '\\', ':', '\0']),
        "invalid version spec: {spec}"
    );
    Ok(())
}

/// Sorted version dirs under `tool_dir(tool)` that pass `is_installed`.
pub fn list_installed(
    tool: &str,
    is_installed: impl Fn(&str) -> bool,
) -> anyhow::Result<Vec<String>> {
    let entries = match std::fs::read_dir(tool_dir(tool)?) {
        Ok(entries) => entries,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(err) => {
            return Err(anyhow::Error::new(err).context(format!("failed to read {tool} tools dir")))
        }
    };
    let mut versions: Vec<String> = entries
        .flatten()
        .filter(|e| e.path().is_dir())
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|v| is_installed(v))
        .collect();
    versions.sort_unstable();
    Ok(versions)
}

/// Removes the managed directory for `tool`/`version` if present; a missing directory is not an error.
pub fn remove_version(tool: &str, version: &str) -> anyhow::Result<()> {
    download::validate_version(version)?;
    let target = tool_dir(tool)?.join(version);
    if target.exists() {
        fs_err::remove_dir_all(&target)
            .map_err(|e| anyhow::anyhow!("failed to remove managed {tool} {version}: {e}"))?;
    }
    Ok(())
}

/// Wait for `child` up to `ms`; kills it and returns `None` on timeout.
pub fn wait_deadline(
    child: &mut std::process::Child,
    ms: u64,
) -> std::io::Result<Option<std::process::ExitStatus>> {
    let timeout = std::time::Duration::from_millis(ms);
    // `wait_timeout` adds the timeout to the clock, which panics past its range.
    std::time::Instant::now()
        .checked_add(timeout)
        .ok_or_else(|| {
            std::io::Error::new(
                std::io::ErrorKind::InvalidInput,
                "timeout exceeds the clock's range",
            )
        })?;
    if let Some(status) = wait_timeout::ChildExt::wait_timeout(child, timeout)? {
        return Ok(Some(status));
    }
    #[cfg(unix)]
    process::terminate_descendants(child.id());
    let _ = child.kill();
    let _ = child.wait();
    Ok(None)
}

/// `$env_var` (seconds) overrides `default_ms`.
pub fn env_timeout_ms(env_var: &str, default_ms: u64) -> u64 {
    std::env::var(env_var)
        .ok()
        .and_then(|v| v.parse::<u64>().ok())
        .map(|secs| secs.saturating_mul(1000))
        .unwrap_or(default_ms)
}

/// Spawn `cmd`, fail on non-zero exit or on timeout (`$env_var` seconds, else `default_ms`).
pub fn run_timed(
    mut cmd: std::process::Command,
    default_ms: u64,
    label: &str,
    env_var: &str,
) -> anyhow::Result<()> {
    let ms = env_timeout_ms(env_var, default_ms);
    let (mut child, _tree) = process::spawn_isolated(&mut cmd)
        .map_err(|e| anyhow::anyhow!("failed to spawn {label}: {e}"))?;
    match wait_deadline(&mut child, ms)
        .map_err(|e| anyhow::anyhow!("failed while waiting for {label}: {e}"))?
    {
        None => Err(anyhow::anyhow!(
            "{label} timed out after {}s — set {env_var}=<seconds> to extend",
            ms / 1000
        )),
        Some(status) if !status.success() => Err(anyhow::anyhow!("{label} failed: {status}")),
        Some(_) => Ok(()),
    }
}

/// Read `url_or_path` from disk if it exists (tests / offline mirrors), else `curl` it.
pub fn fetch(url_or_path: &str, max_time_secs: u32) -> anyhow::Result<Vec<u8>> {
    fetch_with_headers(url_or_path, max_time_secs, &[])
}

/// `fetch`, sending each `headers` entry (`"Name: value"`) with the request.
pub fn fetch_with_headers(
    url_or_path: &str,
    max_time_secs: u32,
    headers: &[String],
) -> anyhow::Result<Vec<u8>> {
    let local = std::path::Path::new(url_or_path);
    if local.exists() {
        return Ok(fs_err::read(local)?);
    }
    let mut curl = std::process::Command::new("curl");
    curl.args(download::CURL_SAFE_ARGS)
        .arg("-sS")
        .args(["--max-time", &max_time_secs.to_string()]);
    for header in headers {
        curl.args(["-H", header]);
    }
    let output = curl
        .arg(url_or_path)
        .output()
        .map_err(|e| anyhow::anyhow!("failed to fetch {url_or_path}: {e}"))?;
    if !output.status.success() {
        anyhow::bail!(
            "failed to fetch {url_or_path}: curl exited with {}",
            output.status
        );
    }
    Ok(output.stdout)
}

/// Lowercase hex sha256 of the file at `path`, streamed.
pub fn sha256_file(path: &std::path::Path) -> anyhow::Result<String> {
    use sha2::{Digest, Sha256};
    use std::io::Read;
    let mut file = fs_err::File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hasher
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect())
}

/// Check `path` against the entry for `name` in `checksums` (`sha256sum`
/// output: `<hex>  <name>` or `<hex> *<name>` per line). Returns the hash on
/// a match; errors if `name` is unlisted or the hash differs.
pub fn verify_sha256(
    path: &std::path::Path,
    checksums: &str,
    name: &str,
) -> anyhow::Result<String> {
    let expected = checksum_for(checksums, name)?;
    let actual = sha256_file(path)?;
    if actual != expected {
        anyhow::bail!("checksum mismatch for {name}\n  expected {expected}\n  got      {actual}");
    }
    Ok(actual)
}

/// Looks up `name` in a `sha256sum`-style checksums listing and returns its lowercased hash; errors if there is no entry.
pub fn checksum_for(checksums: &str, name: &str) -> anyhow::Result<String> {
    checksums
        .lines()
        .filter_map(|line| line.split_once(char::is_whitespace))
        .find(|(_, file)| file.trim_start().trim_start_matches('*') == name)
        .map(|(hash, _)| hash.to_ascii_lowercase())
        .ok_or_else(|| anyhow::anyhow!("checksums file has no entry for {name}"))
}

/// Wire responses a plugin process prints as one JSON document on stdout for
/// its "read" commands. See `docs/plugins/CREATING_A_PLUGIN.md` for the full
/// contract, including why `install`/`uninstall` are deliberately NOT part
/// of this JSON envelope (they stream human progress with stdio inherited
/// and signal success/failure via exit code instead).
pub mod protocol {
    use super::*;

    #[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
    pub struct LockedAsset {
        pub url: String,
        pub sha256: String,
    }

    #[derive(Debug, Serialize, Deserialize)]
    pub struct ResolveRequest {
        pub version: String,
        pub platforms: Vec<String>,
    }

    #[derive(Debug, Serialize, Deserialize)]
    pub struct ResolveResponse {
        pub version: String,
        pub assets: std::collections::BTreeMap<String, LockedAsset>,
    }

    #[derive(Debug, Clone, Serialize, Deserialize)]
    pub struct VersionsResponse {
        pub versions: Vec<ToolVersion>,
    }

    #[derive(Debug, Clone, Serialize, Deserialize)]
    pub struct IsInstalledResponse {
        pub installed: bool,
    }

    #[derive(Debug, Clone, Serialize, Deserialize)]
    pub struct InstalledVersionsResponse {
        pub versions: Vec<String>,
    }

    #[derive(Debug, Clone, Serialize, Deserialize)]
    pub struct ExecutablePathResponse {
        pub path: Option<String>,
    }

    #[derive(Debug, Clone, Serialize, Deserialize)]
    pub struct EnvVarsResponse {
        pub env: HashMap<String, String>,
    }
}

/// What a tool plugin implements: queries about, and changes to, one tool's versions.
pub trait ToolProvider: Send + Sync {
    /// The tool name this provider serves (`node`, `java`, ...).
    fn name(&self) -> &str;
    /// Whether `version` is fully installed under the tool's directory.
    fn is_installed(&self, version: &str) -> bool;
    /// Installed versions, sorted oldest to newest.
    fn installed_versions(&self) -> anyhow::Result<Vec<String>>;
    /// Versions that can be installed, filtered by `query`. May hit the network.
    fn available_versions(&self, query: ToolVersionQuery) -> anyhow::Result<Vec<ToolVersion>>;
    /// How grouped versions resolve; `None` (the default) for plain version lists.
    fn groups(&self) -> Option<Groups> {
        None
    }
    /// The tool's main executable for `version`, or `None` when it has none.
    fn executable_path(&self, version: &str) -> anyhow::Result<Option<PathBuf>>;
    /// Environment variables this tool should export when selected (e.g.
    /// `ANDROID_HOME`, `JAVA_HOME`). Defaults to none; providers override.
    fn env_vars(&self, _version: &str) -> anyhow::Result<HashMap<String, String>> {
        Ok(HashMap::new())
    }
    /// Download and install `version`, replacing any partial install.
    fn install(&self, version: &str) -> anyhow::Result<()>;
    /// Remove an installed `version`; a missing version is not an error.
    fn uninstall(&self, version: &str) -> anyhow::Result<()>;
    /// Optional reproducible-download capability; older plugins keep working.
    fn resolve_downloads(
        &self,
        _version: &str,
        _platforms: &[String],
    ) -> anyhow::Result<protocol::ResolveResponse> {
        anyhow::bail!(
            "{} does not support lockfiles; update the plugin or install without a lockfile",
            self.name()
        )
    }
    /// Install `version` from the checksum-pinned `asset` recorded in `.avm.lock`.
    fn install_locked(&self, _version: &str, _asset: &protocol::LockedAsset) -> anyhow::Result<()> {
        anyhow::bail!(
            "{} does not support locked installs; update the plugin",
            self.name()
        )
    }
}

/// Shared CLI dispatch for a plugin executable's `main.rs`. Every plugin
/// (builtin or third-party) that wraps a `ToolProvider` implementation calls
/// `runner::run(manifest, &provider)` from `main` — this is the plugin-side
/// half of the contract `avm_runtime::PluginProcess` speaks from the host.
/// See `docs/plugins/CREATING_A_PLUGIN.md` for the wire format.
pub mod runner {
    use super::*;
    use std::process::ExitCode;

    /// Entry point for plugin executables: dispatches the CLI args to `provider` and maps any error to a failing exit code.
    pub fn run(manifest: Manifest, provider: &dyn ToolProvider) -> ExitCode {
        match dispatch(
            &manifest,
            provider,
            &std::env::args().skip(1).collect::<Vec<_>>(),
        ) {
            Ok(()) => ExitCode::SUCCESS,
            Err(err) => {
                eprintln!("error: {err:#}");
                ExitCode::FAILURE
            }
        }
    }

    /// Routes the first argument to the matching protocol command on `provider`; errors on a missing or unknown command.
    fn dispatch(
        manifest: &Manifest,
        provider: &dyn ToolProvider,
        args: &[String],
    ) -> anyhow::Result<()> {
        let (command, rest) = args
            .split_first()
            .ok_or_else(|| anyhow::anyhow!("missing plugin command"))?;

        match command.as_str() {
            "manifest" => print_json(manifest),
            "versions" => {
                let query = parse_query_flag(rest)?;
                print_json(&protocol::VersionsResponse {
                    versions: provider.available_versions(query)?,
                })
            }
            "is-installed" => {
                let version = require_version(rest)?;
                print_json(&protocol::IsInstalledResponse {
                    installed: provider.is_installed(version),
                })
            }
            "installed-versions" => print_json(&protocol::InstalledVersionsResponse {
                versions: provider.installed_versions()?,
            }),
            "executable-path" => {
                let version = require_version(rest)?;
                print_json(&protocol::ExecutablePathResponse {
                    path: provider
                        .executable_path(version)?
                        .map(|p| p.to_string_lossy().to_string()),
                })
            }
            "env-vars" => {
                let version = require_version(rest)?;
                print_json(&protocol::EnvVarsResponse {
                    env: provider.env_vars(version)?,
                })
            }
            "install" => provider.install(require_version(rest)?),
            "resolve" => {
                let request: protocol::ResolveRequest =
                    serde_json::from_str(require_version(rest)?)?;
                print_json(&provider.resolve_downloads(&request.version, &request.platforms)?)
            }
            "install-locked" => {
                let version = require_version(rest)?;
                let asset = rest
                    .get(1)
                    .ok_or_else(|| anyhow::anyhow!("locked asset JSON required"))?;
                provider.install_locked(version, &serde_json::from_str(asset)?)
            }
            "uninstall" => provider.uninstall(require_version(rest)?),
            other => Err(anyhow::anyhow!("unknown plugin command: {other}")),
        }
    }

    /// Returns the first argument as the version, or errors if it is missing.
    fn require_version(args: &[String]) -> anyhow::Result<&str> {
        args.first()
            .map(String::as_str)
            .ok_or_else(|| anyhow::anyhow!("version argument required"))
    }

    /// Parses optional `--query <value>` args, defaulting to `recent` when none are given; errors on any other shape.
    fn parse_query_flag(args: &[String]) -> anyhow::Result<ToolVersionQuery> {
        match args {
            [flag, value] if flag == "--query" => ToolVersionQuery::parse_arg(value),
            [] => Ok(ToolVersionQuery::Recent),
            _ => Err(anyhow::anyhow!(
                "usage: versions [--query recent|latest|major:<N>]"
            )),
        }
    }

    /// Serializes `value` as one line of JSON on stdout.
    fn print_json<T: Serialize>(value: &T) -> anyhow::Result<()> {
        println!("{}", serde_json::to_string(value)?);
        Ok(())
    }
}

/// POSIX single-quote escaping: safe for any byte string.
pub fn sh_quote(value: &str) -> String {
    if value.is_empty() {
        return "''".to_string();
    }
    if value
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-' | b'.' | b'/' | b':' | b'='))
    {
        return value.to_string();
    }
    format!("'{}'", value.replace('\'', "'\\''"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extreme_timeouts_do_not_panic() {
        #[cfg(unix)]
        let mut command = std::process::Command::new("true");
        #[cfg(windows)]
        let mut command = std::process::Command::new("cmd");
        #[cfg(windows)]
        command.args(["/C", "exit 0"]);
        let mut child = command.spawn().unwrap();
        if let Err(err) = wait_deadline(&mut child, u64::MAX) {
            assert_eq!(err.kind(), std::io::ErrorKind::InvalidInput);
        }
        assert!(child.wait().unwrap().success());
    }

    #[cfg(unix)]
    #[test]
    fn fast_child_is_not_held_for_a_fixed_poll_interval() {
        let mut child = std::process::Command::new("true").spawn().unwrap();
        let start = std::time::Instant::now();
        assert!(wait_deadline(&mut child, 5_000).unwrap().is_some());
        assert!(start.elapsed() < std::time::Duration::from_millis(40));
    }

    #[test]
    fn query_filter() {
        let v = vec![22u64, 21, 20, 22];
        assert_eq!(ToolVersionQuery::Recent.filter(v.clone(), |x| *x), v);
        assert_eq!(ToolVersionQuery::Latest.filter(v.clone(), |x| *x), vec![22]);
        assert_eq!(ToolVersionQuery::Major(22).filter(v, |x| *x), vec![22, 22]);
    }

    #[test]
    fn verify_sha256_matches_and_rejects() {
        let path = std::env::temp_dir().join(format!("avm-sha-test-{}", std::process::id()));
        std::fs::write(&path, b"abc").unwrap();
        let abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        assert_eq!(sha256_file(&path).unwrap(), abc);
        let sums = format!("{}  other.tar.gz\n{abc}  a.tar.gz\n", "0".repeat(64));
        assert_eq!(verify_sha256(&path, &sums, "a.tar.gz").unwrap(), abc);
        assert_eq!(
            verify_sha256(&path, &format!("{abc} *a.tar.gz"), "a.tar.gz").unwrap(),
            abc
        );
        assert!(verify_sha256(&path, &sums, "other.tar.gz")
            .unwrap_err()
            .to_string()
            .contains("mismatch"));
        assert!(verify_sha256(&path, &sums, "missing.tar.gz")
            .unwrap_err()
            .to_string()
            .contains("no entry"));
        let _ = std::fs::remove_file(path);
    }

    #[cfg(unix)]
    #[test]
    fn run_timed_reports_timeout_and_failure() {
        let mut sleep = std::process::Command::new("sleep");
        sleep.arg("5");
        assert!(run_timed(sleep, 100, "sleep", "AVM_TEST_UNSET")
            .unwrap_err()
            .to_string()
            .contains("timed out"));
        assert!(run_timed(
            std::process::Command::new("false"),
            5_000,
            "false",
            "AVM_TEST_UNSET"
        )
        .is_err());
        assert!(run_timed(
            std::process::Command::new("true"),
            5_000,
            "true",
            "AVM_TEST_UNSET"
        )
        .is_ok());
    }
}

#[cfg(test)]
mod path_tests {
    #[test]
    fn managed_paths_reject_untrusted_components() {
        for name in ["", ".", "..", "/tmp/payload", "../node", "C:\\payload"] {
            assert!(super::validate_name(name).is_err());
            assert!(super::download::validate_version(name).is_err());
            assert!(super::remove_version("node", name).is_err());
        }
        for spec in ["/tmp/payload", "../payload", "C:\\payload"] {
            assert!(super::validate_version_spec(spec).is_err());
        }
        for spec in ["20", ">=18 <21", "lts/*", "lts/iron"] {
            assert!(super::validate_version_spec(spec).is_ok());
        }
    }
}
