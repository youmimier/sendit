import {
  formatDurationShort,
  type FitnessExercise,
  type FitnessFocus,
  type FitnessMetrics,
  type SportActivity,
  type SportAggregateSummary,
  type SportInsightItem,
  type SportPlugin,
} from '../types';

export const FITNESS_FOCUS_LABELS: Record<FitnessFocus, string> = {
  push: '推（胸/肩/三头）',
  pull: '拉（背/二头/指力）',
  legs: '下肢腿臀',
  core: '核心稳定',
  full: '全身力量',
  hiit: 'HIIT 代谢循环',
};

export const FITNESS_EXERCISE_PRESETS: readonly { name: string; muscleGroup: string; defaultKg: number; defaultReps: number }[] = [
  { name: '杠铃卧推', muscleGroup: '胸', defaultKg: 50, defaultReps: 8 },
  { name: '引体向上', muscleGroup: '背', defaultKg: 65, defaultReps: 8 },
  { name: '杠铃深蹲', muscleGroup: '腿', defaultKg: 70, defaultReps: 8 },
  { name: '罗马尼亚硬拉', muscleGroup: '腿/背', defaultKg: 60, defaultReps: 8 },
  { name: '哑铃推举', muscleGroup: '肩', defaultKg: 24, defaultReps: 10 },
  { name: '高位下拉', muscleGroup: '背', defaultKg: 45, defaultReps: 10 },
  { name: '悬垂举腿', muscleGroup: '核心', defaultKg: 10, defaultReps: 12 },
  { name: '指力板悬挂', muscleGroup: '前臂/指力', defaultKg: 65, defaultReps: 6 },
];

export function summarizeExercises(exercises: FitnessExercise[]) {
  let totalVolumeKg = 0;
  let totalSets = 0;
  let totalReps = 0;
  for (const ex of exercises) {
    for (const set of ex.sets) {
      const w = Math.max(0, Number(set.weightKg) || 0);
      const r = Math.max(0, Math.round(Number(set.reps) || 0));
      totalSets += 1;
      totalReps += r;
      totalVolumeKg += w * r;
    }
  }
  return { totalVolumeKg: Math.round(totalVolumeKg), totalSets, totalReps };
}

