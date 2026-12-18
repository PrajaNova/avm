//! Tool pins from files projects already have (#21): `.tool-versions`,
//! `.nvmrc`, `.node-version`, `package.json` (`volta.node`, `engines.node`),
//! `.java-version`, `.sdkmanrc`. Parsed in-process rather than by asking each
//! plugin, because this runs on every shimmed `node`/`java` call.
// ponytail: first-party tools only; add `version-files`/`parse-version-file`
// plugin verbs when a third-party plugin needs its own files.
use avm_plugin_sdk::Groups;
use fs_err as fs;
use nodejs_semver::{Range, Version};
use std::collections::HashMap;
use std::path::Path;

/// `tool → (installed version or raw spec, origin file, spec as written)`. Nearest directory
/// wins; within a directory `.tool-versions` beats the idiomatic files. Walks
/// up from `cwd`, stopping before `home` (whose files would be global pins).
pub fn pins(cwd: &Path, home: &Path, idiomatic: bool) -> HashMap<String, (String, String, String)> {
    let mut found: HashMap<String, (String, String, String)> = HashMap::new();
    for dir in cwd.ancestors().take_while(|d| *d != home) {
        let mut here: Vec<(String, String, &str)> = Vec::new();
        if let Ok(raw) = fs::read_to_string(dir.join(".tool-versions")) {
            for (tool, spec) in parse_tool_versions(&raw) {
                here.push((tool, spec, ".tool-versions"));
            }
        }
        if idiomatic {
            for (file, tool, parse) in IDIOMATIC {
                if let Some(spec) = fs::read_to_string(dir.join(file))
                    .ok()
                    .and_then(|raw| parse(&raw))
                {
                    here.push((tool.to_string(), spec, file));
                }
            }
        }
        for (tool, spec, file) in here {
            found.entry(tool.clone()).or_insert_with(|| {
                let origin = if dir == cwd {
                    format!("./{file}")
                } else {
                    dir.join(file).display().to_string()
                };
                (resolve(&tool, &spec), origin, spec.clone())
            });
        }
    }
    found
}

type Parser = fn(&str) -> Option<String>;
const IDIOMATIC: &[(&str, &str, Parser)] = &[
    (".nvmrc", "node", first_line),
    (".node-version", "node", first_line),
    ("package.json", "node", parse_package_json),
    (".java-version", "java", first_line),
    (".sdkmanrc", "java", parse_sdkmanrc),
    (".python-version", "python", first_line),
];

/// The first non-empty line with `#` comments stripped.
fn first_line(raw: &str) -> Option<String> {
    raw.lines()
        .map(|l| l.split('#').next().unwrap_or("").trim())
        .find(|l| !l.is_empty())
        .map(str::to_string)
}

/// asdf format: `<tool> <version> [fallback...]`; asdf names mapped to avm's.
fn parse_tool_versions(raw: &str) -> Vec<(String, String)> {
    raw.lines()
        .filter_map(|line| {
            let mut parts = line.split('#').next()?.split_whitespace();
            let tool = parts.next()?;
            let version = parts.next()?;
            if version == "system" || version.starts_with("ref:") || version.starts_with("path:") {
                return None;
            }
            let tool = match tool {
                "nodejs" => "node",
                other => other,
            };
            Some((tool.to_string(), version.to_string()))
        })
        .collect()
}

/// The Node version from `package.json`: `volta.node`, falling back to `engines.node`.
fn parse_package_json(raw: &str) -> Option<String> {
    let json: serde_json::Value = serde_json::from_str(raw).ok()?;
    let at = |a: &str, b: &str| json.get(a)?.get(b)?.as_str().map(str::to_string);
    at("volta", "node").or_else(|| at("engines", "node"))
}

/// `java=17.0.9-tem` → `17.0.9` (the SDKMAN vendor suffix is dropped).
fn parse_sdkmanrc(raw: &str) -> Option<String> {
    let value = raw
        .lines()
        .find_map(|l| l.trim().strip_prefix("java="))?
        .trim();
    Some(value.split('-').next().unwrap_or(value).to_string())
}

/// Map a spec (`20`, `v20.11.1`, `lts/*`, `>=18 <21`, `temurin-17`) to the
/// newest installed version that satisfies it; unmatched specs come back
/// as-is so the caller reports "not installed".
pub fn resolve(tool: &str, spec: &str) -> String {
    let installed = avm_plugin_sdk::tool_dir(tool)
        .ok()
        .and_then(|dir| fs::read_dir(dir).ok())
        .map(|entries| {
            entries
                .flatten()
                .filter(|e| e.path().is_dir())
                .filter_map(|e| e.file_name().into_string().ok())
                .filter(|n| !n.starts_with('.'))
                .collect()
        })
        .unwrap_or_default();
    let groups = crate::plugins::groups_for(tool);
    pick(tool, spec, installed, groups.as_ref())
        .unwrap_or_else(|| spec.trim_start_matches('v').to_string())
}

