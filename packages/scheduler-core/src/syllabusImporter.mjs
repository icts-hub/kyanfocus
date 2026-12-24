import { addDays, diffDays } from './dateUtils.mjs';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SUBJECT_SLOTS = ['math1', 'mech841', 'english1', 'politics'];

const DEFAULT_SUBJECT_META = {
  math1: { name: '数学一', resources: ['核心讲义', '配套习题册', '历年真题'], ringSlot: 'outer' },
  mech841: { name: '专业课', resources: ['指定教材', '历年真题'], ringSlot: 'middle' },
  english1: { name: '英语一', resources: ['核心词书', '历年真题'], ringSlot: 'inner' },
  politics: { name: '思想政治理论', resources: ['强化讲义', '选择题集', '冲刺背诵'], ringSlot: 'auxiliary' }
};

/**
 * Automatically builds 4 proportional Kaoyan study phases spanning [startDate, examDate - 1]
 * when a user imports a simplified plan without manually specifying phase boundaries.
 */
export function buildDefaultPhasesForSpan(startDate, examDate, politicsStartDate) {
  const totalDays = diffDays(startDate, examDate);
  const lastStudyDate = addDays(examDate, -1);

  const dFound = Math.max(4, Math.round(totalDays * 0.52));
  const dInt = Math.max(4, Math.round(totalDays * 0.26));
  const dPast = Math.max(3, Math.round(totalDays * 0.16));

  const fEnd = addDays(startDate, dFound - 1);
  const iStart = addDays(fEnd, 1);
  const iEnd = addDays(iStart, dInt - 1);
  const pStart = addDays(iEnd, 1);
  const pEnd = addDays(pStart, dPast - 1);
  const sStart = addDays(pEnd, 1);

  const effectivePoliticsStart =
    politicsStartDate && ISO_DATE_RE.test(politicsStartDate)
      ? politicsStartDate
      : addDays(iStart, Math.floor(dInt * 0.6));

  return [
    {
      code: 'foundation',
      name: '基础期',
      startDate,
      endDate: fEnd,
      mathRatioMin: 0.4,
      dailyTargetMinutes: { math1: 150, mech841: 60, english1: 60, politics: 0 },
      dailyFlexibleMinutes: 30,
      deLoadBaseline: { math1: 40, mech841: 20, english1: 30, politics: 0 }
    },
    {
      code: 'intensive',
      name: '强化期',
      startDate: iStart,
      endDate: iEnd,
      mathRatioMin: 0.4,
      dailyTargetMinutes: { math1: 240, mech841: 120, english1: 75, politics: 45 },
      politicsStartDate: effectivePoliticsStart,
      dailyFlexibleMinutes: 40,
      deLoadBaseline: { math1: 80, mech841: 45, english1: 35, politics: 20 }
    },
    {
      code: 'past_papers',
      name: '真题期',
      startDate: pStart,
      endDate: pEnd,
      mathRatioMin: 0.35,
      dailyTargetMinutes: { math1: 210, mech841: 150, english1: 90, politics: 90 },
      dailyFlexibleMinutes: 30,
      deLoadBaseline: { math1: 80, mech841: 60, english1: 40, politics: 30 }
    },
    {
      code: 'sprint',
      name: '冲刺期',
      startDate: sStart,
      endDate: lastStudyDate,
      mathRatioMin: 0.3,
      dailyTargetMinutes: { math1: 180, mech841: 150, english1: 90, politics: 120 },
      dailyFlexibleMinutes: 30,
      deLoadBaseline: { math1: 90, mech841: 60, english1: 45, politics: 60 }
    }
  ];
}

function buildDefaultMilestones(examDate, targetLabel) {
  const examYear = Number(examDate.slice(0, 4)) + (Number(examDate.slice(5, 7)) >= 10 ? 1 : 0);
  const yearOfExam = examDate.slice(0, 4);
  return [
    { id: 'ms-syllabus', date: `${yearOfExam}-09-15`, title: `${examYear} 考试大纲发布核对`, category: 'exam_admin' },
    { id: 'ms-pre-reg', date: `${yearOfExam}-09-24`, title: '研招网预报名开启', category: 'exam_admin' },
    { id: 'ms-formal-reg', date: `${yearOfExam}-10-08`, title: '研招网正式报名开启', category: 'exam_admin' },
    { id: 'ms-confirm', date: `${yearOfExam}-11-01`, title: '报考点网上确认', category: 'exam_admin' },
    { id: 'ms-admit-card', date: `${yearOfExam}-12-10`, title: '准考证下载打印', category: 'exam_admin' },
    { id: 'ms-exam-day', date: examDate, title: `${targetLabel} 初试日`, category: 'exam_day' }
  ];
}

/**
 * Built-in ready-to-use templates for different majors & tracks (zero lock-in to a single user!).
 */
