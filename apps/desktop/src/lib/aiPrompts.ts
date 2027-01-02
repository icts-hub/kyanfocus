import type { SubjectCode } from '@scheduler';

export interface AiPresetScenario {
  id: 'math1_socratic' | 'mech841_stepwise' | 'english1_sentence' | 'handwriting_audit';
  subject: SubjectCode;
  label: string;
  shortLabel: string;
  description: string;
  prompt: string;
}

export const AI_PRESET_SCENARIOS: readonly AiPresetScenario[] = [
  {
    id: 'math1_socratic',
    subject: 'math1',
    label: '数学一 · 苏格拉底渐进提示',
    shortLabel: '数一 · 苏格拉底',
    description: '严禁直接给最终答案，只给第一步切入思路与核心定理，等我追问再给下一步',
    prompt: [
      '我正在备考 2028 考研数学一（张宇30讲/36讲/1000题体系）。请看我刚才粘贴的题目截图。',
      '【严格要求】',
      '1. 严禁直接给出完整解答或最终答案；',
      '2. 第一轮只告诉我：① 这道题考察的核心知识点/定理；② 最关键的「第一步切入思路」或变形方向（不超过 4 句话）；',
      '3. 在结尾向我提一个引导性的小问题，等我写出尝试过程或追问后再推进下一步；',
      '4. 回答保持冷静、精准、无鸡汤。'
    ].join('\n')
  },
  {
    id: 'mech841_stepwise',
    subject: 'mech841',
    label: '841 机械原理 · 分步拆解',
    shortLabel: '841 · 分步拆解',
    description: '针对西电 841 自由度、瞬心、矢量图解、力分析、连杆/凸轮/轮系引导画图与列式',
    prompt: [
      '我正在备考西安电子科技大学机电工程学院 841 机械原理（孙桓《机械原理》第8/9版考纲）。请看我刚才粘贴的题目截图。',
      '【分步拆解要求】',
      '1. 先判定题目所属章节模块（自由度与虚约束 / 瞬心法与矢量图解 / 力分析与自锁 / 平衡与飞轮 / 连杆 / 凸轮 / 齿轮与周转轮系）；',
      '2. 列出这道题必须先核对的易错陷阱（如复合铰链、局部自由度、虚约束、转化机构正负号、压力角方向）；',
      '3. 先只给出第一步作图规范或基础方程框架，暂不直接算完最后数值，等我核对后再给出下一步推导；',
      '4. 公式使用清晰标准符号，风格克制专业。'
    ].join('\n')
  },
  {
    id: 'english1_sentence',
    subject: 'english1',
    label: '英语一 · 长难句与逻辑精析',
    shortLabel: '英一 · 长难句精析',
    description: '拆解主干与从句嵌套、核心熟词僻义，以及真题阅读选项干扰项归因',
    prompt: [
      '我正在精刷考研英语一真题（张剑黄皮书体系）。请分析我刚才粘贴的截图内容：',
      '1. 划出句子的「主谓宾主干」，用缩进层级标出所有定语/状语/同位语/插入语从句；',
      '2. 点出 2–4 个影响理解的考研高频熟词僻义或逻辑信号词（转折/让步/因果/对比）；',
      '3. 给出精准直译 + 流畅意译；如果截图包含阅读题干与选项，请逐项指出正确项的同义改写依据与干扰项设坑类型（偷换概念/过度推断/以偏概全/无中生有）。'
    ].join('\n')
  },
  {
    id: 'handwriting_audit',
    subject: 'math1',
    label: '草稿纸 · 逐行纠错批改',
    shortLabel: '草稿逐行批改',
    description: '只指出手写推导/作图从第几行开始出错与错因，严禁直接重算全过程',
    prompt: [
      '请逐行检查我粘贴的手写草稿纸推导或 841 机械原理作图照片：',
      '【严格要求】',
      '1. 严禁直接重算整道题或给出最终答案；',
      '2. 只明确指出：从第几行 / 哪一步开始出现逻辑断层、条件遗漏、正负号错误、公式误用或作图规范问题；',
      '3. 用一句话点破这一步错因所属类型（思路断层 / 审题漏条件 / 计算手滑 / 公式记混），其余留给我自己重算修正。'
    ].join('\n')
  }
];