/// Newest of `installed` (any list of version names) matching `spec`. With
/// `groups` (see `avm_plugin_sdk::Groups`), only names in `spec`'s group match.
pub(crate) fn pick(
    tool: &str,
    spec: &str,
    installed: Vec<String>,
    groups: Option<&Groups>,
) -> Option<String> {
    let spec = spec.trim();
    if let Some(exact) = installed
        .iter()
        .find(|v| *v == spec.trim_start_matches('v'))
    {
        return Some(exact.clone());
    }
    // A vendor-prefixed spec (`zulu-21`) only matches that vendor's versions;
    // ungrouped tools compare the prefix as text.
    let same_group = |name: &str| match groups {
        Some(groups) => group_of(name, groups) == group_of(spec, groups),
        None => group_prefix(spec).is_none_or(|g| group_prefix(name) == Some(g)),
    };
    // Sorted by version, then build (`17.0.2+8` < `17.0.13+11`), then name.
    let mut candidates: Vec<(Vec<u64>, u64, String)> = installed
        .into_iter()
        .filter(|name| same_group(name))
        .filter_map(|name| Some((numbers(&name)?, build(&name), name)))
        .collect();
    candidates.sort();
    let newest = |ok: &dyn Fn(&[u64]) -> bool| {
        candidates
            .iter()
            .rev()
            .find(|(v, _, _)| ok(v))
            .map(|(_, _, n)| n.clone())
    };

    if tool == "node" {
        let lts_major = |name: &str| {
            if name == "*" {
                return Some(None);
            }
            NODE_LTS
                .iter()
                .find(|(n, _)| *n == name)
                .map(|(_, m)| Some(*m))
        };
        match spec.to_ascii_lowercase().as_str() {
            "node" | "latest" | "current" | "stable" => return newest(&|_| true),
            // ponytail: even majors are LTS lines; ask the plugin's index if an odd one ever is.
            "lts" => return newest(&|v| v[0] % 2 == 0),
            s => {
                if let Some(which) = s.strip_prefix("lts/").and_then(lts_major) {
                    return newest(&|v| which.map_or(v[0] % 2 == 0, |m| v[0] == m));
                }
            }
        }
    }
    if spec.contains(['<', '>', '^', '~', '|', '*', ' ']) || spec.ends_with(".x") || spec == "x" {
        return newest(&|v| satisfies(v, spec));
    }
    // Exact, or a prefix at a component boundary (`20` → `20.11.1`,
    // `17` → `openjdk-17.0.9+9`), vendor prefixes ignored.
    let want = numbers(spec)?;
    newest(&|v| v.len() >= want.len() && v[..want.len()] == want[..])
}

/// Node LTS codenames by major. Add the new one each October; the test below
/// fails once the table is more than a year behind.
const NODE_LTS: [(&str, u64); 11] = [
    ("argon", 4),
    ("boron", 6),
    ("carbon", 8),
    ("dubnium", 10),
    ("erbium", 12),
    ("fermium", 14),
    ("gallium", 16),
    ("hydrogen", 18),
    ("iron", 20),
    ("jod", 22),
    ("krypton", 24),
];

/// The `<group>-` prefix of a version name or spec (`zulu` in `zulu-21`):
/// lowercase letters and `_` only, so `17 - 21` or `miniconda3-4.7` have none.
pub(crate) fn group_prefix(name: &str) -> Option<&str> {
    let (prefix, _) = name.split_once('-')?;
    (!prefix.is_empty() && prefix.bytes().all(|c| c.is_ascii_lowercase() || c == b'_'))
        .then_some(prefix)
}

/// The group a version name or spec belongs to: its prefix, the default for
/// an alias prefix (`openjdk-` → `temurin`) or no prefix (`21` → `temurin`).
pub(crate) fn group_of<'a>(name: &'a str, groups: &'a Groups) -> &'a str {
    match group_prefix(name) {
        Some(prefix) if !groups.aliases.iter().any(|a| a == prefix) => prefix,
        _ => &groups.default,
    }
}

