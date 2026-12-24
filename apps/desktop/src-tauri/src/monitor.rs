use crate::hosts_guard;
use serde::{Deserialize, Serialize};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GuardConfig {
    pub enabled: bool,
    pub strict_mode: bool,
    pub whitelist_processes: Vec<String>,
    pub distraction_keywords: Vec<String>,
    pub blocked_domains: Vec<String>,
    pub enable_hosts_guard: bool,
}

impl Default for GuardConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            strict_mode: true,
            whitelist_processes: vec![
                "kyanfocus-desktop.exe".into(),
                "kyanfocus.exe".into(),
                "code.exe".into(),
                "msedge.exe".into(),
                "chrome.exe".into(),
                "wps.exe".into(),
                "winword.exe".into(),
                "acrobat.exe".into(),
                "sumatrapdf.exe".into(),
                "obsidian.exe".into(),
                "onenote.exe".into(),
                "matlab.exe".into(),
                "acad.exe".into(),
                "sldworks.exe".into(),
            ],
            distraction_keywords: vec![
                "bilibili".into(),
                "哔哩哔哩".into(),
                "抖音".into(),
                "douyin".into(),
                "微博".into(),
                "weibo".into(),
                "知乎".into(),
                "zhihu".into(),
                "小红书".into(),
                "youtube".into(),
                "steam".into(),
                "斗鱼".into(),
                "虎牙".into(),
                "英雄联盟".into(),
                "原神".into(),
            ],
            blocked_domains: vec![
                "bilibili.com".into(),
                "douyin.com".into(),
                "weibo.com".into(),
                "zhihu.com".into(),
                "xiaohongshu.com".into(),
            ],
            enable_hosts_guard: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForegroundWindowInfo {
    pub process_name: String,
    pub window_title: String,
    pub pid: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GuardSnapshot {
    pub active: bool,
    /// "idle" | "monitoring" | "warning_15s" | "locked_30s"
    pub stage: String,
    pub off_focus_seconds: u32,
    pub warning_remaining: u32,
    pub cooldown_remaining: u32,
    pub offender_process: String,
    pub offender_title: String,
    pub hosts_active: bool,
    pub hosts_message: String,
}

impl Default for GuardSnapshot {
    fn default() -> Self {
        Self {
            active: false,
            stage: "idle".to_string(),
            off_focus_seconds: 0,
            warning_remaining: 0,
            cooldown_remaining: 0,
            offender_process: String::new(),
            offender_title: String::new(),
            hosts_active: false,
            hosts_message: String::new(),
        }
    }
}

pub struct GuardState {
    pub snapshot: Arc<Mutex<GuardSnapshot>>,
    pub config: Arc<Mutex<GuardConfig>>,
    stop_flag: Arc<Mutex<Option<Arc<AtomicBool>>>>,
}

impl Default for GuardState {
    fn default() -> Self {
        Self {
            snapshot: Arc::new(Mutex::new(GuardSnapshot::default())),
            config: Arc::new(Mutex::new(GuardConfig::default())),
            stop_flag: Arc::new(Mutex::new(None)),
        }
    }
}

impl GuardState {
    pub fn is_locked(&self) -> bool {
        self.snapshot
            .lock()
            .map(|s| s.stage == "locked_30s")
            .unwrap_or(false)
    }

    pub fn current_snapshot(&self) -> GuardSnapshot {
        self.snapshot
            .lock()
            .map(|s| s.clone())
            .unwrap_or_default()
    }

    pub fn start(&self, app: AppHandle, config: GuardConfig) -> GuardSnapshot {
        self.stop_worker_only();

        if let Ok(mut cfg) = self.config.lock() {
            *cfg = config.clone();
        }

        let hosts_res = if config.enabled && config.enable_hosts_guard {
            hosts_guard::apply_hosts_block(&config.blocked_domains)
        } else {
            hosts_guard::HostsGuardResult {
                active: false,
                applied_domains: vec![],
                needs_admin_elevation: false,
                message: "仅启用 Win32 窗口监控（hosts 屏蔽未勾选）".to_string(),
            }
        };

        let init_snap = GuardSnapshot {
            active: config.enabled,
            stage: if config.enabled {
                "monitoring".to_string()
            } else {
                "idle".to_string()
            },
            off_focus_seconds: 0,
            warning_remaining: 0,
            cooldown_remaining: 0,
            offender_process: String::new(),
            offender_title: String::new(),
            hosts_active: hosts_res.active,
            hosts_message: hosts_res.message,
        };

        if let Ok(mut snap) = self.snapshot.lock() {
            *snap = init_snap.clone();
        }
        let _ = app.emit("guard://state", init_snap.clone());

        if !config.enabled {
            return init_snap;
        }

        let stop = Arc::new(AtomicBool::new(false));
        if let Ok(mut sf) = self.stop_flag.lock() {
            *sf = Some(stop.clone());
        }

        let snap_ref = self.snapshot.clone();
        let cfg_ref = self.config.clone();

        thread::spawn(move || {
            while !stop.load(Ordering::Relaxed) {
                thread::sleep(Duration::from_secs(1));
                if stop.load(Ordering::Relaxed) {
                    break;
                }

                let current_cfg = cfg_ref.lock().map(|c| c.clone()).unwrap_or_default();
                let mut should_raise_lock = false;

                let emitted = {
                    let mut snap = match snap_ref.lock() {
                        Ok(g) => g,
                        Err(_) => continue,
                    };

                    if !snap.active {
                        break;
                    }

                    if snap.stage == "locked_30s" {
                        if snap.cooldown_remaining > 0 {
                            snap.cooldown_remaining -= 1;
                        }
                        snap.clone()
                    } else {
                        let fg = query_foreground_window();
                        if is_window_distraction(&fg, &current_cfg) {
                            snap.off_focus_seconds = snap.off_focus_seconds.saturating_add(1);
                            snap.offender_process = fg.process_name;
                            snap.offender_title = fg.window_title;

                            if snap.off_focus_seconds >= 30 {
                                snap.stage = "locked_30s".to_string();
                                snap.warning_remaining = 0;
                                snap.cooldown_remaining = 30;
                                should_raise_lock = true;
                            } else if snap.off_focus_seconds >= 15 {
                                snap.stage = "warning_15s".to_string();
                                snap.warning_remaining = 30 - snap.off_focus_seconds;
                            } else {
                                snap.stage = "monitoring".to_string();
                                snap.warning_remaining = 0;
                            }
                        } else {
                            snap.off_focus_seconds = 0;
                            snap.warning_remaining = 0;
                            snap.stage = "monitoring".to_string();
                            snap.offender_process.clear();
                            snap.offender_title.clear();
                        }
                        snap.clone()
                    }
                };

                if should_raise_lock {
                    raise_fullscreen_blocker(&app);
                }
                let _ = app.emit("guard://state", emitted);
            }
        });

        init_snap
    }

    pub fn stop_worker_only(&self) {
        if let Ok(mut sf) = self.stop_flag.lock() {
            if let Some(flag) = sf.take() {
                flag.store(true, Ordering::Relaxed);
            }
        }
    }

    pub fn stop_and_cleanup(&self, app: Option<&AppHandle>) -> GuardSnapshot {
        self.stop_worker_only();
        if let Some(a) = app {
            release_fullscreen_blocker(a);
        }
        let hosts_res = hosts_guard::restore_hosts_clean();

        let clean = GuardSnapshot {
            active: false,
            stage: "idle".to_string(),
            off_focus_seconds: 0,
            warning_remaining: 0,
            cooldown_remaining: 0,
            offender_process: String::new(),
            offender_title: String::new(),
            hosts_active: hosts_res.active,
            hosts_message: hosts_res.message,
        };

        if let Ok(mut snap) = self.snapshot.lock() {
            *snap = clean.clone();
        }
        if let Some(a) = app {
            let _ = a.emit("guard://state", clean.clone());
        }
        clean
    }

    pub fn resume_from_lock(&self, app: &AppHandle) -> GuardSnapshot {
        release_fullscreen_blocker(app);
        let updated = {
            let mut snap = self.snapshot.lock().unwrap();
            snap.stage = if snap.active {
                "monitoring".to_string()
            } else {
                "idle".to_string()
            };
            snap.off_focus_seconds = 0;
            snap.warning_remaining = 0;
            snap.cooldown_remaining = 0;
            snap.offender_process.clear();
            snap.offender_title.clear();
            snap.clone()
        };
        let _ = app.emit("guard://state", updated.clone());
        updated
    }

    pub fn unlock_with_abandon_reason(
        &self,
        app: &AppHandle,
        reason: &str,
    ) -> Result<GuardSnapshot, String> {
        let trimmed = reason.trim();
        let char_count = trimmed.chars().count();
        if char_count < 15 {
            return Err(format!(
                "放弃理由至少需要 15 个字（当前仅 {} 字），冷静后再确认",
                char_count
            ));
        }

        let remaining = self
            .snapshot
            .lock()
            .map(|s| s.cooldown_remaining)
            .unwrap_or(0);
        if remaining > 0 {
            return Err(format!("请等待冷静期倒计时结束（还剩 {} 秒）", remaining));
        }

        Ok(self.stop_and_cleanup(Some(app)))
    }

    pub fn simulate_stage(
        &self,
        app: &AppHandle,
        stage: &str,
        offender_process: String,
        offender_title: String,
    ) -> GuardSnapshot {
        let updated = {
            let mut snap = self.snapshot.lock().unwrap();
            snap.active = true;
            snap.offender_process = offender_process;
            snap.offender_title = offender_title;
            match stage {
                "warning_15s" => {
                    snap.stage = "warning_15s".to_string();
                    snap.off_focus_seconds = 16;
                    snap.warning_remaining = 14;
                    snap.cooldown_remaining = 0;
                }
                "locked_30s" => {
                    snap.stage = "locked_30s".to_string();
                    snap.off_focus_seconds = 30;
                    snap.warning_remaining = 0;
                    snap.cooldown_remaining = 30;
                }
                _ => {
                    snap.stage = "monitoring".to_string();
                    snap.off_focus_seconds = 0;
                    snap.warning_remaining = 0;
                    snap.cooldown_remaining = 0;
                }
            }
            snap.clone()
        };

        if updated.stage == "locked_30s" {
            raise_fullscreen_blocker(app);
        } else {
            release_fullscreen_blocker(app);
        }
        let _ = app.emit("guard://state", updated.clone());
        updated
    }
}

fn raise_fullscreen_blocker(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_always_on_top(true);
        let _ = w.set_fullscreen(true);
        let _ = w.set_focus();
    }
}

