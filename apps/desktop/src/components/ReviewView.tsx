import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, ExternalLink } from 'lucide-react';
import { useKyanStore } from '../store/useKyanStore';
import { buildWeeklyReviewMarkdownPrompt, generateLocalInsights } from '../lib/localInsights';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

export function ReviewView() {
  const store = useKyanStore();
  const { selectedDate, sessions, energyLogs, mistakes, violations, saveEnergyLog, webAiUrl, showToast } = store;

  const existing = energyLogs.find((e) => e.date === selectedDate);
  const [sleepHours, setSleepHours] = useState(existing?.sleepHours ?? 7.5);
  const [energyScore, setEnergyScore] = useState(existing?.energyScore ?? 4);
  const [napMinutes, setNapMinutes] = useState(existing?.napMinutes ?? 25);
  const [hadCoffee, setHadCoffee] = useState(existing?.hadCoffee ?? true);
  const [note, setNote] = useState(existing?.note ?? '');

  const insights = useMemo(
    () => generateLocalInsights(sessions, energyLogs, mistakes),
    [sessions, energyLogs, mistakes]
  );

  const subjectMinutes = useMemo(() => {
    const acc = { math1: 0, mech841: 0, english1: 0, politics: 0 };
    for (const s of sessions) {
      acc[s.subject] += Math.round(s.actualSeconds / 60);
    }
    return acc;
  }, [sessions]);

  const handleSave = () => {
    saveEnergyLog({
      date: selectedDate,
      sleepHours,
      sleepQuality: energyScore,
      energyScore,
      hadCoffee,
      napMinutes,
      note
    });
  };

  const handleBundleWeeklyPrompt = async () => {
    const md = buildWeeklyReviewMarkdownPrompt({
      asOfDate: selectedDate,
      subjectMinutes,
      sessions,
      mistakes,
      energyLogs
    });
    try {
      await navigator.clipboard.writeText(md);
      showToast('已将本周真实数据复盘 Prompt 写入剪贴板（零成本桥接网页 AI）');
    } catch {
      showToast('已生成周复盘 Prompt');
    }
    if (webAiUrl) {
      window.open(webAiUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="kf-scroll flex h-full flex-1 flex-col gap-6 px-11 pb-10 pt-14">
      <header className="flex items-center justify-between">
        <div>
          <h1
            className="font-bold tracking-[-0.025em]"
            style={{ fontSize: 30, lineHeight: '36px', color: 'var(--kf-text-primary)' }}
          >
            复盘与精力
          </h1>
          <p className="mt-1 text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
            纯本地 14 天趋势聚合 · 去鸡汤克制诊断 · ¥0 成本一键打包周复盘 Prompt 桥接网页 AI
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={TAP_FEEDBACK}
          transition={IOS_SPRING}
          onClick={() => void handleBundleWeeklyPrompt()}
          className="flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-white"
          style={{ background: 'var(--kf-accent-blue)' }}
        >
          <Copy className="h-3.5 w-3.5" />
          <span>一键生成周复盘 Prompt</span>
          <ExternalLink className="h-3 w-3 opacity-80" />
        </motion.button>
      </header>

      <div className="grid grid-cols-2 gap-5">
        {/* Left: Daily Energy Log & Reflection */}
        <section className="kf-surface-card flex flex-col gap-4 px-6 py-5">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
              今日晚间日结 · {selectedDate}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
              <span>睡眠时长（小时）</span>
              <input
                type="number"
                step="0.5"
                min="3"
                max="12"
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value))}
                className="kf-tabular rounded-[10px] px-3 py-2 text-[14px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
              <span>午休时长（分钟）</span>
              <input
                type="number"
                step="5"
                min="0"
                max="120"
                value={napMinutes}
                onChange={(e) => setNapMinutes(Number(e.target.value))}
                className="kf-tabular rounded-[10px] px-3 py-2 text-[14px] outline-none"
                style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[12px]" style={{ color: 'var(--kf-text-secondary)' }}>
              精力评分与咖啡标签
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setEnergyScore(score)}
                  className="kf-tabular rounded-full px-3 py-1 text-[12px]"
                  style={
                    energyScore === score
                      ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                      : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                  }
                >
                  精力 {score}/5
                </button>
              ))}
              <button
                type="button"
                onClick={() => setHadCoffee(!hadCoffee)}
                className="rounded-full px-3 py-1 text-[12px]"
                style={
                  hadCoffee
                    ? { background: 'rgba(0, 122, 255, 0.12)', color: 'var(--kf-accent-blue)', fontWeight: 500 }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                {hadCoffee ? '已喝咖啡 ✓' : '无咖啡'}
              </button>
            </div>
          </div>

          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="记录今日卡壳章节与明日首项动作…"
            className="resize-none rounded-[12px] p-3 text-[13px] outline-none"
            style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
          />

          <motion.button
            type="button"
            whileTap={TAP_FEEDBACK}
            transition={IOS_SPRING}
            onClick={handleSave}
            className="self-end rounded-full px-5 py-2 text-[13px] font-medium text-white"
            style={{ background: 'var(--kf-accent-blue)' }}
          >
            保存日结
          </motion.button>
        </section>

        {/* Right: Calm Local 14-Day Diagnostics */}
        <section className="kf-surface-card flex flex-col gap-4 px-6 py-5">
          <div className="text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
            本地 14 天精力波峰与节奏诊断
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[12px] px-4 py-3" style={{ background: 'var(--kf-fill-control)' }}>
              <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                最佳高效窗口
              </div>
              <div className="kf-tabular mt-1 text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                {insights.bestWindow}
              </div>
            </div>
            <div className="rounded-[12px] px-4 py-3" style={{ background: 'var(--kf-fill-control)' }}>
              <div className="text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                专注轮次达成率
              </div>
              <div className="kf-tabular mt-1 text-[15px] font-medium" style={{ color: 'var(--kf-text-primary)' }}>
                {insights.completionRatePct}%
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 text-[13px]" style={{ color: 'var(--kf-text-secondary)' }}>
            {insights.calmRecommendations.map((line, i) => (
              <div key={i} className="leading-relaxed">
                · {line}
              </div>
            ))}
            <div className="leading-relaxed" style={{ color: 'var(--kf-text-tertiary)' }}>
              · {insights.lateInterruptNote}
            </div>
          </div>

          {violations.length > 0 && (
            <>
              <div className="kf-hairline w-full" />
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium" style={{ color: 'var(--kf-accent-red)' }}>
                    强行放弃与拦截留痕（不可删除）
                  </span>
                  <span className="kf-tabular text-[11px]" style={{ color: 'var(--kf-text-tertiary)' }}>
                    共 {violations.length} 条
                  </span>
                </div>
                {violations.slice(0, 3).map((v) => (
                  <div
                    key={v.id}
                    className="rounded-[10px] px-3 py-2 text-[12px]"
                    style={{ background: 'rgba(255, 59, 48, 0.07)', color: 'var(--kf-text-secondary)' }}
                  >
                    <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--kf-accent-red)' }}>
                      <span>{v.planDate} · {v.offenderProcess || '专注锁'}</span>
                      <span>冷静期已满</span>
                    </div>
                    <div className="mt-0.5 truncate">{v.abandonReason}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
