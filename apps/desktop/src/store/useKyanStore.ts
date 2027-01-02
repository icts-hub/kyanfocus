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
  BUILTIN_FORMULA_CARDS,
  ENGLISH1_TRICKY_VOCAB,
  inferSessionActivityType,
  computeLecturePracticeRatio,
  evaluateLowFrictionTrigger,
  parseImportedSyllabus,
  validateAndNormalizeSyllabus,
  addDays,
  diffDays,
  type DailyPlan,
  type ErrorCause,
  type FullSchedule,
  type MasteryLevel,
  type OverloadMode,
  type RolloverStrategy,
  type ScheduledTask,
  type SessionActivityType,
  type ShelvedRange,
  type SubjectCode,
  type SyllabusDocument,
  type VocabPassage
} from '@scheduler';
import {
  fetchStaticPlanFromUrl,
  getLastKnownStateSha,
  isGitHubSyncConfigured,
  pollGitHubSyncPulse,
  pullGitHubSyncStateIfModified,
  pushGitHubFocusLock,
  pushGitHubSyncState,
  type GitHubSyncConfig,
  type GitHubSyncSnapshot
} from '../lib/githubSync';
import {
  pullPlanProfileOnce,
  pushFocusSessionOptimistic,
  pushMistakeCardOptimistic,
  pushPlanProfileOptimistic,
  pushViolationLogOptimistic,
  type RemotePlanProfileRow,
  type SupabaseConfig
} from '../lib/supabase';
import {
  allowOffenderAsStudyNative,
  captureScreenForSnip,
  copyImageToClipboardBridge,
  copyTextToClipboardBridge,
  launchStudyWorkspaceNative,
  openWebAiUrlBridge,
  resumeFromLockNative,
  sendWindowsNotificationNative,
  setClipboardWatchEnabledNative,
  startFocusGuard,
  stopFocusGuard,
  triggerGuardSimulationNative,
  unlockWithAbandonReasonNative,
  updateFocusGuardConfigNative,
  type ActiveRecallCardPayload,
  type GuardConfigPayload,
  type GuardSnapshot
} from '../lib/tauriBridge';
import type { AiPresetScenario } from '../lib/aiPrompts';
import { checkForOtaUpdate, type OtaUpdateInfo } from '../lib/otaUpdater';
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
  activityType?: SessionActivityType;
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
  errorCause?: ErrorCause;
  errorTags: string[];
  masteryLevel: MasteryLevel;
  intervalStep: number;
  intervalDays: number;
  reviewCount: number;
  lastReviewedDate?: string | null;
  nextReviewDate: string;
  archived: boolean;
}

export interface ContextVocabItem {
  id: string;
  word: string;
  familiarMeaning: string;
  examMeaning: string;
  example: string;
  logicTip: string;
  masteryLevel: MasteryLevel;
  intervalStep: number;
  intervalDays: number;
  reviewCount: number;
  lastReviewedDate?: string | null;
  nextReviewDate: string;
}

export interface FeynmanNoteEntry {
  date: string;
  bullets: [string, string, string];
  reviewedNextDay?: boolean;
}

export interface MockExamRecord {
  id: string;
  date: string;
  presetId: string;
  subject: SubjectCode;
  title: string;
  score: number;
  totalScore: number;
  overtimeMinutes: number;
  weakNote: string;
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

export interface ViolationRecord {
  id: string;
  sessionId: string | null;
  planDate: string;
  device: 'desktop_win' | 'android';
  violationType: 'non_whitelist_app' | 'blocked_domain' | 'forced_abandon' | 'streak_break';
  offenderProcess?: string | null;
  offenderTitle?: string | null;
  warningDurationSec: number;
  cooldownCompleted: boolean;
  abandonReason?: string | null;
  createdAt: string;
}

export interface AiRelayState {
  imageDataUrl: string;
  scenarioId: AiPresetScenario['id'];
  subject: SubjectCode;
  scenarioLabel: string;
  promptText: string;
  step: 'image_copied' | 'prompt_copied';
  startedAt: string;
}

export interface ActiveFocusState {
  sessionId: string;
  taskId: string | null;
  taskTitle: string;
  subject: SubjectCode;
  mode: 'standard' | 'micro_start_10m' | 'mock_exam';
  activityType: SessionActivityType;
  plannedSeconds: number;
  elapsedSeconds: number;
  paused: boolean;
  startedAt: string;
  warningPreview15s: boolean;
}

export interface ResourceBinding {
  id: string;
  label: string;
  target: string;
}

interface KyanStoreState {
  // Navigation & Visual Preferences
  activeTab: NavTab;
  todaySubTab: TodaySubTab;
  themeMode: ThemeMode;
  selectedDate: string; // Automatically tracks real system date (YYYY-MM-DD)
  lastAutoHealedDate: string | null;
  autoPlanNotice: string | null;

  // Core Schedule State (Universal: supports any imported plan/university/major!)
  activeSyllabus: SyllabusDocument;
  planUpdatedAt: string | null;
  lastSyncedAt: string | null;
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

  // v2.1–v2.2 Kaoyan Exam-Efficiency & Article-Vocab Engine
  contextVocabCards: ContextVocabItem[];
  customPassages: VocabPassage[];
  completedPassageDates: Record<string, string>;
  feynmanNotes: FeynmanNoteEntry[];
  mockExamLogs: MockExamRecord[];

  // Modals & Sheets
  spotlightOpen: boolean;
  activeSheet:
    | null
    | 'mistake'
    | 'thought'
    | 'microStart'
    | 'rollover'
    | 'shelve'
    | 'planImport'
    | 'settings'
    | 'update'
    | 'workspace'
    | 'drill'
    | 'pacer'
    | 'stuck'
    | 'feynman';
  draftMistakeImage: string | null;
  draftMistakePrefill: Partial<MistakeItem> | null;
  draftBindingTarget: { subject: SubjectCode; unitKey?: string; taskTitle?: string } | null;
  toastMessage: string | null;

  // v2.0: Task Workspace Resource Bindings, Active Recall Drill & Clipboard Watcher
  subjectResources: Record<SubjectCode, ResourceBinding[]>;
  taskResources: Record<string, ResourceBinding[]>;
  minimizeMainOnLaunch: boolean;
  clipboardWatchEnabled: boolean;
  autoDrillMinutes: number;
  activeDrillCard: ActiveRecallCardPayload | null;
  formulaDrillCursor: number;

  // Phase 2: High-Privilege Supervision, Zero-Cost Web AI Relay & Windows OTA
  guardConfig: GuardConfigPayload;
  guardSnapshot: GuardSnapshot;
  violations: ViolationRecord[];
  snipOverlayOpen: boolean;
  snipSourceImage: string | null;
  aiRelay: AiRelayState | null;
  otaInfo: OtaUpdateInfo | null;
  otaChecking: boolean;