fn release_fullscreen_blocker(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_fullscreen(false);
        let _ = w.set_always_on_top(false);
    }
}

/// Evaluate whether the foreground window breaks focus whitelist rules.
pub fn is_window_distraction(info: &ForegroundWindowInfo, cfg: &GuardConfig) -> bool {
    let proc_lower = info.process_name.to_ascii_lowercase();
    let title_lower = info.window_title.to_lowercase();

    if proc_lower.is_empty() {
        return false;
    }

    // Never lock against KyanFocus itself or essential OS shell chrome
    let always_safe = [
        "kyanfocus",
        "explorer.exe",
        "shellexperiencehost.exe",
        "searchhost.exe",
        "startmenuexperiencehost.exe",
        "lockapp.exe",
        "applicationframehost.exe",
    ];
    if always_safe.iter().any(|s| proc_lower.contains(s)) {
        return false;
    }

    // Keyword match catches distraction tabs inside whitelisted browsers (Edge/Chrome)
    for kw in &cfg.distraction_keywords {
        let k = kw.trim().to_lowercase();
        if !k.is_empty() && (title_lower.contains(&k) || proc_lower.contains(&k)) {
            return true;
        }
    }

    if !cfg.strict_mode {
        return false;
    }

    // In strict whitelist mode, any process outside whitelist triggers escalation
    let in_whitelist = cfg.whitelist_processes.iter().any(|w| {
        let wl = w.trim().to_ascii_lowercase();
        !wl.is_empty() && (proc_lower == wl || proc_lower.contains(&wl))
    });

    !in_whitelist
}