export function buildBuiltinTemplates(xidianDefaultSyllabus) {
  const mkTemplate = ({
    id,
    name,
    badge,
    description,
    university,
    school,
    startDate,
    examDate,
    subjects,
    units
  }) => {
    const phases = buildDefaultPhasesForSpan(startDate, examDate, subjects.politics?.startDate);
    const totalStudyDays = diffDays(startDate, examDate);
    return {
      id,
      name,
      badge,
      description,
      syllabus: {
        schemaVersion: '1.1.0',
        planId: id,
        planName: name,
        profile: {
          examYear: Number(examDate.slice(0, 4)) + 1,
          targetUniversity: university,
          targetSchool: school,
          startDate,
          examDate,
          totalStudyDays,
          subjects
        },
        milestones: buildDefaultMilestones(examDate, `${university} ${school}`),
        phases,
        units
      }
    };
  };

  const xidian = {
    id: 'xidian-841-2028',
    name: '西电机电 2028 · 841 机械原理',
    badge: '默认',
    description: '数学一（张宇30/36讲+1000题）+ 841 机械原理（孙桓+真题）+ 英语一 + 政治',
    syllabus: {
      ...xidianDefaultSyllabus,
      planId: 'xidian-841-2028',
      planName: '西电机电 2028 · 841 机械原理'
    }
  };

  const cs408 = mkTemplate({
    id: 'cs-408-2028',
    name: '计算机 408 通用考研',
    badge: '热门',
    description: '数学一 + 408 计算机学科专业基础（王道四件套+真题）+ 英语一 + 政治',
    university: '目标院校（可自定义）',
    school: '计算机学院 · 408',
    startDate: '2026-12-24',
    examDate: '2027-12-20',
    subjects: {
      math1: { name: '数学一', resources: ['高等数学基础/强化', '线代/概率讲义', '1000题/880题', '近15年真题'], ringSlot: 'outer' },
      mech841: { name: '408 计算机综合', resources: ['王道数据结构', '王道计组', '王道操作系统', '王道计算机网络', '408历年真题'], ringSlot: 'middle' },
      english1: { name: '英语一', resources: ['核心词汇循环', '长难句精析', '近15年真题阅读与作文'], ringSlot: 'inner' },
      politics: { name: '思想政治理论', startDate: '2027-08-25', resources: ['核心考案', '肖1000题', '肖八/肖四'], ringSlot: 'auxiliary' }
    },
    units: [
      { key: 'cs-m1-f1', phase: 'foundation', subject: 'math1', tier: 'core', book: '高数基础讲义', chapter: '高数上册：极限/导数/积分', title: '听课精讲 + 基础例题与课后习题过关', sessions: 65, estimatedMinutes: 150, recommendedSlot: '08:30-11:00' },
      { key: 'cs-m1-f2', phase: 'foundation', subject: 'math1', tier: 'core', book: '高数/线代/概统基础', chapter: '高数下册 + 线代 + 概率论基础', title: '多元微积分/矩阵特征值/随机变量分布基础全刷', sessions: 120, estimatedMinutes: 150, recommendedSlot: '08:30-11:00' },
      { key: 'cs-408-f1', phase: 'foundation', subject: 'mech841', tier: 'core', book: '王道数据结构', chapter: '数据结构：线性表/树/图/排序查找', title: '吃透核心数据结构 + 王道单选与算法大题入门', sessions: 60, estimatedMinutes: 60, recommendedSlot: '14:30-15:30' },
      { key: 'cs-408-f2', phase: 'foundation', subject: 'mech841', tier: 'core', book: '王道计算机组成原理', chapter: '计组：数制/存储体系/指令/CPU/总线', title: '理解存储层次与流水线 + 课后选择题', sessions: 65, estimatedMinutes: 60, recommendedSlot: '14:30-15:30' },
      { key: 'cs-408-f3', phase: 'foundation', subject: 'mech841', tier: 'core', book: '王道操作系统与计网', chapter: 'OS 进程内存文件 + 计网 TCP/IP 协议栈', title: 'PV 操作/页面置换 + 五层协议抓包理解', sessions: 65, estimatedMinutes: 60, recommendedSlot: '14:30-15:30' },
      { key: 'cs-e1-f1', phase: 'foundation', subject: 'english1', tier: 'core', book: '核心词汇与早年真题', chapter: '每日核心词 + 长难句与阅读精读', title: '每日核心词循环 60 词 + 精读真题阅读 1 篇', sessions: 190, estimatedMinutes: 60, recommendedSlot: '19:00-20:00' },
      { key: 'cs-m1-i1', phase: 'intensive', subject: 'math1', tier: 'core', book: '数学一强化讲义 + 习题册', chapter: '高数/线代/概统强化专题突破', title: '专题方法论 + 限时综合题组训练', sessions: 95, estimatedMinutes: 240, recommendedSlot: '08:00-12:00' },
      { key: 'cs-408-i1', phase: 'intensive', subject: 'mech841', tier: 'core', book: '王道四科二刷 + 综合应用题', chapter: '408 四科高频大题专题（算法/Cache/PV/路由）', title: '手写代码题与跨章节综合应用大题精刷', sessions: 95, estimatedMinutes: 120, recommendedSlot: '14:00-16:00' },
      { key: 'cs-e1-i1', phase: 'intensive', subject: 'english1', tier: 'core', book: '近15年英语一真题', chapter: '真题阅读二刷 + 新题型与翻译', title: '限时阅读 2 篇 + 选项干扰项归因', sessions: 95, estimatedMinutes: 75, recommendedSlot: '16:30-17:45' },
      { key: 'cs-p-i1', phase: 'intensive', subject: 'politics', tier: 'core', book: '肖1000题', chapter: '马原/史纲/毛中特/新思想/思修', title: '强化课倍速精听 + 当章肖1000题一刷', sessions: 40, estimatedMinutes: 45, recommendedSlot: '20:15-21:00' },
      { key: 'cs-m1-p1', phase: 'past_papers', subject: 'math1', tier: 'core', book: '近15年数学一真题', chapter: '上午 08:30–11:30 限时全真套卷', title: '隔日整套模考 + 次日逐题订正回炉', sessions: 62, estimatedMinutes: 210, recommendedSlot: '08:30-12:00' },
      { key: 'cs-408-p1', phase: 'past_papers', subject: 'mech841', tier: 'core', book: '2009–2026 408 历年真题', chapter: '下午 14:00–17:00 限时真题套卷', title: '整套 408 限时演练 + 四科高频错题本复盘', sessions: 62, estimatedMinutes: 150, recommendedSlot: '14:00-16:30' },
      { key: 'cs-e1-p1', phase: 'past_papers', subject: 'english1', tier: 'core', book: '英语一真题与作文模板', chapter: '大小作文模板默写 + 近 3 年全真模考', title: '真题复刷 + 个人功能句模板打磨', sessions: 62, estimatedMinutes: 90, recommendedSlot: '17:00-18:30' },
      { key: 'cs-p-p1', phase: 'past_papers', subject: 'politics', tier: 'core', book: '1000题错题 + 肖八', chapter: '肖八选择题精刷与时政汇总', title: '每日限时 1 套肖八选择 + 错题标注', sessions: 62, estimatedMinutes: 90, recommendedSlot: '19:30-21:00' },
      { key: 'cs-m1-s1', phase: 'sprint', subject: 'math1', tier: 'core', book: '冲刺模拟套卷', chapter: '全真压轴模拟 + 错题本回看', title: '上午限时模考 + 高频公式定理速览', sessions: 20, estimatedMinutes: 180, recommendedSlot: '08:30-11:30' },
      { key: 'cs-408-s1', phase: 'sprint', subject: 'mech841', tier: 'core', book: '王道模拟卷 + 错题本', chapter: '408 冲刺模考与薄弱大题清零', title: '全真计时演练 + 手写代码模板默写', sessions: 20, estimatedMinutes: 150, recommendedSlot: '14:00-16:30' },
      { key: 'cs-e1-s1', phase: 'sprint', subject: 'english1', tier: 'core', book: '作文模板与真题词汇', chapter: '考前作文全真默写 + 保持阅读手感', title: '大小作文计时默写 + 每日 1 篇阅读保温', sessions: 20, estimatedMinutes: 90, recommendedSlot: '17:00-18:30' },
      { key: 'cs-p-s1', phase: 'sprint', subject: 'politics', tier: 'core', book: '肖四分析题', chapter: '肖四全套背诵与选择题二刷', title: '肖四核心大题分块背诵 + 默写答题框架', sessions: 20, estimatedMinutes: 120, recommendedSlot: '19:00-21:00' }
    ]
  });

  const eeSignal = mkTemplate({
    id: 'ee-signal-2028',
    name: '电子信息 / 通信通用（信号与系统）',
    badge: '工科',
    description: '数学一 + 信号与系统/电路分析（奥本海姆/郑君里+真题）+ 英语一 + 政治',
    university: '目标院校（可自定义）',
    school: '电子信息与通信学院',
    startDate: '2026-12-24',
    examDate: '2027-12-20',
    subjects: {
      math1: { name: '数学一', resources: ['高数/线代/概统讲义', '强化习题册', '近15年真题'], ringSlot: 'outer' },
      mech841: { name: '信号与系统', resources: ['郑君里/奥本海姆《信号与系统》', '院校历年专业课真题', '变换公式速查表'], ringSlot: 'middle' },
      english1: { name: '英语一', resources: ['核心词汇', '长难句', '近15年真题'], ringSlot: 'inner' },
      politics: { name: '思想政治理论', startDate: '2027-08-25', resources: ['强化讲义', '肖1000题', '肖八/肖四'], ringSlot: 'auxiliary' }
    },
    units: [
      { key: 'ee-m1-f1', phase: 'foundation', subject: 'math1', tier: 'core', book: '数学一基础讲义', chapter: '高数/线代/概率论基础全阶段', title: '听课梳理定义公式 + 2倍基础习题巩固', sessions: 190, estimatedMinutes: 150, recommendedSlot: '08:30-11:00' },
      { key: 'ee-sig-f1', phase: 'foundation', subject: 'mech841', tier: 'core', book: '《信号与系统》教材', chapter: '时域卷积/傅里叶/拉普拉斯/Z变换/系统函数', title: '精读教材例题 + 手推核心变换性质与课后题', sessions: 190, estimatedMinutes: 60, recommendedSlot: '14:30-15:30' },
      { key: 'ee-e1-f1', phase: 'foundation', subject: 'english1', tier: 'core', book: '核心词汇与阅读', chapter: '每日核心词 + 长难句与早年真题', title: '核心词循环 60 词 + 精读真题长难句', sessions: 190, estimatedMinutes: 60, recommendedSlot: '19:00-20:00' },
      { key: 'ee-m1-i1', phase: 'intensive', subject: 'math1', tier: 'core', book: '数学一强化讲义', chapter: '重难点专题强化与综合刷题', title: '专题方法归纳 + 限时综合题训练', sessions: 95, estimatedMinutes: 240, recommendedSlot: '08:00-12:00' },
      { key: 'ee-sig-i1', phase: 'intensive', subject: 'mech841', tier: 'core', book: '信号与系统考研辅导', chapter: '三大变换综合/采样定理/状态方程/滤波器', title: '专题计算模板总结 + 经典考研真题分类精刷', sessions: 95, estimatedMinutes: 120, recommendedSlot: '14:00-16:00' },
      { key: 'ee-e1-i1', phase: 'intensive', subject: 'english1', tier: 'core', book: '英语一近15年真题', chapter: '阅读精刷 + 新题型翻译', title: '限时阅读 2 篇 + 干扰项复盘', sessions: 95, estimatedMinutes: 75, recommendedSlot: '16:30-17:45' },
      { key: 'ee-p-i1', phase: 'intensive', subject: 'politics', tier: 'core', book: '肖1000题', chapter: '政治强化课 + 1000题一刷', title: '倍速精听 + 章节选择题过关', sessions: 40, estimatedMinutes: 45, recommendedSlot: '20:15-21:00' },
      { key: 'ee-m1-p1', phase: 'past_papers', subject: 'math1', tier: 'core', book: '数学一历年真题', chapter: '上午限时全真真题演练', title: '限时3小时模考 + 逐题复盘订正', sessions: 62, estimatedMinutes: 210, recommendedSlot: '08:30-12:00' },
      { key: 'ee-sig-p1', phase: 'past_papers', subject: 'mech841', tier: 'core', book: '目标院校历年真题', chapter: '下午限时专业课真题 2–3 刷', title: '整套限时作答 + 高频变换/框图题模板归纳', sessions: 62, estimatedMinutes: 150, recommendedSlot: '14:00-16:30' },
      { key: 'ee-e1-p1', phase: 'past_papers', subject: 'english1', tier: 'core', book: '英语一真题与作文', chapter: '作文模板打磨 + 全真套卷', title: '大小作文默写 + 留存真题计时演练', sessions: 62, estimatedMinutes: 90, recommendedSlot: '17:00-18:30' },
      { key: 'ee-p-p1', phase: 'past_papers', subject: 'politics', tier: 'core', book: '肖八与错题本', chapter: '肖八选择题与时政热点', title: '限时一套选择题 + 错题回炉', sessions: 62, estimatedMinutes: 90, recommendedSlot: '19:30-21:00' },
      { key: 'ee-m1-s1', phase: 'sprint', subject: 'math1', tier: 'core', book: '冲刺模拟卷', chapter: '全真模考与高频错题回看', title: '限时模拟 + 核心结论速览', sessions: 20, estimatedMinutes: 180, recommendedSlot: '08:30-11:30' },
      { key: 'ee-sig-s1', phase: 'sprint', subject: 'mech841', tier: 'core', book: '真题错题与变换公式表', chapter: '考前全真模拟与易错计算复核', title: '限时模考 + 傅里叶/拉氏/Z变换表默写', sessions: 20, estimatedMinutes: 150, recommendedSlot: '14:00-16:30' },
      { key: 'ee-e1-s1', phase: 'sprint', subject: 'english1', tier: 'core', book: '作文模板', chapter: '大小作文默写 + 阅读保温', title: '考前全真作文默写 + 1 篇阅读', sessions: 20, estimatedMinutes: 90, recommendedSlot: '17:00-18:30' },
      { key: 'ee-p-s1', phase: 'sprint', subject: 'politics', tier: 'core', book: '肖四', chapter: '肖四大题冲刺背诵', title: '分析题核心要点分块背诵', sessions: 20, estimatedMinutes: 120, recommendedSlot: '19:00-21:00' }
    ]
  });

  const math2Master = mkTemplate({
    id: 'eng-master-math2-2028',
    name: '工科专硕通用（数二 + 英二 + 专业课）',
    badge: '专硕',
    description: '适配机械/控制/材料/自动化专硕：数学二 + 自命题专业课 + 英语二 + 政治',
    university: '目标院校（可自定义）',
    school: '工科专硕方向',
    startDate: '2026-12-24',
    examDate: '2027-12-20',
    subjects: {
      math1: { name: '数学二', resources: ['高数数二讲义', '线代讲义', '660/880/1000题', '近15年数二真题'], ringSlot: 'outer' },
      mech841: { name: '自命题专业课', resources: ['目标院校指定教材', '历年专业课真题', '核心题型笔记'], ringSlot: 'middle' },
      english1: { name: '英语二', resources: ['考研核心词', '英语二历年真题', '图表作文模板'], ringSlot: 'inner' },
      politics: { name: '思想政治理论', startDate: '2027-08-25', resources: ['强化讲义', '肖1000题', '肖八/肖四'], ringSlot: 'auxiliary' }
    },
    units: [
      { key: 'm2-f1', phase: 'foundation', subject: 'math1', tier: 'core', book: '数学二基础讲义', chapter: '高数（数二范围）+ 线代基础', title: '专注高数核心计算（无级数/三重积分）+ 线代基础过关', sessions: 190, estimatedMinutes: 150, recommendedSlot: '08:30-11:00' },
      { key: 'm2-pro-f1', phase: 'foundation', subject: 'mech841', tier: 'core', book: '目标院校指定教材', chapter: '专业课核心章节一轮精读', title: '逐章通读教材 + 课后基础例题演练', sessions: 190, estimatedMinutes: 60, recommendedSlot: '14:30-15:30' },
      { key: 'm2-e2-f1', phase: 'foundation', subject: 'english1', tier: 'core', book: '核心词汇与长难句', chapter: '每日词汇 + 英语一/二早年阅读铺垫', title: '核心词循环 60 词 + 精读长难句', sessions: 190, estimatedMinutes: 60, recommendedSlot: '19:00-20:00' },
      { key: 'm2-i1', phase: 'intensive', subject: 'math1', tier: 'core', book: '数学二强化讲义 + 习题册', chapter: '一元/多元微积分/微分方程/线代强化', title: '高强度计算熟练度训练 + 压轴中值定理专题', sessions: 95, estimatedMinutes: 240, recommendedSlot: '08:00-12:00' },
      { key: 'm2-pro-i1', phase: 'intensive', subject: 'mech841', tier: 'core', book: '专业课习题与真题分类', chapter: '高频考点专题突破与计算模板', title: '按题型专题刷题 + 归纳解题通法', sessions: 95, estimatedMinutes: 120, recommendedSlot: '14:00-16:00' },
      { key: 'm2-e2-i1', phase: 'intensive', subject: 'english1', tier: 'core', book: '英语二历年真题', chapter: '英语二阅读精刷 + 翻译与新题型', title: '限时阅读 2 篇 + 精译段落', sessions: 95, estimatedMinutes: 75, recommendedSlot: '16:30-17:45' },
      { key: 'm2-p-i1', phase: 'intensive', subject: 'politics', tier: 'core', book: '肖1000题', chapter: '强化课 + 肖1000题一刷', title: '章节精听与习题过关', sessions: 40, estimatedMinutes: 45, recommendedSlot: '20:15-21:00' },
      { key: 'm2-p1', phase: 'past_papers', subject: 'math1', tier: 'core', book: '近15年数二真题', chapter: '上午限时 3h 全真套卷', title: '全真计时 + 逐题错因复盘', sessions: 62, estimatedMinutes: 210, recommendedSlot: '08:30-12:00' },
      { key: 'm2-pro-p1', phase: 'past_papers', subject: 'mech841', tier: 'core', book: '目标院校专业课真题', chapter: '历年真题 2–3 刷限时演练', title: '模拟真实考场时间 + 总结高频必考题', sessions: 62, estimatedMinutes: 150, recommendedSlot: '14:00-16:30' },
      { key: 'm2-e2-p1', phase: 'past_papers', subject: 'english1', tier: 'core', book: '英语二真题与图表作文', chapter: '动态/静态图表大作文 + 小作文模板', title: '模板打磨默写 + 近 3 年全真模考', sessions: 62, estimatedMinutes: 90, recommendedSlot: '17:00-18:30' },
      { key: 'm2-p-p1', phase: 'past_papers', subject: 'politics', tier: 'core', book: '肖八与错题', chapter: '肖八选择题精刷', title: '每日限时套卷 + 错题复查', sessions: 62, estimatedMinutes: 90, recommendedSlot: '19:30-21:00' },
      { key: 'm2-s1', phase: 'sprint', subject: 'math1', tier: 'core', book: '数二冲刺模拟卷', chapter: '全真模拟与错题回看', title: '上午模拟 + 高频公式默写', sessions: 20, estimatedMinutes: 180, recommendedSlot: '08:30-11:30' },
      { key: 'm2-pro-s1', phase: 'sprint', subject: 'mech841', tier: 'core', book: '专业课冲刺笔记', chapter: '考前全真模拟与模板回看', title: '限时模拟 + 易错步骤复核', sessions: 20, estimatedMinutes: 150, recommendedSlot: '14:00-16:30' },
      { key: 'm2-e2-s1', phase: 'sprint', subject: 'english1', tier: 'core', book: '英语二作文模板', chapter: '图表作文默写 + 阅读保温', title: '限时写作演练 + 1 篇阅读', sessions: 20, estimatedMinutes: 90, recommendedSlot: '17:00-18:30' },
      { key: 'm2-p-s1', phase: 'sprint', subject: 'politics', tier: 'core', book: '肖四', chapter: '肖四分析题背诵', title: '冲刺大题背诵与默写', sessions: 20, estimatedMinutes: 120, recommendedSlot: '19:00-21:00' }
    ]
  });

  return [xidian, cs408, eeSignal, math2Master];
}

