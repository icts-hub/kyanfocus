import { motion, AnimatePresence } from 'framer-motion';
import { Check, Play, Search, Plus, Moon, Sun, ChevronLeft, ChevronRight, CalendarClock, Scissors, Brain, Paperclip, Timer, FileCheck2 } from 'lucide-react';
import { addDays, diffDays, type DailyPlan, type LecturePracticeRatioResult, type ScheduledTask, type ShelvedGapInfo } from '@scheduler';
import { useKyanStore, getRealTodayIso, type TodaySubTab } from '../store/useKyanStore';
import { ThreeRings } from './ThreeRings';
import { TimelineView } from './TimelineView';
import { HeatmapView } from './HeatmapView';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

interface TodayDashboardProps {
  dayPlan: DailyPlan;
  dayStatus: {
    isShelved?: boolean;
    rings: { outerMath1: number; middleMech841: number; innerEnglish1: number };
    mathMet: boolean;
    englishVocabMet: boolean;
    dueMistakesCleared: boolean;
    passingLineMet: boolean;
    threeRingsClosed: boolean;
  };
  lagAlerts: Array<{ subject: string; lagDays: number; message: string }>;
  shelvedGap: ShelvedGapInfo;
  mathGuard: { ratio: number; triggered: boolean; message: string | null };
  lecturePractice: LecturePracticeRatioResult;
  diurnalLabel: string;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function formatChineseDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${m} 月 ${d} 日 ${WEEKDAYS[dt.getUTCDay()]}`;
}

export function TodayDashboard({
  dayPlan,
  dayStatus,
  lagAlerts,
  shelvedGap,
  mathGuard,
  lecturePractice,
  diurnalLabel
}: TodayDashboardProps) {
  const {
    todaySubTab,
    setTodaySubTab,
    themeMode,
    setThemeMode,
    selectedDate,
    setSelectedDate,
    jumpToToday,
    autoPlanNotice,
    setSpotlightOpen,
    openSheet,
    toggleTaskComplete,
    toggleOverloadMode,
    startFocus,
    reviewMistakeCard,
    archiveGapAndReflowToday,
    resumeEarlyFromDate,
    getFullSchedule,
    getSubjectNames,
    openSnipCapture,
    activeFocus,
    openBindingSheet,
    getResourcesForTask,
    launchTaskWorkspaceAndFocus,
    triggerActiveDrill
  } = useKyanStore();

  const subjectNames = getSubjectNames();

  const isViewingRealToday = selectedDate === getRealTodayIso();
  const isShelvedDay = Boolean(dayPlan.isShelved || dayPlan.overloadMode === 'shelved');
  const resumeDayPlan = isShelvedDay && dayPlan.shelvedResumeDate
    ? getFullSchedule().days.find((d) => d.date === dayPlan.shelvedResumeDate) ?? null
    : null;

  const coreTasks = dayPlan.tasks.filter((t) => t.tier === 'core');
  const dueMistakes = dayPlan.tasks.filter((t) => t.tier === 'ebbinghaus');
  const flexTasks = dayPlan.tasks.filter((t) => t.tier === 'flexible' && t.status !== 'skipped');

  const passingCount =
    Number(dayStatus.mathMet) +
    Number(dayStatus.englishVocabMet) +
    Number(dayStatus.dueMistakesCleared);

  const isDeLoaded = !isShelvedDay && dayPlan.overloadMode !== 'normal';
  const showGuardrail = !isShelvedDay && !shelvedGap.hasGap && (lagAlerts.length > 0 || mathGuard.triggered);
  const firstPendingCore = coreTasks.find((t) => t.status !== 'completed');

  const handleStartTask = (task: ScheduledTask) => {
    void launchTaskWorkspaceAndFocus(task);
  };

  return (
    <div className="kf-scroll flex h-full flex-1 flex-col px-11 pb-10 pt-14">
      {/* 1. Serene Header Bar (1:1 Figma 18:198 / 18:366) */}
      <header
        data-tauri-drag-region
        className="flex items-center justify-between gap-4 pb-6"
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h1
              className="font-bold tracking-[-0.025em]"
              style={{ fontSize: 30, lineHeight: '36px', color: 'var(--kf-text-primary)' }}
            >
              今日
            </h1>
            <div className="no-drag flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setSelectedDate(addDays(selectedDate, -1))}
                aria-label="前一天"
                className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--kf-text-tertiary)] hover:bg-black/5 hover:text-[var(--kf-text-primary)] dark:hover:bg-white/10"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(addDays(selectedDate, 1))}
                aria-label="后一天"
                className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--kf-text-tertiary)] hover:bg-black/5 hover:text-[var(--kf-text-primary)] dark:hover:bg-white/10"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <p className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
            <span>{formatChineseDate(dayPlan.date)}</span>
            {!isViewingRealToday && (
              <button
                type="button"
                onClick={jumpToToday}
                className="no-drag text-[12px] font-medium hover:underline"
                style={{ color: 'var(--kf-accent-blue)' }}
              >
                回到今日
              </button>
            )}
          </p>
        </div>

        <div className="no-drag flex items-center gap-3">
          {/* Apple iOS 26 Segmented Control */}
          <div
            className="relative grid grid-cols-3 rounded-full p-[3px]"
            style={{
              width: 216,
              height: 32,
              background: 'var(--kf-fill-control)'
            }}
          >
            {(
              [
                ['tasks', '任务'],
                ['timeline', '时间轴'],
                ['heatmap', '热力图']
              ] as Array<[TodaySubTab, string]>
            ).map(([key, label]) => {
              const active = todaySubTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTodaySubTab(key)}
                  className="relative z-10 flex items-center justify-center text-[12px] transition-colors"
                  style={{
                    color: active ? 'var(--kf-text-primary)' : 'var(--kf-text-secondary)',
                    fontWeight: active ? 500 : 400
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="today-segment-pill"
                      transition={IOS_SPRING}
                      className="absolute inset-0 -z-10 rounded-full"
                      style={{
                        background: 'var(--kf-bg-elevated)',
                        boxShadow: 'var(--kf-shadow-segmented)'
                      }}
                    />
                  )}
                  {label}
                </button>
              );
            })}
          </div>

          {/* Subtle monochrome shelve/reflow pill */}
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => openSheet('shelve')}
            title="暂时没空？先搁置几天，回来按新日期自动重排"
            className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px]"
            style={{
              background: isShelvedDay ? 'rgba(0, 122, 255, 0.11)' : 'var(--kf-fill-control)',
              color: isShelvedDay ? 'var(--kf-accent-blue)' : 'var(--kf-text-secondary)',
              fontWeight: isShelvedDay ? 500 : 400
            }}
          >
            <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>{isShelvedDay ? '休战重排' : '搁置重排'}</span>
          </motion.button>

          {/* Subtle monochrome circular action buttons */}
          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => setSpotlightOpen(true)}
            title="Spotlight 本地命令条 (Alt + Space)"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => void openSnipCapture()}
            title="框选截屏答疑 · 零成本桥接网页 AI (Alt + A)"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            <Scissors className="h-3.5 w-3.5" strokeWidth={1.7} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => triggerActiveDrill(undefined, true)}
            title="主动抽背 (Alt + R)"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            <Brain className="h-3.5 w-3.5" strokeWidth={1.7} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => openSheet('stuck')}
            title="15m 单题防死磕 · 6m 盲做"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            <Timer className="h-3.5 w-3.5" strokeWidth={1.7} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => openSheet('pacer')}
            title="180m 考场配速模考"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.7} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => openSheet('mistake')}
            title="速记错题卡"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
          </motion.button>

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
            title="切换浅色 / 深色模式"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{
              background: 'var(--kf-fill-control)',
              color: 'var(--kf-text-secondary)'
            }}
          >
            {themeMode === 'dark' ? (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.7} />
            ) : (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.7} />
            )}
          </motion.button>
        </div>
      </header>

      {/* Zero-Guilt Multi-Day Shelved Gap Banner (Replaces Harsh Backlog Spam) */}
      <AnimatePresence>
        {!isShelvedDay && shelvedGap.hasGap && shelvedGap.gapStartDate && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={IOS_SPRING}
            className="mb-4 flex items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-[12px]"
            style={{
              background: 'rgba(0, 122, 255, 0.09)',
              color: 'var(--kf-accent-blue)'
            }}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-medium">
                已搁置 {shelvedGap.idleDays} 天（{shelvedGap.gapStartDate} ~ {shelvedGap.gapEndDate}）
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                transition={IOS_SPRING}
                onClick={() => archiveGapAndReflowToday(shelvedGap.gapStartDate!, dayPlan.date)}
                className="rounded-full px-3.5 py-1.5 text-[12px] font-medium text-white"
                style={{ background: 'var(--kf-accent-blue)' }}
              >
                从今日重排
              </motion.button>
              <button
                type="button"
                onClick={() => openSheet('shelve')}
                className="rounded-full px-2.5 py-1.5 text-[12px] hover:underline"
              >
                继续搁置
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Automatic Administrative Milestone / Auto-Heal Whisper Bar */}
      {(dayPlan.todayMilestone || autoPlanNotice) && !shelvedGap.hasGap && (
        <div
          className="mb-4 flex items-center justify-between gap-3 rounded-[12px] px-4 py-2 text-[12px]"
          style={{
            background: 'rgba(0, 122, 255, 0.08)',
            color: 'var(--kf-accent-blue)'
          }}
        >
          <span className="truncate">
            {dayPlan.todayMilestone ? dayPlan.todayMilestone.title : autoPlanNotice}
          </span>
        </div>
      )}

      {/* Isolated Single-Line Guardrail (only renders when lag >3d or Math <40% triggers) */}
      <AnimatePresence>
        {showGuardrail && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={IOS_SPRING}
            className="mb-5 flex items-center justify-between gap-3 rounded-[12px] px-4 py-2.5 text-[12px]"
            style={{
              background: 'rgba(255, 59, 48, 0.09)',
              color: 'var(--kf-accent-red)'
            }}
          >
            <div className="flex items-center gap-2.5 truncate">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: 'var(--kf-accent-red)' }}
              />
              <span className="truncate">
                {lagAlerts[0]?.message || mathGuard.message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => openSheet('rollover')}
              className="shrink-0 font-medium hover:underline"
            >
              分摊重排 →
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. View Switcher: Tasks / 24h Timeline / Annual Heatmap */}
      {todaySubTab === 'timeline' ? (
        <TimelineView selectedDate={dayPlan.date} />
      ) : todaySubTab === 'heatmap' ? (
        <HeatmapView />
      ) : isShelvedDay ? (
        <div className="flex flex-col gap-5">
          {/* Serene Zero-Guilt Shelved Pause Card */}
          <section className="kf-surface-card flex flex-col gap-5 rounded-[20px] px-8 py-7">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      background: 'rgba(0, 122, 255, 0.11)',
                      color: 'var(--kf-accent-blue)'
                    }}
                  >
                    已搁置休战
                  </span>
                  {dayPlan.shelvedReason && (
                    <span className="text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                      {dayPlan.shelvedReason}
                    </span>
                  )}
                </div>
                <h2
                  className="text-[22px] font-semibold tracking-[-0.02em]"
                  style={{ color: 'var(--kf-text-primary)' }}
                >
                  已搁置至 {dayPlan.shelvedResumeDate}
                </h2>
                <p className="text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
                  剩余{' '}
                  <span className="kf-tabular font-medium">
                    {dayPlan.shelvedResumeDate ? Math.max(1, diffDays(dayPlan.date, dayPlan.shelvedResumeDate)) : 1}
                  </span>{' '}
                  天恢复
                </p>
              </div>
            </div>

            <div className="kf-hairline w-full" />

            {/* Resume Day Preview */}
            {resumeDayPlan && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium" style={{ color: 'var(--kf-text-secondary)' }}>
                    {resumeDayPlan.date} 恢复当日预览（{resumeDayPlan.phaseName} · 已重排）
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(resumeDayPlan.date)}
                    className="font-medium hover:underline"
                    style={{ color: 'var(--kf-accent-blue)' }}
                  >
                    查看重启日全貌 →
                  </button>
                </div>
                <div className="flex flex-col gap-1.5">
                  {resumeDayPlan.tasks
                    .filter((t) => t.tier === 'core')
                    .map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-[10px] px-3.5 py-2 text-[13px]"
                        style={{ background: 'var(--kf-fill-control)' }}
                      >
                        <span className="truncate" style={{ color: 'var(--kf-text-primary)' }}>
                          {t.title}
                        </span>
                        <span className="kf-tabular ml-3 shrink-0 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                          {t.estimatedMinutes}m
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                transition={IOS_SPRING}
                onClick={() => resumeEarlyFromDate(dayPlan.date)}
                className="rounded-full px-5 py-2 text-[13px] font-medium text-white"
                style={{ background: 'var(--kf-accent-blue)' }}
              >
                提前到今天恢复并重排
              </motion.button>
              <motion.button
                type="button"
                whileTap={TAP_FEEDBACK}
                transition={IOS_SPRING}
                onClick={() => openSheet('shelve')}
                className="rounded-full px-4 py-2 text-[13px]"
                style={{
                  background: 'var(--kf-fill-control)',
                  color: 'var(--kf-text-secondary)'
                }}
              >
                调整搁置 / 重启日期
              </motion.button>
            </div>
          </section>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Hero Card: Unified Tonal Cool-Blue Three-Ring Dial + Editorial Metrics */}
          <section className="kf-surface-card flex items-center gap-9 rounded-[20px] px-7 py-5">
            <ThreeRings
              outerMath1={dayStatus.rings.outerMath1}
              middleMech841={dayStatus.rings.middleMech841}
              innerEnglish1={dayStatus.rings.innerEnglish1}
              size={144}
            />

            <div className="flex flex-1 flex-col gap-4">
              <div className="grid grid-cols-3 gap-6">
                {[
                  {
                    label: subjectNames.math1,
                    actual: dayPlan.actualMinutes.math1,
                    target: dayPlan.targetMinutes.math1,
                    dot: 'var(--kf-ring-outer)'
                  },
                  {
                    label: subjectNames.mech841,
                    actual: dayPlan.actualMinutes.mech841,
                    target: dayPlan.targetMinutes.mech841,
                    dot: 'var(--kf-ring-middle)'
                  },
                  {
                    label: subjectNames.english1,
                    actual: dayPlan.actualMinutes.english1,
                    target: dayPlan.targetMinutes.english1,
                    dot: 'var(--kf-ring-inner)'
                  }
                ].map((m) => (
                  <div key={m.label} className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: m.dot }}
                      />
                      <span>{m.label}</span>
                    </div>
                    <div className="kf-tabular flex items-baseline gap-1">
                      <span
                        className="font-light tracking-[-0.03em]"
                        style={{ fontSize: 26, lineHeight: '30px', color: 'var(--kf-text-primary)' }}
                      >
                        {m.actual}
                      </span>
                      <span className="text-[13px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                        / {m.target}m
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="kf-hairline w-full" />

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  <span className="kf-tabular">
                    {dayStatus.passingLineMet ? '已达标' : `达标 ${passingCount}/3`}
                  </span>
                  <span>·</span>
                  <span className="kf-tabular">
                    数学 {Math.round((mathGuard.ratio || 0.45) * 100)}%
                  </span>
                  {lecturePractice.totalMinutes > 0 && (
                    <>
                      <span>·</span>
                      <span
                        className="kf-tabular"
                        style={{
                          color: lecturePractice.triggered
                            ? 'var(--kf-accent-red)'
                            : 'var(--kf-text-tertiary)',
                          fontWeight: lecturePractice.triggered ? 500 : 400
                        }}
                      >
                        课:题 1:{lecturePractice.practiceToLectureRatio}
                      </span>
                    </>
                  )}
                  <span className="hidden">{diurnalLabel}</span>
                </div>

                {/* iOS 26 Toggle Switch for Exam-Week / Full-Lab De-load */}
                <div className="flex items-center gap-2.5">
                  <span className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
                    期末周降载
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDeLoaded}
                    onClick={() => toggleOverloadMode(dayPlan.date)}
                    className="relative h-[26px] w-[46px] rounded-full transition-colors"
                    style={{
                      background: isDeLoaded
                        ? 'var(--kf-accent-blue)'
                        : 'var(--kf-fill-control)'
                    }}
                  >
                    <motion.span
                      layout
                      transition={IOS_SPRING}
                      className="block h-[22px] w-[22px] rounded-full bg-white shadow-sm"
                      style={{
                        marginLeft: isDeLoaded ? 22 : 2
                      }}
                    />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Core Must-Do Section (Hollow Circular Checkboxes + Featherweight Play Buttons) */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1 text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
              <span className="font-medium">核心必做</span>
              <button
                type="button"
                onClick={() => openSheet('rollover')}
                className="hover:text-[var(--kf-text-primary)]"
              >
                未完顺延
              </button>
            </div>

            <div className="kf-surface-card overflow-hidden py-1">
              {coreTasks.map((task, idx) => {
                const done = task.status === 'completed';
                const isFirstPending = firstPendingCore?.id === task.id;
                const isRunning = activeFocus?.taskId === task.id;

                return (
                  <div key={task.id}>
                    <div className="flex items-center gap-3.5 px-5 py-3.5">
                      <motion.button
                        type="button"
                        whileTap={TAP_FEEDBACK}
                        transition={IOS_SPRING}
                        onClick={() => toggleTaskComplete(task)}
                        aria-label={`标记完成：${task.title}`}
                        className="flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full transition-colors"
                        style={
                          done
                            ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF' }
                            : {
                                border: `1.6px solid ${
                                  isFirstPending || isRunning
                                    ? 'var(--kf-accent-blue)'
                                    : 'var(--kf-separator)'
                                }`
                              }
                        }
                      >
                        {done && <Check className="h-3 w-3" strokeWidth={2.6} />}
                      </motion.button>

                      <div
                        className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5"
                        onClick={() => !done && handleStartTask(task)}
                      >
                        <span
                          className="truncate text-[15px] font-medium"
                          style={{
                            color: done
                              ? 'var(--kf-text-tertiary)'
                              : 'var(--kf-text-primary)'
                          }}
                        >
                          {task.title}
                        </span>
                        <span className="truncate text-[12px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                          {task.sourceRef}
                        </span>
                      </div>

                      <span
                        className="kf-tabular shrink-0 text-[12px]"
                        style={{ color: 'var(--kf-text-tertiary)' }}
                      >
                        {task.recommendedSlot.split('-')[0]} · {task.estimatedMinutes}m
                      </span>

                      {(() => {
                        const boundCount = getResourcesForTask(task.subject, task.unitKey).length;
                        return (
                          <motion.button
                            type="button"
                            whileTap={TAP_FEEDBACK}
                            transition={IOS_SPRING}
                            onClick={() =>
                              openBindingSheet({
                                subject: task.subject,
                                unitKey: task.unitKey,
                                taskTitle: task.title
                              })
                            }
                            title="绑定 PDF / 网课 / 笔记"
                            className="flex h-7 items-center gap-1 rounded-full px-2 text-[11px]"
                            style={
                              boundCount > 0
                                ? {
                                    background: 'rgba(0, 122, 255, 0.11)',
                                    color: 'var(--kf-accent-blue)',
                                    fontWeight: 500
                                  }
                                : {
                                    background: 'var(--kf-fill-control)',
                                    color: 'var(--kf-text-tertiary)'
                                  }
                            }
                          >
                            <Paperclip className="h-3 w-3" />
                            {boundCount > 0 && <span className="kf-tabular">{boundCount}</span>}
                          </motion.button>
                        );
                      })()}

                      {!done && (
                        <motion.button
                          type="button"
                          whileTap={TAP_FEEDBACK}
                          transition={IOS_SPRING}
                          onClick={() => handleStartTask(task)}
                          title="启动学习并计时"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                          style={{
                            background:
                              isFirstPending || isRunning
                                ? 'rgba(0, 122, 255, 0.12)'
                                : 'var(--kf-fill-control)',
                            color:
                              isFirstPending || isRunning
                                ? 'var(--kf-accent-blue)'
                                : 'var(--kf-text-secondary)'
                          }}
                        >
                          <Play className="h-3 w-3 translate-x-[0.5px] fill-current" />
                        </motion.button>
                      )}
                    </div>

                    {idx < coreTasks.length - 1 && (
                      <div className="pl-[52px]">
                        <div className="kf-hairline w-full" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Bottom Duo Row: Ebbinghaus Due Mistake + Flexible Buffer (Pure Monochrome Restraint) */}
          <section className="grid grid-cols-2 gap-4">
            {/* Due Ebbinghaus Review */}
            <div className="kf-surface-card flex flex-col justify-between gap-3 px-5 py-4">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium" style={{ color: 'var(--kf-text-secondary)' }}>
                  到期错题
                </span>
                <span className="kf-tabular" style={{ color: 'var(--kf-text-tertiary)' }}>
                  {dueMistakes.filter((t) => t.status !== 'completed').length} 题待清
                </span>
              </div>

              {dueMistakes.find((t) => t.status !== 'completed') ? (
                (() => {
                  const due = dueMistakes.find((t) => t.status !== 'completed')!;
                  return (
                    <>
                      <div className="truncate text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                        {due.title.replace(/^\[错题·[^\]]+\]\s*/, '')}
                      </div>
                      <div className="flex items-center gap-2">
                        {(
                          [
                            ['forgot', '忘记', false],
                            ['fuzzy', '模糊', false],
                            ['mastered', '掌握', true]
                          ] as const
                        ).map(([lvl, lbl, isPrimary]) => (
                          <motion.button
                            key={lvl}
                            type="button"
                            whileTap={TAP_FEEDBACK}
                            transition={IOS_SPRING}
                            onClick={() =>
                              due.mistakeCardId && reviewMistakeCard(due.mistakeCardId, lvl)
                            }
                            className="rounded-full px-3 py-1 text-[12px]"
                            style={
                              isPrimary
                                ? {
                                    background: 'rgba(0, 122, 255, 0.11)',
                                    color: 'var(--kf-accent-blue)',
                                    fontWeight: 500
                                  }
                                : {
                                    background: 'var(--kf-fill-control)',
                                    color: 'var(--kf-text-secondary)'
                                  }
                            }
                          >
                            {lbl}
                          </motion.button>
                        ))}
                      </div>
                    </>
                  );
                })()
              ) : (
                <div className="flex items-center justify-between py-1">
                  <span className="text-[13px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    今日到期错题已全部清零
                  </span>
                  <button
                    type="button"
                    onClick={() => openSheet('mistake')}
                    className="rounded-full px-3 py-1 text-[12px]"
                    style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
                  >
                    + 录新错题
                  </button>
                </div>
              )}
            </div>

            {/* Flexible Buffer */}
            <div className="kf-surface-card flex flex-col justify-between gap-3 px-5 py-4">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium" style={{ color: 'var(--kf-text-tertiary)' }}>
                  弹性任务
                </span>
                <span className="kf-tabular" style={{ color: 'var(--kf-text-tertiary)' }}>
                  {flexTasks[0] ? `${flexTasks[0].recommendedSlot.split('-')[0]} · ${flexTasks[0].estimatedMinutes}m` : '已降载'}
                </span>
              </div>

              {flexTasks[0] ? (
                <>
                  <div className="truncate text-[14px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                    {flexTasks[0].title}
                  </div>
                  <div className="flex items-center gap-2">
                    <motion.button
                      type="button"
                      whileTap={TAP_FEEDBACK}
                      transition={IOS_SPRING}
                      onClick={() => handleStartTask(flexTasks[0])}
                      className="rounded-full px-3 py-1 text-[12px] font-medium"
                      style={{
                        background: 'rgba(0, 122, 255, 0.11)',
                        color: 'var(--kf-accent-blue)'
                      }}
                    >
                      开始
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={TAP_FEEDBACK}
                      transition={IOS_SPRING}
                      onClick={() => openSheet('rollover')}
                      className="rounded-full px-3 py-1 text-[12px]"
                      style={{
                        background: 'var(--kf-fill-control)',
                        color: 'var(--kf-text-secondary)'
                      }}
                    >
                      顺延至明日
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={TAP_FEEDBACK}
                      transition={IOS_SPRING}
                      onClick={() => openSheet('microStart')}
                      className="ml-auto text-[12px]"
                      style={{ color: 'var(--kf-text-tertiary)' }}
                    >
                      10m 微启动
                    </motion.button>
                  </div>
                </>
              ) : (
                <div className="py-1 text-[13px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                  当前处于降载/压缩态，已清空弹性任务。
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
