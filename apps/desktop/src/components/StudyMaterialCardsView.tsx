import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BookMarked, Eye, EyeOff, Search } from 'lucide-react';
import { STUDY_MATERIAL_CARDS, type SubjectCode } from '@scheduler';
import { useKyanStore } from '../store/useKyanStore';
import { IOS_SPRING, TAP_FEEDBACK } from '../lib/motion';

export function StudyMaterialCardsView() {
  const { addMistakeCard, getSubjectNames } = useKyanStore();
  const subjectNames = getSubjectNames();

  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectCode>('all');
  const [query, setQuery] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STUDY_MATERIAL_CARDS.filter((c) => {
      if (subjectFilter !== 'all' && c.subject !== subjectFilter) return false;
      if (!q) return true;
      return `${c.title} ${c.tag} ${c.front} ${c.back} ${c.pitfall}`.toLowerCase().includes(q);
    });
  }, [subjectFilter, query]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Subject Filter Bar + Instant Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', `全部 (${STUDY_MATERIAL_CARDS.length})`],
              ['math1', subjectNames.math1],
              ['mech841', '841 机原'],
              ['english1', subjectNames.english1],
              ['politics', '政治']
            ] as Array<['all' | SubjectCode, string]>
          ).map(([key, label]) => {
            const active = subjectFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSubjectFilter(key)}
                className="rounded-full px-3.5 py-1.5 text-[12px] transition-colors"
                style={
                  active
                    ? { background: 'var(--kf-accent-blue)', color: '#FFFFFF', fontWeight: 500 }
                    : { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        <div
          className="flex items-center gap-2 rounded-full px-3.5 py-1.5"
          style={{ background: 'var(--kf-fill-control)', width: 220 }}
        >
          <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--kf-text-tertiary)' }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜公式 / 轮系 / 泰勒 / 会议"
            className="min-w-0 flex-1 bg-transparent text-[12px] outline-none"
            style={{ color: 'var(--kf-text-primary)' }}
          />
        </div>
      </div>

      {/* 2-Column Flip/Expand Material Cards Grid */}
      <div className="grid grid-cols-2 gap-4">
        {visible.map((card) => {
          const open = Boolean(revealedIds[card.id]);
          return (
            <div
              key={card.id}
              className="kf-surface-card flex flex-col justify-between gap-3 px-5 py-4"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className="rounded-full px-2.5 py-0.5 font-medium"
                    style={{ background: 'rgba(0, 122, 255, 0.1)', color: 'var(--kf-accent-blue)' }}
                  >
                    {card.tag}
                  </span>
                  <span style={{ color: 'var(--kf-text-tertiary)' }}>
                    {subjectNames[card.subject]}
                  </span>
                </div>

                <div className="text-[15px] font-semibold" style={{ color: 'var(--kf-text-primary)' }}>
                  {card.title}
                </div>

                <div className="text-[13px] leading-relaxed" style={{ color: 'var(--kf-text-secondary)' }}>
                  {card.front}
                </div>

                {open && (
                  <div className="mt-1 flex flex-col gap-2">
                    <div
                      className="whitespace-pre-line rounded-[12px] px-3.5 py-3 text-[12.5px] leading-relaxed"
                      style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-primary)' }}
                    >
                      {card.back}
                    </div>
                    <div
                      className="rounded-[10px] px-3 py-2 text-[12px]"
                      style={{ background: 'rgba(255, 59, 48, 0.08)', color: 'var(--kf-accent-red)' }}
                    >
                      避坑：{card.pitfall}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  transition={IOS_SPRING}
                  onClick={() => toggleReveal(card.id)}
                  className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium"
                  style={
                    open
                      ? { background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }
                      : { background: 'var(--kf-accent-blue)', color: '#FFFFFF' }
                  }
                >
                  {open ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{open ? '收起解析' : '展开步骤'}</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={TAP_FEEDBACK}
                  transition={IOS_SPRING}
                  onClick={() =>
                    addMistakeCard({
                      subject: card.subject,
                      bookRef: card.title,
                      pageNo: null,
                      questionNo: null,
                      coreInsight: `${card.back.replace(/\n/g, ' ')} ｜ 避坑：${card.pitfall}`,
                      errorCause: '公式记混',
                      errorTags: [card.tag],
                      masteryLevel: 'forgot'
                    })
                  }
                  className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px]"
                  style={{ background: 'var(--kf-fill-control)', color: 'var(--kf-text-secondary)' }}
                >
                  <BookMarked className="h-3.5 w-3.5" />
                  <span>入艾宾浩斯</span>
                </motion.button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
