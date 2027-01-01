use crate::hosts_guard;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

fn default_true() -> bool {
    true
}

fn default_false() -> bool {
    false
}

pub fn default_study_keywords() -> Vec<String> {
    [
        "考研", "网课", "高数", "高等数学", "线代", "线性代数", "概率", "数一", "数二", "数三",
        "数学一", "数学二", "机械原理", "841", "408", "数据结构", "计组", "操作系统", "计算机网络",
        "信号与系统", "电路", "模电", "数电", "英语一", "英语二", "长难句", "真题", "阅读理解",
        "政治", "马原", "毛中特", "史纲", "思修", "肖秀荣", "徐涛", "腿姐", "张宇", "武忠祥",
        "汤家凤", "李永乐", "李林", "唐迟", "田静", "王道", "孙桓", "mooc", "中国大学",
        "学堂在线", "超星", "学习通", "雨课堂", "知到", "智慧树", "慕课", "精品课", "公开课",
        "教程", "课程", "讲义", "强化班", "基础班", "冲刺班", "习题", "刷题", "讲解", "精讲",
        "微积分", "极限", "导数", "积分", "矩阵", "微分方程", "自由度", "瞬心", "齿轮", "凸轮",
        "连杆", "第1讲", "第2讲", "第3讲", "第4讲", "第5讲", "第6讲", "第7讲", "第8讲", "第9讲",
        "lecture", "course", "tutorial", "math", "calculus", "linear algebra", "algorithm",
    ]
    .into_iter()
    .map(String::from)
    .collect()
}

pub fn default_whitelist_processes() -> Vec<String> {
    [
        // Self & browsers
        "kyanfocus-desktop.exe",
        "kyanfocus.exe",
        "msedge.exe",
        "chrome.exe",
        "firefox.exe",
        "brave.exe",
        "arc.exe",
        "360chrome.exe",
        "360se.exe",
        "qqbrowser.exe",
        "quark.exe",
        // Local video players & lecture players
        "potplayermini64.exe",
        "potplayermini.exe",
        "vlc.exe",
        "mpv.exe",
        "video.ui.exe",
        "microsoft.media.player.exe",
        "wmplayer.exe",
        "mpc-hc64.exe",
        "mpc-be64.exe",
        "kmplayer.exe",
        // Cloud drives & online classroom clients
        "baidunetdisk.exe",
        "baidunetdiskhost.exe",
        "alidrive.exe",
        "quarkclouddrive.exe",
        "wemeetapp.exe",
        "dingtalk.exe",
        "classin.exe",
        "cctalk.exe",
        "chaoxing.exe",
        "xiaoetong.exe",
        // Study, PDF, notes, engineering tools
        "code.exe",
        "wps.exe",
        "winword.exe",
        "powerpnt.exe",
        "excel.exe",
        "acrobat.exe",
        "sumatrapdf.exe",
        "foxitpdfreader.exe",
        "cajviewer.exe",
        "obsidian.exe",
        "onenote.exe",
        "notion.exe",
        "typora.exe",
        "xmind.exe",
        "anki.exe",
        "zotero.exe",
        "eudic.exe",
        "youdaodict.exe",
        "matlab.exe",
        "acad.exe",
        "sldworks.exe",
        "snipaste.exe",
        "pixpin.exe",
    ]
    .into_iter()
    .map(String::from)
    .collect()
}

