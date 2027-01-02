use serde::{Deserialize, Serialize};
use tauri::WebviewWindow;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowStateSnapshot {
    pub is_maximized: bool,
    pub is_fullscreen: bool,
    pub is_always_on_top: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutostartStatus {
    pub enabled: bool,
    pub supported: bool,
    pub executable_path: String,
    pub message: String,
}

/// Apply authentic Windows 11 DWM styling:
/// - Immersive Dark Mode frame sync (`DWMWA_USE_IMMERSIVE_DARK_MODE`)
/// - Crisp Windows 11 rounded corners when windowed, square when maximized/fullscreen (`DWMWA_WINDOW_CORNER_PREFERENCE`)
/// - Native Mica backdrop with Acrylic fallback
pub fn apply_win11_surface(window: &WebviewWindow, dark: bool) {
    #[cfg(target_os = "windows")]
    {
        use window_vibrancy::{apply_acrylic, apply_mica};
        use windows::Win32::Foundation::{BOOL, HWND};
        use windows::Win32::Graphics::Dwm::{
            DwmSetWindowAttribute, DWMWA_USE_IMMERSIVE_DARK_MODE,
            DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND, DWMWCP_ROUND,
        };

        if let Ok(raw_hwnd) = window.hwnd() {
            let hwnd = HWND(raw_hwnd.0 as *mut std::ffi::c_void);
            let dark_val = BOOL::from(dark);
            unsafe {
                let _ = DwmSetWindowAttribute(
                    hwnd,
                    DWMWA_USE_IMMERSIVE_DARK_MODE,
                    &dark_val as *const _ as *const _,
                    std::mem::size_of::<BOOL>() as u32,
                );
            }

            let is_max_or_fs = window.is_maximized().unwrap_or(false)
                || window.is_fullscreen().unwrap_or(false);
            let corner_pref: u32 = if is_max_or_fs {
                DWMWCP_DONOTROUND.0 as u32
            } else {
                DWMWCP_ROUND.0 as u32
            };
            unsafe {
                let _ = DwmSetWindowAttribute(
                    hwnd,
                    DWMWA_WINDOW_CORNER_PREFERENCE,
                    &corner_pref as *const _ as *const _,
                    std::mem::size_of::<u32>() as u32,
                );
            }
        }

        if apply_mica(window, Some(dark)).is_err() {
            let tint = if dark {
                Some((11, 11, 13, 228))
            } else {
                Some((245, 245, 247, 232))
            };
            let _ = apply_acrylic(window, tint);
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, dark);
    }
}

/// Update Windows 11 DWM rounded corner preference whenever maximize/fullscreen changes.
pub fn sync_win11_corners(window: &WebviewWindow) {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::Graphics::Dwm::{
            DwmSetWindowAttribute, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND, DWMWCP_ROUND,
        };
        if let Ok(raw_hwnd) = window.hwnd() {
            let hwnd = HWND(raw_hwnd.0 as *mut std::ffi::c_void);
            let is_max_or_fs = window.is_maximized().unwrap_or(false)
                || window.is_fullscreen().unwrap_or(false);
            let pref: u32 = if is_max_or_fs {
                DWMWCP_DONOTROUND.0 as u32
            } else {
                DWMWCP_ROUND.0 as u32
            };
            unsafe {
                let _ = DwmSetWindowAttribute(
                    hwnd,
                    DWMWA_WINDOW_CORNER_PREFERENCE,
                    &pref as *const _ as *const _,
                    std::mem::size_of::<u32>() as u32,
                );
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = window;
    }
}

/// Keep the transparent floating Island window free of boxy Windows DWM frame/corners
/// so CSS `rounded-full` alpha transparency renders as a pure Apple capsule.
pub fn apply_island_surface(window: &WebviewWindow) {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::Graphics::Dwm::{
            DwmSetWindowAttribute, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
        };
        if let Ok(raw_hwnd) = window.hwnd() {
            let hwnd = HWND(raw_hwnd.0 as *mut std::ffi::c_void);
            let pref: u32 = DWMWCP_DONOTROUND.0 as u32;
            unsafe {
                let _ = DwmSetWindowAttribute(
                    hwnd,
                    DWMWA_WINDOW_CORNER_PREFERENCE,
                    &pref as *const _ as *const _,
                    std::mem::size_of::<u32>() as u32,
                );
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = window;
    }
}

/// Atomically move and resize the floating Island window in a single Win32 `SetWindowPos` call
/// (`HWND_TOPMOST | SWP_NOACTIVATE`) so expanding/collapsing never flickers or fires spurious
/// two-step `mouseleave` events under the user's cursor.
pub fn position_island_atomic(
    window: &WebviewWindow,
    x: i32,
    y: i32,
    w_px: i32,
    h_px: i32,
) -> bool {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE,
        };
        if let Ok(raw_hwnd) = window.hwnd() {
            let hwnd = HWND(raw_hwnd.0 as *mut std::ffi::c_void);
            unsafe {
                return SetWindowPos(
                    hwnd,
                    HWND_TOPMOST,
                    x,
                    y,
                    w_px,
                    h_px,
                    SWP_NOACTIVATE,
                )
                .is_ok();
            }
        }
        false
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, x, y, w_px, h_px);
        false
    }
}