#[cfg(target_os = "windows")]
pub fn query_foreground_window() -> ForegroundWindowInfo {
    use windows::core::PWSTR;
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
    };

    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.0.is_null() {
            return ForegroundWindowInfo {
                process_name: String::new(),
                window_title: String::new(),
                pid: 0,
            };
        }

        let len = GetWindowTextLengthW(hwnd);
        let window_title = if len > 0 {
            let mut buf = vec![0u16; (len as usize) + 1];
            let copied = GetWindowTextW(hwnd, &mut buf);
            String::from_utf16_lossy(&buf[..copied as usize])
        } else {
            String::new()
        };

        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));

        let mut process_name = String::new();
        if pid != 0 {
            if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
                let mut path_buf = vec![0u16; 512];
                let mut size = path_buf.len() as u32;
                let ok = QueryFullProcessImageNameW(
                    handle,
                    PROCESS_NAME_WIN32,
                    PWSTR(path_buf.as_mut_ptr()),
                    &mut size,
                );
                let _ = CloseHandle(handle);

                if ok.is_ok() && size > 0 {
                    let full = String::from_utf16_lossy(&path_buf[..size as usize]);
                    process_name = full
                        .rsplit(['\\', '/'])
                        .next()
                        .unwrap_or(&full)
                        .to_string();
                }
            }
        }

        ForegroundWindowInfo {
            process_name,
            window_title,
            pid,
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn query_foreground_window() -> ForegroundWindowInfo {
    ForegroundWindowInfo {
        process_name: String::new(),
        window_title: String::new(),
        pid: 0,
    }
}