function mapSubjectTokenToSlot(raw, customSubjectNames = {}) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return 'math1';

  // Exact slot codes
  if (SUBJECT_SLOTS.includes(s)) return s;

  // Match against custom names declared in header first
  for (const slot of SUBJECT_SLOTS) {
    const customName = String(customSubjectNames[slot] ?? '').trim().toLowerCase();
    if (customName && (s.includes(customName) || customName.includes(s))) {
      return slot;
    }
  }

  if (/数学|数一|数二|数三|高数|线代|概统|math|科目1/.test(s)) return 'math1';
  if (/英语|英一|英二|日语|外语|单词|english|科目3/.test(s)) return 'english1';
  if (/政治|思政|马原|肖|politics|科目4/.test(s)) return 'politics';
  return 'mech841'; // Default any major/specialized subject (408, 841, 信号与系统, 电路, 自动控制...) to middle ring slot!
}

function mapPhaseToken(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (/基础|foundation|一轮/.test(s)) return 'foundation';
  if (/强化|intensive|二轮|专题/.test(s)) return 'intensive';
  if (/真题|past|套卷/.test(s)) return 'past_papers';
  if (/冲刺|sprint|模考|考前/.test(s)) return 'sprint';
  return 'foundation';
}

/**
 * Validate and normalize any imported syllabus object into a rock-solid KyanFocus syllabus
 * guaranteed to run seamlessly in `generateFullSchedule`.
 */
