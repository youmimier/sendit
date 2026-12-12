import {
  formatDurationShort,
  formatPace,
  type RunType,
  type RunningMetrics,
  type SportActivity,
  type SportAggregateSummary,
  type SportInsightItem,
  type SportPlugin,
} from '../types';

export const RUN_TYPE_LABELS: Record<RunType, string> = {
  easy: '有氧轻松跑',
  tempo: '节奏跑',
  interval: '间歇提速',
  long: '长距离耐力',
  trail: '越野跑',
  treadmill: '跑步机',
};

function calcPace(distanceKm: number, durationSec: number): number | undefined {
  if (distanceKm <= 0.05 || durationSec <= 0) return undefined;
  return Math.round(durationSec / distanceKm);
}

export const runningPlugin: SportPlugin<'running'> = {
  id: 'running',
  name: '跑步',
  enName: 'RUNNING',
  tagline: '配速、步频与耐力曲线，每一步都有迹可循',
  accent: '#FF621F',
  softBg: '#FFF0E8',
  iconKey: 'running',
  detectKeywords: ['run', 'running', 'jog', 'marathon', 'trail run', 'treadmill', '跑步', '慢跑', '越野跑', '马拉松'],

  normalizeMetrics(raw: RunningMetrics): RunningMetrics {
    const distanceKm = Math.max(0, Math.round((Number(raw.distanceKm) || 0) * 100) / 100);
    const durationSec = Math.max(60, Math.round(Number(raw.durationSec) || 0));
    const paceSecPerKm = calcPace(distanceKm, durationSec);
    const cadenceSpm =
      raw.cadenceSpm && Number.isFinite(raw.cadenceSpm) && raw.cadenceSpm >= 100 && raw.cadenceSpm <= 240
        ? Math.round(raw.cadenceSpm)
        : undefined;
    const elevationGainM =
      raw.elevationGainM && Number.isFinite(raw.elevationGainM) && raw.elevationGainM > 0
        ? Math.round(raw.elevationGainM)
        : undefined;
    return {
      ...raw,
      distanceKm,
      durationSec,
      paceSecPerKm,
      cadenceSpm,
      elevationGainM,
      runType: raw.runType || 'easy',
    };
  },

  primaryKPIs(activity: SportActivity<'running'>) {
    const m = activity.metrics;
    const kpis = [
      { label: '距离', value: m.distanceKm.toFixed(2), unit: 'km' },
      { label: '配速', value: formatPace(m.paceSecPerKm), unit: '/km' },
      { label: '时长', value: formatDurationShort(m.durationSec) },
    ];
    if (m.cadenceSpm) kpis.push({ label: '步频', value: String(m.cadenceSpm), unit: 'spm' });
    else if (m.elevationGainM) kpis.push({ label: '爬升', value: String(m.elevationGainM), unit: 'm' });
    return kpis;
  },

  aggregate(activities: SportActivity<'running'>[]): SportAggregateSummary {
    const totalKm = activities.reduce((s, a) => s + a.metrics.distanceKm, 0);
    const totalDurationSec = activities.reduce((s, a) => s + a.metrics.durationSec, 0);
    const totalCalories = activities.reduce(
      (s, a) => s + (a.watch?.calories ?? Math.round(a.metrics.distanceKm * 62)),
      0,
    );
    const avgPace = calcPace(totalKm, totalDurationSec);
    const validPaces = activities
      .filter((a) => a.metrics.distanceKm >= 3 && a.metrics.paceSecPerKm)
      .map((a) => a.metrics.paceSecPerKm!);
    const bestPace = validPaces.length > 0 ? Math.min(...validPaces) : undefined;
    const longest = activities.reduce((m, a) => Math.max(m, a.metrics.distanceKm), 0);

    return {
      count: activities.length,
      totalDurationSec,
      totalCalories,
      kpis: [
        { label: '累计跑量', value: totalKm.toFixed(1), unit: 'km' },
        { label: '综合配速', value: formatPace(avgPace), unit: '/km' },
        { label: '最远单次', value: longest > 0 ? longest.toFixed(1) : '—', unit: longest > 0 ? 'km' : undefined },
      ],
      bestRecord: bestPace ? `3km+ 最佳配速 ${formatPace(bestPace)}/km` : undefined,
    };
  },

  analyze(activities: SportActivity<'running'>[]): SportInsightItem[] {
    if (activities.length === 0) return [];
    const insights: SportInsightItem[] = [];
    const ordered = [...activities].sort((a, b) => b.startedAt - a.startedAt);
    const recent3 = ordered.slice(0, 3);
    const avgKm = recent3.reduce((s, a) => s + a.metrics.distanceKm, 0) / recent3.length;

    const cadences = ordered.map((a) => a.metrics.cadenceSpm).filter((c): c is number => Boolean(c));
    if (cadences.length > 0) {
      const avgCad = Math.round(cadences.reduce((s, c) => s + c, 0) / cadences.length);
      insights.push(
        avgCad < 168
          ? {
              id: 'run-cadence-low',
              sport: 'running',
              tone: 'focus',
              title: `平均步频 ${avgCad} spm，可尝试小步快频`,
              detail: '步频偏低容易增大着地垂直冲击，适当加快步频能降低膝关节压力并提升经济性。',
              action: '下次有氧跑开 175 bpm 节拍器跑 10 分钟感受节奏。',
              basis: `基于最近 ${cadences.length} 次含步频记录`,
            }
          : {
              id: 'run-cadence-good',
              sport: 'running',
              tone: 'positive',
              title: `步频保持在 ${avgCad} spm 高效区间`,
              detail: '步频节奏稳定，落脚轻盈，非常适合进一步叠加有氧跑量或尝试节奏跑。',
              action: '每周可加入 1 次 20 分钟节奏跑巩固乳酸阈值。',
              basis: `基于 ${cadences.length} 次跑步步频统计`,
            },
      );
    }

    const now = ordered[0].startedAt;
    const weekMs = 7 * 86400_000;
    const thisWeekKm = ordered.filter((a) => now - a.startedAt < weekMs).reduce((s, a) => s + a.metrics.distanceKm, 0);
    const prevWeekKm = ordered
      .filter((a) => now - a.startedAt >= weekMs && now - a.startedAt < 2 * weekMs)
      .reduce((s, a) => s + a.metrics.distanceKm, 0);

    if (prevWeekKm >= 5 && thisWeekKm > prevWeekKm * 1.25) {
      insights.push({
        id: 'run-volume-spike',
        sport: 'running',
        tone: 'caution',
        title: `近 7 天跑量 ${thisWeekKm.toFixed(1)} km，增幅偏快`,
        detail: `较前一周（${prevWeekKm.toFixed(1)} km）增长超过 25%，短期负荷上升较快。`,
        action: '接下来 2 天安排轻松恢复跑或拉伸/交叉训练，给肌腱适应时间。',
        basis: '跑步 10% 周跑量递增安全原则',
      });
    } else {
      insights.push({
        id: 'run-pace-plan',
        sport: 'running',
        tone: 'positive',
        title: `近 ${recent3.length} 次均距 ${avgKm.toFixed(1)} km，节奏稳定`,
        detail: '有氧底子正在稳步建立，配合不同强度组合提升更快。',
        action: `下次可尝试 ${Math.min(21, Math.round((avgKm + 1.5) * 2) / 2)} km 有氧慢跑，保持可正常对话的心率区。`,
        basis: `基于最近 ${recent3.length} 次跑步记录`,
      });
    }

    return insights;
  },

  formatShareText(activity: SportActivity<'running'>): string {
    const m = activity.metrics;
    const loc = activity.location ? `在 ${activity.location} ` : '';
    return `${loc}完成一场 ${RUN_TYPE_LABELS[m.runType]}：${m.distanceKm.toFixed(2)} km，用时 ${formatDurationShort(m.durationSec)}，平均配速 ${formatPace(m.paceSecPerKm)}/km${m.cadenceSpm ? `，步频 ${m.cadenceSpm} spm` : ''}！`;
  },
};
