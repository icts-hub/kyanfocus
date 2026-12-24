import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Scissors, X, Upload, ExternalLink } from 'lucide-react';
import { AI_PRESET_SCENARIOS, type AiPresetScenario } from '../lib/aiPrompts';
import { useKyanStore } from '../store/useKyanStore';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

interface SelectionRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Global Alt + A Region Screenshot Overlay & Floating 3-Scenario Capsule (Module F)
 * - Captures primary Windows display natively via Win32 GDI (or demo/pasted screenshot in browser).
 * - User drags a rectangle over the problem -> floating Apple HIG capsule offers 3 preset prompts.
 * - Step 1 writes cropped PNG directly to OS clipboard & opens user's flagship web AI (¥0 cost).
 * - Step 2 hands off to Dynamic Island 2.0 to swap clipboard to preset prompt (Alt+V) & 1-click Mistake flowback.
 */
export function SnipOverlay() {
  const {
    snipOverlayOpen,
    snipSourceImage,
    closeSnipOverlay,
    setSnipSourceImage,
    startAiClipboardRelay,
    webAiUrl
  } = useKyanStore();

  const imgRef = useRef<HTMLImageElement>(null);
  const [dragging, setDragging] = useState(false);
  const [startPt, setStartPt] = useState<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<SelectionRect | null>(null);
  const [busy, setBusy] = useState(false);

  // Reset crop rect whenever overlay opens or source image changes
  useEffect(() => {
    if (snipOverlayOpen) {
      setDragging(false);
      setStartPt(null);
      // Pre-select the top problem box lightly only if user wants quick test? No — let user drag or click "整图发送"!
      setRect(null);
    }
  }, [snipOverlayOpen, snipSourceImage]);

  // Allow Ctrl+V pasting any real screenshot directly while overlay is open + Esc to close
  useEffect(() => {
    if (!snipOverlayOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSnipOverlay();
    };
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              setSnipSourceImage(reader.result);
              setRect(null);
            }
          };
          reader.readAsDataURL(blob);
          break;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [snipOverlayOpen, closeSnipOverlay, setSnipSourceImage]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - bounds.left;
    const y = e.clientY - bounds.top;
    setDragging(true);
    setStartPt({ x, y });
    setRect({ x, y, w: 0, h: 0 });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragging || !startPt) return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const curX = Math.max(0, Math.min(bounds.width, e.clientX - bounds.left));
    const curY = Math.max(0, Math.min(bounds.height, e.clientY - bounds.top));
    setRect({
      x: Math.min(startPt.x, curX),
      y: Math.min(startPt.y, curY),
      w: Math.abs(curX - startPt.x),
      h: Math.abs(curY - startPt.y)
    });
  };

  const handleMouseUp = () => {
    setDragging(false);
    if (rect && (rect.w < 20 || rect.h < 20)) {
      setRect(null);
    }
  };

  const cropSelectionToPng = (): string => {
    const img = imgRef.current;
    if (!img || !snipSourceImage) return snipSourceImage ?? '';

    const canvas = document.createElement('canvas');
    const natW = img.naturalWidth || 1280;
    const natH = img.naturalHeight || 760;

    if (!rect || rect.w < 20 || rect.h < 20) {
      return snipSourceImage;
    }

    const dispRect = img.getBoundingClientRect();
    const scaleX = natW / Math.max(1, dispRect.width);
    const scaleY = natH / Math.max(1, dispRect.height);

    const sx = Math.max(0, Math.round(rect.x * scaleX));
    const sy = Math.max(0, Math.round(rect.y * scaleY));
    const sw = Math.max(16, Math.min(natW - sx, Math.round(rect.w * scaleX)));
    const sh = Math.max(16, Math.min(natH - sy, Math.round(rect.h * scaleY)));

    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return snipSourceImage;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    return canvas.toDataURL('image/png');
  };

  const handlePickScenario = async (scenario: AiPresetScenario) => {
    setBusy(true);
    const croppedDataUrl = cropSelectionToPng();
    await startAiClipboardRelay({ croppedDataUrl, scenario });
    setBusy(false);
  };

  const handleUploadLocal = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSnipSourceImage(reader.result);
        setRect(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const hasCrop = Boolean(rect && rect.w >= 20 && rect.h >= 20);

  return (
    <AnimatePresence>
      {snipOverlayOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black/75 p-6 backdrop-blur-md"
        >
          {/* Top Utility Bar */}
          <div className="mb-3 flex w-full max-w-[1120px] items-center justify-between text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0A84FF]/25 text-[#64B5FF]">
                <Scissors className="h-3.5 w-3.5" />
              </div>
              <span className="text-[14px] font-medium">
                框选题目区域 · 零成本桥接网页旗舰 AI（Alt + A）
              </span>
              <span className="text-[12px] text-[#AEAEB2]">
                拖拽框选局部，或直接按 Ctrl+V 粘贴 / 上传题目照片
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[12px] text-[#F5F5F7] hover:bg-white/15">
                <Upload className="h-3.5 w-3.5" />
                <span>换本地题目图</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadLocal}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={closeSnipOverlay}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Interactive Crosshair Snip Canvas */}
          <div
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className="relative max-h-[68vh] max-w-[1120px] cursor-crosshair select-none overflow-hidden rounded-[16px] shadow-2xl"
            style={{ border: '1px solid rgba(255,255,255,0.16)' }}
          >
            {snipSourceImage && (
              <img
                ref={imgRef}
                src={snipSourceImage}
                alt="待框选题目截图"
                draggable={false}
                className="block max-h-[68vh] w-auto object-contain"
              />
            )}

            {/* Dim veil outside selected rectangle */}
            {hasCrop && rect && (
              <>
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: 'rgba(0, 0, 0, 0.36)',
                    clipPath: `polygon(0% 0%, 0% 100%, ${rect.x}px 100%, ${rect.x}px ${rect.y}px, ${rect.x + rect.w}px ${rect.y}px, ${rect.x + rect.w}px ${rect.y + rect.h}px, ${rect.x}px ${rect.y + rect.h}px, ${rect.x}px 100%, 100% 100%, 100% 0%)`
                  }}
                />
                <div
                  className="pointer-events-none absolute rounded-[6px]"
                  style={{
                    left: rect.x,
                    top: rect.y,
                    width: rect.w,
                    height: rect.h,
                    border: '1.5px solid #0A84FF',
                    boxShadow: '0 0 0 1px rgba(255,255,255,0.65) inset'
                  }}
                >
                  <span className="kf-tabular absolute -top-6 left-0 rounded bg-[#0A84FF] px-1.5 py-0.5 text-[10px] font-medium text-white">
                    {Math.round(rect.w)} × {Math.round(rect.h)}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Floating Apple HIG 3-Scenario Relay Capsule */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={IOS_SPRING}
            className="mt-4 flex flex-col items-center gap-2.5"
          >
            <div
              className="flex flex-wrap items-center justify-center gap-2 rounded-full px-3 py-2"
              style={{
                background: 'rgba(20, 20, 24, 0.92)',
                border: '0.75px solid rgba(255, 255, 255, 0.14)',
                backdropFilter: 'blur(24px) saturate(180%)'
              }}
            >
              {AI_PRESET_SCENARIOS.map((sc, idx) => (
                <motion.button
                  key={sc.id}
                  type="button"
                  disabled={busy}
                  whileTap={TAP_FEEDBACK}
                  transition={IOS_SPRING}
                  onClick={() => void handlePickScenario(sc)}
                  title={sc.description}
                  className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-medium transition-colors"
                  style={
                    idx === 0
                      ? { background: '#0A84FF', color: '#FFFFFF' }
                      : { background: 'rgba(255,255,255,0.10)', color: '#F5F5F7' }
                  }
                >
                  <span>{sc.label}</span>
                  <ExternalLink className="h-3 w-3 opacity-80" />
                </motion.button>
              ))}
            </div>

            <div className="text-[11px] text-[#AEAEB2]">
              {hasCrop ? '已框选局部区域' : '未框选将自动发送整张题目图'} · 点击任意场景即写入高清截图至剪贴板并打开{' '}
              <span className="text-white">{webAiUrl || '网页旗舰 AI'}</span>（¥0 API 费用）
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