export const WEB_AI_TARGETS = [
  { label: 'Gemini', url: 'https://gemini.google.com/app' },
  { label: 'ChatGPT', url: 'https://chatgpt.com/' },
  { label: 'DeepSeek', url: 'https://chat.deepseek.com/' },
  { label: 'Claude', url: 'https://claude.ai/new' }
] as const;

export async function copyPngDataUrlBrowserFallback(dataUrl: string): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
      return false;
    }
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const pngBlob = blob.type === 'image/png' ? blob : new Blob([await blob.arrayBuffer()], { type: 'image/png' });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextBrowserFallback(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Generates a realistic synthetic crisp math/841 study canvas in browser dev preview
 * when Win32 GDI screen capture is unavailable outside the native Tauri window.
 */
export function buildDevPreviewCaptureCanvas(): { width: number; height: number; dataUrl: string } {
  const width = 1280;
  const height = 760;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width, height, dataUrl: '' };

  ctx.fillStyle = '#F5F5F7';
  ctx.fillRect(0, 0, width, height);

  // Simulated PDF / E-Book page sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(140, 72, 1000, 616, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8E8E93';
  ctx.font = '500 14px -apple-system, "Microsoft YaHei UI", sans-serif';
  ctx.fillText('西电 841 机械原理 / 考研数学一 · 框选截屏演示底图（浏览器预览模式，可粘贴任意真实题目截图）', 184, 120);

  ctx.fillStyle = '#1D1D1F';
  ctx.font = '600 22px -apple-system, "Microsoft YaHei UI", sans-serif';
  ctx.fillText('例题 1.8（张宇 1000 题 A 组 · P14）', 184, 180);

  ctx.font = '400 20px Georgia, "Times New Roman", serif';
  ctx.fillText('求极限：lim (x -> 0)  [ (e^x - 1 - x - x²/2) / (x - sin x) ]', 184, 232);

  ctx.fillStyle = '#6E6E73';
  ctx.font = '400 15px -apple-system, "Microsoft YaHei UI", sans-serif';
  ctx.fillText('提示：框选上方题目区域后，选择「数学一 · 苏格拉底渐进提示」，系统自动写入剪贴板并唤起网页旗舰 AI。', 184, 282);

  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.beginPath();
  ctx.moveTo(184, 336);
  ctx.lineTo(1096, 336);
  ctx.stroke();

  ctx.fillStyle = '#1D1D1F';
  ctx.font = '600 22px -apple-system, "Microsoft YaHei UI", sans-serif';
  ctx.fillText('真题 2-6（孙桓《机械原理》第 9 版 · 自由度计算）', 184, 392);

  ctx.font = '400 18px -apple-system, "Microsoft YaHei UI", sans-serif';
  ctx.fillText('图示平面凸轮-连杆组合机构中，已知活动构件数 n = 7，低副 P_L = 9，高副 P_H = 1，', 184, 440);
  ctx.fillText('滚子处存在 1 处局部自由度，对称连杆存在 1 处虚约束，试计算该机构自由度 F 并判断运动确定性。', 184, 474);

  // Simple crisp mechanical linkage schematic lines
  ctx.strokeStyle = '#007AFF';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(220, 590);
  ctx.lineTo(310, 520);
  ctx.lineTo(480, 540);
  ctx.lineTo(540, 610);
  ctx.stroke();
  for (const [cx, cy] of [
    [220, 590],
    [310, 520],
    [480, 540],
    [540, 610]
  ]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  return { width, height, dataUrl: canvas.toDataURL('image/png') };
}
