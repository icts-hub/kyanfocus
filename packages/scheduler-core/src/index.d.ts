export type SubjectCode = 'math1' | 'mech841' | 'english1' | 'politics';
export type PhaseCode = 'foundation' | 'intensive' | 'past_papers' | 'sprint';
export type OverloadMode = 'normal' | 'exam_week' | 'full_lab' | 'shelved';

export interface ShelvedRange {
  start: string;
  end: string;
  reason?: string;
}
export type TaskTier = 'core' | 'ebbinghaus' | 'flexible';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'deferred' | 'skipped';
export type MasteryLevel = 'forgot' | 'fuzzy' | 'mastered';
export type RolloverStrategy = 'defer_next_day' | 'spread_phase';

export interface ScheduledTask {
  id: string;
  planDate: string;
  subject: SubjectCode;
  tier: TaskTier;
  unitKey?: string;
  mistakeCardId?: string;
  title: string;
  sourceRef: string;
  recommendedSlot: string;
  estimatedMinutes: number;
  actualMinutes: number;
  status: TaskStatus;
  rolloverCount: number;
}

export interface DailyPlan {
  dayIndex: number;
  date: string;
  daysUntilExam: number;
  phaseCode: PhaseCode;
  phaseName: string;
  overloadMode: OverloadMode;
  isShelved?: boolean;
  shelvedResumeDate?: string | null;
  shelvedReason?: string | null;
  calendarTag?: string;
  isAutoDeLoaded?: boolean;
  todayMilestone?: { id: string; date: string; title: string; category: string } | null;
  targetMinutes: Record<SubjectCode, number>;
  actualMinutes: Record<SubjectCode, number>;
  vocabCheckedIn: boolean;
  tasks: ScheduledTask[];
  upcomingMilestones: Array<{ id: string; date: string; title: string; category: string; daysRemaining: number }>;
}

export interface FullSchedule {
  profile: Record<string, unknown>;
  examDate: string;
  totalStudyDays: number;
  activeStudyDays?: number;
  shelvedDays?: number;
  shelvedRanges?: ShelvedRange[];
  milestones: Array<{ id: string; date: string; title: string; category: string }>;
  days: DailyPlan[];
}

export interface MistakeCardInput {
  id: string;
  subject: SubjectCode;
  bookRef: string;
  pageNo?: string | null;
  questionNo?: string | null;
  coreInsight?: string;
  masteryLevel: MasteryLevel;
  intervalStep: number;
  intervalDays: number;
  reviewCount: number;
  lastReviewedDate?: string | null;
  nextReviewDate: string;
  archived?: boolean;
}

export function parseIsoDate(iso: string): number;
export function formatIsoDate(utcMs: number): string;
export function addDays(iso: string, delta: number): string;
export function diffDays(fromIso: string, toIso: string): number;
export function listDatesInclusive(startIso: string, endIso: string): string[];

export const EBBINGHAUS_BASE_INTERVALS: readonly number[];
export function scheduleNextMistakeReview(card: MistakeCardInput, mastery: MasteryLevel, reviewDate: string): MistakeCardInput;
export function buildDueMistakeTasks(planDate: string, mistakeCards?: MistakeCardInput[], asOfDate?: string): ScheduledTask[];

export const DEFAULT_AUTO_CALENDAR: {
  examWeeks: Array<{ start: string; end: string; label: string }>;
  vacationBoosts: Array<{ start: string; end: string; label: string }>;
};
export function getIsoWeekday(iso: string): number;
export function isWeekend(iso: string): boolean;
export function resolveAutoCalendarContext(iso: string): {
  autoOverloadMode: OverloadMode;
  calendarTag: string;
  capacityMultiplier: number;
};

export function findShelvedRange(
  date: string,
  shelvedRanges?: ShelvedRange[],
  overloadDates?: Record<string, OverloadMode>
): ShelvedRange | null;

export function mergeShelvedRanges(ranges?: ShelvedRange[]): ShelvedRange[];

export function generateFullSchedule(
  syllabus: Record<string, unknown>,
  options?: {
    overloadDates?: Record<string, OverloadMode>;
    shelvedRanges?: ShelvedRange[];
    mistakeCards?: MistakeCardInput[];
    asOfDate?: string;
    autoCalendar?: boolean;
  }
): FullSchedule;

export interface ShelvedGapInfo {
  hasGap: boolean;
  idleDays: number;
  gapStartDate: string | null;
  gapEndDate: string | null;
  unfinishedCoreCount: number;
}

export function detectShelvedGap(schedule: FullSchedule, todayIso: string): ShelvedGapInfo;

export function previewShelveReflow(
  syllabus: Record<string, unknown>,
  options: {
    shelveStartDate: string;
    resumeDate: string;
    existingShelvedRanges?: ShelvedRange[];
    overloadDates?: Record<string, OverloadMode>;
    mistakeCards?: MistakeCardInput[];
    autoCalendar?: boolean;
    reason?: string;
  }
): {
  shelveStartDate: string;
  shelveEndDate: string;
  resumeDate: string;
  addedShelvedDays: number;
  nextShelvedRanges: ShelvedRange[];
  remainingActiveStudyDays: number;
  dailyDeltaMinutes: number;
  resumeDayPreview: DailyPlan;
  reflowedSchedule: FullSchedule;
};

