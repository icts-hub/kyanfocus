use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

const MARKER_START: &str = "# >>> KYANFOCUS_FOCUS_GUARD_START >>>";
const MARKER_END: &str = "# <<< KYANFOCUS_FOCUS_GUARD_END <<<";

#[cfg(target_os = "windows")]
const HOSTS_PATH: &str = r"C:\Windows\System32\drivers\etc\hosts";

#[cfg(not(target_os = "windows"))]
const HOSTS_PATH: &str = "/etc/hosts";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HostsGuardResult {
    pub active: bool,
    pub applied_domains: Vec<String>,
    pub needs_admin_elevation: bool,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct SentinelState {
    active: bool,
    domains: Vec<String>,
}

fn sentinel_path() -> PathBuf {
    #[cfg(target_os = "windows")]
    let base = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    #[cfg(not(target_os = "windows"))]
    let base = std::env::temp_dir();

    base.join("KyanFocus").join("hosts_guard_active.json")
}

/// Sanitize user-entered domains to strictly valid hostname characters (prevent hosts file injection).
pub fn sanitize_domains(raw: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    for item in raw {
        let cleaned = item
            .trim()
            .trim_start_matches("https://")
            .trim_start_matches("http://")
            .split('/')
            .next()
            .unwrap_or("")
            .trim_start_matches("www.")
            .to_ascii_lowercase();

        if cleaned.is_empty() || cleaned.len() > 253 || !cleaned.contains('.') {
            continue;
        }
        let valid = cleaned
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-');
        if valid && !out.contains(&cleaned) {
            out.push(cleaned);
        }
    }
    out
}

/// Remove only KyanFocus's own marked section while preserving every unrelated user line verbatim.
pub fn strip_guard_block(content: &str) -> String {
    let mut kept: Vec<&str> = Vec::new();
    let mut inside_block = false;

    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed == MARKER_START {
            inside_block = true;
            continue;
        }
        if trimmed == MARKER_END {
            inside_block = false;
            continue;
        }
        if !inside_block {
            kept.push(line);
        }
    }

    // Trim trailing excess blank lines introduced by repeated toggles
    while kept.last().is_some_and(|l| l.trim().is_empty()) {
        kept.pop();
    }

    let mut result = kept.join("\r\n");
    if !result.is_empty() {
        result.push_str("\r\n");
    }
    result
}

/// Format our marked distraction-blocking hosts block (both IPv4 + IPv6, apex + www).
pub fn build_guard_block(domains: &[String]) -> String {
    let clean = sanitize_domains(domains);
    if clean.is_empty() {
        return String::new();
    }
    let mut lines = Vec::with_capacity(clean.len() * 4 + 3);
    lines.push(String::new());
    lines.push(MARKER_START.to_string());
    lines.push("# Managed automatically by KyanFocus during active focus sessions. Restored on end/crash/OTA.".to_string());
    for d in &clean {
        lines.push(format!("127.0.0.1 {}", d));
        lines.push(format!("127.0.0.1 www.{}", d));
        lines.push(format!("::1 {}", d));
        lines.push(format!("::1 www.{}", d));
    }
    lines.push(MARKER_END.to_string());
    lines.push(String::new());
    lines.join("\r\n")
}

#[cfg(target_os = "windows")]
fn flush_dns_silently() {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let _ = std::process::Command::new("ipconfig")
        .arg("/flushdns")
        .creation_flags(CREATE_NO_WINDOW)
        .output();
}

#[cfg(not(target_os = "windows"))]
fn flush_dns_silently() {}

fn write_sentinel(domains: &[String]) {
    let path = sentinel_path();
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let state = SentinelState {
        active: true,
        domains: domains.to_vec(),
    };
    if let Ok(json) = serde_json::to_string_pretty(&state) {
        let _ = fs::write(path, json);
    }
}

fn clear_sentinel() {
    let path = sentinel_path();
    if path.exists() {
        let _ = fs::remove_file(path);
    }
}

