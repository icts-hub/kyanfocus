import { useState } from 'react';
import { motion } from 'framer-motion';
import { useKyanStore, type ThemeMode } from '../../store/useKyanStore';
import { testSupabaseConnection } from '../../lib/supabase';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING, TAP_FEEDBACK } from '../../lib/motion';

export function SettingsSheet() {
  const {
    activeSheet,
    closeSheet,
    themeMode,
    setThemeMode,
    supabaseConfig,
    updateSupabaseConfig,
    webAiUrl,
    updateWebAiUrl,
    otaMirrorPrefix,
    updateOtaMirrorPrefix,
    showToast
  } = useKyanStore();

  const [url, setUrl] = useState(supabaseConfig.url);
  const [anonKey, setAnonKey] = useState(supabaseConfig.anonKey);
  const [userId, setUserId] = useState(supabaseConfig.userId ?? '');
  const [aiUrl, setAiUrl] = useState(webAiUrl);
  const [mirror, setMirror] = useState(otaMirrorPrefix);
  const [testing, setTesting] = useState(false);

  const handleSave = async () => {
    updateSupabaseConfig({ url, anonKey, userId });
    updateWebAiUrl(aiUrl);
    updateOtaMirrorPrefix(mirror);
    if (url.trim() && anonKey.trim()) {
      setTesting(true);
      const res = await testSupabaseConnection({ url, anonKey, userId });
      setTesting(false);
      showToast(res.message);
    } else {
      showToast('本地外观与桥接配置已保存（纯离线模式）');
    }
    closeSheet();
  };

  return (
    <BottomSheet
      open={activeSheet === 'settings'}
      title="偏好与零成本同步"
      subtitle="纯本地离线优先 · 可选接入 Supabase 免费层实现双端秒锁"
      onClose={closeSheet}
    >
      <div className="flex flex-col gap-3.5">
        {/* Theme Mode */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
            外观主题（随晨/午/夜自动微调环境色温）
          </span>
          <div
            className="grid grid-cols-3 rounded-[10px] p-0.5"
            style={{ background: 'var(--kf-fill-control)' }}
          >
            {(
              [
                ['light', '浅色'],
                ['dark', '深色 OLED'],
                ['system', '跟随系统']
              ] as Array<[ThemeMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setThemeMode(m)}
                className="rounded-[8px] py-1.5 text-[12px]"
                style={{
                  background: themeMode === m ? 'var(--kf-bg-card)' : 'transparent',
                  color: themeMode === m ? 'var(--kf-text-primary)' : 'var(--kf-text-secondary)',
                  fontWeight: themeMode === m ? 500 : 400
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Supabase Free Tier */}
        <div className="kf-surface-card flex flex-col gap-2 p-3.5">
          <div className="text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
            Supabase 免费层配置（可选）
          </div>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://<project-ref>.supabase.co"
            className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
          <input
            type="password"
            value={anonKey}
            onChange={(e) => setAnonKey(e.target.value)}
            placeholder="Supabase Anon Public Key"
            className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
          <input
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="User UUID（单用户 RLS 绑定，可选）"
            className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
        </div>

        {/* Web AI & OTA Mirror */}
        <div className="kf-surface-card flex flex-col gap-2 p-3.5">
          <div className="text-[12px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
            网页旗舰 AI 目标网址 & OTA 镜像前缀（可选）
          </div>
          <input
            value={aiUrl}
            onChange={(e) => setAiUrl(e.target.value)}
            placeholder="https://gemini.google.com/app 或 chatgpt.com / chat.deepseek.com"
            className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
          <input
            value={mirror}
            onChange={(e) => setMirror(e.target.value)}
            placeholder="更新源镜像前缀（弱网可选，留空直连 GitHub Releases）"
            className="rounded-[9px] px-3 py-2 text-[12px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />
        </div>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          disabled={testing}
          onClick={() => void handleSave()}
          className="w-full rounded-[12px] py-2.5 text-[14px] font-medium text-white disabled:opacity-60"
          style={{ background: 'var(--kf-accent-blue)' }}
        >
          {testing ? '正在校验 Supabase 通道…' : '保存设置'}
        </motion.button>
      </div>
    </BottomSheet>
  );
}
