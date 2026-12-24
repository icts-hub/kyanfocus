import { motion } from 'framer-motion';
import { Sun, Calendar, Layers, TrendingUp, Settings, FolderInput } from 'lucide-react';
import { useKyanStore, type NavTab } from '../store/useKyanStore';
import { controlWindow } from '../lib/tauriBridge';
import { APP_CURRENT_VERSION } from '../lib/otaUpdater';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

interface SidebarProps {
  daysUntilExam: number;
  phaseName: string;
  dayIndex: number;
  pendingCoreCount: number;
  dueMistakeCount: number;
  upcomingMilestones: Array<{ id: string; title: string; daysRemaining: number }>;
}

export function Sidebar({
  daysUntilExam,
  phaseName,
  dayIndex,
  pendingCoreCount,
  dueMistakeCount,
  upcomingMilestones
}: SidebarProps) {
  const { activeTab, setActiveTab, openSheet, syncStatus, otaInfo, activeSyllabus } = useKyanStore();
  const planDays = activeSyllabus?.profile?.totalStudyDays ?? 361;
  const targetShort = activeSyllabus?.profile?.targetUniversity || '目标院校';
  const examDateFormatted = (activeSyllabus?.profile?.examDate || '2027-12-20').replace(/-/g, '.');

  const navItems: Array<{
    id: NavTab;
    label: string;
    Icon: typeof Sun;
    badge?: number;
  }> = [
    { id: 'today', label: '今日', Icon: Sun, badge: pendingCoreCount || undefined },
    { id: 'planner', label: `${planDays} 天规划`, Icon: Calendar },
    { id: 'mistakes', label: '错题队列', Icon: Layers, badge: dueMistakeCount || undefined },
    { id: 'review', label: '复盘与精力', Icon: TrendingUp }
  ];

  return (
    <aside className="kf-sidebar flex h-full w-[232px] shrink-0 flex-col justify-between px-4 py-5">
      <div className="flex flex-col gap-6">
        {/* Subtle monochrome window controls (Apple macOS restraint) + drag handle */}
        <div
          data-tauri-drag-region
          className="flex items-center justify-between px-1"
        >
          <div className="no-drag group flex items-center gap-2">
            <button
              type="button"
              onClick={() => void controlWindow('close')}
              title="隐藏至托盘"
              className="h-3 w-3 rounded-full bg-[#C7C7CC] transition-colors group-hover:bg-[#FF5F57] dark:bg-[#3A3A3C]"
            />
            <button
              type="button"
              onClick={() => void controlWindow('minimize')}
              title="最小化"
              className="h-3 w-3 rounded-full bg-[#C7C7CC] transition-colors group-hover:bg-[#FEBC2E] dark:bg-[#3A3A3C]"
            />
            <button
              type="button"
              onClick={() => void controlWindow('toggleMaximize')}
              title="最大化 / 还原"
              className="h-3 w-3 rounded-full bg-[#C7C7CC] transition-colors group-hover:bg-[#28C840] dark:bg-[#3A3A3C]"
            />
          </div>
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => openSheet('settings')}
            title="外观、Supabase 同步与设置"
            className="no-drag flex h-7 w-7 items-center justify-center rounded-full text-[var(--kf-text-tertiary)] hover:bg-black/5 hover:text-[var(--kf-text-primary)] dark:hover:bg-white/10"
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={1.6} />
          </motion.button>
        </div>

        {/* Minimal Navigation List */}
        <nav className="flex flex-col gap-1" aria-label="主导航">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <motion.button
                key={id}
                type="button"
                whileTap={TAP_FEEDBACK}
                transition={IOS_SPRING}
                onClick={() => setActiveTab(id)}
                className="relative flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-[14px] transition-colors"
                style={{
                  background: active
                    ? 'var(--kf-fill-control)'
                    : 'transparent',
                  color: active
                    ? 'var(--kf-text-primary)'
                    : 'var(--kf-text-secondary)',
                  fontWeight: active ? 500 : 400
                }}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.6}
                  style={{
                    color: active ? 'var(--kf-accent-blue)' : 'var(--kf-text-tertiary)'
                  }}
                />
                <span className="flex-1 truncate">{label}</span>
                {badge !== undefined && (
                  <span
                    className="kf-tabular text-[12px]"
                    style={{ color: 'var(--kf-text-tertiary)' }}
                  >
                    {badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* Quiet Administrative Milestones */}
        <div className="flex flex-col gap-2.5 px-2.5">
          <div className="flex items-center justify-between gap-2">
            <div
              className="truncate text-[11px] font-medium tracking-wide"
              style={{ color: 'var(--kf-text-tertiary)' }}
            >
              {targetShort} · 节点
            </div>
            <button
              type="button"
              onClick={() => openSheet('planImport')}
              title="切换专业模板、导入自定义计划或双端同步"
              className="flex shrink-0 items-center gap-1 text-[11px] hover:underline"
              style={{ color: 'var(--kf-accent-blue)' }}
            >
              <FolderInput className="h-3 w-3" />
              <span>导入计划</span>
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {upcomingMilestones.slice(0, 3).map((m) => (
              <div key={m.id} className="flex items-center justify-between text-[12px]">
                <span
                  className="truncate pr-2"
                  style={{ color: 'var(--kf-text-secondary)' }}
                >
                  {m.title.replace(/2028\s*/, '').replace(/（.*）/, '').replace(/开启$/, '')}
                </span>
                <span
                  className="kf-tabular shrink-0"
                  style={{ color: 'var(--kf-text-tertiary)' }}
                >
                  {m.daysRemaining}d
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Quiet Editorial Countdown Card (SF Pro Light 361 天) */}
      <div className="flex flex-col gap-2.5">
        <div
          className="rounded-[14px] px-4 py-3.5"
          style={{
            background: 'var(--kf-bg-card)',
            border: '0.5px solid var(--kf-separator)'
          }}
        >
          <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
            {examDateFormatted} 初试倒计时
          </div>
          <div className="mt-0.5 flex items-baseline gap-1">
            <span
              className="kf-tabular font-light tracking-[-0.04em]"
              style={{ fontSize: 36, lineHeight: '42px', color: 'var(--kf-text-primary)' }}
            >
              {daysUntilExam}
            </span>
            <span className="text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
              天
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
            <span>
              {phaseName} · Day {dayIndex}
            </span>
            <button
              type="button"
              onClick={() => openSheet('update')}
              title={otaInfo?.available ? `发现新版本 v${otaInfo.latestVersion}` : '检查 GitHub Releases OTA 更新'}
              className="kf-tabular flex items-center gap-1 hover:text-[var(--kf-accent-blue)]"
            >
              {otaInfo?.available && (
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--kf-accent-blue)' }} />
              )}
              <span>{syncStatus === 'synced' ? '云端' : `v${APP_CURRENT_VERSION}`}</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