export function validateAndNormalizeSyllabus(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '导入内容不是有效的计划对象' };
  }

  const profileIn = raw.profile ?? raw;
  const startDate = String(profileIn.startDate ?? '').trim();
  const examDate = String(profileIn.examDate ?? '').trim();

  if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(examDate)) {
    return { ok: false, error: '起始日期（startDate）与考试日期（examDate）必须为 YYYY-MM-DD 格式' };
  }

  const totalStudyDays = diffDays(startDate, examDate);
  if (totalStudyDays < 14 || totalStudyDays > 1095) {
    return { ok: false, error: `备考总周期须在 14 至 1095 天之间（当前计算为 ${totalStudyDays} 天）` };
  }

  const targetUniversity = String(profileIn.targetUniversity ?? profileIn.university ?? '自定义目标院校').trim();
  const targetSchool = String(profileIn.targetSchool ?? profileIn.school ?? profileIn.major ?? '自定义专业方向').trim();
  const planName = String(raw.planName ?? profileIn.planName ?? `${targetUniversity} · ${targetSchool}`).trim();

  const subjectsIn = profileIn.subjects ?? {};
  const subjects = {};
  for (const slot of SUBJECT_SLOTS) {
    const incoming = subjectsIn[slot];
    const fallback = DEFAULT_SUBJECT_META[slot];
    if (typeof incoming === 'string') {
      subjects[slot] = { ...fallback, name: incoming.trim() || fallback.name };
    } else if (incoming && typeof incoming === 'object') {
      subjects[slot] = {
        ...fallback,
        ...incoming,
        name: String(incoming.name ?? fallback.name).trim() || fallback.name,
        resources: Array.isArray(incoming.resources) ? incoming.resources.map(String) : fallback.resources,
        ringSlot: incoming.ringSlot ?? fallback.ringSlot
      };
    } else {
      subjects[slot] = { ...fallback };
    }
  }

  // Normalize phases (use provided phases if valid & complete, otherwise auto-partition smoothly)
  const expectedLastStudyDate = addDays(examDate, -1);
  let phases = [];
  if (Array.isArray(raw.phases) && raw.phases.length > 0) {
    const validPhases = raw.phases.every(
      (p) =>
        p &&
        ISO_DATE_RE.test(String(p.startDate ?? '')) &&
        ISO_DATE_RE.test(String(p.endDate ?? '')) &&
        diffDays(p.startDate, p.endDate) >= 0
    );
    const spansFullRange =
      validPhases &&
      raw.phases[0].startDate === startDate &&
      raw.phases[raw.phases.length - 1].endDate === expectedLastStudyDate;

    if (spansFullRange) {
      phases = raw.phases.map((p, i) => {
        const code = p.code ?? ['foundation', 'intensive', 'past_papers', 'sprint'][Math.min(i, 3)];
        const dtm = p.dailyTargetMinutes ?? {};
        const dlb = p.deLoadBaseline ?? {};
        return {
          code,
          name: String(p.name ?? code),
          startDate: p.startDate,
          endDate: p.endDate,
          mathRatioMin: Number(p.mathRatioMin ?? 0.35),
          politicsStartDate: p.politicsStartDate,
          dailyTargetMinutes: {
            math1: Number(dtm.math1 ?? 150),
            mech841: Number(dtm.mech841 ?? 90),
            english1: Number(dtm.english1 ?? 60),
            politics: Number(dtm.politics ?? (code === 'foundation' ? 0 : 60))
          },
          dailyFlexibleMinutes: Number(p.dailyFlexibleMinutes ?? 30),
          deLoadBaseline: {
            math1: Number(dlb.math1 ?? 40),
            mech841: Number(dlb.mech841 ?? 25),
            english1: Number(dlb.english1 ?? 30),
            politics: Number(dlb.politics ?? (code === 'foundation' ? 0 : 20))
          }
        };
      });
    }
  }

  if (phases.length === 0) {
    phases = buildDefaultPhasesForSpan(startDate, examDate, subjects.politics?.startDate);
  }

  // Normalize units
  const rawUnits = Array.isArray(raw.units) ? raw.units : [];
  const units = rawUnits
    .filter((u) => u && (u.title || u.chapter))
    .map((u, idx) => {
      const subject = mapSubjectTokenToSlot(u.subject, {
        math1: subjects.math1.name,
        mech841: subjects.mech841.name,
        english1: subjects.english1.name,
        politics: subjects.politics.name
      });
      const phase = mapPhaseToken(u.phase ?? u.phaseCode);
      const tier = u.tier === 'flexible' ? 'flexible' : 'core';
      return {
        key: String(u.key ?? `imp-u-${idx + 1}`),
        phase,
        subject,
        tier,
        book: String(u.book ?? subjects[subject].resources?.[0] ?? subjects[subject].name).trim(),
        chapter: String(u.chapter ?? u.title).trim(),
        title: String(u.title ?? u.chapter).trim(),
        sessions: Math.max(1, Number(u.sessions ?? 1) || 1),
        estimatedMinutes: Math.max(15, Number(u.estimatedMinutes ?? u.minutes ?? 60) || 60),
        recommendedSlot: String(
          u.recommendedSlot ??
            (subject === 'math1'
              ? '08:30-11:00'
              : subject === 'mech841'
              ? '14:30-16:00'
              : subject === 'english1'
              ? '19:00-20:00'
              : '20:30-21:30')
        )
      };
    });

  // Ensure every active phase/subject pair has at least 1 core fallback unit so no day renders empty!
  for (const ph of phases) {
    for (const subj of SUBJECT_SLOTS) {
      if ((ph.dailyTargetMinutes[subj] ?? 0) <= 0) continue;
      const hasUnit = units.some((u) => u.phase === ph.code && u.subject === subj && u.tier === 'core');
      if (!hasUnit) {
        units.push({
          key: `auto-fill-${ph.code}-${subj}`,
          phase: ph.code,
          subject: subj,
          tier: 'core',
          book: subjects[subj].resources?.[0] ?? subjects[subj].name,
          chapter: `${subjects[subj].name} · ${ph.name}主线`,
          title: `推进 ${subjects[subj].name} ${ph.name}核心章节与习题巩固`,
          sessions: Math.max(1, diffDays(ph.startDate, ph.endDate) + 1),
          estimatedMinutes: ph.dailyTargetMinutes[subj],
          recommendedSlot:
            subj === 'math1'
              ? '08:30-11:00'
              : subj === 'mech841'
              ? '14:30-16:00'
              : subj === 'english1'
              ? '19:00-20:00'
              : '20:30-21:30'
        });
      }
    }
  }

  const milestones =
    Array.isArray(raw.milestones) && raw.milestones.length > 0
      ? raw.milestones
          .filter((m) => m && ISO_DATE_RE.test(String(m.date ?? '')) && m.title)
          .map((m, i) => ({
            id: String(m.id ?? `ms-${i + 1}`),
            date: String(m.date),
            title: String(m.title),
            category: String(m.category ?? 'exam_admin')
          }))
      : buildDefaultMilestones(examDate, `${targetUniversity} ${targetSchool}`);

  const normalized = {
    schemaVersion: '1.1.0',
    planId: String(raw.planId ?? `custom-${Date.now()}`),
    planName,
    profile: {
      examYear: Number(profileIn.examYear ?? Number(examDate.slice(0, 4)) + 1),
      targetUniversity,
      targetSchool,
      startDate,
      examDate,
      totalStudyDays,
      subjects
    },
    milestones,
    phases,
    units
  };

  return {
    ok: true,
    syllabus: normalized,
    summary: {
      planName,
      targetLabel: `${targetUniversity} · ${targetSchool}`,
      startDate,
      examDate,
      totalStudyDays,
      subjectNames: {
        math1: subjects.math1.name,
        mech841: subjects.mech841.name,
        english1: subjects.english1.name,
        politics: subjects.politics.name
      },
      unitCount: units.length,
      phaseCount: phases.length
    }
  };
}

