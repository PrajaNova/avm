mod install;

mod versions;

/// `bin/java` (or `bin\java.exe`) inside each installed JDK.
pub(crate) const JAVA_BIN: &str = if cfg!(windows) { "java.exe" } else { "java" };

use avm_plugin_sdk::{runner, tool_dir, Manifest, ToolProvider, ToolVersion, ToolVersionQuery};
use std::collections::HashMap;
use std::path::PathBuf;
use std::process::ExitCode;

struct JavaProvider;

impl JavaProvider {
    /// The installed JDK dir for `version`, also under its legacy name
    /// (`temurin-X` ↔ `openjdk-X`), so an old install is not downloaded again.
    fn home(&self, version: &str) -> anyhow::Result<Option<PathBuf>> {
        let root = tool_dir("java")?;
        Ok(std::iter::once(version.to_string())
            .chain(versions::legacy_alias(version))
            .map(|name| root.join(name))
            .find(|dir| dir.join("bin").join(JAVA_BIN).exists()))
    }

    /// Returns the `java` binary for `version` if it is installed.
    fn java_bin(&self, version: &str) -> anyhow::Result<Option<PathBuf>> {
        Ok(self
            .home(version)?
            .map(|home| home.join("bin").join(JAVA_BIN)))
    }
}

impl ToolProvider for JavaProvider {
    fn name(&self) -> &str {
        "java"
    }

    fn is_installed(&self, version: &str) -> bool {
        self.java_bin(version).ok().flatten().is_some()
    }

    fn installed_versions(&self) -> anyhow::Result<Vec<String>> {
        avm_plugin_sdk::list_installed("java", |v| self.is_installed(v))
    }

    fn available_versions(&self, query: ToolVersionQuery) -> anyhow::Result<Vec<ToolVersion>> {
        versions::available_versions(query)
    }

    fn executable_path(&self, version: &str) -> anyhow::Result<Option<PathBuf>> {
        self.java_bin(version)
    }

    fn env_vars(&self, version: &str) -> anyhow::Result<HashMap<String, String>> {
        let home = self
            .home(version)?
            .unwrap_or(tool_dir("java")?.join(version));
        Ok(HashMap::from([(
            "JAVA_HOME".to_string(),
            home.to_string_lossy().to_string(),
        )]))
    }

    fn install(&self, version: &str) -> anyhow::Result<()> {
        install::install_java(version)
    }

    fn resolve_downloads(
        &self,
        version: &str,
        platforms: &[String],
    ) -> anyhow::Result<avm_plugin_sdk::protocol::ResolveResponse> {
        versions::resolve_downloads(version, platforms)
    }

    fn install_locked(
        &self,
        version: &str,
        asset: &avm_plugin_sdk::protocol::LockedAsset,
    ) -> anyhow::Result<()> {
        install::install(version, Some(asset))
    }

    fn uninstall(&self, version: &str) -> anyhow::Result<()> {
        avm_plugin_sdk::remove_version("java", version)
    }
}

/// Plugin entry point: runs the Java provider through the plugin protocol.
fn main() -> ExitCode {
    let mut manifest = Manifest::new(
        "java",
        env!("CARGO_PKG_VERSION"),
        "Built-in Java provider (every JDK distribution on the foojay Disco API: Temurin, Zulu, Corretto, ...)",
        "Java",
    );
    manifest.groups = Some(avm_plugin_sdk::Groups {
        default: versions::DEFAULT_DISTRIBUTION.to_string(),
        aliases: vec![versions::LEGACY_PREFIX.to_string()],
    });
    runner::run(manifest, &JavaProvider)
}
