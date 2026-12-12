import {
  formatDurationShort,
  formatPace,
  type SportActivity,
  type SportAggregateSummary,
  type SportInsightItem,
  type SportPlugin,
  type SwimStroke,
  type SwimmingMetrics,
} from '../types';

export const SWIM_STROKE_LABELS: Record<SwimStroke, string> = {
  freestyle: '自由泳',
  breaststroke: '蛙泳',
  backstroke: '仰泳',
  butterfly: '蝶泳',
  mixed: '混合泳',
};

function calcPace100m(distanceM: number, durationSec: number): number | undefined {
  if (distanceM < 25 || durationSec <= 0) return undefined;
  return Math.round((durationSec / distanceM) * 100);
}

export const swimmingPlugin: SportPlugin<'swimming'> = {
  id: 'swimming',
  name: '游泳',
  enName: 'SWIMMING',
  tagline: '趟数、泳姿、百米配速与 SWOLF 划水效率',
  accent: '#0891B2',
  softBg: '#E6FAFD',
  iconKey: 'swimming',
  detectKeywords: ['swim', 'swimming', 'pool', 'open water', 'freestyle', 'breaststroke', '游泳', '自由泳', '蛙泳'],

  normalizeMetrics(raw: SwimmingMetrics): SwimmingMetrics {
    const poolLengthM: 25 | 50 | 0 = raw.poolLengthM === 50 ? 50 : raw.poolLengthM === 0 ? 0 : 25;
    let laps = Math.max(0, Math.round(Number(raw.laps) || 0));
    let distanceM = Math.max(0, Math.round(Number(raw.distanceM) || 0));

    if (poolLengthM > 0) {
      if (distanceM === 0 && laps > 0) distanceM = laps * poolLengthM;
      else if (laps === 0 && distanceM > 0) laps = Math.round(distanceM / poolLengthM);
    }

    const durationSec = Math.max(60, Math.round(Number(raw.durationSec) || 0));
    const paceSecPer100m = calcPace100m(distanceM, durationSec);
    const swolf =
      raw.swolf && Number.isFinite(raw.swolf) && raw.swolf >= 15 && raw.swolf <= 150
        ? Math.round(raw.swolf)
        : undefined;

    return {
      distanceM,
      durationSec,
      poolLengthM,
      laps,
      stroke: raw.stroke || 'freestyle',
      paceSecPer100m,
      swolf,
    };
  },

  primaryKPIs(activity: SportActivity<'swimming'>) {
    const m = activity.metrics;
    const kpis = [
      { label: '距离', value: String(m.distanceM), unit: 'm' },
      { label: '百米配速', value: formatPace(m.paceSecPer100m), unit: '/100m' },
      { label: '泳姿', value: SWIM_STROKE_LABELS[m.stroke] },
    ];
    if (m.swolf) kpis.push({ label: 'SWOLF', value: String(m.swolf) });
    else if (m.laps > 0) kpis.push({ label: '趟数', value: String(m.laps), unit: '趟' });
    return kpis;
  },

  aggregate(activities: SportActivity<'swimming'>[]): SportAggregateSummary {
    const totalM = activities.reduce((s, a) => s + a.metrics.distanceM, 0);
    const totalLaps = activities.reduce((s, a) => s + a.metrics.laps, 0);
    const totalDurationSec = activities.reduce((s, a) => s + a.metrics.durationSec, 0);
    const totalCalories = activities.reduce(
      (s, a) => s + (a.watch?.calories ?? Math.round((a.metrics.distanceM / 100) * 24)),
      0,
    );
    const avgPace = calcPace100m(totalM, totalDurationSec);
    const validPaces = activities
      .filter((a) => a.metrics.distanceM >= 400 && a.metrics.paceSecPer100m)
      .map((a) => a.metrics.paceSecPer100m!);
    const bestPace = validPaces.length > 0 ? Math.min(...validPaces) : undefined;

    return {
      count: activities.length,
      totalDurationSec,
      totalCalories,
      kpis: [
        { label: '累计游距', value: totalM >= 1000 ? `${(totalM / 1000).toFixed(2)}km` : `${totalM}m` },
        { label: '综合百米', value: formatPace(avgPace), unit: '/100m' },
        { label: '累计趟数', value: String(totalLaps), unit: '趟' },
      ],
      bestRecord: bestPace ? `400m+ 最佳百米 ${formatPace(bestPace)}/100m` : undefined,
    };
  },

  analyze(activities: SportActivity<'swimming'>[]): SportInsightItem[] {
    if (activities.length === 0) return [];
    const totalM = activities.reduce((s, a) => s + a.metrics.distanceM, 0);
    const totalSec = activities.reduce((s, a) => s + a.metrics.durationSec, 0);
    const avgPace = calcPace100m(totalM, totalSec);
    const swolfs = activities.map((a) => a.metrics.swolf).filter((x): x is number => Boolean(x));

    if (swolfs.length > 0) {
      const avgSwolf = Math.round(swolfs.reduce((s, x) => s + x, 0) / swolfs.length);
      return [
        {
          id: 'swim-swolf',
          sport: 'swimming',
          tone: avgSwolf <= 42 ? 'positive' : 'focus',
          title: `平均 SWOLF ${avgSwolf}（${avgSwolf <= 42 ? '水感与划距优秀' : '重点拉长单次划距'}）`,
          detail: 'SWOLF 越低代表每趟划水次数越少、水下效率越高，是游泳专属核心效率指标。',
          action: '热身加入 4×50m 分解抓水与滑行练习，尝试每趟减少 1–2 次划水。',
          basis: `基于 ${swolfs.length} 次含 SWOLF 数据统计`,
        },
      ];
    }

    return [
      {
        id: 'swim-pace',
        sport: 'swimming',
        tone: 'positive',
        title: `累计游泳 ${totalM} m，综合百米配速 ${formatPace(avgPace)}`,
        detail: '游泳是零冲击全身有氧，与攀岩/跑步结合能高效加速肩背与下肢恢复。',
        action: '下场尝试 10×100m 间歇（每组休 20 秒），稳步压低百米配速。',
        basis: `基于 ${activities.length} 次游泳记录`,
      },
    ];
  },

  formatShareText(activity: SportActivity<'swimming'>): string {
    const m = activity.metrics;
    const pool = m.poolLengthM > 0 ? `${m.poolLengthM}m 池 · ${m.laps} 趟` : '公开水域';
    return `完成一场 ${SWIM_STROKE_LABELS[m.stroke]}：${m.distanceM} m（${pool}），用时 ${formatDurationShort(m.durationSec)}，百米配速 ${formatPace(m.paceSecPer100m)}/100m${m.swolf ? ` · SWOLF ${m.swolf}` : ''}！`;
  },
};
