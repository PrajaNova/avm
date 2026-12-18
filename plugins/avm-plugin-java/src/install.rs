use crate::versions::{find_package, package_sha256};
use anyhow::{Context, Result};
use avm_plugin_sdk::tool_dir;
use fs_err as fs;
use std::path::{Path, PathBuf};

const CURL_TIMEOUT_MS: u64 = 300_000;
const TAR_TIMEOUT_MS: u64 = 120_000;

/// Installs a JDK with no locked asset.
pub fn install_java(version: &str) -> Result<()> {
    install(version, None)
}

/// Installs a JDK under a per-version lock, using `locked` when given or the resolved package otherwise; verifies the checksum and errors on download or extract failure.
pub fn install(
    version: &str,
    locked: Option<&avm_plugin_sdk::protocol::LockedAsset>,
) -> Result<()> {
    avm_plugin_sdk::download::validate_version(version)?;
    let tools_root = tool_dir("java")?;
    let _guard = avm_plugin_sdk::storage::lock(&tools_root.join(format!(".install-{version}")))?;
    let target = tools_root.join(version);
    // Already there, possibly under its legacy name (`openjdk-X` for `temurin-X`).
    let installed = std::iter::once(version.to_string())
        .chain(crate::versions::legacy_alias(version))
        .any(|name| {
            tools_root
                .join(name)
                .join("bin")
                .join(crate::JAVA_BIN)
                .exists()
        });
    if installed {
        return Ok(());
    }

    // Staged inside tools_root: never counts as installed (no `<version>/bin/java`)
    // and the final rename stays on one filesystem.
    let tmp = tools_root.join(format!(".tmp-{version}"));
    let jdk = tmp.join("jdk");
    if tmp.exists() {
        fs::remove_dir_all(&tmp).context("failed to clean previous java install temp dir")?;
    }
    fs::create_dir_all(&jdk).context("failed to create java install temp dir")?;

    let archive = tmp.join(format!("jdk.{}", crate::versions::ARCHIVE_TYPE));
    let download = if let Some(asset) = locked {
        avm_plugin_sdk::download::download_verified(asset, &archive)
    } else {
        (|| {
            let package = find_package(version)?;
            // Before the download, so an unverifiable distribution fails fast.
            let expected = expected_sha256(&package)?;
            let url = &package.links.pkg_download_redirect;
            avm_plugin_sdk::download::download(
                url,
                &archive,
                CURL_TIMEOUT_MS,
                "AVM_JAVA_CURL_TIMEOUT",
                "JDK download",
            )
            .with_context(|| format!("failed to download JDK from {url}"))?;
            match expected {
                Some(hash) => verify_archive(&hash, &archive),
                None => Ok(()),
            }
        })()
    };
    if let Err(e) = download {
        let _ = fs::remove_dir_all(&tmp);
        return Err(e);
    }

    // JDK archives have exactly one root dir (e.g. `jdk-21.0.12+7`) — strip it.
    if let Err(e) = avm_plugin_sdk::download::extract_archive(
        &archive,
        &jdk,
        1,
        TAR_TIMEOUT_MS,
        "AVM_JAVA_TAR_TIMEOUT",
        "JDK archive extraction",
    ) {
        let _ = fs::remove_dir_all(&tmp);
        return Err(e);
    }

    let Some(source) = jdk_home(&jdk) else {
        let _ = fs::remove_dir_all(&tmp);
        anyhow::bail!("the {version} archive has no bin/{}", crate::JAVA_BIN);
    };

    if target.exists() {
        fs::remove_dir_all(&target).context("failed to replace existing java install")?;
    }
    fs::rename(&source, &target).context("failed to move JDK into place")?;
    let _ = fs::remove_dir_all(&tmp);
    Ok(())
}

/// Finds the JDK home in an extracted archive: the dir itself or one level
/// down (archives rooted at `./`, like Microsoft's), each also as macOS's
/// app-bundle `Contents/Home`, since avm wants a flat JDK dir. `read_dir`
/// order is unspecified, which is fine while archives have one root dir.
fn jdk_home(dir: &Path) -> Option<PathBuf> {
    let mut dirs = vec![dir.to_path_buf()];
    if let Ok(entries) = fs::read_dir(dir) {
        dirs.extend(entries.flatten().map(|e| e.path()).filter(|p| p.is_dir()));
    }
    dirs.into_iter()
        .flat_map(|d| [d.join("Contents").join("Home"), d])
        .find(|d| d.join("bin").join(crate::JAVA_BIN).exists())
}

/// The sha256 foojay reports for `package`, or `None` (with a warning) when
/// there is none and `AVM_ALLOW_UNVERIFIED=1`. Fails closed otherwise.
fn expected_sha256(package: &crate::versions::Package) -> Result<Option<String>> {
    match package_sha256(package) {
        Ok(hash) => Ok(Some(hash)),
        Err(_) if std::env::var("AVM_ALLOW_UNVERIFIED").as_deref() == Ok("1") => {
            eprintln!("warning: installing UNVERIFIED JDK (no sha256 available; AVM_ALLOW_UNVERIFIED=1)");
            Ok(None)
        }
        Err(e) => Err(e.context(
            "can't verify this JDK download; set AVM_ALLOW_UNVERIFIED=1 to skip, or pick another distribution",
        )),
    }
}

/// Check the downloaded JDK archive against `expected`.
fn verify_archive(expected: &str, archive: &Path) -> Result<()> {
    let name = format!("jdk.{}", crate::versions::ARCHIVE_TYPE);
    avm_plugin_sdk::verify_sha256(archive, &format!("{expected}  {name}"), &name)
        .map(|_| ())
        .context("refusing to install JDK")
}