export const fitnessPlugin: SportPlugin<'fitness'> = {
  id: 'fitness',
  name: '健身',
  enName: 'FITNESS',
  tagline: '动作、组次与总容量追踪，让每一次加片看得见',
  accent: '#7C3AED',
  softBg: '#F3EEFF',
  iconKey: 'fitness',
  detectKeywords: ['strength', 'fitness', 'gym', 'weight', 'hiit', 'crossfit', 'functional', '健身', '力量', '撸铁', '核心'],

  normalizeMetrics(raw: FitnessMetrics): FitnessMetrics {
    const durationSec = Math.max(60, Math.round(Number(raw.durationSec) || 0));
    const exercises = (raw.exercises ?? []).filter((e) => e && e.name.trim().length > 0).map((e) => ({
      ...e,
      name: e.name.trim().slice(0, 32),
      sets: (e.sets ?? []).map((st) => ({
        weightKg: Math.max(0, Math.round((Number(st.weightKg) || 0) * 2) / 2),
        reps: Math.max(1, Math.min(200, Math.round(Number(st.reps) || 1))),
        rpe: st.rpe && st.rpe >= 1 && st.rpe <= 10 ? st.rpe : undefined,
      })),
    }));
    const sum = summarizeExercises(exercises);
    return {
      durationSec,
      focus: raw.focus || 'full',
      exercises,
      totalVolumeKg: sum.totalVolumeKg || Math.max(0, Math.round(Number(raw.totalVolumeKg) || 0)),
      totalSets: sum.totalSets || Math.max(0, Math.round(Number(raw.totalSets) || 0)),
      totalReps: sum.totalReps || Math.max(0, Math.round(Number(raw.totalReps) || 0)),
    };
  },

  primaryKPIs(activity: SportActivity<'fitness'>) {
    const m = activity.metrics;
    const volText = m.totalVolumeKg >= 1000 ? `${(m.totalVolumeKg / 1000).toFixed(1)}t` : `${m.totalVolumeKg}`;
    return [
      { label: '总容量', value: volText, unit: m.totalVolumeKg >= 1000 ? '' : 'kg' },
      { label: '有效组', value: String(m.totalSets), unit: '组' },
      { label: '动作数', value: String(m.exercises.length), unit: '项' },
      { label: '时长', value: formatDurationShort(m.durationSec) },
    ];
  },

  aggregate(activities: SportActivity<'fitness'>[]): SportAggregateSummary {
    const totalVol = activities.reduce((s, a) => s + a.metrics.totalVolumeKg, 0);
    const totalSets = activities.reduce((s, a) => s + a.metrics.totalSets, 0);
    const totalDurationSec = activities.reduce((s, a) => s + a.metrics.durationSec, 0);
    const totalCalories = activities.reduce(
      (s, a) => s + (a.watch?.calories ?? Math.round((a.metrics.durationSec / 60) * 6.5)),
      0,
    );
    const peakVol = activities.reduce((m, a) => Math.max(m, a.metrics.totalVolumeKg), 0);
    return {
      count: activities.length,
      totalDurationSec,
      totalCalories,
      kpis: [
        { label: '累计容量', value: totalVol >= 1000 ? `${(totalVol / 1000).toFixed(1)}t` : `${totalVol}kg` },
        { label: '累计组数', value: String(totalSets), unit: '组' },
        { label: '最高单场', value: peakVol > 0 ? `${peakVol}` : '—', unit: peakVol > 0 ? 'kg' : undefined },
      ],
      bestRecord: peakVol > 0 ? `单场峰值容量 ${peakVol} kg` : undefined,
    };
  },

  analyze(activities: SportActivity<'fitness'>[]): SportInsightItem[] {
    if (activities.length === 0) return [];
    const focusCounts = new Map<FitnessFocus, number>();
    for (const a of activities) {
      focusCounts.set(a.metrics.focus, (focusCounts.get(a.metrics.focus) ?? 0) + 1);
    }
    const pushN = focusCounts.get('push') ?? 0;
    const pullN = focusCounts.get('pull') ?? 0;
    const legsN = focusCounts.get('legs') ?? 0;
    const total = activities.length;

    if (total >= 3 && legsN === 0) {
      return [{
        id: 'fit-legs-missing',
        sport: 'fitness',
        tone: 'focus',
        title: '近几场力量训练缺少下肢专项',
        detail: '下肢与髋部发力是爆发力和核心传导的底座，对攀岩蹬脚、跑步推进同样关键。',
        action: '下一次训练加入 3 组深蹲或罗马尼亚硬拉，补齐下肢容量。',
        basis: `统计最近 ${total} 次健身分化分布`,
      }];
    }
    if (total >= 3 && Math.abs(pushN - pullN) >= 2) {
      const weak = pushN > pullN ? '拉（背/后链）' : '推（胸/肩拮抗肌）';
      return [{
        id: 'fit-push-pull',
        sport: 'fitness',
        tone: 'caution',
        title: `推拉比例偏斜，建议补强${weak}`,
        detail: `推类 ${pushN} 次 vs 拉类 ${pullN} 次，保持推拉均衡能显著降低肩袖劳损风险。`,
        action: `下一场优先安排 12–16 组${weak}动作。`,
        basis: '力量训练拮抗肌平衡规则',
      }];
    }
    const avgSets = Math.round(activities.reduce((s, a) => s + a.metrics.totalSets, 0) / total);
    return [{
      id: 'fit-progressive',
      sport: 'fitness',
      tone: 'positive',
      title: `场均 ${avgSets} 组有效训练，结构扎实`,
      detail: '分化覆盖均衡，建议采用渐进超负荷：同一动作完成目标次数后小幅增加 2.5 kg。',
      action: '下场挑 1 个核心复合动作尝试加重量或增加 1–2 次重复。',
      basis: `基于 ${total} 次力量训练汇总`,
    }];
  },

  formatShareText(activity: SportActivity<'fitness'>): string {
    const m = activity.metrics;
    const exSummary = m.exercises.slice(0, 3).map((e) => e.name).join(' / ');
    return `完成一场 ${FITNESS_FOCUS_LABELS[m.focus]} 力量训练：${m.totalSets} 组、总容量 ${m.totalVolumeKg} kg（${formatDurationShort(m.durationSec)}）${exSummary ? ` · ${exSummary}` : ''}！`;
  },
};