  // Integrations (Zero-cost)
  githubSyncConfig: GitHubSyncConfig;
  subscribedPlanUrl: string;
  supabaseConfig: SupabaseConfig;
  syncStatus: 'local_only' | 'synced' | 'syncing' | 'error';
  dirtySyncPending: boolean;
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
  getSubjectNames: () => Record<SubjectCode, string>;
  getFullSchedule: () => FullSchedule;
  getSelectedDayPlan: () => DailyPlan;
  importActiveSyllabus: (syllabus: SyllabusDocument, resetProgress?: boolean) => void;
  importPlanFromStaticUrl: (
    url: string,
    resetProgress?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  pushCloudPlanSnapshot: () => Promise<void>;
  scheduleAutoCloudPush: () => void;
  checkRemoteSyncPulse: (force?: boolean) => Promise<number | null>;
  pullCloudPlanSnapshot: (silent?: boolean) => Promise<void>;
  applyRemotePlanProfile: (row: RemotePlanProfileRow & Partial<GitHubSyncSnapshot>) => void;
  toggleTaskComplete: (task: ScheduledTask) => void;
  toggleOverloadMode: (date: string, mode?: OverloadMode) => void;
  applyRollover: (fromDate: string, strategy: RolloverStrategy) => void;
  shelveAndReflow: (params: { shelveStartDate: string; resumeDate: string; reason?: string }) => void;
  archiveGapAndReflowToday: (gapStartDate: string, resumeDate?: string) => void;
  resumeEarlyFromDate: (resumeDate: string) => void;

  // Focus & Dynamic Island Actions
  startFocus: (params: {
    taskId?: string | null;
    title: string;
    subject: SubjectCode;
    minutes: number;
    mode?: 'standard' | 'micro_start_10m' | 'mock_exam';
    activityType?: SessionActivityType;
  }) => void;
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
  updateGitHubSyncConfig: (cfg: GitHubSyncConfig) => void;
  updateSubscribedPlanUrl: (url: string) => void;
  updateSupabaseConfig: (cfg: SupabaseConfig) => void;
  updateWebAiUrl: (url: string) => void;
  updateOtaMirrorPrefix: (prefix: string) => void;

  // Phase 2 Actions: Supervision, AI Relay & OTA
  updateGuardConfig: (partial: Partial<GuardConfigPayload>) => void;
  allowCurrentOffenderAsStudy: () => Promise<void>;
  syncGuardSnapshotFromNative: (snap: GuardSnapshot) => void;
  tickGuardSecond: () => void;
  simulateGuardEscalation: (stage: 'warning_15s' | 'locked_30s' | 'monitoring') => Promise<void>;
  resumeFromScreenTimeLock: () => Promise<void>;
  confirmForcedAbandonFromLock: (reason: string) => Promise<{ ok: boolean; error?: string }>;
  openSnipCapture: () => Promise<void>;
  closeSnipOverlay: () => void;
  setSnipSourceImage: (dataUrl: string) => void;
  startAiClipboardRelay: (params: { croppedDataUrl: string; scenario: AiPresetScenario }) => Promise<void>;
  switchAiRelayToPrompt: () => Promise<void>;
  flowbackAiRelayToMistake: () => void;
  dismissAiRelay: () => void;
  checkOtaUpdate: (silent?: boolean) => Promise<void>;

  // v2.0 Actions: Workspace Bindings, Active Recall Drill & Clipboard Watch
  openBindingSheet: (params: { subject: SubjectCode; unitKey?: string; taskTitle?: string }) => void;
  addResourceBinding: (params: { subject: SubjectCode; unitKey?: string; label: string; target: string }) => void;
  removeResourceBinding: (params: { subject: SubjectCode; unitKey?: string; id: string }) => void;
  getResourcesForTask: (subject: SubjectCode, unitKey?: string) => ResourceBinding[];
  launchTaskWorkspaceAndFocus: (task: ScheduledTask) => Promise<void>;
  setMinimizeMainOnLaunch: (val: boolean) => void;
  setClipboardWatchEnabled: (enabled: boolean) => void;
  setAutoDrillMinutes: (minutes: number) => void;
  triggerActiveDrill: (preferSubject?: SubjectCode, openSheetInMain?: boolean) => ActiveRecallCardPayload | null;
  gradeActiveDrill: (
    cardId: string,
    kind: 'mistake' | 'formula' | 'vocab' | 'feynman',
    mastery: MasteryLevel
  ) => void;
  dismissActiveDrill: () => void;

  // v2.1 Actions: Tricky Context Vocab, Feynman 60s Wrap-Up & Exam-Room Mock Pacer
  addContextVocabCard: (entry: {
    word: string;
    familiarMeaning?: string;
    examMeaning: string;
    example: string;
    logicTip?: string;
  }) => void;
  reviewContextVocabCard: (id: string, mastery: MasteryLevel) => void;
  gradeWordFromPassage: (params: {
    word: string;
    familiarMeaning?: string;
    examMeaning: string;
    example: string;
    logicTip?: string;
    mastery: MasteryLevel;
  }) => void;
  addCustomPassage: (passage: VocabPassage) => void;
  deleteCustomPassage: (id: string) => void;
  completeVocabPassage: (passage: VocabPassage) => void;
  saveFeynmanNote: (bullets: [string, string, string]) => void;
  addMockExamLog: (entry: Omit<MockExamRecord, 'id'>) => void;
  exportFullLocalBackupJson: () => string;
  importFullLocalBackupJson: (rawJson: string) => { ok: boolean; error?: string };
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

let autoPushDebounceTimer: ReturnType<typeof setTimeout> | null = null;

const DEFAULT_XIDIAN_SYLLABUS: SyllabusDocument = {
  ...(syllabusData as unknown as SyllabusDocument),
  planId: 'xidian-841-2028',
  planName: '西电机电 2028 · 841 机械原理'
};

function sanitizeActiveSyllabus(
  incoming: unknown,
  fallback: SyllabusDocument = DEFAULT_XIDIAN_SYLLABUS
): SyllabusDocument {
  if (!incoming || typeof incoming !== 'object') return fallback;
  const raw = incoming as Partial<SyllabusDocument>;
  const hasPhases = Array.isArray(raw.phases) && raw.phases.length > 0;
  const hasUnits = Array.isArray(raw.units) && raw.units.length > 0;
  const hasMilestones = Array.isArray(raw.milestones) && raw.milestones.length > 0;

  // Never let a stripped mobile starter stub overwrite the full 47-unit built-in or richer local syllabus
  if (
    raw.planId === DEFAULT_XIDIAN_SYLLABUS.planId &&
    (!hasPhases || (raw.units?.length ?? 0) < DEFAULT_XIDIAN_SYLLABUS.units.length)
  ) {
    return DEFAULT_XIDIAN_SYLLABUS;
  }
  if (
    raw.planId &&
    raw.planId === fallback.planId &&
    Array.isArray(fallback.phases) &&
    fallback.phases.length > 0 &&
    (!hasPhases || (raw.units?.length ?? 0) < (fallback.units?.length ?? 0))
  ) {
    return fallback;
  }

  if (
    hasPhases &&
    hasUnits &&
    hasMilestones &&
    raw.profile?.startDate &&
    raw.profile?.examDate
  ) {
    return raw as SyllabusDocument;
  }

  const normalized = validateAndNormalizeSyllabus(raw as Record<string, unknown>);
  if (normalized.ok) return normalized.syllabus;
  return fallback;
}

const DEFAULT_STUDY_KEYWORDS = [
  '考研', '网课', '高数', '高等数学', '线代', '线性代数', '概率', '数一', '数二', '数三',
  '数学一', '数学二', '机械原理', '841', '408', '数据结构', '计组', '操作系统', '计算机网络',
  '信号与系统', '电路', '模电', '数电', '英语一', '英语二', '长难句', '真题', '阅读理解',
  '政治', '马原', '毛中特', '肖秀荣', '徐涛', '腿姐', '张宇', '武忠祥', '汤家凤', '李永乐',
  '李林', '唐迟', '田静', '王道', '孙桓', 'mooc', '中国大学', '学堂在线', '超星', '学习通',
  '雨课堂', '知到', '智慧树', '慕课', '教程', '课程', '讲义', '强化班', '基础班', '刷题',
  '讲解', '精讲', '微积分', '极限', '导数', '积分', '矩阵', '微分方程', '自由度', '瞬心',
  '齿轮', '凸轮', '连杆', 'lecture', 'course', 'tutorial'
];

const DEFAULT_WHITELIST_PROCESSES = [
  'kyanfocus-desktop.exe',
  'kyanfocus.exe',
  'msedge.exe',
  'chrome.exe',
  'firefox.exe',
  'brave.exe',
  'arc.exe',
  '360chrome.exe',
  'qqbrowser.exe',
  'quark.exe',
  'potplayermini64.exe',
  'potplayermini.exe',
  'vlc.exe',
  'mpv.exe',
  'video.ui.exe',
  'microsoft.media.player.exe',
  'wmplayer.exe',
  'baidunetdisk.exe',
  'alidrive.exe',
  'quarkclouddrive.exe',
  'wemeetapp.exe',
  'dingtalk.exe',
  'classin.exe',
  'cctalk.exe',
  'chaoxing.exe',
  'xiaoetong.exe',
  'code.exe',
  'wps.exe',
  'winword.exe',
  'powerpnt.exe',
  'excel.exe',
  'acrobat.exe',
  'sumatrapdf.exe',
  'foxitpdfreader.exe',
  'cajviewer.exe',
  'obsidian.exe',
  'onenote.exe',
  'notion.exe',
  'typora.exe',
  'xmind.exe',
  'anki.exe',
  'zotero.exe',
  'eudic.exe',
  'youdaodict.exe',
  'matlab.exe',
  'acad.exe',
  'sldworks.exe',
  'snipaste.exe',
  'pixpin.exe'
];

const DEFAULT_GUARD_CONFIG: GuardConfigPayload = {
  enabled: true,
  strictMode: false,
  lectureMode: true,
  whitelistProcesses: DEFAULT_WHITELIST_PROCESSES,
  studyKeywords: DEFAULT_STUDY_KEYWORDS,
  distractionKeywords: [
    'bilibili',
    '哔哩哔哩',
    '抖音',
    '微博',
    '知乎',
    '小红书',
    'youtube',
    'steam',
    '斗鱼',
    '虎牙',
    '英雄联盟',
    '原神'
  ],
  blockedDomains: ['douyin.com', 'weibo.com', 'xiaohongshu.com'],
  enableHostsGuard: false
};

const IDLE_GUARD_SNAPSHOT: GuardSnapshot = {
  active: false,
  stage: 'idle',
  offFocusSeconds: 0,
  warningRemaining: 0,
  cooldownRemaining: 0,
  offenderProcess: '',
  offenderTitle: '',
  hostsActive: false,
  hostsMessage: ''
};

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

function buildInitialVocabCards(): ContextVocabItem[] {
  const today = getRealTodayIso();
  return ENGLISH1_TRICKY_VOCAB.map((entry, idx) => ({
    ...entry,
    masteryLevel: 'fuzzy',
    intervalStep: 0,
    intervalDays: 1,
    reviewCount: 0,
    lastReviewedDate: null,
    nextReviewDate: idx < 4 ? today : addDays(today, Math.floor(idx / 4))
  }));
}

const INITIAL_CONTEXT_VOCAB: ContextVocabItem[] = buildInitialVocabCards();

export const useKyanStore = create<KyanStoreState>()(
  persist(
    (set, get) => ({
      activeTab: 'today',
      todaySubTab: 'tasks',
      themeMode: 'system',
      selectedDate: getRealTodayIso(),
      lastAutoHealedDate: null,
      autoPlanNotice: null,

      activeSyllabus: DEFAULT_XIDIAN_SYLLABUS,
      planUpdatedAt: null,
      lastSyncedAt: null,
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
      contextVocabCards: INITIAL_CONTEXT_VOCAB,
      customPassages: [],
      completedPassageDates: {},
      feynmanNotes: [],
      mockExamLogs: [],

      spotlightOpen: false,
      activeSheet: null,
      draftMistakeImage: null,
      draftMistakePrefill: null,
      draftBindingTarget: null,
      toastMessage: null,

      subjectResources: { math1: [], mech841: [], english1: [], politics: [] },
      taskResources: {},
      minimizeMainOnLaunch: true,
      clipboardWatchEnabled: true,
      autoDrillMinutes: 45,
      activeDrillCard: null,
      formulaDrillCursor: 0,

      guardConfig: DEFAULT_GUARD_CONFIG,
      guardSnapshot: IDLE_GUARD_SNAPSHOT,
      violations: [],
      snipOverlayOpen: false,
      snipSourceImage: null,
      aiRelay: null,
      otaInfo: null,
      otaChecking: false,

      githubSyncConfig: {
        repo: 'icts-hub/kyanfocus-data',
        token: '',
        branch: 'main'
      },
      subscribedPlanUrl: '',
      supabaseConfig: { url: '', anonKey: '', userId: '' },
      syncStatus: 'local_only',
      dirtySyncPending: false,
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

      getSubjectNames: () => {
        const subj = (get().activeSyllabus ?? (syllabusData as unknown as SyllabusDocument)).profile
          ?.subjects;
        return {
          math1: subj?.math1?.name || '数学一',
          mech841: subj?.mech841?.name || '专业课',
          english1: subj?.english1?.name || '英语一',
          politics: subj?.politics?.name || '思想政治理论'
        };
      },

      getFullSchedule: () => {
        const s = get();
        const activeSyl = sanitizeActiveSyllabus(s.activeSyllabus, DEFAULT_XIDIAN_SYLLABUS);
        const base = generateFullSchedule(activeSyl as unknown as Record<string, unknown>, {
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
        const activeSyl = s.activeSyllabus ?? (syllabusData as unknown as SyllabusDocument);
        const planStart = activeSyl.profile?.startDate ?? '2026-12-24';
        const found = schedule.days.find((d) => d.date === s.selectedDate);
        if (found) return found;
        if (s.selectedDate < planStart) {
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

      importActiveSyllabus: (syllabus, resetProgress = false) => {
        const today = getRealTodayIso();
        const start = syllabus.profile.startDate;
        const lastStudy = addDays(syllabus.profile.examDate, -1);
        const nextSelected =
          today >= start && today <= lastStudy ? today : start;

        set((prev) => ({
          activeSyllabus: syllabus,
          selectedDate: nextSelected,
          planUpdatedAt: new Date().toISOString(),
          activeSheet: null,
          ...(resetProgress
            ? {
                completedTaskIds: {},
                skippedTaskIds: {},
                scheduleOverrides: {},
                shelvedRanges: [],
                overloadDates: {},
                actualMinutesByDate: {}
              }
            : { scheduleOverrides: {} }),
          autoPlanNotice: `已切换计划「${syllabus.planName ?? syllabus.profile.targetUniversity}」（${syllabus.profile.startDate} → ${syllabus.profile.examDate}）`
        }));

        get().showToast(`已导入计划「${syllabus.planName ?? syllabus.profile.targetUniversity}」并触发双端同步`);
        void get().pushCloudPlanSnapshot();
      },

      importPlanFromStaticUrl: async (url, resetProgress = true) => {
        const s = get();
        const fetched = await fetchStaticPlanFromUrl(url, s.otaMirrorPrefix);
        if (!fetched.ok || !fetched.text) {
          s.showToast(fetched.error ?? '静态计划拉取失败');
          return { ok: false, error: fetched.error };
        }
        const parsed = parseImportedSyllabus(fetched.text);
        if (!parsed.ok) {
          s.showToast(parsed.error);
          return { ok: false, error: parsed.error };
        }
        set({ subscribedPlanUrl: url.trim() });
        get().importActiveSyllabus(parsed.syllabus, resetProgress);
        return { ok: true };
      },

      scheduleAutoCloudPush: () => {
        const s = get();
        const hasCloud =
          isGitHubSyncConfigured(s.githubSyncConfig) ||
          Boolean(s.supabaseConfig.url && s.supabaseConfig.anonKey && s.supabaseConfig.userId);
        if (!hasCloud) return;
        set({ dirtySyncPending: true });
        if (autoPushDebounceTimer) clearTimeout(autoPushDebounceTimer);
        autoPushDebounceTimer = setTimeout(() => {
          autoPushDebounceTimer = null;
          void get().pushCloudPlanSnapshot();
        }, 800);
      },

      pushCloudPlanSnapshot: async () => {
        const s = get();
        const hasGh = isGitHubSyncConfigured(s.githubSyncConfig);
        const hasSb = Boolean(s.supabaseConfig.url && s.supabaseConfig.anonKey && s.supabaseConfig.userId);
        if (!hasGh && !hasSb) return;

        set({ syncStatus: 'syncing' });
        const syl = s.activeSyllabus ?? (syllabusData as unknown as SyllabusDocument);
        const nowIso = new Date().toISOString();
        const payload = {
          plan_id: syl.planId ?? 'custom-plan',
          plan_name: syl.planName ?? `${syl.profile.targetUniversity} · ${syl.profile.targetSchool}`,
          target_university: syl.profile.targetUniversity,
          target_school: syl.profile.targetSchool,
          start_date: syl.profile.startDate,
          exam_date: syl.profile.examDate,
          syllabus_json: syl as unknown as Record<string, unknown>,
          shelved_ranges: s.shelvedRanges,
          overload_dates: s.overloadDates,
          completed_task_ids: s.completedTaskIds,
          actual_minutes_by_date: s.actualMinutesByDate,
          mistakes_snapshot: s.mistakes.map((m) => ({
            ...m,
            imageDataUrl: null // keep cloud JSON lightweight
          })),
          updated_by: 'desktop_win' as const
        };

        let anySynced = false;
        let syncedAt = nowIso;

        if (hasGh) {
          const ghRes = await pushGitHubSyncState(s.githubSyncConfig, {
            ...payload,
            thoughts_snapshot: s.thoughts as unknown as Array<Record<string, unknown>>,
            energy_logs_snapshot: s.energyLogs as unknown as Array<Record<string, unknown>>,
            feynman_notes_snapshot: s.feynmanNotes as unknown as Array<Record<string, unknown>>,
            mock_exam_logs_snapshot: s.mockExamLogs as unknown as Array<Record<string, unknown>>,
            context_vocab_snapshot: s.contextVocabCards as unknown as Array<Record<string, unknown>>,
            custom_passages_snapshot: s.customPassages as unknown as Array<Record<string, unknown>>,
            completed_passage_dates: s.completedPassageDates,
            sessions_snapshot: s.sessions.slice(0, 60) as unknown as Array<Record<string, unknown>>,
            updated_at: nowIso
          });
          if (ghRes.synced) {
            anySynced = true;
            syncedAt = ghRes.updatedAt ?? nowIso;
          }
        }

        if (hasSb) {
          const sbRes = await pushPlanProfileOptimistic(s.supabaseConfig, payload);
          if (sbRes.synced) {
            anySynced = true;
            syncedAt = sbRes.updatedAt ?? syncedAt;
          }
        }

        if (anySynced) {
          set({
            syncStatus: 'synced',
            dirtySyncPending: false,
            lastSyncedAt: syncedAt,
            planUpdatedAt: syncedAt
          });
        } else {
          set({ syncStatus: 'error', dirtySyncPending: true });
        }
      },

      checkRemoteSyncPulse: async (force = false) => {
        const s = get();
        if (!isGitHubSyncConfigured(s.githubSyncConfig)) return null;

        // Flush any queued offline edits automatically when connectivity returns
        if (s.dirtySyncPending && s.syncStatus !== 'syncing') {
          await s.pushCloudPlanSnapshot();
          return null;
        }

        const res = await pollGitHubSyncPulse(s.githubSyncConfig, force);
        if (!res.ok) {
          return res.retryAfterMs ?? null;
        }
        if (res.notModified) {
          if (s.syncStatus !== 'synced' && !s.dirtySyncPending) {
            set({ syncStatus: 'synced' });
          }
          return null;
        }
        if (res.missing) {
          // Legacy repo without sync-pulse.json yet -> fall back to full pull once
          await s.pullCloudPlanSnapshot(true);
          return null;
        }

        const pulse = res.pulse;
        if (!pulse) return null;

        // Peer (Android) pushed a new stateSha -> auto-pull silently, zero user clicks!
        if (
          pulse.updatedBy !== 'desktop_win' &&
          pulse.stateSha &&
          pulse.stateSha !== getLastKnownStateSha()
        ) {
          const full = await pullGitHubSyncStateIfModified(s.githubSyncConfig, true);
          if (full.ok && full.snapshot) {
            get().applyRemotePlanProfile({
              user_id: 'github-sync',
              ...full.snapshot
            });
          }
        } else if (!getLastKnownStateSha() && pulse.stateSha) {
          // First connect on this device: pull latest state if newer than local
          await s.pullCloudPlanSnapshot(true);
        } else if (s.syncStatus !== 'synced') {
          set({ syncStatus: 'synced' });
        }
        return null;
      },

      pullCloudPlanSnapshot: async (silent = false) => {
        const s = get();
        const hasGh = isGitHubSyncConfigured(s.githubSyncConfig);
        const hasSb = Boolean(s.supabaseConfig.url && s.supabaseConfig.anonKey && s.supabaseConfig.userId);

        if (!hasGh && !hasSb) {
          if (!silent) s.showToast('请先在设置中配置 GitHub 私有仓同步（推荐）或粘贴配对码');
          return;
        }

        if (hasGh) {
          if (!silent) set({ syncStatus: 'syncing' });
          const res = await pullGitHubSyncStateIfModified(s.githubSyncConfig, !silent);
          if (!res.ok) {
            set({ syncStatus: 'error' });
            if (!silent) s.showToast(`GitHub 同步失败：${res.error ?? '请检查仓库名与 Token 权限'}`);
            return;
          }
          if (res.notModified) {
            set({ syncStatus: 'synced' });
            return;
          }
          if (res.missing) {
            await s.pushCloudPlanSnapshot();
            if (!silent) s.showToast('已首次初始化私有数据仓 sync-state.json，手机端可即时同步');
            return;
          }
          if (res.snapshot) {
            const remoteTs = Date.parse(res.snapshot.updated_at || '');
            const localTs = Date.parse(s.planUpdatedAt || '');
            if (!localTs || remoteTs > localTs) {
              s.applyRemotePlanProfile({
                user_id: 'github-sync',
                ...res.snapshot
              });
              if (!silent) s.showToast(`已从 GitHub 私有仓拉取最新计划「${res.snapshot.plan_name}」`);
            } else if (!silent) {
              await s.pushCloudPlanSnapshot();
              s.showToast('本地为最新版本，已同步写入 GitHub 私有仓');
            } else {
              set({ syncStatus: 'synced' });
            }
          }
          return;
        }

        set({ syncStatus: 'syncing' });
        const res = await pullPlanProfileOnce(s.supabaseConfig);
        if (!res.ok) {
          set({ syncStatus: 'error' });
          if (!silent) s.showToast(`云端拉取失败：${res.error ?? '请检查网络或 user_plan_profiles 表'}`);
          return;
        }
        if (res.row) {
          const remoteTs = Date.parse(res.row.updated_at || '');
          const localTs = Date.parse(s.planUpdatedAt || '');
          if (!localTs || remoteTs > localTs) {
            s.applyRemotePlanProfile(res.row);
            if (!silent) s.showToast(`已从云端拉取最新计划「${res.row.plan_name}」`);
          } else {
            await s.pushCloudPlanSnapshot();
            if (!silent) s.showToast('本地为最新版本，已同步推送至云端供手机端拉取');
          }
        } else {
          await s.pushCloudPlanSnapshot();
          if (!silent) s.showToast('已将当前完整计划与进度首次推送至云端，手机端可即时同步');
        }
      },

      applyRemotePlanProfile: (row) => {
        const s = get();
        const incomingSyl = row.syllabus_json as unknown as SyllabusDocument | undefined;
        const safeFallback = sanitizeActiveSyllabus(s.activeSyllabus, DEFAULT_XIDIAN_SYLLABUS);
        const nextSyllabus = incomingSyl
          ? sanitizeActiveSyllabus(incomingSyl, safeFallback)
          : safeFallback;
        const localPhotoById = new Map<string, string | null | undefined>();
        for (const m of s.mistakes) {
          if (m.imageDataUrl) localPhotoById.set(m.id, m.imageDataUrl);
        }
        const nextMistakes = Array.isArray(row.mistakes_snapshot) && row.mistakes_snapshot.length > 0
          ? (row.mistakes_snapshot as unknown as MistakeItem[]).map((m) => ({
              ...m,
              imageDataUrl: m.imageDataUrl ?? localPhotoById.get(m.id) ?? null
            }))
          : s.mistakes;
        const nextThoughts =
          Array.isArray(row.thoughts_snapshot) && row.thoughts_snapshot.length > 0
            ? (row.thoughts_snapshot as unknown as ThoughtItem[])
            : s.thoughts;
        const nextEnergy =
          Array.isArray(row.energy_logs_snapshot) && row.energy_logs_snapshot.length > 0
            ? (row.energy_logs_snapshot as unknown as EnergyLogEntry[])
            : s.energyLogs;
        const nextFeynman =
          Array.isArray(row.feynman_notes_snapshot) && row.feynman_notes_snapshot.length > 0
            ? (row.feynman_notes_snapshot as unknown as FeynmanNoteEntry[])
            : s.feynmanNotes;
        const nextMocks =
          Array.isArray(row.mock_exam_logs_snapshot) && row.mock_exam_logs_snapshot.length > 0
            ? (row.mock_exam_logs_snapshot as unknown as MockExamRecord[])
            : s.mockExamLogs;
        const nextVocab =
          Array.isArray(row.context_vocab_snapshot) && row.context_vocab_snapshot.length > 0
            ? (row.context_vocab_snapshot as unknown as ContextVocabItem[])
            : s.contextVocabCards;
        const nextPassages =
          Array.isArray(row.custom_passages_snapshot) && row.custom_passages_snapshot.length > 0
            ? (row.custom_passages_snapshot as unknown as VocabPassage[])
            : s.customPassages;
        const nextCompletedPassages =
          row.completed_passage_dates && typeof row.completed_passage_dates === 'object'
            ? { ...s.completedPassageDates, ...row.completed_passage_dates }
            : s.completedPassageDates;

        // Merge incoming sessions (e.g. mobile focus-lock sessions) by unique ID without dropping local history
        let nextSessions = s.sessions;
        if (Array.isArray(row.sessions_snapshot) && row.sessions_snapshot.length > 0) {
          const byId = new Map<string, FocusSessionRecord>();
          for (const rec of s.sessions) byId.set(rec.id, rec);
          for (const rec of row.sessions_snapshot as unknown as FocusSessionRecord[]) {
            if (rec?.id) byId.set(rec.id, rec);
          }
          nextSessions = Array.from(byId.values()).sort((a, b) =>
            (b.startedAt || '').localeCompare(a.startedAt || '')
          );
        }

        // Merge actual_minutes_by_date taking max per subject/day so mobile minutes add cleanly without zeroing desktop
        const incomingActual = (row.actual_minutes_by_date ?? {}) as Record<
          string,
          Record<SubjectCode, number>
        >;
        const mergedActual: Record<string, Record<SubjectCode, number>> = {
          ...s.actualMinutesByDate
        };
        for (const [dt, rec] of Object.entries(incomingActual)) {
          const prev = mergedActual[dt] ?? { math1: 0, mech841: 0, english1: 0, politics: 0 };
          mergedActual[dt] = {
            math1: Math.max(prev.math1 ?? 0, rec?.math1 ?? 0),
            mech841: Math.max(prev.mech841 ?? 0, rec?.mech841 ?? 0),
            english1: Math.max(prev.english1 ?? 0, rec?.english1 ?? 0),
            politics: Math.max(prev.politics ?? 0, rec?.politics ?? 0)
          };
        }

        // Merge completed task IDs & auto-close matching English vocab task when Android auto-vocab link reached threshold
        const nextCompletedTaskIds: Record<string, boolean> = {
          ...s.completedTaskIds,
          ...(row.completed_task_ids ?? {})
        };
        const autoVocabSessions = nextSessions.filter(
          (rec) =>
            typeof rec.id === 'string' &&
            rec.id.startsWith('fs-mob-auto-vocab-') &&
            rec.subject === 'english1' &&
            (rec.actualSeconds ?? 0) >= 600
        );
        if (autoVocabSessions.length > 0) {
          const previewSched = generateFullSchedule(
            nextSyllabus as unknown as Record<string, unknown>,
            {
              overloadDates: (row.overload_dates as Record<string, OverloadMode>) ?? s.overloadDates,
              shelvedRanges: Array.isArray(row.shelved_ranges) ? row.shelved_ranges : s.shelvedRanges,
              mistakeCards: nextMistakes,
              asOfDate: s.selectedDate,
              autoCalendar: true
            }
          );
          for (const rec of autoVocabSessions) {
            const day = previewSched.days.find((d) => d.date === rec.planDate);
            if (!day) continue;
            const vocabTask =
              day.tasks.find(
                (t) =>
                  t.subject === 'english1' &&
                  t.tier === 'core' &&
                  (t.title.includes('词') ||
                    t.title.includes('背') ||
                    (t.unitKey ?? '').includes('vocab'))
              ) ?? day.tasks.find((t) => t.subject === 'english1' && t.tier === 'core');
            if (vocabTask) {
              nextCompletedTaskIds[vocabTask.id] = true;
            }
          }
        }

        set({
          activeSyllabus: nextSyllabus,
          shelvedRanges: Array.isArray(row.shelved_ranges) ? row.shelved_ranges : s.shelvedRanges,
          overloadDates: (row.overload_dates as Record<string, OverloadMode>) ?? s.overloadDates,
          completedTaskIds: nextCompletedTaskIds,
          actualMinutesByDate: mergedActual,
          mistakes: nextMistakes,
          thoughts: nextThoughts,
          energyLogs: nextEnergy,
          feynmanNotes: nextFeynman,
          mockExamLogs: nextMocks,
          contextVocabCards: nextVocab,
          customPassages: nextPassages,
          completedPassageDates: nextCompletedPassages,
          sessions: nextSessions,
          planUpdatedAt: row.updated_at,
          lastSyncedAt: new Date().toISOString(),
          dirtySyncPending: false,
          syncStatus: 'synced'
        });
        get().showToast(
          autoVocabSessions.length > 0
            ? `已同步手机端进度（含背词 App 无感消环 · ${row.plan_name}）`
            : `已自动同步来自手机端的最新进度（${row.plan_name}）`
        );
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
          actualMinutesByDate: { ...s.actualMinutesByDate, [task.planDate]: dayActual },
          planUpdatedAt: new Date().toISOString()
        });
        get().scheduleAutoCloudPush();
      },

      toggleOverloadMode: (date, mode) => {
        const current = get().overloadDates[date] ?? 'normal';
        const nextMode: OverloadMode = mode ?? (current === 'normal' ? 'exam_week' : 'normal');
        set({
          overloadDates: { ...get().overloadDates, [date]: nextMode },
          planUpdatedAt: new Date().toISOString()
        });
        get().showToast(
          nextMode === 'normal'
            ? `${date} 已恢复标准备考强度`
            : `${date} 已切换为「${nextMode === 'exam_week' ? '期末周' : '满课实验'}」保底降载模式`
        );
        get().scheduleAutoCloudPush();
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
          activeSheet: null,
          planUpdatedAt: new Date().toISOString()
        });
        get().showToast(
          strategy === 'defer_next_day'
            ? `已顺延 ${res.movedTasks.length} 项任务至明日，并压缩 ${res.compressedFlexibleTasks.length} 项弹性任务`
            : `已将未完成核心量均匀分摊至未来 ${res.movedTasks.length} 个常规学习切片`
        );
        get().scheduleAutoCloudPush();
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
          planUpdatedAt: new Date().toISOString(),
          autoPlanNotice: `已搁置 ${daysCount} 天（${shelveStartDate} ~ ${shelveEndDate}），全部考纲已从 ${resumeDate} 零欠账重新排程`
        });
        get().showToast(`已搁置 ${daysCount} 天 · 计划将于 ${resumeDate} 自动恢复并重排`);
        void get().pushCloudPlanSnapshot();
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
          planUpdatedAt: new Date().toISOString(),
          autoPlanNotice: `已将过去 ${daysCount} 天归档为搁置期，全部剩余计划已从 ${targetResume} 零负担重新排程`
        });
        get().showToast(`旧欠账已清零 · 从 ${targetResume} 开启全新重排节奏`);
        void get().pushCloudPlanSnapshot();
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
          planUpdatedAt: new Date().toISOString(),
          autoPlanNotice: `已于 ${resumeDate} 提前结束搁置，剩余考纲已无缝重排`
        });
        get().showToast(`已从 ${resumeDate} 提前恢复学习并重排计划`);
        void get().pushCloudPlanSnapshot();
      },