/// True when two names are the same release, allowing for group aliases:
/// `openjdk-17.0.13+11` and `temurin-17.0.13+11` are one JDK.
pub(crate) fn same_version(a: &str, b: &str, groups: Option<&Groups>) -> bool {
    a == b
        || groups.is_some_and(|groups| {
            group_of(a, groups) == group_of(b, groups)
                && numbers(a) == numbers(b)
                && build(a) == build(b)
        })
}

/// Numeric version components, build suffix excluded:
/// `openjdk-17.0.9+9` → `[17, 0, 9]`, `openjdk-17+35` → `[17]`.
pub(crate) fn numbers(name: &str) -> Option<Vec<u64>> {
    let start = name.find(|c: char| c.is_ascii_digit())?;
    let core = name[start..].split('+').next().unwrap_or("");
    let nums: Vec<u64> = core
        .split(|c: char| !c.is_ascii_digit())
        .take_while(|p| !p.is_empty())
        .map(|p| p.parse().ok())
        .collect::<Option<_>>()?;
    Some(nums)
}

/// Oldest to newest by numeric components then build, not as text (`9` < `10`).
pub(crate) fn sort_versions(versions: &mut [String]) {
    versions.sort_by_cached_key(|v| (numbers(v), build(v), v.clone()));
}

/// The `+N` build number (Java), 0 when there is none.
pub(crate) fn build(name: &str) -> u64 {
    name.split_once('+')
        .and_then(|(_, b)| b.split(|c: char| !c.is_ascii_digit()).next()?.parse().ok())
        .unwrap_or(0)
}

