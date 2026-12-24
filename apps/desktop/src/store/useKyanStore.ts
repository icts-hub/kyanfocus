import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import syllabusData from '@syllabus';
import {
  generateFullSchedule,
  buildPreStartWarmupDay,
  evaluateDayStatus,
  rolloverUnfinishedTasks,
  detectShelvedGap,
  mergeShelvedRanges,
  autoHealScheduleForToday,
  detectSubjectLag,
  checkMathRatioGuardrail,
  scheduleNextMistakeReview,
  evaluateLowFrictionTrigger,
  addDays,
  diffDays,
  type DailyPlan,
  type FullSchedule,
  type MasteryLevel,
  type OverloadMode,
  type RolloverStrategy,
  type ScheduledTask,
  type ShelvedRange,
  type SubjectCode
} from '@scheduler';
import {
  pushFocusSessionOptimistic,
  pushMistakeCardOptimistic,
  type SupabaseConfig
} from '../lib/supabase';
import type { NoisePreset } from '../lib/whiteNoise';

export type NavTab = 'today' | 'planner' | 'mistakes' | 'review';
export type TodaySubTab = 'tasks' | 'timeline' | 'heatmap';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface FocusSessionRecord {
  id: string;
  taskId: string | null;
  taskTitle: string;
  planDate: string;
  subject: SubjectCode;
  mode: 'standard' | 'micro_start_10m' | 'mock_exam';
  plannedMinutes: number;
  actualSeconds: number;
  status: 'active' | 'paused' | 'completed' | 'abandoned';
  startedAt: string;
  endedAt?: string | null;
  interrupted: boolean;
  hasRedMark?: boolean;
  abandonReason?: string;
}

export interface MistakeItem {
  id: string;
  subject: SubjectCode;
  bookRef: string;
  pageNo?: string | null;
  questionNo?: string | null;
  imageDataUrl?: string | null;
  coreInsight: string;
  errorTags: string[];
  masteryLevel: MasteryLevel;
  intervalStep: number;
  intervalDays: number;
  reviewCount: number;
  lastReviewedDate?: string | null;
  nextReviewDate: string;
  archived: boolean;
}

export interface ThoughtItem {
  id: string;
  content: string;
  capturedAt: string;
  status: 'pending' | 'surfaced' | 'done';
}

export interface EnergyLogEntry {
  date: string;
  sleepHours: number;
  sleepQuality: number;
  energyScore: number;
  hadCoffee: boolean;
  napMinutes: number;
  note: string;
}

export interface ActiveFocusState {
  sessionId: string;
  taskId: string | null;
  taskTitle: string;
  subject: SubjectCode;
  mode: 'standard' | 'micro_start_10m' | 'mock_exam';
  plannedSeconds: number;
  elapsedSeconds: number;
  paused: boolean;
  startedAt: string;
  warningPreview15s: boolean;
}

interface KyanStoreState {
  // Navigation & Visual Preferences
  activeTab: NavTab;
  todaySubTab: TodaySubTab;
  themeMode: ThemeMode;
  selectedDate: string; // Automatically tracks real system date (YYYY-MM-DD)
  lastAutoHealedDate: string | null;
  autoPlanNotice: string | null;

  // Core Schedule State
  overloadDates: Record<string, OverloadMode>;
  shelvedRanges: ShelvedRange[];
  completedTaskIds: Record<string, boolean>;
  skippedTaskIds: Record<string, boolean>;
  vocabCheckedDates: Record<string, boolean>;
  scheduleOverrides: Record<string, ScheduledTask[]>;
  actualMinutesByDate: Record<string, Record<SubjectCode, number>>;

  // Focus, Dynamic Island 2.0 & Sessions
  activeFocus: ActiveFocusState | null;
  breakCountdownSeconds: number;
  noisePreset: NoisePreset;
  noiseVolume: number;
  sessions: FocusSessionRecord[];

  // Ebbinghaus Mistakes, Thought Dump & Energy Logs
  mistakes: MistakeItem[];
  thoughts: ThoughtItem[];
  energyLogs: EnergyLogEntry[];