      startFocus: ({ taskId = null, title, subject, minutes, mode = 'standard', activityType }) => {
        const sessionId = uid('fs');
        const startedAt = new Date().toISOString();
        const planDate = get().selectedDate;
        const resolvedActivity = activityType ?? inferSessionActivityType(title, mode);

        // Optimistic UI: zero spinner, instant start!
        set({
          activeFocus: {
            sessionId,
            taskId,
            taskTitle: title,
            subject,
            mode,
            activityType: resolvedActivity,
            plannedSeconds: Math.max(60, Math.round(minutes * 60)),
            elapsedSeconds: 0,
            paused: false,
            startedAt,
            warningPreview15s: false
          },
          breakCountdownSeconds: 0,
          spotlightOpen: false,
          activeSheet: null,
          guardSnapshot: get().guardConfig.enabled
            ? {
                ...IDLE_GUARD_SNAPSHOT,
                active: true,
                stage: 'monitoring',
                hostsActive: get().guardConfig.enableHostsGuard,
                hostsMessage: get().guardConfig.enableHostsGuard
                  ? 'hosts 屏蔽保护已激活'
                  : 'Win32 前台窗口监控运行中'
              }
            : IDLE_GUARD_SNAPSHOT
        });

        if (get().guardConfig.enabled) {
          void startFocusGuard(get().guardConfig).then((snap) => {
            if (snap) set({ guardSnapshot: snap });
          });
        }

        if (isGitHubSyncConfigured(get().githubSyncConfig)) {
          const endsAt = new Date(Date.now() + Math.max(60, Math.round(minutes * 60)) * 1000).toISOString();
          void pushGitHubFocusLock(get().githubSyncConfig, {
            active: true,
            origin: 'desktop_win',
            sessionId,
            subject,
            taskTitle: title,
            plannedMinutes: minutes,
            startedAt,
            endsAt,
            updatedAt: startedAt
          }).then((r) => {
            if (r.synced) set({ syncStatus: 'synced' });
          });
        }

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
          activityType: af.activityType ?? inferSessionActivityType(af.taskTitle, af.mode),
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
          guardSnapshot: IDLE_GUARD_SNAPSHOT,
          activeSheet: trigger.shouldPrompt
            ? 'microStart'
            : !interrupted && hasPendingThoughts
            ? 'thought'
            : null
        });

        void stopFocusGuard();

        if (isGitHubSyncConfigured(s.githubSyncConfig)) {
          void pushGitHubFocusLock(s.githubSyncConfig, {
            active: false,
            origin: 'desktop_win',
            sessionId: record.id,
            subject: record.subject,
            taskTitle: record.taskTitle,
            plannedMinutes: record.plannedMinutes,
            startedAt: record.startedAt,
            endsAt: endedAt,
            updatedAt: endedAt
          });
        }
        void get().pushCloudPlanSnapshot();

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
        if (!interrupted) {
          void sendWindowsNotificationNative(
            'KyanFocus · 本轮专注已完成',
            `已完成「${record.taskTitle}」（+${earnedMinutes} 分钟），进入 5 分钟休息时间。`
          );
          // Auto-pop 1 due Ebbinghaus mistake or formula drill into the floating Island at break transition
          const hasDue = get().mistakes.some(
            (m) => !m.archived && m.nextReviewDate <= get().selectedDate
          );
          if (hasDue) {
            get().triggerActiveDrill(record.subject, false);
          }
        }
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
        get().scheduleAutoCloudPush();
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
        get().scheduleAutoCloudPush();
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
        get().scheduleAutoCloudPush();
      },

      toggleThoughtDone: (id) => {
        set({
          thoughts: get().thoughts.map((t) =>
            t.id === id ? { ...t, status: t.status === 'done' ? 'pending' : 'done' } : t
          )
        });
        get().scheduleAutoCloudPush();
      },

      saveEnergyLog: (entry) => {
        const others = get().energyLogs.filter((e) => e.date !== entry.date);
        set({ energyLogs: [entry, ...others] });
        get().showToast(`${entry.date} 精力与复盘记录已保存`);
        get().scheduleAutoCloudPush();
      },

      updateGitHubSyncConfig: (githubSyncConfig) =>
        set((prev) => ({
          githubSyncConfig,
          syncStatus:
            isGitHubSyncConfigured(githubSyncConfig) ||
            (prev.supabaseConfig.url && prev.supabaseConfig.anonKey)
              ? 'synced'
              : 'local_only'
        })),

      updateSubscribedPlanUrl: (subscribedPlanUrl) => set({ subscribedPlanUrl }),

      updateSupabaseConfig: (supabaseConfig) =>
        set((prev) => ({
          supabaseConfig,
          syncStatus:
            isGitHubSyncConfigured(prev.githubSyncConfig) ||
            (supabaseConfig.url && supabaseConfig.anonKey)
              ? 'synced'
              : 'local_only'
        })),

      updateWebAiUrl: (webAiUrl) => set({ webAiUrl }),
      updateOtaMirrorPrefix: (otaMirrorPrefix) => set({ otaMirrorPrefix }),

      updateGuardConfig: (partial) => {
        const next: GuardConfigPayload = { ...get().guardConfig, ...partial };
        set({ guardConfig: next });
        if (get().activeFocus || get().guardSnapshot.active) {
          void updateFocusGuardConfigNative(next).then((snap) => {
            if (snap) set({ guardSnapshot: snap });
          });
        }
      },

      allowCurrentOffenderAsStudy: async () => {
        const s = get();
        const snap = s.guardSnapshot;
        const proc = (snap.offenderProcess || '').trim();
        const title = (snap.offenderTitle || '').trim();
        const procLower = proc.toLowerCase();
        const browsers = new Set([
          'msedge.exe',
          'chrome.exe',
          'firefox.exe',
          'brave.exe',
          'arc.exe',
          '360chrome.exe',
          '360se.exe',
          'qqbrowser.exe',
          'quark.exe'
        ]);

        // Permanently remember non-browser lecture players/apps in whitelist
        if (proc && !browsers.has(procLower)) {
          const exists = s.guardConfig.whitelistProcesses.some(
            (w) => w.toLowerCase() === procLower
          );
          if (!exists) {
            const nextCfg: GuardConfigPayload = {
              ...s.guardConfig,
              whitelistProcesses: [...s.guardConfig.whitelistProcesses, proc]
            };
            set({ guardConfig: nextCfg });
            void updateFocusGuardConfigNative(nextCfg);
          }
        }

        const native = await allowOffenderAsStudyNative(proc || undefined, title || undefined);
        const af = s.activeFocus;
        set({
          activeFocus: af ? { ...af, warningPreview15s: false } : null,
          guardSnapshot: native ?? {
            ...snap,
            stage: af ? 'monitoring' : 'idle',
            offFocusSeconds: 0,
            warningRemaining: 0,
            cooldownRemaining: 0,
            offenderProcess: '',
            offenderTitle: ''
          }
        });
        s.showToast(
          proc
            ? `已将「${proc}」标为网课/学习窗口并放行，本轮不再拦截`
            : '已放行当前网课窗口，安心继续听课'
        );
      },

      syncGuardSnapshotFromNative: (snap) => set({ guardSnapshot: snap }),

      tickGuardSecond: () => {
        const snap = get().guardSnapshot;
        if (snap.stage === 'warning_15s') {
          if (snap.warningRemaining > 1) {
            set({
              guardSnapshot: {
                ...snap,
                offFocusSeconds: snap.offFocusSeconds + 1,
                warningRemaining: snap.warningRemaining - 1
              }
            });
          } else {
            // Escalate seamlessly at 30s -> Full-screen Screen Time Blocker with 30s cooldown
            set({
              guardSnapshot: {
                ...snap,
                stage: 'locked_30s',
                offFocusSeconds: 30,
                warningRemaining: 0,
                cooldownRemaining: 30
              }
            });
          }
        } else if (snap.stage === 'locked_30s' && snap.cooldownRemaining > 0) {
          set({
            guardSnapshot: {
              ...snap,
              cooldownRemaining: snap.cooldownRemaining - 1
            }
          });
        }
      },

      simulateGuardEscalation: async (stage) => {
        const offenderProcess = 'msedge.exe';
        const offenderTitle = '哔哩哔哩 (゜-゜)つロ 干杯~ - bilibili';
        const native = await triggerGuardSimulationNative(stage, offenderProcess, offenderTitle);
        if (native) {
          set({ guardSnapshot: native });
          return;
        }
        // Interactive browser-preview simulation matching exact Rust 15s / 30s escalation
        set({
          guardSnapshot: {
            active: true,
            stage,
            offFocusSeconds: stage === 'locked_30s' ? 30 : stage === 'warning_15s' ? 15 : 0,
            warningRemaining: stage === 'warning_15s' ? 15 : 0,
            cooldownRemaining: stage === 'locked_30s' ? 30 : 0,
            offenderProcess: stage === 'monitoring' ? '' : offenderProcess,
            offenderTitle: stage === 'monitoring' ? '' : offenderTitle,
            hostsActive: get().guardConfig.enableHostsGuard,
            hostsMessage: '浏览器预览模拟监督引擎'
          }
        });
      },

      resumeFromScreenTimeLock: async () => {
        const native = await resumeFromLockNative();
        set({
          guardSnapshot: native ?? {
            ...get().guardSnapshot,
            stage: get().activeFocus ? 'monitoring' : 'idle',
            offFocusSeconds: 0,
            warningRemaining: 0,
            cooldownRemaining: 0,
            offenderProcess: '',
            offenderTitle: ''
          }
        });
        get().showToast('已解除拦截遮罩，欢迎回到学习节奏');
      },

      confirmForcedAbandonFromLock: async (reason) => {
        const cleanReason = reason.trim();
        const snap = get().guardSnapshot;
        if (snap.cooldownRemaining > 0) {
          return { ok: false, error: `请等待冷静期倒计时结束（还剩 ${snap.cooldownRemaining} 秒）` };
        }
        if (cleanReason.length < 15) {
          return { ok: false, error: `放弃理由至少需要 15 个字（当前 ${cleanReason.length} 字）` };
        }

        const nativeRes = await unlockWithAbandonReasonNative(cleanReason);
        if (!nativeRes.ok) {
          return { ok: false, error: nativeRes.error };
        }

        const s = get();
        const violation: ViolationRecord = {
          id: uid('vl'),
          sessionId: s.activeFocus?.sessionId ?? null,
          planDate: s.selectedDate,
          device: 'desktop_win',
          violationType: 'forced_abandon',
          offenderProcess: snap.offenderProcess || null,
          offenderTitle: snap.offenderTitle || null,
          warningDurationSec: Math.max(30, snap.offFocusSeconds),
          cooldownCompleted: true,
          abandonReason: cleanReason,
          createdAt: new Date().toISOString()
        };

        set({
          violations: [violation, ...s.violations],
          guardSnapshot: IDLE_GUARD_SNAPSHOT
        });

        void pushViolationLogOptimistic(s.supabaseConfig, violation);

        if (s.activeFocus) {
          s.finishFocus(true, cleanReason);
        } else {
          // Even outside an active session, record an irreversible red-marked entry on today's timeline
          const redRec: FocusSessionRecord = {
            id: uid('fs-ab'),
            taskId: null,
            taskTitle: '强制放弃留痕',
            planDate: s.selectedDate,
            subject: 'math1',
            mode: 'standard',
            plannedMinutes: 30,
            actualSeconds: 60,
            status: 'abandoned',
            startedAt: new Date().toISOString(),
            endedAt: new Date().toISOString(),
            interrupted: true,
            hasRedMark: true,
            abandonReason: cleanReason
          };
          set({ sessions: [redRec, ...get().sessions] });
          s.showToast('已存档放弃理由并留下不可删除红标');
        }
        return { ok: true };
      },

      openSnipCapture: async () => {
        const cap = await captureScreenForSnip();
        set({ snipSourceImage: cap.dataUrl, snipOverlayOpen: true });
      },

      closeSnipOverlay: () => set({ snipOverlayOpen: false }),
      setSnipSourceImage: (dataUrl) => set({ snipSourceImage: dataUrl }),

      startAiClipboardRelay: async ({ croppedDataUrl, scenario }) => {
        const copied = await copyImageToClipboardBridge(croppedDataUrl);
        await openWebAiUrlBridge(get().webAiUrl || 'https://gemini.google.com/app');

        set({
          snipOverlayOpen: false,
          aiRelay: {
            imageDataUrl: croppedDataUrl,
            scenarioId: scenario.id,
            subject: scenario.subject,
            scenarioLabel: scenario.shortLabel,
            promptText: scenario.prompt,
            step: 'image_copied',
            startedAt: new Date().toISOString()
          }
        });

        get().showToast(
          copied
            ? `已复制题目截图并唤起网页 AI · Ctrl+V 贴图后按 Alt+V 切为「${scenario.shortLabel}」提示词`
            : '已唤起网页 AI · 请点击灵动岛一键切换预设提示词'
        );
      },

      switchAiRelayToPrompt: async () => {
        const relay = get().aiRelay;
        if (!relay) return;
        await copyTextToClipboardBridge(relay.promptText);
        set({ aiRelay: { ...relay, step: 'prompt_copied' } });
        get().showToast('已将预设提示词写入剪贴板 · 回到网页 AI 按 Ctrl+V 直接发送');
      },

      flowbackAiRelayToMistake: () => {
        const relay = get().aiRelay;
        if (!relay) return;
        set({
          aiRelay: null,
          activeSheet: 'mistake',
          draftMistakeImage: relay.imageDataUrl,
          draftMistakePrefill: {
            subject: relay.subject,
            bookRef: `${relay.scenarioLabel} · AI 复盘题`
          }
        });
      },

      dismissAiRelay: () => set({ aiRelay: null }),

      checkOtaUpdate: async (silent = false) => {
        set({ otaChecking: true });
        const info = await checkForOtaUpdate(get().otaMirrorPrefix);
        set({ otaInfo: info, otaChecking: false });
        if (!silent) {
          get().showToast(
            info.available
              ? `发现新版 KyanFocus v${info.latestVersion}，可在更新面板一键安全升级`
              : info.error
              ? `检测失败：${info.error}`
              : `当前 v${info.currentVersion} 已是最新`
          );
        }
      },

      openBindingSheet: (params) =>
        set({ activeSheet: 'workspace', draftBindingTarget: params }),

      addResourceBinding: ({ subject, unitKey, label, target }) => {
        const cleanTarget = target.trim();
        if (!cleanTarget) return;
        const item: ResourceBinding = {
          id: uid('res'),
          label: label.trim() || cleanTarget,
          target: cleanTarget
        };
        if (unitKey) {
          const prev = get().taskResources[unitKey] ?? [];
          set({
            taskResources: {
              ...get().taskResources,
              [unitKey]: [item, ...prev]
            }
          });
        } else {
          const prev = get().subjectResources[subject] ?? [];
          set({
            subjectResources: {
              ...get().subjectResources,
              [subject]: [item, ...prev]
            }
          });
        }
        get().showToast(`已绑定：${item.label}`);
      },

      removeResourceBinding: ({ subject, unitKey, id }) => {
        if (unitKey) {
          const next = (get().taskResources[unitKey] ?? []).filter((r) => r.id !== id);
          set({ taskResources: { ...get().taskResources, [unitKey]: next } });
        } else {
          const next = (get().subjectResources[subject] ?? []).filter((r) => r.id !== id);
          set({ subjectResources: { ...get().subjectResources, [subject]: next } });
        }
      },

      getResourcesForTask: (subject, unitKey) => {
        const s = get();
        const uList = unitKey ? s.taskResources[unitKey] ?? [] : [];
        const sList = s.subjectResources[subject] ?? [];
        return [...uList, ...sList];
      },

      launchTaskWorkspaceAndFocus: async (task) => {
        const s = get();
        s.startFocus({
          taskId: task.id,
          title: task.title,
          subject: task.subject,
          minutes: Math.min(task.estimatedMinutes, 60)
        });
        const bindings = s.getResourcesForTask(task.subject, task.unitKey);
        if (bindings.length > 0) {
          const res = await launchStudyWorkspaceNative(
            bindings.map((b) => b.target),
            s.minimizeMainOnLaunch
          );
          s.showToast(res.message);
        }
      },

      setMinimizeMainOnLaunch: (minimizeMainOnLaunch) => set({ minimizeMainOnLaunch }),

      setClipboardWatchEnabled: (clipboardWatchEnabled) => {
        set({ clipboardWatchEnabled });
        void setClipboardWatchEnabledNative(clipboardWatchEnabled);
      },

      setAutoDrillMinutes: (autoDrillMinutes) => set({ autoDrillMinutes }),

      triggerActiveDrill: (preferSubject, openSheetInMain = false) => {
        const s = get();
        const subjectNames = s.getSubjectNames();
        const today = s.selectedDate;
        const currentId = s.activeDrillCard?.id;

        // 0. Morning priority: yesterday's unreviewed 60s Feynman bullets
        const pendingFeynman = s.feynmanNotes.find(
          (f) => f.date < today && !f.reviewedNextDay && `feynman-${f.date}` !== currentId
        );

        // 1. Prioritize due Ebbinghaus mistake cards
        const duePool = s.mistakes.filter(
          (m) => !m.archived && m.nextReviewDate <= today && m.id !== currentId
        );
        const preferredDue = preferSubject
          ? duePool.find((m) => m.subject === preferSubject) ?? duePool[0]
          : duePool[0];

        // 2. Due English-1 tricky context vocab cards
        const dueVocabPool = s.contextVocabCards.filter(
          (v) => v.nextReviewDate <= today && v.id !== currentId
        );

        let card: ActiveRecallCardPayload | null = null;
        if (pendingFeynman && !preferSubject) {
          card = {
            id: `feynman-${pendingFeynman.date}`,
            kind: 'feynman',
            subject: 'math1',
            subjectLabel: '昨日费曼复盘',
            title: `${pendingFeynman.date} 睡前三行盲写`,
            prompt: '合上笔记，先在脑中复述昨天写下的 3 条核心突破与易错点。',
            answer: pendingFeynman.bullets
              .filter(Boolean)
              .map((b, i) => `${i + 1}. ${b}`)
              .join('  ｜  '),
            note: '晨起首张热身卡 · 核对完成后自动归档',
            imageDataUrl: null
          };
        } else if (preferredDue) {
          card = {
            id: preferredDue.id,
            kind: 'mistake',
            subject: preferredDue.subject,
            subjectLabel: subjectNames[preferredDue.subject],
            title: `${preferredDue.bookRef}${preferredDue.pageNo ? ` P${preferredDue.pageNo}` : ''}${preferredDue.questionNo ? ` #${preferredDue.questionNo}` : ''}`,
            prompt:
              preferredDue.errorCause || preferredDue.errorTags.length > 0
                ? `白纸盲做：回忆切入思路（错因：${preferredDue.errorCause ?? preferredDue.errorTags.join(' / ')}）`
                : '不看解析，先在白纸上写出第一步变形/受力图与核心定理。',
            answer: preferredDue.coreInsight,
            note: `已复查 ${preferredDue.reviewCount} 次 · 当前间隔 ${preferredDue.intervalDays} 天`,
            imageDataUrl: preferredDue.imageDataUrl ?? null
          };
        } else if (
          dueVocabPool.length > 0 &&
          (!preferSubject || preferSubject === 'english1')
        ) {
          const v = dueVocabPool[0];
          card = {
            id: v.id,
            kind: 'vocab',
            subject: 'english1',
            subjectLabel: '英语一 · 熟词僻义',
            title: `${v.word}（常见义：${v.familiarMeaning}）`,
            prompt: `真题语境：${v.example}`,
            answer: `考研僻义：${v.examMeaning}`,
            note: v.logicTip,
            imageDataUrl: null
          };
        } else {
          // 3. Fall back to high-yield 2028 Math 1 / 841 / English 1 formula & concept recall deck
          const pool = preferSubject
            ? BUILTIN_FORMULA_CARDS.filter((c) => c.subject === preferSubject)
            : BUILTIN_FORMULA_CARDS;
          const activePool = pool.length > 0 ? pool : BUILTIN_FORMULA_CARDS;
          const idx = s.formulaDrillCursor % activePool.length;
          const picked = activePool[idx];
          set({ formulaDrillCursor: s.formulaDrillCursor + 1 });
          card = {
            id: picked.id,
            kind: 'formula',
            subject: picked.subject,
            subjectLabel: subjectNames[picked.subject],
            title: picked.title,
            prompt: picked.prompt || `回忆并默写：${picked.title}`,
            answer: picked.formula,
            note: picked.note,
            imageDataUrl: null
          };
        }

        set({
          activeDrillCard: card,
          ...(openSheetInMain ? { activeSheet: 'drill' as const } : {})
        });
        return card;
      },

      gradeActiveDrill: (cardId, kind, mastery) => {
        if (kind === 'mistake') {
          get().reviewMistakeCard(cardId, mastery);
        } else if (kind === 'vocab') {
          get().reviewContextVocabCard(cardId, mastery);
        } else if (kind === 'feynman') {
          const dateKey = cardId.replace(/^feynman-/, '');
          set({
            feynmanNotes: get().feynmanNotes.map((f) =>
              f.date === dateKey ? { ...f, reviewedNextDay: mastery !== 'forgot' } : f
            )
          });
          get().showToast(mastery === 'forgot' ? '已留待稍后再次复述' : '昨日费曼复盘已闭环');
        } else {
          get().showToast(
            mastery === 'mastered'
              ? '已记为掌握'
              : mastery === 'fuzzy'
              ? '已标记模糊，稍后再次抽背'
              : '已标记忘记，将高频重考'
          );
        }
        set({ activeDrillCard: null });
      },

      dismissActiveDrill: () => set({ activeDrillCard: null }),

      addContextVocabCard: ({ word, familiarMeaning = '', examMeaning, example, logicTip = '' }) => {
        const cleanWord = word.trim();
        if (!cleanWord) return;
        const today = get().selectedDate;
        const card: ContextVocabItem = {
          id: uid('ev'),
          word: cleanWord,
          familiarMeaning: familiarMeaning.trim() || '语境生词',
          examMeaning: examMeaning.trim(),
          example: example.trim(),
          logicTip: logicTip.trim(),
          masteryLevel: 'forgot',
          intervalStep: 0,
          intervalDays: 1,
          reviewCount: 0,
          lastReviewedDate: null,
          nextReviewDate: addDays(today, 1)
        };
        set({ contextVocabCards: [card, ...get().contextVocabCards] });
        get().showToast(`已收录真题语境词「${cleanWord}」`);
        get().scheduleAutoCloudPush();
      },

      reviewContextVocabCard: (id, mastery) => {
        const s = get();
        const target = s.contextVocabCards.find((v) => v.id === id);
        if (!target) return;
        const updated = scheduleNextMistakeReview(
          {
            id: target.id,
            subject: 'english1',
            bookRef: target.word,
            masteryLevel: target.masteryLevel,
            intervalStep: target.intervalStep,
            intervalDays: target.intervalDays,
            reviewCount: target.reviewCount,
            lastReviewedDate: target.lastReviewedDate,
            nextReviewDate: target.nextReviewDate
          },
          mastery,
          s.selectedDate
        );
        set({
          contextVocabCards: s.contextVocabCards.map((v) =>
            v.id === id
              ? {
                  ...v,
                  masteryLevel: mastery,
                  intervalStep: updated.intervalStep,
                  intervalDays: updated.intervalDays,
                  reviewCount: updated.reviewCount,
                  lastReviewedDate: updated.lastReviewedDate,
                  nextReviewDate: updated.nextReviewDate
                }
              : v
          )
        });
        s.showToast(`「${target.word}」→ 下次复查 ${updated.nextReviewDate}`);
        get().scheduleAutoCloudPush();
      },

      gradeWordFromPassage: ({ word, familiarMeaning = '', examMeaning, example, logicTip = '', mastery }) => {
        const s = get();
        const clean = word.trim();
        if (!clean) return;
        const existing = s.contextVocabCards.find(
          (c) => c.word.toLowerCase() === clean.toLowerCase()
        );
        if (existing) {
          s.reviewContextVocabCard(existing.id, mastery);
          return;
        }
        const initialDays = mastery === 'mastered' ? 7 : mastery === 'fuzzy' ? 3 : 1;
        const initialStep = mastery === 'mastered' ? 2 : mastery === 'fuzzy' ? 1 : 0;
        const nextCard: ContextVocabItem = {
          id: uid('ev'),
          word: clean,
          familiarMeaning: familiarMeaning.trim() || '文章摘录',
          examMeaning: examMeaning.trim() || '语境待补充',
          example: example.trim(),
          logicTip: logicTip.trim(),
          masteryLevel: mastery,
          intervalStep: initialStep,
          intervalDays: initialDays,
          reviewCount: 1,
          lastReviewedDate: s.selectedDate,
          nextReviewDate: addDays(s.selectedDate, initialDays)
        };
        set({ contextVocabCards: [nextCard, ...s.contextVocabCards] });
        s.showToast(`已收录「${clean}」→ ${nextCard.nextReviewDate} 复查`);
        get().scheduleAutoCloudPush();
      },

      addCustomPassage: (passage) => {
        set({ customPassages: [passage, ...get().customPassages] });
        get().showToast(`已导入文章「${passage.zhTitle || passage.title}」并同步双端`);
        get().scheduleAutoCloudPush();
      },

      deleteCustomPassage: (id) => {
        set({ customPassages: get().customPassages.filter((p) => p.id !== id) });
        get().scheduleAutoCloudPush();
      },

      completeVocabPassage: (passage) => {
        const s = get();
        const today = s.selectedDate;
        const mins = Math.max(3, passage.estimatedMinutes || 5);
        const dayActual = {
          ...(s.actualMinutesByDate[today] ?? { math1: 0, mech841: 0, english1: 0, politics: 0 })
        };
        dayActual.english1 = (dayActual.english1 ?? 0) + mins;

        const sessionRec: FocusSessionRecord = {
          id: uid('fs-art'),
          taskId: null,
          taskTitle: `以文记词 · ${passage.zhTitle || passage.title}`,
          planDate: today,
          subject: 'english1',
          mode: 'standard',
          activityType: 'practice',
          plannedMinutes: mins,
          actualSeconds: mins * 60,
          status: 'completed',
          startedAt: new Date().toISOString(),
          endedAt: new Date().toISOString(),
          interrupted: false
        };

        set({
          completedPassageDates: { ...s.completedPassageDates, [passage.id]: today },
          vocabCheckedDates: { ...s.vocabCheckedDates, [today]: true },
          actualMinutesByDate: { ...s.actualMinutesByDate, [today]: dayActual },
          sessions: [sessionRec, ...s.sessions]
        });
        s.showToast(`已完成精读打卡（英语一 +${mins}m，已同步双端）`);
        get().scheduleAutoCloudPush();
      },

      saveFeynmanNote: (bullets) => {
        const clean: [string, string, string] = [
          bullets[0].trim(),
          bullets[1].trim(),
          bullets[2].trim()
        ];
        if (!clean.some(Boolean)) return;
        const today = get().selectedDate;
        const others = get().feynmanNotes.filter((f) => f.date !== today);
        set({
          feynmanNotes: [{ date: today, bullets: clean, reviewedNextDay: false }, ...others],
          activeSheet: null
        });
        get().showToast('已保存 60 秒费曼收尾 · 明早自动推送为首张抽背卡');
        get().scheduleAutoCloudPush();
      },

      addMockExamLog: (entry) => {
        const item: MockExamRecord = { ...entry, id: uid('mk') };
        set({
          mockExamLogs: [item, ...get().mockExamLogs],
          activeSheet: null
        });
        get().showToast(`已记录模考 ${entry.score}/${entry.totalScore} 分`);
        get().scheduleAutoCloudPush();
      },

      exportFullLocalBackupJson: () => {
        const s = get();
        return JSON.stringify(
          {
            format: 'kyanfocus-backup-v2',
            exportedAt: new Date().toISOString(),
            data: {
              activeSyllabus: s.activeSyllabus,
              overloadDates: s.overloadDates,
              shelvedRanges: s.shelvedRanges,
              completedTaskIds: s.completedTaskIds,
              skippedTaskIds: s.skippedTaskIds,
              vocabCheckedDates: s.vocabCheckedDates,
              actualMinutesByDate: s.actualMinutesByDate,
              sessions: s.sessions,
              mistakes: s.mistakes, // includes full base64 imageDataUrl!
              thoughts: s.thoughts,
              energyLogs: s.energyLogs,
              contextVocabCards: s.contextVocabCards,
              customPassages: s.customPassages,
              completedPassageDates: s.completedPassageDates,
              feynmanNotes: s.feynmanNotes,
              mockExamLogs: s.mockExamLogs,
              violations: s.violations,
              subjectResources: s.subjectResources,
              taskResources: s.taskResources
            }
          },
          null,
          2
        );
      },

      importFullLocalBackupJson: (rawJson) => {
        try {
          const parsed = JSON.parse(rawJson) as {
            format?: string;
            data?: Record<string, unknown>;
          };
          const d = (parsed?.data ?? parsed) as Partial<KyanStoreState>;
          if (!d || typeof d !== 'object') {
            return { ok: false, error: '备份文件格式无效' };
          }
          const s = get();
          set({
            activeSyllabus: d.activeSyllabus
              ? sanitizeActiveSyllabus(d.activeSyllabus, s.activeSyllabus)
              : s.activeSyllabus,
            overloadDates: d.overloadDates ?? s.overloadDates,
            shelvedRanges: Array.isArray(d.shelvedRanges) ? d.shelvedRanges : s.shelvedRanges,
            completedTaskIds: d.completedTaskIds ?? s.completedTaskIds,
            skippedTaskIds: d.skippedTaskIds ?? s.skippedTaskIds,
            vocabCheckedDates: d.vocabCheckedDates ?? s.vocabCheckedDates,
            actualMinutesByDate: d.actualMinutesByDate ?? s.actualMinutesByDate,
            sessions: Array.isArray(d.sessions) ? d.sessions : s.sessions,
            mistakes: Array.isArray(d.mistakes) ? d.mistakes : s.mistakes,
            thoughts: Array.isArray(d.thoughts) ? d.thoughts : s.thoughts,
            energyLogs: Array.isArray(d.energyLogs) ? d.energyLogs : s.energyLogs,
            contextVocabCards: Array.isArray(d.contextVocabCards) && d.contextVocabCards.length > 0
              ? d.contextVocabCards
              : s.contextVocabCards,
            customPassages: Array.isArray(d.customPassages) ? d.customPassages : s.customPassages,
            completedPassageDates: d.completedPassageDates ?? s.completedPassageDates,
            feynmanNotes: Array.isArray(d.feynmanNotes) ? d.feynmanNotes : s.feynmanNotes,
            mockExamLogs: Array.isArray(d.mockExamLogs) ? d.mockExamLogs : s.mockExamLogs,
            violations: Array.isArray(d.violations) ? d.violations : s.violations,
            subjectResources: d.subjectResources ?? s.subjectResources,
            taskResources: d.taskResources ?? s.taskResources,
            planUpdatedAt: new Date().toISOString()
          });
          get().showToast('已完整恢复本地备份（含全部错题原图与文章词库）');
          get().scheduleAutoCloudPush();
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : '解析备份文件失败'
          };
        }
      }
    }),
    {
      name: 'kyanfocus-desktop-v1',
      version: 3,
      migrate: (persistedState: unknown, version: number) => {
        const state = (persistedState ?? {}) as Partial<KyanStoreState>;
        if (version < 2 && state.guardConfig) {
          const mergedWhitelist = Array.from(
            new Set([
              ...DEFAULT_WHITELIST_PROCESSES,
              ...(state.guardConfig.whitelistProcesses ?? [])
            ])
          );
          const mergedStudy = Array.from(
            new Set([
              ...DEFAULT_STUDY_KEYWORDS,
              ...(state.guardConfig.studyKeywords ?? [])
            ])
          );
          state.guardConfig = {
            ...DEFAULT_GUARD_CONFIG,
            ...state.guardConfig,
            strictMode: false,
            lectureMode: true,
            whitelistProcesses: mergedWhitelist,
            studyKeywords: mergedStudy
          };
        }
        state.activeSyllabus = sanitizeActiveSyllabus(
          state.activeSyllabus,
          DEFAULT_XIDIAN_SYLLABUS
        );
        return state as KyanStoreState;
      },
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<KyanStoreState>;
        return {
          ...currentState,
          ...persisted,
          contextVocabCards:
            Array.isArray(persisted.contextVocabCards) && persisted.contextVocabCards.length > 0
              ? persisted.contextVocabCards
              : currentState.contextVocabCards,
          customPassages: Array.isArray(persisted.customPassages) ? persisted.customPassages : [],
          completedPassageDates: persisted.completedPassageDates ?? {},
          feynmanNotes: Array.isArray(persisted.feynmanNotes) ? persisted.feynmanNotes : [],
          mockExamLogs: Array.isArray(persisted.mockExamLogs) ? persisted.mockExamLogs : [],
          activeSyllabus: sanitizeActiveSyllabus(
            persisted.activeSyllabus,
            DEFAULT_XIDIAN_SYLLABUS
          )
        };
      },
      partialize: (state) => ({
        activeTab: state.activeTab,
        todaySubTab: state.todaySubTab,
        themeMode: state.themeMode,
        selectedDate: state.selectedDate,
        lastAutoHealedDate: state.lastAutoHealedDate,
        activeSyllabus: state.activeSyllabus,
        planUpdatedAt: state.planUpdatedAt,
        lastSyncedAt: state.lastSyncedAt,
        overloadDates: state.overloadDates,
        shelvedRanges: state.shelvedRanges,
        completedTaskIds: state.completedTaskIds,
        skippedTaskIds: state.skippedTaskIds,
        vocabCheckedDates: state.vocabCheckedDates,
        scheduleOverrides: state.scheduleOverrides,
        actualMinutesByDate: state.actualMinutesByDate,
        noisePreset: state.noisePreset,
        noiseVolume: state.noiseVolume,
        sessions: state.sessions,
        mistakes: state.mistakes,
        thoughts: state.thoughts,
        energyLogs: state.energyLogs,
        contextVocabCards: state.contextVocabCards,
        customPassages: state.customPassages,
        completedPassageDates: state.completedPassageDates,
        feynmanNotes: state.feynmanNotes,
        mockExamLogs: state.mockExamLogs,
        violations: state.violations,
        guardConfig: state.guardConfig,
        githubSyncConfig: state.githubSyncConfig,
        subscribedPlanUrl: state.subscribedPlanUrl,
        supabaseConfig: state.supabaseConfig,
        webAiUrl: state.webAiUrl,
        otaMirrorPrefix: state.otaMirrorPrefix,
        subjectResources: state.subjectResources,
        taskResources: state.taskResources,
        minimizeMainOnLaunch: state.minimizeMainOnLaunch,
        clipboardWatchEnabled: state.clipboardWatchEnabled,
        autoDrillMinutes: state.autoDrillMinutes
      })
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
  const lecturePractice = computeLecturePracticeRatio(store.sessions, 7, store.selectedDate);
  return { schedule, dayPlan, dayStatus, lag, shelvedGap, mathGuard, lecturePractice };
}
