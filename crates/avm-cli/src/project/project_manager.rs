//! Project manager: config and install lifecycle (`init`, `install`, `trust`).
use crate::common::manager::Manager;
use crate::project::{cmd_init, cmd_install, cmd_trust};
use crate::run::task::{Cmd, Task};
use clap::{Args, Subcommand};
use std::path::PathBuf;

#[derive(Subcommand)]
pub enum ProjectManager {
    /// Create a local .avm.json config file and install tools detected from existing version files.
    Init {
        /// Skip auto-installing detected plugins and tool versions.
        #[arg(long)]
        no_install: bool,
    },
    /// Install project tools (auto-installing missing first-party plugins when unlocked).
    Install {
        /// Require an up-to-date lockfile with downloads for this platform.
        #[arg(long)]
        frozen: bool,
    },
    /// Trust a project's .avm.json and .env so their aliases and env apply.
    Trust(TrustArgs),
}

#[derive(Args)]
pub struct TrustArgs {
    /// Directory (or a specific .avm.json/.env file). Defaults to the current directory.
    pub path: Option<PathBuf>,
    /// Remove trust instead.
    #[arg(long, conflicts_with = "list")]
    pub revoke: bool,
    /// List trusted files.
    #[arg(long)]
    pub list: bool,
}

impl Manager for ProjectManager {
    fn into_command(self) -> Cmd {
        match self {
            Self::Init { no_install } => Task::cmd(move || cmd_init(no_install)),
            Self::Install { frozen } => Task::cmd(move || cmd_install(frozen)),
            Self::Trust(args) => Task::cmd(move || cmd_trust(args)),
        }
    }
}
