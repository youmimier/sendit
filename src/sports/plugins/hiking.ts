import {
  formatDurationShort,
  type HikeDifficulty,
  type HikingMetrics,
  type SportActivity,
  type SportAggregateSummary,
  type SportInsightItem,
  type SportPlugin,
} from '../types';

export const HIKE_DIFFICULTY_LABELS: Record<HikeDifficulty, string> = {
  easy: '休闲步道',
  moderate: '进阶山野',
  hard: '高强度拉练',
  alpine: '高海拔重装',
};

export const hikingPlugin: SportPlugin<'hiking'> = {
  id: 'hiking',
  name: '徒步',
  enName: 'HIKING',
  tagline: '山野里程、累计爬升与最高海拔，记录每一座走过的山',
  accent: '#14A85D',
  softBg: '#E6F8EE',
  iconKey: 'hiking',
  detectKeywords: ['hiking', 'hike', 'trek', 'mountaineering', 'walking', '徒步', '登山', '爬山', '穿越'],

  normalizeMetrics(raw: HikingMetrics): HikingMetrics {
    const distanceKm = Math.max(0, Math.round((Number(raw.distanceKm) || 0) * 100) / 100);
    const durationSec = Math.max(60, Math.round(Number(raw.durationSec) || 0));
    const elevationGainM = Math.max(0, Math.round(Number(raw.elevationGainM) || 0));
    const maxAltitudeM =
      raw.maxAltitudeM && Number.isFinite(raw.maxAltitudeM) && raw.maxAltitudeM > 0
        ? Math.round(raw.maxAltitudeM)
        : undefined;
    const packWeightKg =
      raw.packWeightKg && Number.isFinite(raw.packWeightKg) && raw.packWeightKg > 0
        ? Math.round(raw.packWeightKg * 10) / 10
        : undefined;
    return {
      ...raw,
      distanceKm,
      durationSec,
      elevationGainM,
      maxAltitudeM,
      packWeightKg,
      trailName: raw.trailName?.trim().slice(0, 32) || undefined,
      difficulty: raw.difficulty || 'moderate',
    };
  },

  primaryKPIs(activity: SportActivity<'hiking'>) {
    const m = activity.metrics;
    const kpis = [
      { label: '里程', value: m.distanceKm.toFixed(1), unit: 'km' },
      { label: '爬升', value: String(m.elevationGainM), unit: 'm' },
      { label: '用时', value: formatDurationShort(m.durationSec) },
    ];
    if (m.maxAltitudeM) kpis.push({ label: '最高海拔', value: String(m.maxAltitudeM), unit: 'm' });
    return kpis;
  },

  aggregate(activities: SportActivity<'hiking'>[]): SportAggregateSummary {
    const totalKm = activities.reduce((s, a) => s + a.metrics.distanceKm, 0);
    const totalElev = activities.reduce((s, a) => s + a.metrics.elevationGainM, 0);
    const totalDurationSec = activities.reduce((s, a) => s + a.metrics.durationSec, 0);
    const totalCalories = activities.reduce(
      (s, a) => s + (a.watch?.calories ?? Math.round(a.metrics.distanceKm * 58 + a.metrics.elevationGainM * 0.45)),
      0,
    );
    const highest = activities.reduce((m, a) => Math.max(m, a.metrics.maxAltitudeM ?? 0), 0);
    return {
      count: activities.length,
      totalDurationSec,
      totalCalories,
      kpis: [
        { label: '累计里程', value: totalKm.toFixed(1), unit: 'km' },
        { label: '累计爬升', value: `${totalElev}`, unit: 'm' },
        { label: '最高海拔', value: highest > 0 ? `${highest}` : '—', unit: highest > 0 ? 'm' : undefined },
      ],
      bestRecord: highest > 0 ? `最高登顶海拔 ${highest} m` : `累计爬升 ${totalElev} m`,
    };
  },

  analyze(activities: SportActivity<'hiking'>[]): SportInsightItem[] {
    if (activities.length === 0) return [];
    const totalKm = activities.reduce((s, a) => s + a.metrics.distanceKm, 0);
    const totalElev = activities.reduce((s, a) => s + a.metrics.elevationGainM, 0);
    const elevPerKm = totalKm > 0 ? Math.round(totalElev / totalKm) : 0;

    return [{
      id: 'hike-intensity',
      sport: 'hiking',
      tone: elevPerKm >= 80 ? 'positive' : 'focus',
      title: `平均每公里爬升 ${elevPerKm} m（${elevPerKm >= 80 ? '高爬升山野级' : '稳健有氧拉练'}）`,
      detail: `累计完成 ${activities.length} 次徒步、${totalElev} m 爬升，持续的山野爬坡对下肢与心肺有极佳迁移收益。`,
      action: elevPerKm >= 80 ? '陡下坡路线注意用登山杖分担膝关节离心冲击。' : '下次可挑战单程爬升 600–800 m 的进阶山野环线。',
      basis: `基于 ${totalKm.toFixed(1)} km / ${totalElev} m 徒步统计`,
    }];
  },

  formatShareText(activity: SportActivity<'hiking'>): string {
    const m = activity.metrics;
    const trail = m.trailName || activity.location || '山野路线';
    return `完成「${trail}」徒步：${m.distanceKm.toFixed(1)} km · 累计爬升 ${m.elevationGainM} m · 用时 ${formatDurationShort(m.durationSec)}${m.maxAltitudeM ? ` · 最高海拔 ${m.maxAltitudeM} m` : ''}！`;
  },
};