function parseCsvLines(text) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const header = lines[0].toLowerCase();
  if (!/(subject|科目)/.test(header) || !/(chapter|title|章节|任务)/.test(header)) {
    return null;
  }

  const cols = lines[0].split(',').map((c) => c.trim().toLowerCase());
  const idxOf = (re) => cols.findIndex((c) => re.test(c));
  const iPhase = idxOf(/phase|阶段/);
  const iSubj = idxOf(/subject|科目/);
  const iChap = idxOf(/chapter|章节/);
  const iTitle = idxOf(/title|任务|内容/);
  const iBook = idxOf(/book|教材|资料/);
  const iSess = idxOf(/sessions|次数|天数/);
  const iMin = idxOf(/minutes|estimated|分钟|时长/);
  const iTier = idxOf(/tier|层级/);

  const units = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
    if (parts.length < 2) continue;
    units.push({
      phase: iPhase >= 0 ? parts[iPhase] : 'foundation',
      subject: iSubj >= 0 ? parts[iSubj] : 'math1',
      chapter: iChap >= 0 ? parts[iChap] : parts[iTitle] ?? `单元 ${i}`,
      title: iTitle >= 0 ? parts[iTitle] : parts[iChap] ?? `单元 ${i}`,
      book: iBook >= 0 ? parts[iBook] : '',
      sessions: iSess >= 0 ? Number(parts[iSess]) || 1 : 1,
      estimatedMinutes: iMin >= 0 ? Number(parts[iMin]) || 60 : 60,
      tier: iTier >= 0 && /flex|弹性/i.test(parts[iTier] ?? '') ? 'flexible' : 'core'
    });
  }

  return units.length > 0 ? units : null;
}