export function buildPreStartWarmupDay(
  date: string,
  examDate: string,
  milestones?: Array<{ id: string; date: string; title: string; category: string }>
): DailyPlan;

export function autoHealScheduleForToday(
  schedule: FullSchedule,
  todayIso: string
): {
  healed: boolean;
  needsShelveReflow: boolean;
  gap: ShelvedGapInfo;
  strategy: RolloverStrategy | null;
  summary: string | null;
  schedule: FullSchedule;
  movedTasks: Array<{ fromDate: string; toDate: string; taskId: string; subject: SubjectCode; minutes: number }>;
  compressedFlexibleTasks: Array<{ date: string; taskId: string; savedMinutes: number }>;
};

export function evaluateDayStatus(dayPlan: DailyPlan): {
  isShelved: boolean;
  rings: { outerMath1: number; middleMech841: number; innerEnglish1: number };
  mathMet: boolean;
  englishVocabMet: boolean;
  dueMistakesCleared: boolean;
  passingLineMet: boolean;
  threeRingsClosed: boolean;
};

export function rolloverUnfinishedTasks(
  schedule: FullSchedule,
  fromDate: string,
  strategy?: RolloverStrategy
): {
  schedule: FullSchedule;
  movedTasks: Array<{ fromDate: string; toDate: string; taskId: string; subject: SubjectCode; minutes: number }>;
  compressedFlexibleTasks: Array<{ date: string; taskId: string; savedMinutes: number }>;
};

export function detectSubjectLag(
  schedule: FullSchedule,
  asOfDate: string
): {
  lagDaysBySubject: Record<SubjectCode, number>;
  alerts: Array<{ subject: SubjectCode; lagDays: number; severity: 'red'; message: string }>;
};

export function checkMathRatioGuardrail(
  days: DailyPlan[],
  asOfDate: string,
  windowDays?: number
): {
  windowDays: number;
  mathMinutes: number;
  totalMinutes: number;
  ratio: number;
  threshold: number;
  triggered: boolean;
  message: string | null;
};

export interface FormulaCard {
  id: string;
  subject: SubjectCode;
  title: string;
  prompt?: string;
  formula: string;
  note: string;
  keywords: string[];
}

export const BUILTIN_FORMULA_CARDS: readonly FormulaCard[];

export function searchFormulas(query: string): FormulaCard[];

export function parseSpotlightCommand(rawInput: string): Record<string, unknown>;

export function evaluateLowFrictionTrigger(input: {
  recentSessions?: Array<{ interrupted: boolean; actualSeconds: number }>;
  overdueMinutes?: number;
  nextTask?: { title: string } | null;
}): {
  shouldPrompt: boolean;
  reason: string | null;
  durationMinutes?: number;
  headline?: string;
  suggestedMicroAction: string | null;
};

export interface SyllabusSubjectMeta {
  name: string;
  resources?: string[];
  ringSlot?: string;
  startDate?: string;
}

export interface SyllabusDocument {
  schemaVersion: string;
  planId?: string;
  planName?: string;
  profile: {
    examYear: number;
    targetUniversity: string;
    targetSchool: string;
    startDate: string;
    examDate: string;
    totalStudyDays: number;
    subjects: Record<SubjectCode, SyllabusSubjectMeta>;
  };
  milestones: Array<{ id: string; date: string; title: string; category: string }>;
  phases: Array<Record<string, unknown>>;
  units: Array<Record<string, unknown>>;
}

export interface BuiltinTemplateItem {
  id: string;
  name: string;
  badge: string;
  description: string;
  syllabus: SyllabusDocument;
}

export interface SyllabusImportSummary {
  planName: string;
  targetLabel: string;
  startDate: string;
  examDate: string;
  totalStudyDays: number;
  subjectNames: Record<SubjectCode, string>;
  unitCount: number;
  phaseCount: number;
}

export function buildBuiltinTemplates(xidianDefaultSyllabus: Record<string, unknown>): BuiltinTemplateItem[];

export function validateAndNormalizeSyllabus(
  raw: Record<string, unknown>
): { ok: true; syllabus: SyllabusDocument; summary: SyllabusImportSummary } | { ok: false; error: string };

export function parseImportedSyllabus(
  rawInput: string,
  defaults?: { planName?: string; targetUniversity?: string; targetSchool?: string; startDate?: string; examDate?: string }
): { ok: true; syllabus: SyllabusDocument; summary: SyllabusImportSummary } | { ok: false; error: string };

export function exportSyllabusToJson(syllabus: SyllabusDocument): string;

export function buildAiSyllabusGeneratorPrompt(params?: {
  targetUniversity?: string;
  targetSchool?: string;
  startDate?: string;
  examDate?: string;
  subjectsHint?: string;
}): string;

export function encodeSyncPairingCode(payload: {
  githubRepo?: string;
  githubToken?: string;
  githubBranch?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  userId?: string;
  webAiUrl?: string;
  subscribedPlanUrl?: string;
}): string;

export function decodeSyncPairingCode(
  rawCode: string
):
  | {
      ok: true;
      config: {
        githubRepo: string;
        githubToken: string;
        githubBranch: string;
        supabaseUrl: string;
        supabaseAnonKey: string;
        userId: string;
        webAiUrl: string;
        subscribedPlanUrl: string;
      };
    }
  | { ok: false; error: string };
