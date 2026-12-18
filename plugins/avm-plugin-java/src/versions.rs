use anyhow::{anyhow, Context, Result};
use avm_plugin_sdk::{ToolVersion, ToolVersionQuery};
use serde::Deserialize;

/// The foojay Disco API (https://api.foojay.io) aggregates JDK builds from
/// every vendor; one request returns all distributions' patch history for a
/// platform, already sorted newest-first.
const DISCO_BASE_URL: &str = "https://api.foojay.io/disco/v3.0";
/// Eclipse Temurin: the vendor-neutral OpenJDK build, used when a version names no distribution.
pub(crate) const DEFAULT_DISTRIBUTION: &str = "temurin";
/// Prefix older avm and asdf-java installs used for Temurin (`openjdk-17.0.2`).
/// Should foojay ever add an `openjdk` distribution, it would be unreachable.
pub(crate) const LEGACY_PREFIX: &str = "openjdk";
/// Listed first in the distribution picker, in this order; the rest follow by name.
const POPULAR: [&str; 5] = ["temurin", "zulu", "corretto", "microsoft", "oracle"];
/// Distributions foojay lists a sha256 for (inline or as `checksum_uri`).
/// Others would be refused at install, so listings hide them unless
/// `AVM_ALLOW_UNVERIFIED=1`; a new vendor stays hidden until checked.
/// ponytail: checked 2026-12; add a vendor here once it publishes sha256.
const VERIFIED: [&str; 11] = [
    "temurin",
    "zulu",
    "microsoft",
    "oracle",
    "oracle_open_jdk",
    "semeru",
    "semeru_certified",
    "sap_machine",
    "graalvm",
    "graalvm_community",
    "mandrel",
];
/// How long a downloaded package index is reused, so listing then installing fetches once.
const INDEX_CACHE_SECS: u64 = 600;

/// Lists available JDK versions for the host across every installable
/// distribution, filtered by `query`; errors if the package index cannot be fetched.
pub fn available_versions(query: ToolVersionQuery) -> Result<Vec<ToolVersion>> {
    let allow_unverified = std::env::var("AVM_ALLOW_UNVERIFIED").as_deref() == Ok("1");
    let index = package_index(None)?
        .into_iter()
        .filter(|pkg| allow_unverified || VERIFIED.contains(&pkg.distribution.as_str()))
        .collect();
    Ok(query
        .filter(index, |pkg| pkg.major_version)
        .into_iter()
        .map(|pkg| {
            // The label drops the distribution: the picker already asked for it.
            ToolVersion {
                version: pkg.avm_version(),
                label: pkg.java_version.clone(),
                channel: Some(pkg.term_of_support.clone()),
                is_lts: pkg.term_of_support == "lts",
                is_security: false,
                group: Some(pkg.distribution),
            }
        })
        .collect())
}

/// The other name an install of `version` may already have: Temurin's
/// `temurin-X` and legacy `openjdk-X` are the same JDK.
pub fn legacy_alias(version: &str) -> Option<String> {
    match split_version(version) {
        (DEFAULT_DISTRIBUTION, java) if version.starts_with(DEFAULT_DISTRIBUTION) => {
            Some(format!("{LEGACY_PREFIX}-{java}"))
        }
        (DEFAULT_DISTRIBUTION, java) if version.starts_with(LEGACY_PREFIX) => {
            Some(format!("{DEFAULT_DISTRIBUTION}-{java}"))
        }
        _ => None,
    }
}

/// Splits an avm version into `(distribution, java_version)`: `zulu-21.0.5+11`
/// → `("zulu", "21.0.5+11")`. No prefix, or the legacy `openjdk-`, means Temurin.
pub fn split_version(version: &str) -> (&str, &str) {
    match version.split_once('-') {
        Some((LEGACY_PREFIX, java)) => (DEFAULT_DISTRIBUTION, java),
        Some((distribution, java)) => (distribution, java),
        None => (DEFAULT_DISTRIBUTION, version),
    }
}

/// Find the download package for an avm version (`zulu-21.0.5+11`, `openjdk-17.0.9+9`).
pub fn find_package(version: &str) -> Result<Package> {
    let (distribution, java) = split_version(version);
    package_index(Some(distribution))?
        .into_iter()
        .find(|pkg| pkg.matches(java))
        .ok_or_else(|| {
            anyhow!(
                "no {distribution} JDK build found for version '{java}' ({} {})",
                host_os_param().unwrap_or("?"),
                host_arch_param().unwrap_or("?")
            )
        })
}