function parseMarkdownPlan(text, defaultStart = '2026-12-24', defaultExam = '2027-12-20') {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  let targetUniversity = '自定义目标院校';
  let targetSchool = '自定义专业';
  let startDate = defaultStart;
  let examDate = defaultExam;
  const customSubjects = {
    math1: { name: '数学一' },
    mech841: { name: '专业课' },
    english1: { name: '英语一' },
    politics: { name: '思想政治理论' }
  };

  let currentPhase = 'foundation';
  const units = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Header metadata line: "# 目标：清华大学 计算机系 | 考试日期：2027-12-20 | 起始日期：2026-12-24"
    if (/^#\s+/.test(line) && !/^##/.test(line)) {
      const targetMatch = /(?:目标|院校)[：:]\s*([^|｜\n]+)/.exec(line);
      if (targetMatch) {
        const parts = targetMatch[1].trim().split(/\s+/);
        targetUniversity = parts[0] || targetUniversity;
        targetSchool = parts.slice(1).join(' ') || targetSchool;
      }
      const examMatch = /(?:考试日期|初试日期|examDate)[：:]\s*(\d{4}-\d{2}-\d{2})/.exec(line);
      if (examMatch) examDate = examMatch[1];
      const startMatch = /(?:起始日期|开始日期|startDate)[：:]\s*(\d{4}-\d{2}-\d{2})/.exec(line);
      if (startMatch) startDate = startMatch[1];
      continue;
    }

    // Subject declarations: "- 科目1：数学二" / "- 科目2：408 计算机综合"
    const subjDecl = /^[-*]\s*科目\s*([1-4])(?:\([^)]*\))?[：:]\s*(.+)$/.exec(line);
    if (subjDecl) {
      const idx = Number(subjDecl[1]) - 1;
      const slot = SUBJECT_SLOTS[idx];
      if (slot) {
        const cleanVal = subjDecl[2].trim();
        const startPol = /(\d{4}-\d{2}-\d{2})/.exec(cleanVal);
        const nameOnly = cleanVal.replace(/[（(][^）)]*[）)]/g, '').trim();
        customSubjects[slot] = {
          name: nameOnly || customSubjects[slot].name,
          ...(startPol ? { startDate: startPol[1] } : {})
        };
      }
      continue;
    }

    // Phase heading: "## 基础期" / "## 强化期"
    if (/^#{2,3}\s+/.test(line)) {
      currentPhase = mapPhaseToken(line.replace(/^#{2,3}\s+/, ''));
      continue;
    }

    // Task item: "- [408] 数据结构：线性表 | 王道408 | 8次 | 90分钟"
    const itemMatch = /^[-*•]\s*[\[【]([^\]】]+)[\]】]\s*(.+)$/.exec(line);
    if (itemMatch) {
      const subjTag = itemMatch[1].trim();
      const restParts = itemMatch[2].split(/[|｜]/).map((s) => s.trim()).filter(Boolean);
      const mainText = restParts[0] || '';
      const [chapPart, ...titleRest] = mainText.split(/[：:]/);
      const chapter = chapPart.trim();
      const title = titleRest.length > 0 ? titleRest.join('：').trim() : chapter;

      let book = '';
      let sessions = 5;
      let minutes = 60;
      for (const part of restParts.slice(1)) {
        const sMatch = /(\d+)\s*(?:次|天|步|讲|轮)/.exec(part);
        const mMatch = /(\d+)\s*(?:分钟|分|m|min)/i.exec(part);
        if (sMatch) sessions = Number(sMatch[1]);
        else if (mMatch) minutes = Number(mMatch[1]);
        else if (!book) book = part;
      }

      units.push({
        phase: currentPhase,
        subject: subjTag,
        chapter,
        title,
        book,
        sessions,
        estimatedMinutes: minutes,
        tier: 'core'
      });
    }
  }

  if (units.length === 0) return null;

  return {
    planName: `${targetUniversity} · ${targetSchool}`,
    profile: {
      targetUniversity,
      targetSchool,
      startDate,
      examDate,
      subjects: customSubjects
    },
    units
  };
}