/// Update the native Windows 11 Taskbar Icon Progress Bar (`ITaskbarList3`).
/// `state`: "none" | "normal" | "paused" | "error"
pub fn set_taskbar_progress(window: &WebviewWindow, state: &str, completed: u64, total: u64) {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::System::Com::{
            CoCreateInstance, CoInitializeEx, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED,
        };
        use windows::Win32::UI::Shell::{
            ITaskbarList3, TaskbarList, TBPF_ERROR, TBPF_NOPROGRESS, TBPF_NORMAL, TBPF_PAUSED,
        };

        let Ok(raw_hwnd) = window.hwnd() else {
            return;
        };
        let hwnd = HWND(raw_hwnd.0 as *mut std::ffi::c_void);

        unsafe {
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
            if let Ok(tb) = CoCreateInstance::<_, ITaskbarList3>(&TaskbarList, None, CLSCTX_INPROC_SERVER) {
                let _ = tb.HrInit();
                match state {
                    "normal" => {
                        let _ = tb.SetProgressState(hwnd, TBPF_NORMAL);
                        let _ = tb.SetProgressValue(hwnd, completed.min(total.max(1)), total.max(1));
                    }
                    "paused" => {
                        let _ = tb.SetProgressState(hwnd, TBPF_PAUSED);
                        let _ = tb.SetProgressValue(hwnd, completed.min(total.max(1)), total.max(1));
                    }
                    "error" => {
                        let _ = tb.SetProgressState(hwnd, TBPF_ERROR);
                        let _ = tb.SetProgressValue(hwnd, 100, 100);
                    }
                    _ => {
                        let _ = tb.SetProgressState(hwnd, TBPF_NOPROGRESS);
                    }
                }
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, state, completed, total);
    }
}

/// Query whether Windows 11 startup autolaunch (`HKCU\...\Run\KyanFocus`) is enabled.
pub fn get_autostart_status() -> AutostartStatus {
    let exe = std::env::current_exe()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();

    #[cfg(target_os = "windows")]
    {
        use windows::core::PCWSTR;
        use windows::Win32::System::Registry::{
            RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_CURRENT_USER, KEY_READ,
        };

        let subkey = to_wide("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
        let val_name = to_wide("KyanFocus");
        let mut hkey = HKEY::default();
        let enabled = unsafe {
            if RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                0,
                KEY_READ,
                &mut hkey,
            )
            .is_ok()
            {
                let mut data_len: u32 = 0;
                let exists = RegQueryValueExW(
                    hkey,
                    PCWSTR(val_name.as_ptr()),
                    None,
                    None,
                    None,
                    Some(&mut data_len),
                )
                .is_ok();
                let _ = RegCloseKey(hkey);
                exists && data_len > 0
            } else {
                false
            }
        };

        return AutostartStatus {
            enabled,
            supported: true,
            executable_path: exe,
            message: if enabled {
                "已接入 Windows 11 开机自启（可在系统 设置→应用→启动 中管理）".to_string()
            } else {
                "当前未开启 Windows 11 开机自启".to_string()
            },
        };
    }

    #[cfg(not(target_os = "windows"))]
    {
        AutostartStatus {
            enabled: false,
            supported: false,
            executable_path: exe,
            message: "仅 Windows 11 桌面端支持系统开机自启".to_string(),
        }
    }
}

/// Enable or disable Windows 11 startup autolaunch (`HKCU\Software\Microsoft\Windows\CurrentVersion\Run\KyanFocus`).
pub fn set_autostart_enabled(enable: bool) -> Result<AutostartStatus, String> {
    #[cfg(target_os = "windows")]
    {
        use windows::core::PCWSTR;
        use windows::Win32::System::Registry::{
            RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER,
            KEY_SET_VALUE, REG_SZ,
        };

        let exe = std::env::current_exe()
            .map_err(|e| format!("无法获取程序路径：{e}"))?
            .to_string_lossy()
            .to_string();

        let subkey = to_wide("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
        let val_name = to_wide("KyanFocus");
        let mut hkey = HKEY::default();

        unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                0,
                KEY_SET_VALUE,
                &mut hkey,
            )
            .ok()
            .map_err(|e| format!("打开 Windows 启动项注册表失败：{e}"))?;

            let res = if enable {
                let cmd = format!("\"{exe}\"");
                let wide_cmd = to_wide(&cmd);
                let byte_slice = std::slice::from_raw_parts(
                    wide_cmd.as_ptr() as *const u8,
                    wide_cmd.len() * std::mem::size_of::<u16>(),
                );
                RegSetValueExW(hkey, PCWSTR(val_name.as_ptr()), 0, REG_SZ, Some(byte_slice))
                    .ok()
                    .map_err(|e| format!("写入开机自启失败：{e}"))
            } else {
                // Ignore ERROR_FILE_NOT_FOUND when deleting
                let _ = RegDeleteValueW(hkey, PCWSTR(val_name.as_ptr()));
                Ok(())
            };

            let _ = RegCloseKey(hkey);
            res?;
        }

        return Ok(get_autostart_status());
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = enable;
        Err("仅 Windows 11 桌面端支持系统开机自启".to_string())
    }
}