#[derive(Debug, Clone, Deserialize)]
pub struct Package {
    distribution: String,
    java_version: String,
    distribution_version: String,
    major_version: u64,
    #[serde(default)]
    term_of_support: String,
    /// Variant builds (`crac`, `lite`, ...) share the plain build's version.
    #[serde(default)]
    feature: Vec<serde_json::Value>,
    #[serde(default)]
    filename: String,
    pub links: PackageLinks,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PackageLinks {
    pub pkg_download_redirect: String,
    pub pkg_info_uri: String,
}

impl Package {
    /// avm's on-disk version string, `<distribution>-<java_version>`, so each
    /// `~/.avm/tools/java/<version>` dir names its vendor.
    fn avm_version(&self) -> String {
        format!("{}-{}", self.distribution, self.java_version)
    }

    /// True when `java` is this package's Java or vendor version.
    fn matches(&self, java: &str) -> bool {
        self.java_version == java || self.distribution_version == java
    }
}

#[derive(Debug, Deserialize)]
struct PackageInfo {
    checksum: String,
    checksum_type: String,
    #[serde(default)]
    checksum_uri: String,
}

/// Where package info says a sha256 lives: inline, or in a vendor-hosted file.
#[derive(Debug, PartialEq)]
enum Sha256Source {
    Hash(String),
    Uri(String),
}

#[derive(Debug, Deserialize)]
struct PackageInfoResponse {
    result: Vec<PackageInfo>,
}

/// The sha256 foojay reports for `package` (the vendor's published checksum).
pub fn package_sha256(package: &Package) -> Result<String> {
    match parse_sha256(&avm_plugin_sdk::fetch(&package.links.pkg_info_uri, 20)?)? {
        Sha256Source::Hash(hash) => Ok(hash),
        Sha256Source::Uri(uri) => hash_from_checksum_file(&avm_plugin_sdk::fetch(&uri, 20)?)
            .with_context(|| format!("bad sha256 file at {uri}")),
    }
}

/// Finds the sha256 in a foojay package-info response, inline or as an HTTPS
/// `checksum_uri` (Microsoft, Oracle and Semeru list only the URI); errors on
/// invalid JSON or when no sha256 is offered (Corretto, SAP Machine, ...).
fn parse_sha256(raw: &[u8]) -> Result<Sha256Source> {
    let parsed: PackageInfoResponse =
        serde_json::from_slice(raw).context("failed to parse foojay package info")?;
    parsed
        .result
        .into_iter()
        .filter(|info| info.checksum_type == "sha256")
        .find_map(|info| {
            if !info.checksum.is_empty() {
                Some(Sha256Source::Hash(info.checksum))
            } else if info.checksum_uri.starts_with("https://") {
                Some(Sha256Source::Uri(info.checksum_uri))
            } else {
                None
            }
        })
        .ok_or_else(|| anyhow!("foojay package info has no sha256 checksum"))
}

/// The hash from a `<sha256>  <file>` (or bare `<sha256>`) checksum file; errors unless it is 64 hex chars.
fn hash_from_checksum_file(raw: &[u8]) -> Result<String> {
    let hash = String::from_utf8_lossy(raw)
        .split_whitespace()
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase();
    anyhow::ensure!(
        hash.len() == 64 && hash.bytes().all(|c| c.is_ascii_hexdigit()),
        "not a sha256 checksum file"
    );
    Ok(hash)
}

#[derive(Debug, Deserialize)]
struct PackagesResponse {
    result: Vec<Package>,
}

/// Fetches the host's package index for one distribution, or all when `None`.
fn package_index(distribution: Option<&str>) -> Result<Vec<Package>> {
    package_index_for(
        host_os_param()?,
        host_arch_param()?,
        ARCHIVE_TYPE,
        distribution,
    )
}

/// Fetches the Disco API package list for the given platform and archive type,
/// optionally narrowed to one distribution (base URL overridable via
/// `AVM_JAVA_DISCO_URL`). Errors on a malformed distribution name or a bad response.
fn package_index_for(
    os: &str,
    arch: &str,
    archive: &str,
    distribution: Option<&str>,
) -> Result<Vec<Package>> {
    let filter = match distribution {
        Some(name) if is_distribution_name(name) => format!("distribution={name}&"),
        Some(name) => return Err(anyhow!("invalid JDK distribution '{name}'")),
        None => String::new(),
    };
    let base = std::env::var("AVM_JAVA_DISCO_URL").unwrap_or_else(|_| DISCO_BASE_URL.to_string());
    let url = format!(
        "{base}/packages?{filter}operating_system={os}&architecture={arch}&archive_type={archive}&package_type=jdk&release_status=ga&javafx_bundled=false{}",
        if os == "linux" { "&lib_c_type=glibc" } else { "" },
    );

    // The all-distributions index is over 1 MB; give it room on slow links.
    let timeout = if distribution.is_some() { 20 } else { 60 };
    Ok(tidy_index(fetch_index(&url, timeout)?))
}

/// Fetches and parses a package index, reusing a copy younger than
/// `INDEX_CACHE_SECS` from `~/.avm/cache`; only a response that parsed is cached.
fn fetch_index(url: &str, timeout_secs: u32) -> Result<Vec<Package>> {
    let parse = |raw: &[u8]| -> Result<Vec<Package>> {
        let parsed: PackagesResponse =
            serde_json::from_slice(raw).context("failed to parse foojay Disco API response")?;
        Ok(parsed.result)
    };
    let cache = index_cache_path(url);
    let fresh = cache.as_ref().and_then(|path| {
        let age = std::fs::metadata(path)
            .ok()?
            .modified()
            .ok()?
            .elapsed()
            .ok()?;
        (age.as_secs() < INDEX_CACHE_SECS).then(|| std::fs::read(path).ok())?
    });
    if let Some(packages) = fresh.and_then(|raw| parse(&raw).ok()) {
        return Ok(packages);
    }
    let raw = avm_plugin_sdk::fetch(url, timeout_secs)?;
    let packages = parse(&raw)?;
    if let Some(path) = cache {
        // Best effort: a failed cache write only costs the next call a download.
        if path
            .parent()
            .is_some_and(|dir| std::fs::create_dir_all(dir).is_ok())
        {
            let _ = avm_plugin_sdk::storage::atomic_write(&path, &raw);
        }
    }
    Ok(packages)
}

/// `~/.avm/cache/java-index-<hash of url>.json`; `None` when HOME is unknown.
fn index_cache_path(url: &str) -> Option<std::path::PathBuf> {
    use std::hash::{Hash, Hasher};
    let mut hasher = std::hash::DefaultHasher::new();
    url.hash(&mut hasher);
    let name = format!("java-index-{:016x}.json", hasher.finish());
    Some(
        avm_plugin_sdk::home_dir()
            .ok()?
            .join(".avm")
            .join("cache")
            .join(name),
    )
}

/// Distribution ids are lowercase words joined by `_` (`sap_machine`). Ids
/// with a digit are excluded because it would be read as part of the version:
/// the deprecated `graalvm_ce17` family (folded into `graalvm_community`) and
/// `aoj_openj9`.
fn is_distribution_name(name: &str) -> bool {
    !name.is_empty() && name.bytes().all(|c| c.is_ascii_lowercase() || c == b'_')
}

/// Drops unusable distributions, variant builds and re-spun duplicates (zulu
/// publishes `_1` rebuilds under the same version; foojay lists newest first,
/// so the first kept is the latest re-spin). Then lists `POPULAR` first and the
/// rest by name, keeping each distribution's newest-first order.
fn tidy_index(packages: Vec<Package>) -> Vec<Package> {
    let mut seen = std::collections::HashSet::new();
    let mut packages: Vec<Package> = packages
        .into_iter()
        // `-jmods` archives (Dragonwell) hold modules only, no `bin/java`.
        .filter(|pkg| {
            is_distribution_name(&pkg.distribution)
                && pkg.feature.is_empty()
                && !pkg.filename.contains("jmods")
        })
        .filter(|pkg| seen.insert(pkg.avm_version()))
        .collect();
    let rank = |name: &str| {
        POPULAR
            .iter()
            .position(|p| *p == name)
            .unwrap_or(POPULAR.len())
    };
    packages.sort_by(|a, b| {
        (rank(&a.distribution), &a.distribution).cmp(&(rank(&b.distribution), &b.distribution))
    });
    packages
}

/// JDKs ship as zips for Windows, tarballs elsewhere.
pub const ARCHIVE_TYPE: &str = if cfg!(windows) { "zip" } else { "tar.gz" };

/// Maps the host OS to the Disco API parameter; errors on unsupported platforms.
fn host_os_param() -> Result<&'static str> {
    match std::env::consts::OS {
        "macos" => Ok("macos"),
        "linux" => Ok("linux"),
        "windows" => Ok("windows"),
        other => Err(anyhow!("unsupported JDK platform: {other}")),
    }
}