  // Modals & Sheets
  spotlightOpen: boolean;
  activeSheet: null | 'mistake' | 'thought' | 'microStart' | 'rollover' | 'shelve' | 'settings';
  draftMistakeImage: string | null;
  draftMistakePrefill: Partial<MistakeItem> | null;
  toastMessage: string | null;

  // Integrations (Zero-cost)
  supabaseConfig: SupabaseConfig;
  syncStatus: 'local_only' | 'synced' | 'syncing' | 'error';
  webAiUrl: string;
  otaMirrorPrefix: string;

  // Actions
  setActiveTab: (tab: NavTab) => void;
  setTodaySubTab: (tab: TodaySubTab) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setSelectedDate: (date: string) => void;
  setSpotlightOpen: (open: boolean) => void;
  openSheet: (sheet: KyanStoreState['activeSheet'], payload?: { image?: string | null; prefill?: Partial<MistakeItem> | null }) => void;
  closeSheet: () => void;
  showToast: (msg: string) => void;

  // Schedule & Task Actions (Optimistic UI)
  syncToTodayAndAutoHeal: (forceNotice?: boolean) => void;
  jumpToToday: () => void;
  getFullSchedule: () => FullSchedule;
  getSelectedDayPlan: () => DailyPlan;
  toggleTaskComplete: (task: ScheduledTask) => void;
  toggleOverloadMode: (date: string, mode?: OverloadMode) => void;
  applyRollover: (fromDate: string, strategy: RolloverStrategy) => void;
  shelveAndReflow: (params: { shelveStartDate: string; resumeDate: string; reason?: string }) => void;
  archiveGapAndReflowToday: (gapStartDate: string, resumeDate?: string) => void;
  resumeEarlyFromDate: (resumeDate: string) => void;

  // Focus & Dynamic Island Actions
  startFocus: (params: { taskId?: string | null; title: string; subject: SubjectCode; minutes: number; mode?: 'standard' | 'micro_start_10m' | 'mock_exam' }) => void;
  tickFocusSecond: () => void;
  togglePauseFocus: () => void;
  finishFocus: (interrupted?: boolean, abandonReason?: string) => void;
  toggleIslandWarningPreview: () => void;
  setNoisePreset: (preset: NoisePreset) => void;
  setNoiseVolume: (vol: number) => void;

  // Mistake & Thought & Energy Actions
  addMistakeCard: (card: Omit<MistakeItem, 'id' | 'intervalStep' | 'intervalDays' | 'reviewCount' | 'nextReviewDate' | 'archived'>) => void;
  reviewMistakeCard: (cardId: string, mastery: MasteryLevel) => void;
  addThought: (content: string) => void;
  toggleThoughtDone: (id: string) => void;
  saveEnergyLog: (entry: EnergyLogEntry) => void;

  // Settings
  updateSupabaseConfig: (cfg: SupabaseConfig) => void;
  updateWebAiUrl: (url: string) => void;
  updateOtaMirrorPrefix: (prefix: string) => void;
}

export function getRealTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Initial realistic seed data for Day 1 (matches Figma Page 2 1:1 out of the box!)
const INITIAL_MISTAKES: MistakeItem[] = [
  {
    id: 'mc-seed-1',
    subject: 'math1',
    bookRef: '张宇1000题 A组',
    pageNo: '14',
    questionNo: '1.8',
    coreInsight: '先等价无穷小替换分母，确认 0/0 型且导数极限存在后再使用洛必达法则。',
    errorTags: ['前提条件遗漏'],
    masteryLevel: 'fuzzy',
    intervalStep: 1,
    intervalDays: 3,
    reviewCount: 1,
    lastReviewedDate: '2026-12-21',
    nextReviewDate: '2026-12-24',
    archived: false
  },
  {
    id: 'mc-seed-2',
    subject: 'mech841',
    bookRef: '孙桓《机械原理》第9版',
    pageNo: '28',
    questionNo: '2-6',
    coreInsight: '平行四边形对称连杆存在 1 处虚约束，且滚子处存在 1 处局部自由度，需从公式中剔除。',
    errorTags: ['虚约束漏判'],
    masteryLevel: 'forgot',
    intervalStep: 0,
    intervalDays: 1,
    reviewCount: 1,
    lastReviewedDate: '2026-12-23',
    nextReviewDate: '2026-12-25',
    archived: false
  }
];