/// npm semver range check (`>=18 <21`, `>= 18`, `^20.1`, `18 || 20`, `20.x`,
/// `1.2.3 - 2`, pre-release bounds), on `major.minor.patch`. An unparsable
/// range matches nothing.
fn satisfies(version: &[u64], range: &str) -> bool {
    let part = |i: usize| version.get(i).copied().unwrap_or(0);
    let Ok(version) = Version::parse(format!("{}.{}.{}", part(0), part(1), part(2))) else {
        return false;
    };
    Range::parse(range).is_ok_and(|range| range.satisfies(&version))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn installed(names: &[&str]) -> Vec<String> {
        names.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn picks_newest_installed_match() {
        let node = installed(&["18.19.0", "20.11.1", "20.9.0", "21.1.0", "22.3.0"]);
        let p = |spec: &str| pick("node", spec, node.clone(), None);
        assert_eq!(p("20").as_deref(), Some("20.11.1"));
        assert_eq!(p("v20.9.0").as_deref(), Some("20.9.0"));
        assert_eq!(p("lts/*").as_deref(), Some("22.3.0"));
        assert_eq!(p("lts/iron").as_deref(), Some("20.11.1"));
        assert_eq!(p("node").as_deref(), Some("22.3.0"));
        assert_eq!(p(">=18 <21").as_deref(), Some("20.11.1"));
        assert_eq!(p("^20.10").as_deref(), Some("20.11.1"));
        assert_eq!(p("18 || 21").as_deref(), Some("21.1.0"));
        assert_eq!(p("20.x").as_deref(), Some("20.11.1"));
        assert_eq!(p("~20.9").as_deref(), Some("20.9.0"));
        assert_eq!(p("19"), None);
        let python = installed(&["3.11.9", "3.12.3", "3.12.10"]);
        assert_eq!(
            pick("python", "3.12", python, None).as_deref(),
            Some("3.12.10")
        );
        let java = installed(&["openjdk-17.0.9+9", "openjdk-21.0.2+13"]);
        assert_eq!(
            pick("java", "17", java.clone(), None).as_deref(),
            Some("openjdk-17.0.9+9")
        );
        // Without groups a prefix is compared as text.
        assert_eq!(pick("java", "temurin-21.0.2", java.clone(), None), None);
        // With groups `openjdk-` is Temurin and a bare spec means Temurin.
        let groups = Groups {
            default: "temurin".into(),
            aliases: vec!["openjdk".into()],
        };
        let g = Some(&groups);
        let mixed = installed(&["openjdk-17.0.9+9", "temurin-21.0.2+13", "zulu-21.0.5+11"]);
        // An old `openjdk-21` pin runs the `temurin-21.x` it installs as.
        assert_eq!(
            pick("java", "openjdk-21", mixed.clone(), g).as_deref(),
            Some("temurin-21.0.2+13")
        );
        // A `temurin-` spec finds an old `openjdk-` install.
        assert_eq!(
            pick("java", "temurin-17.0.9", mixed.clone(), g).as_deref(),
            Some("openjdk-17.0.9+9")
        );
        // A bare `21` stays on Temurin even though zulu 21 is newer.
        assert_eq!(
            pick("java", "21", mixed.clone(), g).as_deref(),
            Some("temurin-21.0.2+13")
        );
        assert_eq!(
            pick("java", "zulu-21", mixed, g).as_deref(),
            Some("zulu-21.0.5+11")
        );
        // Outdated/upgrade and picker marks: an alias of the same release is not newer.
        assert!(same_version("openjdk-17.0.13+11", "temurin-17.0.13+11", g));
        assert!(!same_version("openjdk-17.0.13+11", "zulu-17.0.13+11", g));
        assert!(!same_version(
            "openjdk-17.0.13+11",
            "temurin-17.0.13+11",
            None
        ));
        // The build number is not a version component: 17+35 is 17.0.0 build 35.
        let java17 = installed(&[
            "openjdk-17+35",
            "openjdk-17.0.2+8",
            "openjdk-17.0.13+11",
            "openjdk-17.0.13+7",
            "openjdk-27+35",
        ]);
        assert_eq!(
            pick("java", "17", java17.clone(), None).as_deref(),
            Some("openjdk-17.0.13+11")
        );
        assert_eq!(
            pick("java", "*", java17.clone(), None).as_deref(),
            Some("openjdk-27+35")
        );
        assert_eq!(
            pick("java", ">=17 <18", java17, None).as_deref(),
            Some("openjdk-17.0.13+11")
        );
    }

    #[test]
    fn node_lts_table_is_not_a_year_behind() {
        // Node 24 went LTS in Oct 2025, and each October adds the next even major.
        let year = 1970
            + std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_secs()
                / 31_556_952;
        let due = 2 * (year - 1) - 4026;
        let newest = NODE_LTS.iter().map(|(_, m)| *m).max().unwrap();
        assert!(newest >= due, "add the Node {due} LTS codename to NODE_LTS");
    }

    #[test]
    fn ranges() {
        let s = |v: [u64; 3], r: &str| satisfies(&v, r);
        assert!(
            s([1, 2, 3], "1.2.3 - 2") && s([2, 9, 0], "1.2.3 - 2") && !s([3, 0, 0], "1.2.3 - 2")
        );
        assert!(s([0, 2, 5], "^0.2.3") && !s([0, 3, 0], "^0.2.3"));
        assert!(
            s([2, 0, 0], ">1")
                && !s([1, 9, 9], ">1")
                && s([1, 2, 9], "<=1.2")
                && !s([1, 3, 0], "<=1.2")
        );
        assert!(s([5, 0, 0], "*") && s([5, 0, 0], ""));
        // Spaces after operators and pre-release bounds are valid npm ranges.
        assert!(s([20, 1, 0], ">= 18") && !s([16, 0, 0], ">= 18"));
        assert!(s([20, 0, 0], ">=20.0.0-rc.1") && !s([19, 9, 0], ">=20.0.0-rc.1"));
        assert!(s([20, 1, 0], ">= 18 < 21") && s([20, 1, 0], "^ 20"));
        for bad in [
            ">=banana",
            "^banana20",
            "20..1",
            "20.1.2.3",
            ">=18446744073709551616",
        ] {
            assert!(!s([20, 1, 2], bad), "{bad}");
        }
        // Bounds at the edge of u64 must not panic, whatever they match.
        for r in [
            "^18446744073709551615",
            ">18446744073709551615",
            "<=18446744073709551615",
        ] {
            let _ = s([u64::MAX, 1, 2], r);
        }
    }

    #[test]
    fn parses_files() {
        assert_eq!(
            parse_tool_versions("nodejs 20.11.1 18\n# c\njava openjdk-17\nruby system\n"),
            vec![
                ("node".into(), "20.11.1".into()),
                ("java".into(), "openjdk-17".into())
            ]
        );
        assert_eq!(
            first_line("\n  v20.11.1 # pinned\n").as_deref(),
            Some("v20.11.1")
        );
        assert_eq!(
            parse_sdkmanrc("# x\njava=17.0.9-tem\n").as_deref(),
            Some("17.0.9")
        );
        assert_eq!(
            parse_package_json(r#"{"engines":{"node":">=18"},"volta":{"node":"20.1.0"}}"#)
                .as_deref(),
            Some("20.1.0")
        );
        assert_eq!(
            parse_package_json(r#"{"engines":{"node":">=18"}}"#).as_deref(),
            Some(">=18")
        );
    }
}