/// Linux results include Alpine (musl) builds, listed first for some
/// versions; they can't run on a glibc distro, so ask for glibc only.
fn host_arch_param() -> Result<&'static str> {
    match std::env::consts::ARCH {
        "aarch64" => Ok("aarch64"),
        "x86_64" => Ok("x64"),
        other => Err(anyhow!("unsupported JDK architecture: {other}")),
    }
}

/// Resolves download URLs and checksums for `version` on each requested platform; errors on an unsafe version or unsupported platform.
pub fn resolve_downloads(
    version: &str,
    platforms: &[String],
) -> Result<avm_plugin_sdk::protocol::ResolveResponse> {
    use avm_plugin_sdk::protocol::{LockedAsset, ResolveResponse};
    avm_plugin_sdk::download::validate_version(version)?;
    let (distribution, java) = split_version(version);
    let mut assets = std::collections::BTreeMap::new();
    for platform in platforms {
        avm_plugin_sdk::download::validate_platform(platform)?;
        let (os, arch) = platform
            .split_once('_')
            .ok_or_else(|| anyhow!("invalid platform"))?;
        let os = if os == "darwin" { "macos" } else { os };
        let arch = if arch == "amd64" { "x64" } else { "aarch64" };
        let archive = if os == "windows" { "zip" } else { "tar.gz" };
        let package = package_index_for(os, arch, archive, Some(distribution))?
            .into_iter()
            .find(|p| p.matches(java))
            .ok_or_else(|| anyhow!("no {distribution} {java} build for {platform}"))?;
        let asset = LockedAsset {
            sha256: package_sha256(&package)?,
            url: package.links.pkg_download_redirect,
        };
        avm_plugin_sdk::download::validate_asset(&asset)?;
        assets.insert(platform.clone(), asset);
    }
    Ok(ResolveResponse {
        version: version.to_string(),
        assets,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_sha256_from_package_info() {
        let ok = br#"{"result":[{"checksum":"ab12","checksum_type":"sha256","filename":"x"}]}"#;
        assert_eq!(parse_sha256(ok).unwrap(), Sha256Source::Hash("ab12".into()));
        let uri = br#"{"result":[{"checksum":"","checksum_type":"sha256","checksum_uri":"https://x/a.sha256"}]}"#;
        assert_eq!(
            parse_sha256(uri).unwrap(),
            Sha256Source::Uri("https://x/a.sha256".into())
        );
        assert!(
            parse_sha256(br#"{"result":[{"checksum":"ab12","checksum_type":"md5"}]}"#).is_err()
        );
        assert!(parse_sha256(br#"{"result":[{"checksum":"","checksum_type":"sha256"}]}"#).is_err());
    }

    #[test]
    fn reads_hash_from_checksum_file() {
        let hash = "AB".repeat(32);
        assert_eq!(
            hash_from_checksum_file(format!("{hash}  jdk.tar.gz\n").as_bytes()).unwrap(),
            hash.to_ascii_lowercase()
        );
        assert!(hash_from_checksum_file(b"<html>not found</html>").is_err());
    }

    #[test]
    fn splits_distribution_from_version() {
        assert_eq!(split_version("zulu-21.0.5+11"), ("zulu", "21.0.5+11"));
        assert_eq!(
            split_version("sap_machine-21.0.5"),
            ("sap_machine", "21.0.5")
        );
        assert_eq!(split_version("openjdk-17.0.9+9"), ("temurin", "17.0.9+9"));
        assert_eq!(split_version("17.0.9+9"), ("temurin", "17.0.9+9"));
        assert_eq!(
            legacy_alias("temurin-17.0.9+9").as_deref(),
            Some("openjdk-17.0.9+9")
        );
        assert_eq!(
            legacy_alias("openjdk-17.0.9+9").as_deref(),
            Some("temurin-17.0.9+9")
        );
        assert_eq!(legacy_alias("zulu-17.0.9"), None);
    }

    #[test]
    fn tidies_index_temurin_first_without_duplicates() {
        let pkg = |distribution: &str, java: &str| Package {
            distribution: distribution.into(),
            java_version: java.into(),
            distribution_version: java.into(),
            major_version: 21,
            term_of_support: "lts".into(),
            feature: Vec::new(),
            filename: String::new(),
            links: PackageLinks {
                pkg_download_redirect: String::new(),
                pkg_info_uri: String::new(),
            },
        };
        let tidy = tidy_index(vec![
            pkg("zulu", "21.0.5"),
            pkg("zulu", "21.0.5"),
            pkg("graalvm_ce17", "22.3.1"),
            pkg("corretto", "21.0.5"),
            pkg("temurin", "21.0.5"),
            pkg("zulu", "21.0.4"),
            Package {
                feature: vec![serde_json::json!("crac")],
                ..pkg("zulu", "21.0.3")
            },
            pkg("bisheng", "21.0.5"),
        ]);
        let names: Vec<String> = tidy.iter().map(Package::avm_version).collect();
        assert_eq!(
            names,
            [
                "temurin-21.0.5",
                "zulu-21.0.5",
                "zulu-21.0.4",
                "corretto-21.0.5",
                "bisheng-21.0.5"
            ]
        );
    }
}
