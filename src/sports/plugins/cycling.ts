import {
  formatDurationShort,
  type CyclingMetrics,
  type RideType,
  type SportActivity,
  type SportAggregateSummary,
  type SportInsightItem,
  type SportPlugin,
} from '../types';

export const RIDE_TYPE_LABELS: Record<RideType, string> = {
  road: '公路骑行',
  commute: '城市通勤',
  mtb: '山地越野',
  indoor: '骑行台训练',
};

function calcSpeed(distanceKm: number, durationSec: number): number | undefined {
  if (distanceKm <= 0.1 || durationSec <= 0) return undefined;
  return Math.round((distanceKm / (durationSec / 3600)) * 10) / 10;
}

export const cyclingPlugin: SportPlugin<'cycling'> = {
  id: 'cycling',
  name: '骑行',
  enName: 'CYCLING',
  tagline: '里程、均速、爬升与功率，把风踩在脚下',
  accent: '#0062CC',
  softBg: '#EAF4FF',
  iconKey: 'cycling',
  detectKeywords: ['cycling', 'bike', 'biking', 'ride', 'cycling_road', 'indoor_cycling', '骑行', '单车', '公路车', '山地车'],

  normalizeMetrics(raw: CyclingMetrics): CyclingMetrics {
    const distanceKm = Math.max(0, Math.round((Number(raw.distanceKm) || 0) * 100) / 100);
    const durationSec = Math.max(60, Math.round(Number(raw.durationSec) || 0));
    const avgSpeedKmh = calcSpeed(distanceKm, durationSec);
    const elevationGainM =
      raw.elevationGainM && Number.isFinite(raw.elevationGainM) && raw.elevationGainM > 0
        ? Math.round(raw.elevationGainM)
        : undefined;
    const avgPowerW =
      raw.avgPowerW && Number.isFinite(raw.avgPowerW) && raw.avgPowerW >= 20 && raw.avgPowerW <= 1500
        ? Math.round(raw.avgPowerW)
        : undefined;
    const cadenceRpm =
      raw.cadenceRpm && Number.isFinite(raw.cadenceRpm) && raw.cadenceRpm >= 30 && raw.cadenceRpm <= 160
        ? Math.round(raw.cadenceRpm)
        : undefined;
    return {
      ...raw,
      distanceKm,
      durationSec,
      avgSpeedKmh,
      elevationGainM,
      avgPowerW,
      cadenceRpm,
      rideType: raw.rideType || 'road',
    };
  },

  primaryKPIs(activity: SportActivity<'cycling'>) {
    const m = activity.metrics;
    const kpis = [
      { label: '里程', value: m.distanceKm.toFixed(1), unit: 'km' },
      { label: '均速', value: m.avgSpeedKmh ? m.avgSpeedKmh.toFixed(1) : '—', unit: 'km/h' },
      { label: '时长', value: formatDurationShort(m.durationSec) },
    ];
    if (m.avgPowerW) kpis.push({ label: '功率', value: String(m.avgPowerW), unit: 'W' });
    else if (m.elevationGainM) kpis.push({ label: '爬升', value: String(m.elevationGainM), unit: 'm' });
    return kpis;
  },

  aggregate(activities: SportActivity<'cycling'>[]): SportAggregateSummary {
    const totalKm = activities.reduce((s, a) => s + a.metrics.distanceKm, 0);
    const totalDurationSec = activities.reduce((s, a) => s + a.metrics.durationSec, 0);
    const totalElev = activities.reduce((s, a) => s + (a.metrics.elevationGainM ?? 0), 0);
    const totalCalories = activities.reduce(
      (s, a) => s + (a.watch?.calories ?? Math.round(a.metrics.distanceKm * 28)),
      0,
    );
    const avgSpeed = calcSpeed(totalKm, totalDurationSec);
    const longest = activities.reduce((m, a) => Math.max(m, a.metrics.distanceKm), 0);
    return {
      count: activities.length,
      totalDurationSec,
      totalCalories,
      kpis: [
        { label: '累计里程', value: totalKm.toFixed(1), unit: 'km' },
        { label: '综合均速', value: avgSpeed ? avgSpeed.toFixed(1) : '—', unit: avgSpeed ? 'km/h' : undefined },
        { label: '累计爬升', value: `${totalElev}`, unit: 'm' },
      ],
      bestRecord: longest > 0 ? `单次最远 ${longest.toFixed(1)} km` : undefined,
    };
  },

  analyze(activities: SportActivity<'cycling'>[]): SportInsightItem[] {
    if (activities.length === 0) return [];
    const totalKm = activities.reduce((s, a) => s + a.metrics.distanceKm, 0);
    const totalSec = activities.reduce((s, a) => s + a.metrics.durationSec, 0);
    const avgSpeed = calcSpeed(totalKm, totalSec) ?? 0;
    const totalElev = activities.reduce((s, a) => s + (a.metrics.elevationGainM ?? 0), 0);

    return totalElev > 300
      ? [{
          id: 'cyc-climb',
          sport: 'cycling',
          tone: 'positive',
          title: `累计爬坡 ${totalElev} m，心肺耐力表现突出`,
          detail: '爬坡路段能高效刺激有氧上限与股四头肌耐力，平均每公里爬升表现亮眼。',
          action: '高爬升日注意保持 80–90 rpm 高踏频轻齿比，保护膝盖。',
          basis: `汇总 ${activities.length} 次骑行爬升数据`,
        }]
      : [{
          id: 'cyc-speed',
          sport: 'cycling',
          tone: 'focus',
          title: `综合巡航均速 ${avgSpeed.toFixed(1)} km/h`,
          detail: '平路巡航节奏稳健，可逐步尝试加入起伏爬坡或 2×15 分钟稳态巡航拉练。',
          action: '下一次周末长距离可把目标定在比近期均值多 10 km。',
          basis: `基于 ${activities.length} 次共 ${totalKm.toFixed(1)} km 骑行`,
        }];
  },

  formatShareText(activity: SportActivity<'cycling'>): string {
    const m = activity.metrics;
    return `完成 ${RIDE_TYPE_LABELS[m.rideType]} ${m.distanceKm.toFixed(1)} km，用时 ${formatDurationShort(m.durationSec)}，均速 ${m.avgSpeedKmh?.toFixed(1) ?? '—'} km/h${m.elevationGainM ? `，累计爬升 ${m.elevationGainM} m` : ''}！`;
  },
};