/**
 * Universal 3-format plan importer: accepts JSON (including fenced AI output), Markdown outline, or CSV.
 */
export function parseImportedSyllabus(rawInput, defaults = {}) {
  const text = String(rawInput ?? '').replace(/^\uFEFF/, '').trim();
  if (!text) {
    return { ok: false, error: '请粘贴计划内容（JSON / Markdown / CSV）或选择本地文件' };
  }

  // 1. JSON (raw or wrapped in ```json ... ``` from web AI)
  const fencedJson = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const candidateJson = fencedJson ? fencedJson[1].trim() : text;
  if (candidateJson.startsWith('{')) {
    try {
      const parsed = JSON.parse(candidateJson);
      return validateAndNormalizeSyllabus(parsed);
    } catch (err) {
      return {
        ok: false,
        error: `JSON 格式解析失败：${err instanceof Error ? err.message : '请检查逗号与引号'}`
      };
    }
  }

  // 2. CSV
  const csvUnits = parseCsvLines(text);
  if (csvUnits) {
    return validateAndNormalizeSyllabus({
      planName: defaults.planName ?? 'CSV 导入学习计划',
      profile: {
        targetUniversity: defaults.targetUniversity ?? '自定义目标院校',
        targetSchool: defaults.targetSchool ?? 'CSV 导入计划',
        startDate: defaults.startDate ?? '2026-12-24',
        examDate: defaults.examDate ?? '2027-12-20'
      },
      units: csvUnits
    });
  }

  // 3. Markdown / Plain Text outline
  const mdPlan = parseMarkdownPlan(
    text,
    defaults.startDate ?? '2026-12-24',
    defaults.examDate ?? '2027-12-20'
  );
  if (mdPlan) {
    return validateAndNormalizeSyllabus(mdPlan);
  }

  return {
    ok: false,
    error: '未能识别计划格式。请粘贴 KyanFocus JSON、AI 生成的 JSON 代码块、Markdown 大纲或 CSV 表格。'
  };
}