/// Apply hosts domain block transactionally with crash-recovery sentinel.
pub fn apply_hosts_block(domains: &[String]) -> HostsGuardResult {
    let clean = sanitize_domains(domains);
    if clean.is_empty() {
        return HostsGuardResult {
            active: false,
            applied_domains: vec![],
            needs_admin_elevation: false,
            message: "未配置需屏蔽的摸鱼域名，仅启用前台窗口监控".to_string(),
        };
    }

    let original = match fs::read_to_string(HOSTS_PATH) {
        Ok(c) => c,
        Err(e) => {
            return HostsGuardResult {
                active: false,
                applied_domains: vec![],
                needs_admin_elevation: e.kind() == std::io::ErrorKind::PermissionDenied,
                message: format!("无法读取系统 hosts（{}），已自动降级为仅窗口拦截", e),
            };
        }
    };

    let base = strip_guard_block(&original);
    let block = build_guard_block(&clean);
    let updated = format!("{}{}", base, block);

    write_sentinel(&clean);
    match fs::write(HOSTS_PATH, updated) {
        Ok(()) => {
            flush_dns_silently();
            HostsGuardResult {
                active: true,
                applied_domains: clean.clone(),
                needs_admin_elevation: false,
                message: format!("已安全屏蔽 {} 个摸鱼域名（结束/崩溃/OTA 前自动还原）", clean.len()),
            }
        }
        Err(e) => {
            clear_sentinel();
            let perm = e.kind() == std::io::ErrorKind::PermissionDenied;
            HostsGuardResult {
                active: false,
                applied_domains: vec![],
                needs_admin_elevation: perm,
                message: if perm {
                    "修改系统 hosts 需要以管理员身份运行 KyanFocus；当前已自动启用 30s 窗口毛玻璃硬锁".to_string()
                } else {
                    format!("写入 hosts 失败：{}", e)
                },
            }
        }
    }
}

/// Idempotently strip KyanFocus's block from hosts and flush DNS cache.
/// Safe to invoke on focus end, crash recovery startup, tray quit, and pre-OTA restart hook.
pub fn restore_hosts_clean() -> HostsGuardResult {
    let original = match fs::read_to_string(HOSTS_PATH) {
        Ok(c) => c,
        Err(e) => {
            clear_sentinel();
            return HostsGuardResult {
                active: false,
                applied_domains: vec![],
                needs_admin_elevation: e.kind() == std::io::ErrorKind::PermissionDenied,
                message: format!("hosts 读取跳过：{}", e),
            };
        }
    };

    if !original.contains(MARKER_START) && !original.contains(MARKER_END) {
        clear_sentinel();
        return HostsGuardResult {
            active: false,
            applied_domains: vec![],
            needs_admin_elevation: false,
            message: "系统 hosts 已处于干净状态".to_string(),
        };
    }

    let restored = strip_guard_block(&original);
    match fs::write(HOSTS_PATH, restored) {
        Ok(()) => {
            clear_sentinel();
            flush_dns_silently();
            HostsGuardResult {
                active: false,
                applied_domains: vec![],
                needs_admin_elevation: false,
                message: "系统 hosts 已安全还原并刷新 DNS 缓存".to_string(),
            }
        }
        Err(e) => HostsGuardResult {
            active: true,
            applied_domains: vec![],
            needs_admin_elevation: e.kind() == std::io::ErrorKind::PermissionDenied,
            message: format!("还原 hosts 失败（请以管理员权限启动恢复）：{}", e),
        },
    }
}

/// Called unconditionally at app launch to heal any orphaned hosts block after an unexpected crash/BSOD.
pub fn recover_stale_hosts_on_startup() -> HostsGuardResult {
    let path = sentinel_path();
    if path.exists() {
        restore_hosts_clean()
    } else {
        // Double-check hosts file directly in case sentinel was cleared externally
        if let Ok(content) = fs::read_to_string(HOSTS_PATH) {
            if content.contains(MARKER_START) {
                return restore_hosts_clean();
            }
        }
        HostsGuardResult {
            active: false,
            applied_domains: vec![],
            needs_admin_elevation: false,
            message: "启动自检通过：无残留 hosts 屏蔽项".to_string(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hosts_roundtrip_preserves_original_lines() {
        let orig = "# localhost name resolution\r\n127.0.0.1 localhost\r\n192.168.1.5 nas.local\r\n";
        let domains = vec!["https://www.bilibili.com/video".to_string(), "douyin.com".to_string()];
        let block = build_guard_block(&domains);
        assert!(block.contains("127.0.0.1 bilibili.com"));
        assert!(block.contains("::1 www.douyin.com"));

        let combined = format!("{}{}", orig, block);
        let restored = strip_guard_block(&combined);
        assert_eq!(restored, orig);
    }

    #[test]
    fn sanitize_rejects_injection_entries() {
        let clean = sanitize_domains(&[
            "bilibili.com\n1.2.3.4 evil.com".to_string(),
            "zhihu.com".to_string(),
            "not-a-domain".to_string(),
        ]);
        assert_eq!(clean, vec!["zhihu.com".to_string()]);
    }
}
