use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceLaunchResult {
    pub opened_count: usize,
    pub failed_targets: Vec<String>,
    pub message: String,
}

/// Open a native Windows 11 Explorer File or Folder dialog and return the exact local path.
/// `mode`: "file" | "folder" | "exe"
pub fn pick_local_resource(mode: &str) -> Result<Option<String>, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let script = match mode {
            "folder" => {
                "Add-Type -AssemblyName System.Windows.Forms; \
                 [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; \
                 $d = New-Object System.Windows.Forms.FolderBrowserDialog; \
                 $d.Description = '选择学习资料文件夹'; \
                 $d.ShowNewFolderButton = $false; \
                 if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.SelectedPath }"
            }
            "exe" => {
                "Add-Type -AssemblyName System.Windows.Forms; \
                 [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; \
                 $d = New-Object System.Windows.Forms.OpenFileDialog; \
                 $d.Title = '选择学习软件 (.exe)'; \
                 $d.Filter = '应用程序 (*.exe)|*.exe|所有文件 (*.*)|*.*'; \
                 if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }"
            }
            _ => {
                "Add-Type -AssemblyName System.Windows.Forms; \
                 [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; \
                 $d = New-Object System.Windows.Forms.OpenFileDialog; \
                 $d.Title = '选择绑定的 PDF / 网课视频 / 笔记 / 快捷方式'; \
                 $d.Filter = '学习资料 (*.pdf;*.mp4;*.mkv;*.pptx;*.docx;*.xlsx;*.md;*.txt;*.lnk;*.exe)|*.pdf;*.mp4;*.mkv;*.pptx;*.docx;*.xlsx;*.md;*.txt;*.lnk;*.exe|所有文件 (*.*)|*.*'; \
                 if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }"
            }
        };

        let output = Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-STA",
                "-WindowStyle",
                "Hidden",
                "-Command",
                script,
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("无法唤起系统文件选择器: {e}"))?;

        let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if selected.is_empty() {
            Ok(None)
        } else {
            Ok(Some(selected))
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = mode;
        Ok(None)
    }
}

/// Launch bound local PDFs, videos, folders, apps, or deep links (`https://`, `obsidian://`, `onenote://`, `vscode://`)
/// directly through Windows ShellExecuteW, optionally minimizing main window while keeping the floating Island active.
pub fn launch_study_workspace(
    app: &AppHandle,
    targets: &[String],
    minimize_main: bool,
) -> WorkspaceLaunchResult {
    let mut opened_count = 0usize;
    let mut failed_targets = Vec::new();

    for raw in targets {
        let target = raw.trim();
        if target.is_empty() {
            continue;
        }
        if open_target_native(target).is_ok() {
            opened_count += 1;
        } else {
            failed_targets.push(target.to_string());
        }
    }

    if opened_count > 0 {
        if minimize_main {
            if let Some(main_win) = app.get_webview_window("main") {
                let _ = main_win.minimize();
            }
        }
        if let Some(island) = app.get_webview_window("island") {
            let _ = island.show();
        }
    }

    let message = if opened_count > 0 && failed_targets.is_empty() {
        format!("已启动 {opened_count} 项学习资料")
    } else if opened_count > 0 {
        format!("已启动 {opened_count} 项，{} 项未找到", failed_targets.len())
    } else {
        "未找到可打开的绑定资料".to_string()
    };

    WorkspaceLaunchResult {
        opened_count,
        failed_targets,
        message,
    }
}

/// Snap the current foreground study window to left/right half of the Windows 11 monitor work area.
pub fn snap_foreground_window(side: &str) -> bool {
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::Graphics::Gdi::{
            GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
        };
        use windows::Win32::UI::WindowsAndMessaging::{
            GetForegroundWindow, SetWindowPos, ShowWindow, SWP_NOZORDER, SWP_SHOWWINDOW,
            SW_MAXIMIZE, SW_RESTORE,
        };

        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.0.is_null() {
                return false;
            }
            if side == "maximize" {
                let _ = ShowWindow(hwnd, SW_MAXIMIZE);
                return true;
            }

            let hmon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
            let mut info = MONITORINFO {
                cbSize: std::mem::size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            if !GetMonitorInfoW(hmon, &mut info).as_bool() {
                return false;
            }

            let work = info.rcWork;
            let full_w = work.right - work.left;
            let full_h = work.bottom - work.top;
            let half_w = full_w / 2;
            let x = if side == "right" {
                work.left + half_w
            } else {
                work.left
            };

            let _ = ShowWindow(hwnd, SW_RESTORE);
            SetWindowPos(
                hwnd,
                HWND::default(),
                x,
                work.top,
                half_w,
                full_h,
                SWP_NOZORDER | SWP_SHOWWINDOW,
            )
            .is_ok()
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = side;
        false
    }
}

fn open_target_native(target: &str) -> Result<(), String> {
    let lower = target.to_ascii_lowercase();
    let is_allowed_uri = lower.starts_with("https://")
        || lower.starts_with("http://")
        || lower.starts_with("obsidian://")
        || lower.starts_with("onenote:")
        || lower.starts_with("vscode://")
        || lower.starts_with("notion://");

    if !is_allowed_uri && !std::path::Path::new(target).exists() {
        return Err(format!("路径不存在: {target}"));
    }

    #[cfg(target_os = "windows")]
    {
        use windows::core::PCWSTR;
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        let op: Vec<u16> = "open\0".encode_utf16().collect();
        let wide_target: Vec<u16> = target.encode_utf16().chain(std::iter::once(0)).collect();
        unsafe {
            let res = ShellExecuteW(
                None,
                PCWSTR(op.as_ptr()),
                PCWSTR(wide_target.as_ptr()),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            );
            if (res.0 as isize) > 32 {
                return Ok(());
            }
        }
        Err(format!("打开失败: {target}"))
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err("仅 Windows 支持本地启动".to_string())
    }
}
