//! `avm init`.
use crate::common::state::home_dir;
use crate::common::ui;
use crate::config;
use crate::config::{ConfigLoadResult, CONFIG_FILE};
use crate::constants::msg::{self, fill};
use crate::project::cmd_install_project_only;
use ::fs_err as fs;
use anyhow::{anyhow, Context, Result};
use std::io;
use std::path::Path;

/// `avm init`: creates `.avm.json` in the cwd, ensures `.avm.local.json` is git-ignored,
/// and unless `no_install` is set, auto-installs project plugins and versions detected from
/// version files in `cwd`. Install failures warn and return `Ok` so `.avm.json` stays usable.
pub fn cmd_init(no_install: bool) -> Result<()> {
    let root = std::env::current_dir().context(msg::PROJECT_CWD_FAILED)?;
    create_config(&root)?;

    // One-tap setup: only inspect version files directly in `root` so global or parent pins never trigger installs.
    if !no_install && has_root_version_pins(&root)? {
        if let Err(err) = cmd_install_project_only() {
            ui::warn(fill(
                msg::INIT_INSTALL_FAILED,
                &[("file", CONFIG_FILE), ("error", &format!("{err:#}"))],
            ));
        }
    }
    Ok(())
}

/// Acquires the config lock, ensures `.avm.json` does not exist yet, updates `.gitignore`,
/// writes an empty `.avm.json`, and trusts it.
fn create_config(root: &Path) -> Result<()> {
    let _guard = avm_plugin_sdk::storage::lock(&root.join(CONFIG_FILE))?;
    if root.join(CONFIG_FILE).exists() {
        return Err(anyhow!(fill(msg::INIT_EXISTS, &[("file", CONFIG_FILE)])));
    }
    ensure_gitignored(root)?;
    config::save(root, &ConfigLoadResult::default())?;
    crate::trust::trust(&root.join(CONFIG_FILE))?;
    ui::success(fill(msg::INIT_CREATED, &[("file", CONFIG_FILE)]));
    Ok(())
}

/// Ensures `.avm.local.json` is listed in `<root>/.gitignore`.
fn ensure_gitignored(root: &Path) -> Result<()> {
    let ignore = root.join(".gitignore");
    let mut raw = match fs::read_to_string(&ignore) {
        Ok(raw) => raw,
        Err(e) if e.kind() == io::ErrorKind::NotFound => String::new(),
        Err(e) => return Err(e).context(msg::INIT_READ_GITIGNORE),
    };
    if !raw
        .lines()
        .any(|line| matches!(line.trim(), ".avm.local.json" | "/.avm.local.json"))
    {
        if !raw.is_empty() && !raw.ends_with('\n') {
            raw.push('\n');
        }
        raw.push_str(".avm.local.json\n");
        avm_plugin_sdk::storage::atomic_write(&ignore, raw.as_bytes())
            .context(msg::INIT_UPDATE_GITIGNORE)?;
    }
    Ok(())
}

/// Returns true when `root` itself contains at least one version file pin (ignoring parent dirs and global config).
fn has_root_version_pins(root: &Path) -> Result<bool> {
    let home = home_dir()?;
    let idiomatic = config::load(&home)?.idiomatic_version_files != Some(false);
    // Stop walking at `root`'s parent so only files inside `root` itself are checked.
    let stop = root.parent().unwrap_or(home.as_path());
    Ok(!crate::version_files::pins(root, stop, idiomatic).is_empty())
}