const INITIAL_SESSIONS: FocusSessionRecord[] = [
  {
    id: 'fs-seed-1',
    taskId: 't-2026-12-24-1',
    taskTitle: '极限与连续 · 张宇基础30讲 第1讲',
    planDate: '2026-12-24',
    subject: 'math1',
    mode: 'standard',
    plannedMinutes: 90,
    actualSeconds: 5400,
    status: 'completed',
    startedAt: '2026-12-24T08:30:00+08:00',
    endedAt: '2026-12-24T10:00:00+08:00',
    interrupted: false
  },
  {
    id: 'fs-seed-2',
    taskId: 't-2026-12-24-1',
    taskTitle: '极限与连续 · 1000题 A组刷题',
    planDate: '2026-12-24',
    subject: 'math1',
    mode: 'standard',
    plannedMinutes: 66,
    actualSeconds: 3960,
    status: 'completed',
    startedAt: '2026-12-24T10:15:00+08:00',
    endedAt: '2026-12-24T11:21:00+08:00',
    interrupted: false
  },
  {
    id: 'fs-seed-3',
    taskId: 't-2026-12-24-2',
    taskTitle: '机构自由度与虚约束 · 孙桓第9版 第2章',
    planDate: '2026-12-24',
    subject: 'mech841',
    mode: 'standard',
    plannedMinutes: 60,
    actualSeconds: 3600,
    status: 'completed',
    startedAt: '2026-12-24T14:30:00+08:00',
    endedAt: '2026-12-24T15:30:00+08:00',
    interrupted: false
  },
  {
    id: 'fs-seed-4',
    taskId: 't-2026-12-24-3',
    taskTitle: '红宝书 Unit 1 核心词 + 长难句 2 句',
    planDate: '2026-12-24',
    subject: 'english1',
    mode: 'standard',
    plannedMinutes: 45,
    actualSeconds: 2700,
    status: 'completed',
    startedAt: '2026-12-24T19:00:00+08:00',
    endedAt: '2026-12-24T19:45:00+08:00',
    interrupted: false
  }
];

const INITIAL_THOUGHTS: ThoughtItem[] = [
  {
    id: 'th-seed-1',
    content: '下课去南门菜鸟驿站取西电 841 历年真题资料',
    capturedAt: '14:42',
    status: 'pending'
  },
  {
    id: 'th-seed-2',
    content: '21:00 前在教务系统提交机电控制实验报告',
    capturedAt: '15:08',
    status: 'pending'
  }
];

const INITIAL_ENERGY: EnergyLogEntry[] = [
  {
    date: '2026-12-24',
    sleepHours: 7.5,
    sleepQuality: 4,
    energyScore: 4,
    hadCoffee: true,
    napMinutes: 25,
    note: '上午高数极限手感顺畅，下午 841 自由度需注意虚约束判别。'
  }
];