pub fn default_distraction_keywords() -> Vec<String> {
    [
        "bilibili",
        "哔哩哔哩",
        "抖音",
        "douyin",
        "微博",
        "weibo",
        "知乎",
        "zhihu",
        "小红书",
        "youtube",
        "steam",
        "斗鱼",
        "虎牙",
        "英雄联盟",
        "原神",
    ]
    .into_iter()
    .map(String::from)
    .collect()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GuardConfig {
    #[serde(default = "default_true")]
    pub enabled: bool,
    /// Strict whitelist mode (false by default so local lecture players / PDF / browsers aren't falsely locked)
    #[serde(default = "default_false")]
    pub strict_mode: bool,
    /// Lecture-friendly mode (true by default: exempts online courses, study-titled Bilibili/YouTube & players)
    #[serde(default = "default_true")]
    pub lecture_mode: bool,
    #[serde(default = "default_whitelist_processes")]
    pub whitelist_processes: Vec<String>,
    #[serde(default = "default_study_keywords")]
    pub study_keywords: Vec<String>,
    #[serde(default = "default_distraction_keywords")]
    pub distraction_keywords: Vec<String>,
    #[serde(default)]
    pub blocked_domains: Vec<String>,
    #[serde(default = "default_false")]
    pub enable_hosts_guard: bool,
}

impl Default for GuardConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            strict_mode: false,
            lecture_mode: true,
            whitelist_processes: default_whitelist_processes(),
            study_keywords: default_study_keywords(),
            distraction_keywords: default_distraction_keywords(),
            blocked_domains: vec![
                "douyin.com".into(),
                "weibo.com".into(),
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
pub struct RunningWindowApp {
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
    /// Session-scoped 1-click exemptions ("This is an online lecture, allow it!")
    pub session_exempt_processes: Arc<Mutex<HashSet<String>>>,
    pub session_exempt_titles: Arc<Mutex<HashSet<String>>>,
    stop_flag: Arc<Mutex<Option<Arc<AtomicBool>>>>,
}

impl Default for GuardState {
    fn default() -> Self {
        Self {
            snapshot: Arc::new(Mutex::new(GuardSnapshot::default())),
            config: Arc::new(Mutex::new(GuardConfig::default())),
            session_exempt_processes: Arc::new(Mutex::new(HashSet::new())),
            session_exempt_titles: Arc::new(Mutex::new(HashSet::new())),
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

    /// Update live guard config mid-session (e.g., toggling Lecture Mode from Dynamic Island or Settings)
    pub fn update_live_config(&self, app: &AppHandle, config: GuardConfig) -> GuardSnapshot {
        if let Ok(mut cfg) = self.config.lock() {
            *cfg = config;
        }
        let current = self.current_snapshot();
        if current.stage == "warning_15s" || current.stage == "locked_30s" {
            let fg = ForegroundWindowInfo {
                process_name: current.offender_process.clone(),
                window_title: current.offender_title.clone(),
                pid: 0,
            };
            let cfg_clone = self.config.lock().map(|c| c.clone()).unwrap_or_default();
            let exempt_p = self.session_exempt_processes.lock().map(|s| s.clone()).unwrap_or_default();
            let exempt_t = self.session_exempt_titles.lock().map(|s| s.clone()).unwrap_or_default();
            if !is_window_distraction_with_exemptions(&fg, &cfg_clone, &exempt_p, &exempt_t) {
                return self.resume_from_lock(app);
            }
        }
        current
    }

    /// 1-click "这是网课 / 放行当前窗口": exempts the offending window/app for this session and releases lock immediately!
    pub fn allow_offender_as_study(
        &self,
        app: &AppHandle,
        process_name: Option<String>,
        window_title: Option<String>,
    ) -> GuardSnapshot {
        let cur = self.current_snapshot();
        let proc = process_name
            .unwrap_or_else(|| cur.offender_process.clone())
            .trim()
            .to_ascii_lowercase();
        let title = window_title
            .unwrap_or_else(|| cur.offender_title.clone())
            .trim()
            .to_lowercase();

        let is_browser = matches!(
            proc.as_str(),
            "msedge.exe"
                | "chrome.exe"
                | "firefox.exe"
                | "brave.exe"
                | "arc.exe"
                | "360chrome.exe"
                | "360se.exe"
                | "qqbrowser.exe"
                | "quark.exe"
        );

        if !title.is_empty() {
            if let Ok(mut titles) = self.session_exempt_titles.lock() {
                titles.insert(title.clone());
                // Also allow matching on core prefix before " - " (so switching P1 -> P2 of the same lecture stays safe!)
                if let Some(prefix) = title.split(" - ").next() {
                    let clean = prefix.trim();
                    if clean.chars().count() >= 4 {
                        titles.insert(clean.to_string());
                    }
                }
            }
        }
        if !proc.is_empty() && !is_browser {
            if let Ok(mut procs) = self.session_exempt_processes.lock() {
                procs.insert(proc);
            }
        }

        self.resume_from_lock(app)
    }

    pub fn start(&self, app: AppHandle, config: GuardConfig) -> GuardSnapshot {
        self.stop_worker_only();

        if let Ok(mut cfg) = self.config.lock() {
            *cfg = config.clone();
        }
        if let Ok(mut p) = self.session_exempt_processes.lock() {
            p.clear();
        }
        if let Ok(mut t) = self.session_exempt_titles.lock() {
            t.clear();
        }

        let hosts_res = if config.enabled && config.enable_hosts_guard {
            hosts_guard::apply_hosts_block(&config.blocked_domains)
        } else {
            hosts_guard::HostsGuardResult {
                active: false,
                applied_domains: vec![],
                needs_admin_elevation: false,
                message: if config.lecture_mode {
                    "网课友好模式已开启（自动放行网课与学习窗口）".to_string()
                } else {
                    "仅启用 Win32 窗口监控（hosts 屏蔽未勾选）".to_string()
                },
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
        let exempt_p_ref = self.session_exempt_processes.clone();
        let exempt_t_ref = self.session_exempt_titles.clone();

        thread::spawn(move || {
            while !stop.load(Ordering::Relaxed) {
                thread::sleep(Duration::from_secs(1));
                if stop.load(Ordering::Relaxed) {
                    break;
                }

                let current_cfg = cfg_ref.lock().map(|c| c.clone()).unwrap_or_default();
                let exempt_p = exempt_p_ref.lock().map(|s| s.clone()).unwrap_or_default();
                let exempt_t = exempt_t_ref.lock().map(|s| s.clone()).unwrap_or_default();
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
                        if is_window_distraction_with_exemptions(&fg, &current_cfg, &exempt_p, &exempt_t) {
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

/// Evaluate whether the foreground window breaks focus rules, with smart lecture/study exemption.
pub fn is_window_distraction(info: &ForegroundWindowInfo, cfg: &GuardConfig) -> bool {
    is_window_distraction_with_exemptions(info, cfg, &HashSet::new(), &HashSet::new())
}

pub fn is_window_distraction_with_exemptions(
    info: &ForegroundWindowInfo,
    cfg: &GuardConfig,
    exempt_processes: &HashSet<String>,
    exempt_titles: &HashSet<String>,
) -> bool {
    if !cfg.enabled {
        return false;
    }

    let proc_lower = info.process_name.to_ascii_lowercase();
    let title_lower = info.window_title.to_lowercase();

    if proc_lower.is_empty() {
        return false;
    }

    // 1. Never lock against KyanFocus itself or essential OS shell chrome
    let always_safe = [
        "kyanfocus",
        "explorer.exe",
        "shellexperiencehost.exe",
        "searchhost.exe",
        "startmenuexperiencehost.exe",
        "lockapp.exe",
        "applicationframehost.exe",
        "dwm.exe",
        "taskmgr.exe",
    ];
    if always_safe.iter().any(|s| proc_lower.contains(s)) {
        return false;
    }

    // 2. Respect user's 1-click "这是网课，放行" session exemptions
    if exempt_processes.contains(&proc_lower) {
        return false;
    }
    if !title_lower.is_empty()
        && exempt_titles
            .iter()
            .any(|t| !t.is_empty() && (title_lower == *t || title_lower.contains(t)))
    {
        return false;
    }

    // 3. Smart Study / Online Lecture Title Exemption:
    // Watching math / 841 / 408 / English / MOOC courses EVEN on Bilibili or YouTube is ALWAYS safe!
    let effective_study_kws = if cfg.study_keywords.is_empty() {
        default_study_keywords()
    } else {
        cfg.study_keywords.clone()
    };
    if !title_lower.is_empty() {
        for kw in &effective_study_kws {
            let k = kw.trim().to_lowercase();
            if !k.is_empty() && title_lower.contains(&k) {
                return false;
            }
        }
    }

    // 4. Lecture-friendly mode: when active, video platforms (Bilibili/YouTube) & unknown lecture apps
    // are NOT blocked; only explicit pure-entertainment / games trigger warnings.
    let lecture_relaxed_keywords = ["bilibili", "哔哩哔哩", "youtube", "知乎", "zhihu"];

    for kw in &cfg.distraction_keywords {
        let k = kw.trim().to_lowercase();
        if k.is_empty() {
            continue;
        }
        if cfg.lecture_mode && lecture_relaxed_keywords.iter().any(|rk| *rk == k) {
            continue;
        }
        if title_lower.contains(&k) || proc_lower.contains(&k) {
            return true;
        }
    }

    // 5. Only enforce strict process whitelist when user explicitly enables Strict Mode (and not in Lecture Mode)
    if !cfg.strict_mode || cfg.lecture_mode {
        return false;
    }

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

/// Enumerate all visible top-level desktop windows so the user can visually pick
/// whitelist apps by real window title instead of memorizing `.exe` filenames.
#[cfg(target_os = "windows")]
pub fn list_running_window_apps() -> Vec<RunningWindowApp> {
    use std::collections::HashMap;
    use windows::core::PWSTR;
    use windows::Win32::Foundation::{BOOL, CloseHandle, HWND, LPARAM};
    use windows::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
        IsWindowVisible,
    };

    unsafe extern "system" fn enum_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        if !IsWindowVisible(hwnd).as_bool() {
            return BOOL(1);
        }
        let len = GetWindowTextLengthW(hwnd);
        if len <= 0 {
            return BOOL(1);
        }
        let mut buf = vec![0u16; (len as usize) + 1];
        let copied = GetWindowTextW(hwnd, &mut buf);
        let title = String::from_utf16_lossy(&buf[..copied as usize]).trim().to_string();
        if title.is_empty() {
            return BOOL(1);
        }

        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == 0 {
            return BOOL(1);
        }

        let mut process_name = String::new();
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

        if process_name.is_empty() {
            return BOOL(1);
        }

        let lower = process_name.to_ascii_lowercase();
        let ignored = [
            "kyanfocus",
            "explorer.exe",
            "textinputhost.exe",
            "applicationframehost.exe",
            "shellexperiencehost.exe",
            "searchhost.exe",
            "startmenuexperiencehost.exe",
            "systemsettings.exe",
        ];
        if ignored.iter().any(|s| lower.contains(s)) {
            return BOOL(1);
        }

        let map = &mut *(lparam.0 as *mut HashMap<String, RunningWindowApp>);
        let replace = match map.get(&lower) {
            None => true,
            Some(prev) => title.chars().count() > prev.window_title.chars().count(),
        };
        if replace {
            map.insert(
                lower,
                RunningWindowApp {
                    process_name,
                    window_title: title,
                    pid,
                },
            );
        }
        BOOL(1)
    }

    let mut collected: HashMap<String, RunningWindowApp> = HashMap::new();
    unsafe {
        let ptr = &mut collected as *mut HashMap<String, RunningWindowApp> as isize;
        let _ = EnumWindows(Some(enum_cb), LPARAM(ptr));
    }

    let mut list: Vec<RunningWindowApp> = collected.into_values().collect();
    list.sort_by(|a, b| a.process_name.to_ascii_lowercase().cmp(&b.process_name.to_ascii_lowercase()));
    list
}

#[cfg(not(target_os = "windows"))]
pub fn list_running_window_apps() -> Vec<RunningWindowApp> {
    Vec::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bilibili_kaoyan_lecture_is_never_blocked_even_in_strict_mode() {
        let mut cfg = GuardConfig::default();
        cfg.strict_mode = true;
        cfg.lecture_mode = false;
        let win = ForegroundWindowInfo {
            process_name: "msedge.exe".into(),
            window_title: "【2028考研】张宇高数基础30讲 第1讲 极限与连续 - 哔哩哔哩".into(),
            pid: 100,
        };
        assert!(!is_window_distraction(&win, &cfg));
    }

    #[test]
    fn local_potplayer_and_lecture_mode_are_never_blocked() {
        let cfg = GuardConfig::default();
        let pot = ForegroundWindowInfo {
            process_name: "PotPlayerMini64.exe".into(),
            window_title: "01_第一讲_函数极限.mp4 - PotPlayer".into(),
            pid: 101,
        };
        assert!(!is_window_distraction(&pot, &cfg));

        let game = ForegroundWindowInfo {
            process_name: "steam.exe".into(),
            window_title: "Steam".into(),
            pid: 102,
        };
        assert!(is_window_distraction(&game, &cfg));
    }
}
