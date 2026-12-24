import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  userId?: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(config: SupabaseConfig | null): SupabaseClient | null {
  if (!config?.url?.trim() || !config?.anonKey?.trim()) return null;
  const sig = `${config.url.trim()}|${config.anonKey.trim()}`;
  if (cachedClient && cachedKey === sig) return cachedClient;
  cachedClient = createClient(config.url.trim(), config.anonKey.trim(), {
    auth: { persistSession: true, autoRefreshToken: true },
    realtime: { params: { eventsPerSecond: 4 } }
  });
  cachedKey = sig;
  return cachedClient;
}

export async function pushFocusSessionOptimistic(
  config: SupabaseConfig | null,
  payload: {
    id: string;
    planDate: string;
    subject: string;
    mode: string;
    plannedMinutes: number;
    actualSeconds: number;
    status: 'active' | 'paused' | 'completed' | 'abandoned';
    lockPhone: boolean;
    interrupted: boolean;
    startedAt: string;
    endedAt?: string | null;
  }
): Promise<{ synced: boolean; error?: string }> {
  const client = getSupabaseClient(config);
  if (!client || !config?.userId) return { synced: false };

  const { error } = await client.from('focus_sessions').upsert({
    id: payload.id,
    user_id: config.userId,
    plan_date: payload.planDate,
    subject: payload.subject,
    device_origin: 'desktop_win',
    mode: payload.mode,
    planned_minutes: payload.plannedMinutes,
    actual_seconds: payload.actualSeconds,
    status: payload.status,
    lock_phone: payload.lockPhone,
    interrupted: payload.interrupted,
    started_at: payload.startedAt,
    ended_at: payload.endedAt ?? null
  });

  if (error) return { synced: false, error: error.message };
  return { synced: true };
}

export async function pushMistakeCardOptimistic(
  config: SupabaseConfig | null,
  card: {
    id: string;
    subject: string;
    bookRef: string;
    pageNo?: string | null;
    questionNo?: string | null;
    imageUrl?: string | null;
    coreInsight: string;
    errorTags: string[];
    masteryLevel: string;
    intervalStep: number;
    intervalDays: number;
    reviewCount: number;
    nextReviewDate: string;
  }
): Promise<{ synced: boolean; error?: string }> {
  const client = getSupabaseClient(config);
  if (!client || !config?.userId) return { synced: false };

  const { error } = await client.from('mistake_cards').upsert({
    id: card.id,
    user_id: config.userId,
    subject: card.subject,
    book_ref: card.bookRef,
    page_no: card.pageNo ?? null,
    question_no: card.questionNo ?? null,
    image_url: card.imageUrl ?? null,
    core_insight: card.coreInsight,
    error_tags: card.errorTags,
    mastery_level: card.masteryLevel,
    interval_step: card.intervalStep,
    interval_days: card.intervalDays,
    review_count: card.reviewCount,
    next_review_date: card.nextReviewDate
  });

  if (error) return { synced: false, error: error.message };
  return { synced: true };
}

export async function pushViolationLogOptimistic(
  config: SupabaseConfig | null,
  violation: {
    id: string;
    sessionId?: string | null;
    planDate: string;
    device: 'desktop_win' | 'android';
    violationType: 'non_whitelist_app' | 'blocked_domain' | 'forced_abandon' | 'streak_break';
    offenderProcess?: string | null;
    offenderTitle?: string | null;
    warningDurationSec: number;
    cooldownCompleted: boolean;
    abandonReason?: string | null;
  }
): Promise<{ synced: boolean; error?: string }> {
  const client = getSupabaseClient(config);
  if (!client || !config?.userId) return { synced: false };

  const { error } = await client.from('violation_logs').insert({
    id: violation.id,
    user_id: config.userId,
    session_id: violation.sessionId ?? null,
    plan_date: violation.planDate,
    device: violation.device,
    violation_type: violation.violationType,
    offender_process: violation.offenderProcess ?? null,
    offender_title: violation.offenderTitle ?? null,
    warning_duration_sec: violation.warningDurationSec,
    cooldown_completed: violation.cooldownCompleted,
    abandon_reason: violation.abandonReason ?? null
  });

  if (error) return { synced: false, error: error.message };
  return { synced: true };
}

export interface RemotePlanProfileRow {
  user_id: string;
  plan_id: string;
  plan_name: string;
  target_university: string;
  target_school: string;
  start_date: string;
  exam_date: string;
  syllabus_json: Record<string, unknown>;
  shelved_ranges: Array<{ start: string; end: string; reason?: string }>;
  overload_dates: Record<string, string>;
  completed_task_ids: Record<string, boolean>;
  actual_minutes_by_date: Record<string, Record<string, number>>;
  mistakes_snapshot: Array<Record<string, unknown>>;
  updated_by: 'desktop_win' | 'android';
  updated_at: string;
}

export async function pushPlanProfileOptimistic(
  config: SupabaseConfig | null,
  payload: Omit<RemotePlanProfileRow, 'user_id' | 'updated_at'>
): Promise<{ synced: boolean; updatedAt?: string; error?: string }> {
  const client = getSupabaseClient(config);
  if (!client || !config?.userId) return { synced: false };

  const nowIso = new Date().toISOString();
  const { error } = await client.from('user_plan_profiles').upsert(
    {
      user_id: config.userId,
      ...payload,
      updated_at: nowIso
    },
    { onConflict: 'user_id' }
  );

  if (error) return { synced: false, error: error.message };
  return { synced: true, updatedAt: nowIso };
}

export async function pullPlanProfileOnce(
  config: SupabaseConfig | null
): Promise<{ ok: boolean; row?: RemotePlanProfileRow | null; error?: string }> {
  const client = getSupabaseClient(config);
  if (!client || !config?.userId) return { ok: false };

  const { data, error } = await client
    .from('user_plan_profiles')
    .select('*')
    .eq('user_id', config.userId)
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  return { ok: true, row: (data as RemotePlanProfileRow | null) ?? null };
}

export function subscribePlanProfileRealtime(
  config: SupabaseConfig | null,
  onRemoteUpdate: (row: RemotePlanProfileRow) => void
): () => void {
  const client = getSupabaseClient(config);
  if (!client || !config?.userId) return () => {};

  const channel = client
    .channel(`kyan-plan-sync-${config.userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'user_plan_profiles',
        filter: `user_id=eq.${config.userId}`
      },
      (payload) => {
        const rec = payload.new as RemotePlanProfileRow | undefined;
        if (rec && rec.updated_by !== 'desktop_win') {
          onRemoteUpdate(rec);
        }
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export async function testSupabaseConnection(config: SupabaseConfig): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { ok: false, message: '请填写完整的 Supabase Project URL 与 Anon Key' };
  const { error } = await client.from('study_phases').select('id').limit(1);
  if (error) {
    return { ok: false, message: `连接响应异常：${error.message}` };
  }
  return { ok: true, message: 'Supabase 通道已就绪，支持离线优先同步与跨端 Realtime 锁机' };
}
