use crate::monitor::GuardState;
use crate::win11_native;
use serde::{Deserialize, Serialize};
use tauri::AppHandle;

const DEFAULT_LATEST_JSON_URL: &str =
    "https://github.com/icts-hub/kyanfocus/releases/latest/download/latest.json";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SafeRestartReport {
    pub hosts_restored: bool,
    pub lock_cleared: bool,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeOtaManifestResult {
    pub body_json: String,
    pub source_label: String,
    pub used_proxy: Option<String>,
    pub used_mirror: Option<String>,
}

/// Mandatory pre-OTA restart teardown hook:
/// Guarantees monitor thread shutdown, Screen Time lock release, and clean hosts restoration
/// BEFORE `tauri-plugin-updater` + `tauri-plugin-process` relaunches the binary.
pub fn prepare_safe_ota_restart(app: &AppHandle, guard: &GuardState) -> SafeRestartReport {
    let snap = guard.stop_and_cleanup(Some(app));
    SafeRestartReport {
        hosts_restored: !snap.hosts_active,
        lock_cleared: snap.stage == "idle",
        message: format!("更新前安全钩子已执行：{}", snap.hosts_message),
    }
}

fn normalize_mirror(prefix: &str) -> String {
    let clean = prefix.trim();
    if clean.is_empty() {
        String::new()
    } else if clean.ends_with('/') {
        clean.to_string()
    } else {
        format!("{clean}/")
    }
}

/// Fetch `latest.json` natively via Windows built-in `curl.exe` (zero browser CORS limits)
/// cascading through: custom mirror -> Windows system proxy -> direct GitHub -> built-in fast mirrors.
pub fn fetch_ota_manifest_native(
    mirror_prefix: Option<String>,
) -> Result<NativeOtaManifestResult, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let sys_proxy = win11_native::get_windows_system_proxy();
        let custom_mirror = mirror_prefix
            .as_deref()
            .map(normalize_mirror)
            .filter(|s| !s.is_empty());

        // Candidate list: (label, proxy_arg, mirror_prefix, url)
        let mut candidates: Vec<(String, Option<String>, Option<String>, String)> = Vec::new();
        if let Some(m) = custom_mirror {
            candidates.push((
                format!("镜像源 ({m})"),
                None,
                Some(m.clone()),
                format!("{m}{DEFAULT_LATEST_JSON_URL}"),
            ));
        }
        if let Some(px) = sys_proxy.clone() {
            candidates.push((
                format!("系统代理 ({px})"),
                Some(px),
                None,
                DEFAULT_LATEST_JSON_URL.to_string(),
            ));
        }
        candidates.push((
            "GitHub Releases 直连".to_string(),
            None,
            None,
            DEFAULT_LATEST_JSON_URL.to_string(),
        ));
        for m in ["https://wget.la/", "https://gh-proxy.org/", "https://ghproxy.net/"] {
            candidates.push((
                format!("内置镜像 ({m})"),
                None,
                Some(m.to_string()),
                format!("{m}{DEFAULT_LATEST_JSON_URL}"),
            ));
        }

        let mut last_err = String::from("所有更新源均超时");
        for (label, proxy_opt, mirror_opt, url) in candidates {
            let mut cmd = Command::new("curl.exe");
            cmd.args(["-fsSL", "--connect-timeout", "7", "--max-time", "16"]);
            if let Some(ref px) = proxy_opt {
                cmd.args(["-x", px]);
            }
            cmd.arg(&url).creation_flags(CREATE_NO_WINDOW);

            match cmd.output() {
                Ok(out) if out.status.success() => {
                    let body = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    if body.starts_with('{') && body.contains("\"version\"") {
                        return Ok(NativeOtaManifestResult {
                            body_json: body,
                            source_label: label,
                            used_proxy: proxy_opt,
                            used_mirror: mirror_opt,
                        });
                    }
                    last_err = format!("{label} 返回无效清单");
                }
                Ok(out) => {
                    let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
                    last_err = format!("{label} 失败: {stderr}");
                }
                Err(e) => {
                    last_err = format!("{label} 执行异常: {e}");
                }
            }
        }
        Err(last_err)
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = mirror_prefix;
        Err("仅 Windows 支持原生更新通道".to_string())
    }
}

/// Download Windows NSIS setup.exe via proxy/mirror cascade, verify PE header,
/// run pre-OTA safe teardown (restore hosts + clear lock), launch installer, and exit cleanly.
pub fn download_and_launch_installer_native(
    app: &AppHandle,
    guard: &GuardState,
    raw_installer_url: &str,
    mirror_prefix: Option<String>,
) -> Result<String, String> {
    let trimmed = raw_installer_url.trim();
    if !trimmed.starts_with("https://") && !trimmed.starts_with("http://") {
        return Err("无效的安装包地址".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;
        use windows::core::PCWSTR;
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = prepare_safe_ota_restart(app, guard);

        let dest = std::env::temp_dir().join("KyanFocus-ota-setup.exe");
        let dest_str = dest.to_string_lossy().to_string();

        let sys_proxy = win11_native::get_windows_system_proxy();
        let custom_mirror = mirror_prefix
            .as_deref()
            .map(normalize_mirror)
            .filter(|s| !s.is_empty());

        let mut candidates: Vec<(Option<String>, String)> = Vec::new();
        if let Some(m) = custom_mirror {
            candidates.push((None, format!("{m}{trimmed}")));
        }
        if let Some(px) = sys_proxy {
            candidates.push((Some(px), trimmed.to_string()));
        }
        for m in ["https://wget.la/", "https://gh-proxy.org/", "https://ghproxy.net/"] {
            candidates.push((None, format!("{m}{trimmed}")));
        }
        candidates.push((None, trimmed.to_string()));

        let mut downloaded = false;
        let mut last_err = String::from("下载超时");

        for (proxy_opt, url) in candidates {
            let _ = std::fs::remove_file(&dest);
            let mut cmd = Command::new("curl.exe");
            cmd.args([
                "-fSL",
                "--connect-timeout",
                "8",
                "--speed-limit",
                "20000",
                "--speed-time",
                "8",
                "--max-time",
                "180",
                "-o",
                &dest_str,
            ]);
            if let Some(ref px) = proxy_opt {
                cmd.args(["-x", px]);
            }
            cmd.arg(&url).creation_flags(CREATE_NO_WINDOW);

            match cmd.output() {
                Ok(out) if out.status.success() => {
                    if let Ok(bytes) = std::fs::read(&dest) {
                        if bytes.len() > 1_000_000 && bytes.starts_with(b"MZ") {
                            downloaded = true;
                            break;
                        }
                    }
                    last_err = "安装包校验不完整".to_string();
                }
                Ok(out) => {
                    last_err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                }
                Err(e) => {
                    last_err = e.to_string();
                }
            }
        }

        if !downloaded {
            return Err(format!("下载安装包失败：{last_err}"));
        }

        let op: Vec<u16> = "open\0".encode_utf16().collect();
        let file_w: Vec<u16> = dest_str.encode_utf16().chain(std::iter::once(0)).collect();
        unsafe {
            let res = ShellExecuteW(
                None,
                PCWSTR(op.as_ptr()),
                PCWSTR(file_w.as_ptr()),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            );
            if (res.0 as isize) <= 32 {
                return Err("拉起安装程序失败".to_string());
            }
        }

        app.exit(0);
        Ok("已启动新版安装程序".to_string())
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (app, guard, mirror_prefix);
        Err("仅 Windows 支持自动拉起安装包".to_string())
    }
}
