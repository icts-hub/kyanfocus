use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipboardImageEvent {
    pub width: u32,
    pub height: u32,
    pub data_url: String,
    pub captured_at_ms: u64,
}

static SUPPRESS_UNTIL_MS: AtomicU64 = AtomicU64::new(0);

fn now_epoch_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Suppress clipboard watcher briefly when KyanFocus itself writes to the clipboard
/// (e.g., during 2-step AI clipboard relay) so it never self-triggers.
pub fn suppress_clipboard_watch_for_ms(ms: u64) {
    let until = now_epoch_ms().saturating_add(ms);
    SUPPRESS_UNTIL_MS.store(until, Ordering::Relaxed);
}

pub struct ClipboardWatchState {
    enabled: Arc<AtomicBool>,
    started: AtomicBool,
}

impl Default for ClipboardWatchState {
    fn default() -> Self {
        Self {
            enabled: Arc::new(AtomicBool::new(true)),
            started: AtomicBool::new(false),
        }
    }
}

impl ClipboardWatchState {
    pub fn set_enabled(&self, enabled: bool) -> bool {
        self.enabled.store(enabled, Ordering::Relaxed);
        enabled
    }

    pub fn is_enabled(&self) -> bool {
        self.enabled.load(Ordering::Relaxed)
    }

    pub fn start(&self, app: AppHandle) {
        if self.started.swap(true, Ordering::SeqCst) {
            return;
        }
        let enabled = Arc::clone(&self.enabled);

        #[cfg(target_os = "windows")]
        std::thread::spawn(move || {
            use windows::Win32::System::DataExchange::GetClipboardSequenceNumber;

            let mut last_seq = unsafe { GetClipboardSequenceNumber() };

            loop {
                std::thread::sleep(Duration::from_millis(420));

                let cur_seq = unsafe { GetClipboardSequenceNumber() };
                if cur_seq == last_seq || cur_seq == 0 {
                    continue;
                }
                last_seq = cur_seq;

                if !enabled.load(Ordering::Relaxed) {
                    continue;
                }
                if now_epoch_ms() < SUPPRESS_UNTIL_MS.load(Ordering::Relaxed) {
                    continue;
                }

                // Wait briefly for Snipping Tool / Snipaste to finish flushing CF_DIB
                std::thread::sleep(Duration::from_millis(120));

                if let Ok(Some(img)) = read_clipboard_image_png() {
                    // Ignore tiny icon-sized clips (< 48x48)
                    if img.width >= 48 && img.height >= 48 {
                        if let Some(island) = app.get_webview_window("island") {
                            let _ = island.show();
                        }
                        let _ = app.emit("kyan:clipboard-image", &img);
                    }
                }
            }
        });

        #[cfg(not(target_os = "windows"))]
        {
            let _ = (app, enabled);
        }
    }
}