/// Send a native Windows 11 Action Center / Toast notification (non-blocking, zero extra crates).
pub fn send_native_notification(title: &str, body: &str) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        let safe_title = xml_escape(title);
        let safe_body = xml_escape(body);
        let script = format!(
            "$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]; \
             $null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]; \
             $xml = New-Object Windows.Data.Xml.Dom.XmlDocument; \
             $xml.LoadXml('<toast><visual><binding template=\"ToastGeneric\"><text>{safe_title}</text><text>{safe_body}</text></binding></visual></toast>'); \
             $toast = New-Object Windows.UI.Notifications.ToastNotification $xml; \
             [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('com.kyanfocus.desktop').Show($toast)"
        );

        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = Command::new("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &script])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (title, body);
    }
}

#[cfg(target_os = "windows")]
fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

#[cfg(target_os = "windows")]
fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

/// Read the active Windows 11 system proxy (`HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings`)
/// so Tauri's Rust `reqwest` / `tauri-plugin-updater` automatically honors Clash / v2rayN / Windows Proxy.
pub fn get_windows_system_proxy() -> Option<String> {
    #[cfg(target_os = "windows")]
    {
        use windows::core::PCWSTR;
        use windows::Win32::System::Registry::{
            RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_CURRENT_USER, KEY_READ,
        };

        let subkey = to_wide("Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings");
        let enable_name = to_wide("ProxyEnable");
        let server_name = to_wide("ProxyServer");
        let mut hkey = HKEY::default();

        unsafe {
            if RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                0,
                KEY_READ,
                &mut hkey,
            )
            .is_err()
            {
                return None;
            }

            let mut enabled_val: u32 = 0;
            let mut enabled_len: u32 = std::mem::size_of::<u32>() as u32;
            let enable_ok = RegQueryValueExW(
                hkey,
                PCWSTR(enable_name.as_ptr()),
                None,
                None,
                Some(&mut enabled_val as *mut u32 as *mut u8),
                Some(&mut enabled_len),
            )
            .is_ok();

            if !enable_ok || enabled_val == 0 {
                let _ = RegCloseKey(hkey);
                return None;
            }

            let mut buf_bytes = vec![0u8; 1024];
            let mut buf_len = buf_bytes.len() as u32;
            let server_ok = RegQueryValueExW(
                hkey,
                PCWSTR(server_name.as_ptr()),
                None,
                None,
                Some(buf_bytes.as_mut_ptr()),
                Some(&mut buf_len),
            )
            .is_ok();
            let _ = RegCloseKey(hkey);

            if !server_ok || buf_len < 2 {
                return None;
            }

            let u16_len = (buf_len as usize) / 2;
            let wide: Vec<u16> = buf_bytes[..u16_len * 2]
                .chunks_exact(2)
                .map(|c| u16::from_le_bytes([c[0], c[1]]))
                .take_while(|&v| v != 0)
                .collect();
            let raw = String::from_utf16_lossy(&wide).trim().to_string();
            return normalize_proxy_string(&raw);
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        None
    }
}

#[cfg(target_os = "windows")]
fn normalize_proxy_string(raw: &str) -> Option<String> {
    if raw.is_empty() {
        return None;
    }
    if raw.contains("://") {
        return Some(raw.to_string());
    }
    if raw.contains('=') {
        let mut http_val: Option<String> = None;
        let mut https_val: Option<String> = None;
        let mut socks_val: Option<String> = None;
        for part in raw.split(';') {
            if let Some((k, v)) = part.split_once('=') {
                let key = k.trim().to_ascii_lowercase();
                let val = v.trim();
                if val.is_empty() {
                    continue;
                }
                match key.as_str() {
                    "https" => https_val = Some(format!("http://{val}")),
                    "http" => http_val = Some(format!("http://{val}")),
                    "socks" => socks_val = Some(format!("socks5://{val}")),
                    _ => {}
                }
            }
        }
        return https_val.or(http_val).or(socks_val);
    }
    Some(format!("http://{raw}"))
}