export function exportSyllabusToJson(syllabus) {
  return `${JSON.stringify(syllabus, null, 2)}\n`;
}

/**
 * Zero-cost prompt generator so ANY user can ask Gemini / ChatGPT / DeepSeek to produce
 * a ready-to-import KyanFocus JSON syllabus tailored to their own school, major & exam date.
 */
export function buildAiSyllabusGeneratorPrompt({
  targetUniversity = '（填写你的目标院校）',
  targetSchool = '（填写学院与专业，如 计算机 408 / 控制科学 / 金融专硕）',
  startDate = '2026-12-24',
  examDate = '2027-12-20',
  subjectsHint = '数学一、专业课、英语一、政治'
} = {}) {
  return [
    '请为我生成一份可直接导入 KyanFocus 软件的考研/备考大纲 JSON 文件。',
    `【我的目标】目标院校：${targetUniversity}；专业方向：${targetSchool}；开始日期：${startDate}；考试日期：${examDate}；科目：${subjectsHint}。`,
    '【输出严格要求】只输出一个合法 JSON 代码块（不要多余解释），字段严格遵循以下结构：',
    '```json',
    JSON.stringify(
      {
        planName: `${targetUniversity} · ${targetSchool}`,
        profile: {
          targetUniversity,
          targetSchool,
          startDate,
          examDate,
          subjects: {
            math1: { name: '主科1名称（如数学一/数学二/业务课一）', resources: ['教材1', '习题册'] },
            mech841: { name: '专业课名称（如408/信号与系统/机械原理）', resources: ['教材', '历年真题'] },
            english1: { name: '外语名称（如英语一/英语二）', resources: ['词书', '历年真题'] },
            politics: { name: '政治（或第四科）', startDate: '2027-08-25', resources: ['1000题', '冲刺卷'] }
          }
        },
        units: [
          {
            phase: 'foundation',
            subject: 'math1',
            tier: 'core',
            book: '核心讲义名',
            chapter: '第1章 章节名称',
            title: '具体可执行学习动作',
            sessions: 10,
            estimatedMinutes: 150
          }
        ]
      },
      null,
      2
    ),
    '```',
    '要求：为 foundation / intensive / past_papers / sprint 四个阶段的每门科目拆解具体章节单元（sessions 总和大致匹配各阶段天数），动作具体到书名与刷题比例。'
  ].join('\n');
}

/**
 * Compact 1-line Cross-Device Pairing Code (`KYANPAIR2:...`) supporting BOTH
 * GitHub Private Data Repo Sync (recommended, never pauses) AND optional Supabase Realtime.
 * Backward compatible with `KYANPAIR1:`.
 */
export function encodeSyncPairingCode(payload) {
  const json = JSON.stringify({
    v: 2,
    ghr: String(payload.githubRepo ?? '').trim(),
    ght: String(payload.githubToken ?? '').trim(),
    ghb: String(payload.githubBranch ?? 'main').trim() || 'main',
    u: String(payload.supabaseUrl ?? '').trim(),
    k: String(payload.supabaseAnonKey ?? '').trim(),
    id: String(payload.userId ?? '').trim(),
    ai: String(payload.webAiUrl ?? '').trim(),
    spu: String(payload.subscribedPlanUrl ?? '').trim()
  });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return `KYANPAIR2:${b64}`;
}

export function decodeSyncPairingCode(rawCode) {
  const clean = String(rawCode ?? '').trim();
  const isV2 = clean.startsWith('KYANPAIR2:');
  const isV1 = clean.startsWith('KYANPAIR1:');
  if (!isV2 && !isV1) {
    return { ok: false, error: '无效的配对码（应以 KYANPAIR2: 或 KYANPAIR1: 开头）' };
  }
  try {
    const b64 = clean.slice(clean.indexOf(':') + 1).trim();
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return {
      ok: true,
      config: {
        githubRepo: String(parsed.ghr ?? ''),
        githubToken: String(parsed.ght ?? ''),
        githubBranch: String(parsed.ghb ?? 'main') || 'main',
        supabaseUrl: String(parsed.u ?? ''),
        supabaseAnonKey: String(parsed.k ?? ''),
        userId: String(parsed.id ?? ''),
        webAiUrl: String(parsed.ai ?? ''),
        subscribedPlanUrl: String(parsed.spu ?? '')
      }
    };
  } catch {
    return { ok: false, error: '配对码损坏或格式错误，请重新复制' };
  }
}