/// Read CF_DIB / CF_DIBV5 bitmap currently in the Windows Clipboard and encode as a fast PNG data URL.
/// Handles both BI_RGB (0) and BI_BITFIELDS (3, used by Win11 Win+Shift+S Snipping Tool),
/// both 24bpp and 32bpp, and both bottom-up and top-down DIBs.
#[cfg(target_os = "windows")]
pub fn read_clipboard_image_png() -> Result<Option<ClipboardImageEvent>, String> {
    use windows::Win32::Foundation::HGLOBAL;
    use windows::Win32::Graphics::Gdi::BITMAPINFOHEADER;
    use windows::Win32::System::DataExchange::{
        CloseClipboard, GetClipboardData, IsClipboardFormatAvailable, OpenClipboard,
    };
    use windows::Win32::System::Memory::{GlobalLock, GlobalSize, GlobalUnlock};

    const CF_DIB: u32 = 8;
    const CF_DIBV5: u32 = 17;
    const BI_RGB_VAL: u32 = 0;
    const BI_BITFIELDS_VAL: u32 = 3;

    unsafe {
        let fmt = if IsClipboardFormatAvailable(CF_DIB).is_ok() {
            CF_DIB
        } else if IsClipboardFormatAvailable(CF_DIBV5).is_ok() {
            CF_DIBV5
        } else {
            return Ok(None);
        };

        if OpenClipboard(None).is_err() {
            return Ok(None);
        }

        let raw_bytes: Option<Vec<u8>> = match GetClipboardData(fmt) {
            Ok(handle) if !handle.is_invalid() => {
                let hmem = HGLOBAL(handle.0);
                let size = GlobalSize(hmem);
                let ptr = GlobalLock(hmem) as *const u8;
                let copied = if !ptr.is_null() && size >= std::mem::size_of::<BITMAPINFOHEADER>() {
                    Some(std::slice::from_raw_parts(ptr, size).to_vec())
                } else {
                    None
                };
                if !ptr.is_null() {
                    let _ = GlobalUnlock(hmem);
                }
                copied
            }
            _ => None,
        };

        let _ = CloseClipboard();

        let Some(dib) = raw_bytes else {
            return Ok(None);
        };

        let header: BITMAPINFOHEADER =
            std::ptr::read_unaligned(dib.as_ptr() as *const BITMAPINFOHEADER);

        let bi_size = header.biSize as usize;
        if bi_size < 40 || bi_size > dib.len() {
            return Ok(None);
        }

        let width = header.biWidth;
        let height_signed = header.biHeight;
        if width <= 0 || height_signed == 0 || width > 8192 || height_signed.abs() > 8192 {
            return Ok(None);
        }

        let w = width as usize;
        let h = height_signed.unsigned_abs() as usize;
        let top_down = height_signed < 0;
        let bpp = header.biBitCount;
        let comp = header.biCompression;

        if (bpp != 32 && bpp != 24) || (comp != BI_RGB_VAL && comp != BI_BITFIELDS_VAL) {
            return Ok(None);
        }

        let extra_masks = if comp == BI_BITFIELDS_VAL && bi_size == 40 {
            12
        } else {
            0
        };
        let palette_bytes = (header.biClrUsed as usize) * 4;
        let pixel_offset = bi_size.saturating_add(extra_masks).saturating_add(palette_bytes);

        let bytes_per_px = (bpp / 8) as usize;
        let row_stride = ((w * bytes_per_px + 3) / 4) * 4;
        if pixel_offset + row_stride * h > dib.len() {
            return Ok(None);
        }

        // Downscale giant >1400px screenshots to keep IPC & localStorage ultra-snappy
        let max_dim = 1400usize;
        let scale = if w > max_dim || h > max_dim {
            let sx = (w + max_dim - 1) / max_dim;
            let sy = (h + max_dim - 1) / max_dim;
            sx.max(sy).max(1)
        } else {
            1
        };
        let out_w = (w / scale).max(1);
        let out_h = (h / scale).max(1);

        let mut rgba = vec![0u8; out_w * out_h * 4];
        for oy in 0..out_h {
            let src_y = if top_down {
                oy * scale
            } else {
                h - 1 - (oy * scale)
            };
            let row_start = pixel_offset + src_y * row_stride;
            for ox in 0..out_w {
                let sx = ox * scale;
                let si = row_start + sx * bytes_per_px;
                let di = (oy * out_w + ox) * 4;
                rgba[di] = dib[si + 2]; // R
                rgba[di + 1] = dib[si + 1]; // G
                rgba[di + 2] = dib[si]; // B
                rgba[di + 3] = 255; // Opaque alpha for clean display & Ctrl+V
            }
        }

        let mut png_bytes: Vec<u8> = Vec::with_capacity(out_w * out_h);
        {
            let mut encoder = png::Encoder::new(&mut png_bytes, out_w as u32, out_h as u32);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            encoder.set_compression(png::Compression::Fast);
            let mut writer = encoder
                .write_header()
                .map_err(|e| format!("PNG 编码头写入失败: {e}"))?;
            writer
                .write_image_data(&rgba)
                .map_err(|e| format!("PNG 像素写入失败: {e}"))?;
        }

        Ok(Some(ClipboardImageEvent {
            width: out_w as u32,
            height: out_h as u32,
            data_url: format!("data:image/png;base64,{}", BASE64.encode(&png_bytes)),
            captured_at_ms: now_epoch_ms(),
        }))
    }
}

#[cfg(not(target_os = "windows"))]
pub fn read_clipboard_image_png() -> Result<Option<ClipboardImageEvent>, String> {
    Ok(None)
}
