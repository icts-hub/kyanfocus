import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, RefreshCw, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useKyanStore } from '../../store/useKyanStore';
import {
  APP_CURRENT_VERSION,
  downloadAndInstallOtaWithSafeHook
} from '../../lib/otaUpdater';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

/**
 * Apple HIG Windows OTA Update Bottom Sheet (Module G)
 * - Displays version comparison, changelog, mirror prefix status, and live progress bar.
 * - Executes mandatory Rust pre-restart hook (`prepare_safe_ota_restart`) to restore `hosts`
 *   and tear down focus locks BEFORE relaunching into the new version.
 */
export function UpdateSheet() {
  const {
    activeSheet,
    closeSheet,
    otaInfo,
    otaChecking,
    otaMirrorPrefix,
    checkOtaUpdate,
    showToast
  } = useKyanStore();

  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState('');

  useEffect(() => {
    if (activeSheet === 'update' && !otaInfo && !otaChecking) {
      void checkOtaUpdate(true);
    }
  }, [activeSheet, otaInfo, otaChecking, checkOtaUpdate]);

  const handleInstall = async () => {
    setInstalling(true);
    setProgress(5);
    const res = await downloadAndInstallOtaWithSafeHook((pct, text) => {
      setProgress(pct);
      setStageText(text);
    });
    setInstalling(false);
    showToast(res.message);
  };

  return (
    <BottomSheet
      open={activeSheet === 'update'}
      title="软件更新 · GitHub Releases OTA"
      subtitle="严格 ¥0 成本自动分发 · Ed25519 签名校验 · 重启前强制还原系统 hosts"
      onClose={() => !installing && closeSheet()}
    >
      <div className="flex flex-col gap-4">
        {/* Version & Source Summary Card */}
        <div className="kf-surface-card flex items-center justify-between gap-4 p-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold" style={{ color: 'var(--kf-text-primary)' }}>
                KyanFocus Windows
              </span>
              <span
                className="kf-tabular rounded-full px-2 py-0.5 text-[11px]"
                style={{
                  background: 'var(--kf-fill-control)',
                  color: 'var(--kf-text-secondary)'
                }}
              >
                当前 v{otaInfo?.currentVersion ?? APP_CURRENT_VERSION}
              </span>
            </div>
            <div className="text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
              更新通道：{otaInfo?.sourceLabel ?? (otaMirrorPrefix ? `镜像加速 (${otaMirrorPrefix})` : 'GitHub Releases')}
            </div>
          </div>

          <motion.button
            type="button"
            disabled={otaChecking || installing}
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => void checkOtaUpdate(false)}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px]"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${otaChecking ? 'animate-spin' : ''}`} />
            <span>{otaChecking ? '检测中…' : '重新检测'}</span>
          </motion.button>
        </div>

        {/* Changelog / Status Detail */}
        <div className="kf-surface-card flex flex-col gap-2 p-4">
          {otaInfo?.available ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
                  发现新版本 v{otaInfo.latestVersion}
                </span>
                {otaInfo.pubDate && (
                  <span className="kf-tabular text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    {otaInfo.pubDate.slice(0, 10)}
                  </span>
                )}
              </div>
              <pre
                className="whitespace-pre-wrap font-sans text-[12px] leading-relaxed"
                style={{ color: 'var(--kf-text-secondary)' }}
              >
                {otaInfo.notes}
              </pre>
            </>
          ) : (
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{ color: 'var(--kf-accent-blue)' }}
              />
              <div className="flex flex-col gap-1 text-[12px]">
                <span className="font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                  {otaInfo?.error ? '更新源连接受限' : '已是当前最新版本'}
                </span>
                <span style={{ color: 'var(--kf-text-secondary)' }}>
                  {otaInfo?.error ||
                    otaInfo?.notes ||
                    '推送 v*.*.* Git Tag 后，GitHub Actions 将自动编译、签名并发布 latest.json 至 Releases。'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Safe Pre-Restart Hook Guarantee */}
        <div
          className="flex items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 text-[12px]"
          style={{
            background: 'rgba(0, 122, 255, 0.08)',
            color: 'var(--kf-accent-blue)'
          }}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            安全重启保障：更新重启前 Rust 层强制还原系统 hosts 并清理专注锁，绝不残留拦截状态。
          </span>
        </div>

        {/* Live Progress Bar when Installing */}
        {(installing || progress > 0) && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[12px]">
              <span style={{ color: 'var(--kf-text-secondary)' }}>{stageText}</span>
              <span className="kf-tabular font-medium" style={{ color: 'var(--kf-accent-blue)' }}>
                {progress}%
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ background: 'var(--kf-fill-control)' }}
            >
              <motion.div
                className="h-full rounded-full"
                style={{ background: 'var(--kf-accent-blue)' }}
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={IOS_SPRING}
              />
            </div>
          </div>
        )}

        {/* Primary Action Button */}
        <motion.button
          type="button"
          disabled={installing}
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => void handleInstall()}
          className="flex w-full items-center justify-center gap-2 rounded-[12px] py-2.5 text-[14px] font-medium text-white disabled:opacity-60"
          style={{ background: 'var(--kf-accent-blue)' }}
        >
          <Download className="h-4 w-4" />
          <span>
            {installing
              ? '正在安全更新中…'
              : otaInfo?.available
              ? `立即更新至 v${otaInfo.latestVersion} 并安全重启`
              : '演练更新前安全还原钩子（hosts 清理）'}
          </span>
        </motion.button>
      </div>
    </BottomSheet>
  );
}