export const useKyanStore = create<KyanStoreState>()(
  persist(
    (set, get) => ({
      activeTab: 'today',
      todaySubTab: 'tasks',
      themeMode: 'light',
      selectedDate: getRealTodayIso(),
      lastAutoHealedDate: null,
      autoPlanNotice: null,

      overloadDates: {},
      shelvedRanges: [],
      completedTaskIds: { 't-2026-12-24-3': true },
      skippedTaskIds: {},
      vocabCheckedDates: { '2026-12-24': true },
      scheduleOverrides: {},
      actualMinutesByDate: {
        '2026-12-24': { math1: 156, mech841: 60, english1: 45, politics: 0 }
      },

      activeFocus: null,
      breakCountdownSeconds: 0,
      noisePreset: 'off',
      noiseVolume: 0.25,
      sessions: INITIAL_SESSIONS,

      mistakes: INITIAL_MISTAKES,
      thoughts: INITIAL_THOUGHTS,
      energyLogs: INITIAL_ENERGY,

      spotlightOpen: false,
      activeSheet: null,
      draftMistakeImage: null,
      draftMistakePrefill: null,
      toastMessage: null,

      supabaseConfig: { url: '', anonKey: '', userId: '' },
      syncStatus: 'local_only',
      webAiUrl: 'https://gemini.google.com/app',
      otaMirrorPrefix: '',

      setActiveTab: (activeTab) => set({ activeTab }),
      setTodaySubTab: (todaySubTab) => set({ todaySubTab }),
      setThemeMode: (themeMode) => set({ themeMode }),
      setSelectedDate: (selectedDate) => set({ selectedDate }),
      setSpotlightOpen: (spotlightOpen) => set({ spotlightOpen }),

      openSheet: (activeSheet, payload) =>
        set({
          activeSheet,
          draftMistakeImage: payload?.image ?? null,
          draftMistakePrefill: payload?.prefill ?? null
        }),

      closeSheet: () =>
        set({ activeSheet: null, draftMistakeImage: null, draftMistakePrefill: null }),

      showToast: (toastMessage) => {
        set({ toastMessage });
        setTimeout(() => {
          if (get().toastMessage === toastMessage) {
            set({ toastMessage: null });
          }
        }, 2800);
      },

      syncToTodayAndAutoHeal: (forceNotice = false) => {
        const today = getRealTodayIso();
        const s = get();
        const updates: Partial<KyanStoreState> = {};

        // Always anchor to real calendar date on launch / midnight tick
        if (s.lastAutoHealedDate !== today) {
          updates.selectedDate = today;
          updates.lastAutoHealedDate = today;

          const schedule = s.getFullSchedule();
          const heal = autoHealScheduleForToday(schedule, today);
          if (heal.needsShelveReflow && heal.gap?.hasGap) {
            // Do NOT dump days of overdue clutter onto today; invite clean 1-click reflow
            updates.autoPlanNotice = `检测到已搁置 ${heal.gap.idleDays} 天未打卡（${heal.gap.gapStartDate} ~ ${heal.gap.gapEndDate}），点击「搁置重排」即可零欠账从今日重新排程`;
          } else if (heal.healed) {
            const nextOverrides = { ...s.scheduleOverrides };
            const nextSkipped = { ...s.skippedTaskIds };
            for (const moved of heal.movedTasks) {
              const targetDay = heal.schedule.days.find((d) => d.date === moved.toDate);
              const taskObj = targetDay?.tasks.find((t) => t.id === moved.taskId);
              if (taskObj) {
                const list = nextOverrides[moved.toDate] ?? [];
                if (!list.some((x) => x.id === taskObj.id)) {
                  nextOverrides[moved.toDate] = [...list, taskObj];
                }
              }
            }
            for (const comp of heal.compressedFlexibleTasks) {
              nextSkipped[comp.taskId] = true;
            }
            updates.scheduleOverrides = nextOverrides;
            updates.skippedTaskIds = nextSkipped;
            updates.autoPlanNotice = heal.summary;
          } else if (forceNotice) {
            updates.autoPlanNotice = `已按今日日期（${today}）全自动排妥计划`;
          }
          set(updates);
        } else if (forceNotice) {
          set({ selectedDate: today });
          get().showToast(`已切换至今日（${today}）全自动排程`);
        }
      },

      jumpToToday: () => {
        const today = getRealTodayIso();
        set({ selectedDate: today, activeTab: 'today', todaySubTab: 'tasks' });
      },

      getFullSchedule: () => {
        const s = get();
        const base = generateFullSchedule(syllabusData, {
          overloadDates: s.overloadDates,
          shelvedRanges: s.shelvedRanges,
          mistakeCards: s.mistakes,
          asOfDate: s.selectedDate,
          autoCalendar: true
        });

        // Overlay persisted completion, skipped, rollover tasks, and actual focus minutes
        const days = base.days.map((day) => {
          if (day.isShelved) {
            return { ...day, tasks: [] };
          }
          const extra = s.scheduleOverrides[day.date] ?? [];
          const mergedTasks = [...extra, ...day.tasks].map((t) => ({
            ...t,
            status: s.completedTaskIds[t.id]
              ? ('completed' as const)
              : s.skippedTaskIds[t.id]
              ? ('skipped' as const)
              : t.status
          }));
          const actual = s.actualMinutesByDate[day.date] ?? {
            math1: 0,
            mech841: 0,
            english1: 0,
            politics: 0
          };
          return {
            ...day,
            actualMinutes: { ...actual },
            vocabCheckedIn: Boolean(s.vocabCheckedDates[day.date]),
            tasks: mergedTasks
          };
        });

        return { ...base, days };
      },

      getSelectedDayPlan: () => {
        const s = get();
        const schedule = s.getFullSchedule();
        const found = schedule.days.find((d) => d.date === s.selectedDate);
        if (found) return found;
        if (s.selectedDate < '2026-12-24') {
          const warmup = buildPreStartWarmupDay(s.selectedDate, schedule.examDate, schedule.milestones);
          const actual = s.actualMinutesByDate[s.selectedDate] ?? {
            math1: 0,
            mech841: 0,
            english1: 0,
            politics: 0
          };
          return {
            ...warmup,
            actualMinutes: { ...actual },
            vocabCheckedIn: Boolean(s.vocabCheckedDates[s.selectedDate]),
            tasks: warmup.tasks.map((t) => ({
              ...t,
              status: s.completedTaskIds[t.id] ? ('completed' as const) : t.status
            }))
          };
        }
        return schedule.days[schedule.days.length - 1];
      },

      toggleTaskComplete: (task) => {
        const s = get();
        const willComplete = !s.completedTaskIds[task.id];
        const nextCompleted = { ...s.completedTaskIds, [task.id]: willComplete };
        const dayActual = {
          ...(s.actualMinutesByDate[task.planDate] ?? {
            math1: 0,
            mech841: 0,
            english1: 0,
            politics: 0
          })
        };

        if (willComplete) {
          dayActual[task.subject] = Math.max(
            dayActual[task.subject] + Math.round(task.estimatedMinutes * 0.5),
            task.estimatedMinutes
          );
        }

        const nextVocab = { ...s.vocabCheckedDates };
        if (task.subject === 'english1' && task.tier === 'core') {
          nextVocab[task.planDate] = willComplete;
        }

        set({
          completedTaskIds: nextCompleted,
          vocabCheckedDates: nextVocab,
          actualMinutesByDate: { ...s.actualMinutesByDate, [task.planDate]: dayActual }
        });
      },

      toggleOverloadMode: (date, mode) => {
        const current = get().overloadDates[date] ?? 'normal';
        const nextMode: OverloadMode = mode ?? (current === 'normal' ? 'exam_week' : 'normal');
        set({
          overloadDates: { ...get().overloadDates, [date]: nextMode }
        });
        get().showToast(
          nextMode === 'normal'
            ? `${date} 已恢复标准备考强度`
            : `${date} 已切换为「${nextMode === 'exam_week' ? '期末周' : '满课实验'}」保底降载模式`
        );
      },

      applyRollover: (fromDate, strategy) => {
        const schedule = get().getFullSchedule();
        const res = rolloverUnfinishedTasks(schedule, fromDate, strategy);
        const nextOverrides = { ...get().scheduleOverrides };
        const nextSkipped = { ...get().skippedTaskIds };

        for (const moved of res.movedTasks) {
          const targetDay = res.schedule.days.find((d) => d.date === moved.toDate);
          const taskObj = targetDay?.tasks.find((t) => t.id === moved.taskId);
          if (taskObj) {
            const list = nextOverrides[moved.toDate] ?? [];
            if (!list.some((x) => x.id === taskObj.id)) {
              nextOverrides[moved.toDate] = [...list, taskObj];
            }
          }
        }
        for (const comp of res.compressedFlexibleTasks) {
          nextSkipped[comp.taskId] = true;
        }

        set({
          scheduleOverrides: nextOverrides,
          skippedTaskIds: nextSkipped,
          activeSheet: null
        });
        get().showToast(
          strategy === 'defer_next_day'
            ? `已顺延 ${res.movedTasks.length} 项任务至明日，并压缩 ${res.compressedFlexibleTasks.length} 项弹性任务`
            : `已将未完成核心量均匀分摊至未来 ${res.movedTasks.length} 个常规学习切片`
        );
      },

      shelveAndReflow: ({ shelveStartDate, resumeDate, reason = '暂时没空先搁置' }) => {
        const s = get();
        const daysCount = diffDays(shelveStartDate, resumeDate);
        if (daysCount <= 0) return;
        const shelveEndDate = addDays(resumeDate, -1);
        const nextRanges = mergeShelvedRanges([
          ...s.shelvedRanges,
          { start: shelveStartDate, end: shelveEndDate, reason }
        ]);

        // Purge stale rollover overrides from shelveStartDate onward so the reflowed schedule is spotless
        const nextOverrides: Record<string, ScheduledTask[]> = {};
        for (const [k, v] of Object.entries(s.scheduleOverrides)) {
          if (diffDays(k, shelveStartDate) > 0) nextOverrides[k] = v;
        }

        set({
          shelvedRanges: nextRanges,
          scheduleOverrides: nextOverrides,
          activeSheet: null,
          autoPlanNotice: `已搁置 ${daysCount} 天（${shelveStartDate} ~ ${shelveEndDate}），全部考纲已从 ${resumeDate} 零欠账重新排程`
        });
        get().showToast(`已搁置 ${daysCount} 天 · 计划将于 ${resumeDate} 自动恢复并重排`);
      },

      archiveGapAndReflowToday: (gapStartDate, resumeDate) => {
        const targetResume = resumeDate ?? getRealTodayIso();
        const daysCount = diffDays(gapStartDate, targetResume);
        if (daysCount <= 0) {
          get().resumeEarlyFromDate(targetResume);
          return;
        }
        const s = get();
        const shelveEndDate = addDays(targetResume, -1);
        const nextRanges = mergeShelvedRanges([
          ...s.shelvedRanges,
          { start: gapStartDate, end: shelveEndDate, reason: '回归自动归档搁置期' }
        ]);
        const nextOverrides: Record<string, ScheduledTask[]> = {};
        for (const [k, v] of Object.entries(s.scheduleOverrides)) {
          if (diffDays(k, gapStartDate) > 0) nextOverrides[k] = v;
        }

        set({
          shelvedRanges: nextRanges,
          scheduleOverrides: nextOverrides,
          selectedDate: targetResume,
          activeSheet: null,
          autoPlanNotice: `已将过去 ${daysCount} 天归档为搁置期，全部剩余计划已从 ${targetResume} 零负担重新排程`
        });
        get().showToast(`旧欠账已清零 · 从 ${targetResume} 开启全新重排节奏`);
      },

      resumeEarlyFromDate: (resumeDate) => {
        const s = get();
        const trimmed: ShelvedRange[] = [];
        for (const r of s.shelvedRanges) {
          if (diffDays(r.end, resumeDate) > 0) {
            // Completely before resumeDate -> keep
            trimmed.push(r);
          } else if (diffDays(r.start, resumeDate) > 0) {
            // Starts before resumeDate, overlaps resumeDate -> truncate end to resumeDate - 1
            trimmed.push({ ...r, end: addDays(resumeDate, -1) });
          }
          // Starts on or after resumeDate -> drop so user resumes cleanly!
        }

        const nextOverloads = { ...s.overloadDates };
        for (const [d, m] of Object.entries(nextOverloads)) {
          if (m === 'shelved' && diffDays(resumeDate, d) >= 0) {
            delete nextOverloads[d];
          }
        }

        set({
          shelvedRanges: mergeShelvedRanges(trimmed),
          overloadDates: nextOverloads,
          selectedDate: resumeDate,
          activeSheet: null,
          autoPlanNotice: `已于 ${resumeDate} 提前结束搁置，剩余考纲已无缝重排`
        });
        get().showToast(`已从 ${resumeDate} 提前恢复学习并重排计划`);
      },

      startFocus: ({ taskId = null, title, subject, minutes, mode = 'standard' }) => {
        const sessionId = uid('fs');
        const startedAt = new Date().toISOString();
        const planDate = get().selectedDate;

        // Optimistic UI: zero spinner, instant start!
        set({
          activeFocus: {
            sessionId,
            taskId,
            taskTitle: title,
            subject,
            mode,
            plannedSeconds: Math.max(60, Math.round(minutes * 60)),
            elapsedSeconds: 0,
            paused: false,
            startedAt,
            warningPreview15s: false
          },
          breakCountdownSeconds: 0,
          spotlightOpen: false,
          activeSheet: null
        });

        void pushFocusSessionOptimistic(get().supabaseConfig, {
          id: sessionId,
          planDate,
          subject,
          mode,
          plannedMinutes: minutes,
          actualSeconds: 0,
          status: 'active',
          lockPhone: true,
          interrupted: false,
          startedAt
        }).then((r) => {
          if (r.synced) set({ syncStatus: 'synced' });
        });
      },

      tickFocusSecond: () => {
        const s = get();
        if (s.activeFocus && !s.activeFocus.paused) {
          const nextElapsed = s.activeFocus.elapsedSeconds + 1;
          if (nextElapsed >= s.activeFocus.plannedSeconds) {
            s.finishFocus(false);
          } else {
            set({
              activeFocus: { ...s.activeFocus, elapsedSeconds: nextElapsed }
            });
          }
        } else if (s.breakCountdownSeconds > 0) {
          set({ breakCountdownSeconds: s.breakCountdownSeconds - 1 });
        }
      },

      togglePauseFocus: () => {
        const af = get().activeFocus;
        if (!af) return;
        set({ activeFocus: { ...af, paused: !af.paused } });
      },

      finishFocus: (interrupted = false, abandonReason) => {
        const s = get();
        const af = s.activeFocus;
        if (!af) return;

        const endedAt = new Date().toISOString();
        const earnedMinutes = Math.max(1, Math.round(af.elapsedSeconds / 60));
        const record: FocusSessionRecord = {
          id: af.sessionId,
          taskId: af.taskId,
          taskTitle: af.taskTitle,
          planDate: s.selectedDate,
          subject: af.subject,
          mode: af.mode,
          plannedMinutes: Math.round(af.plannedSeconds / 60),
          actualSeconds: af.elapsedSeconds,
          status: interrupted ? 'abandoned' : 'completed',
          startedAt: af.startedAt,
          endedAt,
          interrupted,
          hasRedMark: interrupted,
          abandonReason
        };

        const dayActual = {
          ...(s.actualMinutesByDate[s.selectedDate] ?? {
            math1: 0,
            mech841: 0,
            english1: 0,
            politics: 0
          })
        };
        dayActual[af.subject] = (dayActual[af.subject] ?? 0) + earnedMinutes;

        const nextSessions = [record, ...s.sessions];
        const nextCompleted = { ...s.completedTaskIds };
        if (!interrupted && af.taskId) {
          nextCompleted[af.taskId] = true;
        }

        // Surface pending Thought Dump items cleanly when entering break countdown
        const hasPendingThoughts = s.thoughts.some((t) => t.status === 'pending');
        const nextThoughts = hasPendingThoughts
          ? s.thoughts.map((t) =>
              t.status === 'pending' ? { ...t, status: 'surfaced' as const } : t
            )
          : s.thoughts;

        // Check Anti-Collapse Micro-Start state machine (2 consecutive <15m interrupts)
        const trigger = evaluateLowFrictionTrigger({
          recentSessions: nextSessions.slice(0, 3).map((x) => ({
            interrupted: x.interrupted,
            actualSeconds: x.actualSeconds
          }))
        });

        set({
          activeFocus: null,
          sessions: nextSessions,
          completedTaskIds: nextCompleted,
          actualMinutesByDate: { ...s.actualMinutesByDate, [s.selectedDate]: dayActual },
          thoughts: nextThoughts,
          breakCountdownSeconds: interrupted ? 0 : 300,
          activeSheet: trigger.shouldPrompt
            ? 'microStart'
            : !interrupted && hasPendingThoughts
            ? 'thought'
            : null
        });

        void pushFocusSessionOptimistic(s.supabaseConfig, {
          id: record.id,
          planDate: record.planDate,
          subject: record.subject,
          mode: record.mode,
          plannedMinutes: record.plannedMinutes,
          actualSeconds: record.actualSeconds,
          status: record.status,
          lockPhone: false,
          interrupted: record.interrupted,
          startedAt: record.startedAt,
          endedAt
        });

        s.showToast(
          interrupted
            ? `已记录中断（+${earnedMinutes}m）`
            : `本轮专注完成（+${earnedMinutes}m），进入 5 分钟休息`
        );
      },

      toggleIslandWarningPreview: () => {
        const af = get().activeFocus;
        if (!af) return;
        set({ activeFocus: { ...af, warningPreview15s: !af.warningPreview15s } });
      },

      setNoisePreset: (noisePreset) => set({ noisePreset }),
      setNoiseVolume: (noiseVolume) => set({ noiseVolume }),

      addMistakeCard: (input) => {
        const s = get();
        const initialDays = input.masteryLevel === 'mastered' ? 7 : input.masteryLevel === 'fuzzy' ? 3 : 1;
        const initialStep = input.masteryLevel === 'mastered' ? 2 : input.masteryLevel === 'fuzzy' ? 1 : 0;
        const card: MistakeItem = {
          ...input,
          id: uid('mc'),
          intervalStep: initialStep,
          intervalDays: initialDays,
          reviewCount: 0,
          lastReviewedDate: null,
          nextReviewDate: addDays(s.selectedDate, initialDays),
          archived: false
        };
        set({
          mistakes: [card, ...s.mistakes],
          activeSheet: null,
          draftMistakeImage: null,
          draftMistakePrefill: null
        });
        void pushMistakeCardOptimistic(s.supabaseConfig, {
          ...card,
          imageUrl: null
        });
        s.showToast(`已入库错题队列 · 下次复习：${card.nextReviewDate}（${initialDays} 天后）`);
      },

      reviewMistakeCard: (cardId, mastery) => {
        const s = get();
        const target = s.mistakes.find((m) => m.id === cardId);
        if (!target) return;
        const updated = scheduleNextMistakeReview(target, mastery, s.selectedDate) as MistakeItem;
        const nextMistakes = s.mistakes.map((m) => (m.id === cardId ? { ...m, ...updated } : m));
        const ebbTaskId = `ebb-${s.selectedDate}-${cardId}`;
        set({
          mistakes: nextMistakes,
          completedTaskIds: { ...s.completedTaskIds, [ebbTaskId]: true }
        });
        void pushMistakeCardOptimistic(s.supabaseConfig, {
          ...updated,
          imageUrl: null
        });
        s.showToast(
          `已更新掌握度「${mastery === 'mastered' ? '掌握' : mastery === 'fuzzy' ? '模糊' : '忘记'}」→ 下次复查 ${updated.nextReviewDate}`
        );
      },

      addThought: (content) => {
        const clean = content.trim();
        if (!clean) return;
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const item: ThoughtItem = {
          id: uid('th'),
          content: clean,
          capturedAt: hhmm,
          status: 'pending'
        };
        set({ thoughts: [item, ...get().thoughts] });
        get().showToast('已静音暂存，本轮专注结束进入休息时自动轻推提醒');
      },

      toggleThoughtDone: (id) => {
        set({
          thoughts: get().thoughts.map((t) =>
            t.id === id ? { ...t, status: t.status === 'done' ? 'pending' : 'done' } : t
          )
        });
      },

      saveEnergyLog: (entry) => {
        const others = get().energyLogs.filter((e) => e.date !== entry.date);
        set({ energyLogs: [entry, ...others] });
        get().showToast(`${entry.date} 精力与复盘记录已保存`);
      },

      updateSupabaseConfig: (supabaseConfig) =>
        set({
          supabaseConfig,
          syncStatus: supabaseConfig.url && supabaseConfig.anonKey ? 'synced' : 'local_only'
        }),

      updateWebAiUrl: (webAiUrl) => set({ webAiUrl }),
      updateOtaMirrorPrefix: (otaMirrorPrefix) => set({ otaMirrorPrefix })
    }),
    {
      name: 'kyanfocus-desktop-v1'
    }
  )
);

// Helper selectors wired directly to @kyanfocus/scheduler-core
export function computeDashboardMetrics(store: KyanStoreState) {
  const schedule = store.getFullSchedule();
  const dayPlan = store.getSelectedDayPlan();
  const dayStatus = evaluateDayStatus(dayPlan);
  const lag = detectSubjectLag(schedule, store.selectedDate);
  const shelvedGap = detectShelvedGap(schedule, store.selectedDate);
  const mathGuard = checkMathRatioGuardrail(schedule.days, store.selectedDate, 7);
  return { schedule, dayPlan, dayStatus, lag, shelvedGap, mathGuard };
}
