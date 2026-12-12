import { useEffect, useState } from 'react';
import type { Session } from '@/types';

export type LiteSportId = 'climbing' | 'running' | 'fitness' | 'cycling' | 'hiking' | 'swimming';

export interface LiteSportMeta {
  id: LiteSportId;
  name: string;
  enBadge: string;
  accent: string;
  softBg: string;
  ctaLabel: string;
  missionTitle: string;
  missionSub: string;
}

/** 轻量 6 项运动视觉元数据（零重依赖，供首页/底栏/数据/我的复用，不拖入插件和解析器进主包） */
export const LITE_SPORTS: readonly LiteSportMeta[] = [
  {
    id: 'climbing',
    name: '攀岩',
    enBadge: 'CLIMB!',
    accent: '#F0B900',
    softBg: '#FFF7CC',
    ctaLabel: '开始攀岩 →',
    missionTitle: '今天，去上墙！',
    missionSub: '记录每一次尝试、FLASH 与项目线突破。',
  },
  {
    id: 'running',
    name: '跑步',
    enBadge: 'RUN!',
    accent: '#FF621F',
    softBg: '#FFE9DF',
    ctaLabel: '开始跑步 →',
    missionTitle: '今天，迈开步！',
    missionSub: '实时 GPS 配速、步频与跑量渐进追踪。',
  },
  {
    id: 'fitness',
    name: '健身',
    enBadge: 'LIFT!',
    accent: '#7C3AED',
    softBg: '#F1EAFF',
    ctaLabel: '开始健身 →',
    missionTitle: '今天，举铁打卡！',
    missionSub: '分化训练、动作组次、总容量与推拉均衡。',
  },
  {
    id: 'cycling',
    name: '骑行',
    enBadge: 'RIDE!',
    accent: '#0062CC',
    softBg: '#E6F1FF',
    ctaLabel: '开始骑行 →',
    missionTitle: '今天，去破风！',
    missionSub: '实时里程均速、爬升海拔与功率踏频。',
  },
  {
    id: 'hiking',
    name: '徒步',
    enBadge: 'HIKE!',
    accent: '#14A85D',
    softBg: '#E4F9EE',
    ctaLabel: '开始徒步 →',
    missionTitle: '今天，进山野！',
    missionSub: '轨迹里程、累计爬升与最高海拔打卡。',
  },
  {
    id: 'swimming',
    name: '游泳',
    enBadge: 'SWIM!',
    accent: '#0891B2',
    softBg: '#E3F8FC',
    ctaLabel: '开始游泳 →',
    missionTitle: '今天，去泳池！',
    missionSub: '泳池趟数、泳姿配速与 SWOLF 划水效率。',
  },
];

export function getLiteSport(id: LiteSportId): LiteSportMeta {
  return LITE_SPORTS.find((s) => s.id === id) ?? LITE_SPORTS[0];
}

export interface LiteRawActivity {
  id: string;
  sport: Exclude<LiteSportId, 'climbing'>;
  date: string;
  startedAt: number;
  endedAt: number;
  location?: string;
  note?: string;
  watch?: { calories?: number; avgHr?: number; durationSec?: number };
  metrics?: Record<string, unknown>;
}

export interface LiteLatestWorkout {
  id: string;
  sport: LiteSportId;
  date: string;
  startedAt: number;
  title: string;
  subtitle: string;
  badgeVal: string;
  badgeTag: string;
  to: string;
}

export interface MultiSportLiteSummary {
  extraCount: number;
  extraDurationSec: number;
  extraCalories: number;
  perSportCounts: Record<LiteSportId, number>;
  activeDays: number;
  activeSportCount: number;
  recent7dCount: number;
  totalCount: number;
  totalDurationSec: number;
  totalCalories: number;
  latestExtra: LiteRawActivity | null;
}

const STORAGE_KEY = 'sendit.multisport.v1';

export function readLiteMultiSportActivities(): LiteRawActivity[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { state?: { activities?: unknown } };
    const list = parsed?.state?.activities;
    if (!Array.isArray(list)) return [];
    return list.filter(
      (x): x is LiteRawActivity =>
        Boolean(x) &&
        typeof x === 'object' &&
        typeof (x as LiteRawActivity).id === 'string' &&
        typeof (x as LiteRawActivity).sport === 'string' &&
        typeof (x as LiteRawActivity).startedAt === 'number',
    );
  } catch {
    return [];
  }
}

function summarizeExtraActivity(a: LiteRawActivity): { subtitle: string; badgeVal: string; badgeTag: string } {
  const durMin = Math.max(1, Math.round(Math.max(60_000, a.endedAt - a.startedAt) / 60_000));
  const m = a.metrics ?? {};
  const num = (k: string) => (typeof m[k] === 'number' && Number.isFinite(m[k] as number) ? (m[k] as number) : 0);

  if (a.sport === 'running') {
    const km = num('distanceKm');
    return {
      subtitle: `${durMin} 分钟${a.watch?.avgHr ? ` · 均心 ${a.watch.avgHr}` : ''}`,
      badgeVal: km > 0 ? `${km.toFixed(1)}` : `${durMin}m`,
      badgeTag: km > 0 ? '公里' : '时长',
    };
  }
  if (a.sport === 'cycling') {
    const km = num('distanceKm');
    return {
      subtitle: `${durMin} 分钟${num('elevationGainM') > 0 ? ` · 爬升 ${Math.round(num('elevationGainM'))}m` : ''}`,
      badgeVal: km > 0 ? `${km.toFixed(1)}` : `${durMin}m`,
      badgeTag: km > 0 ? '公里' : '时长',
    };
  }
  if (a.sport === 'hiking') {
    const elev = num('elevationGainM');
    const km = num('distanceKm');
    return {
      subtitle: `${km > 0 ? `${km.toFixed(1)} km · ` : ''}${durMin} 分钟`,
      badgeVal: elev > 0 ? `+${Math.round(elev)}m` : `${durMin}m`,
      badgeTag: elev > 0 ? '累计爬升' : '时长',
    };
  }
  if (a.sport === 'swimming') {
    const distM = num('distanceM');
    return {
      subtitle: `${durMin} 分钟${num('laps') > 0 ? ` · ${Math.round(num('laps'))} 趟` : ''}`,
      badgeVal: distM > 0 ? `${Math.round(distM)}m` : `${durMin}m`,
      badgeTag: distM > 0 ? '总距离' : '时长',
    };
  }
  // fitness
  const vol = num('totalVolumeKg');
  const sets = num('totalSets');
  return {
    subtitle: `${durMin} 分钟${sets > 0 ? ` · ${Math.round(sets)} 组` : ''}`,
    badgeVal: vol > 0 ? `${(vol / 1000).toFixed(1)}t` : `${durMin}m`,
    badgeTag: vol > 0 ? '总容量' : '时长',
  };
}

/** 计算全 6 项运动轻量综合统计，供首页、数据页与我的页零重依赖使用 */
export function computeMultiSportLiteSummary(
  climbingSessions: Session[],
  extraActivities: LiteRawActivity[],
  nowMs = Date.now(),
): MultiSportLiteSummary {
  const counts: Record<LiteSportId, number> = {
    climbing: climbingSessions.length,
    running: 0,
    fitness: 0,
    cycling: 0,
    hiking: 0,
    swimming: 0,
  };
  const daySet = new Set<string>();
  const cutoff7 = nowMs - 7 * 86_400_000;
  let recent7d = 0;

  let climbDur = 0;
  let climbCal = 0;
  for (const s of climbingSessions) {
    daySet.add(s.date);
    if (s.startedAt >= cutoff7) recent7d += 1;
    const dur = s.watch?.durationSec
      ? s.watch.durationSec
      : s.endedAt && s.endedAt > s.startedAt
        ? Math.round((s.endedAt - s.startedAt) / 1000)
        : 3600;
    climbDur += Math.max(60, dur);
    climbCal += s.watch?.calories ?? Math.round((dur / 60) * 5.8);
  }

  let extraDur = 0;
  let extraCal = 0;
  let latestExtra: LiteRawActivity | null = null;
  for (const a of extraActivities) {
    if (a.sport in counts) counts[a.sport] += 1;
    daySet.add(a.date);
    if (a.startedAt >= cutoff7) recent7d += 1;
    const dur = Math.max(60, Math.round((a.endedAt - a.startedAt) / 1000));
    extraDur += dur;
    extraCal += a.watch?.calories ?? Math.round((dur / 60) * 6.5);
    if (!latestExtra || a.startedAt > latestExtra.startedAt) latestExtra = a;
  }

  const activeSportCount = LITE_SPORTS.filter((sp) => counts[sp.id] > 0).length;

  return {
    extraCount: extraActivities.length,
    extraDurationSec: extraDur,
    extraCalories: extraCal,
    perSportCounts: counts,
    activeDays: daySet.size,
    activeSportCount,
    recent7dCount: recent7d,
    totalCount: climbingSessions.length + extraActivities.length,
    totalDurationSec: climbDur + extraDur,
    totalCalories: climbCal + extraCal,
    latestExtra,
  };
}

/** 构造最近一条跨运动动态（比较最新攀岩与最新其他运动的时间戳） */
export function pickLatestUnifiedWorkout(
  latestClimbing: Session | null,
  latestExtra: LiteRawActivity | null,
): LiteLatestWorkout | null {
  if (!latestClimbing && !latestExtra) return null;
  if (latestExtra && (!latestClimbing || latestExtra.startedAt >= latestClimbing.startedAt)) {
    const meta = getLiteSport(latestExtra.sport);
    const info = summarizeExtraActivity(latestExtra);
    return {
      id: latestExtra.id,
      sport: latestExtra.sport,
      date: latestExtra.date,
      startedAt: latestExtra.startedAt,
      title: latestExtra.location?.trim() || `${meta.name}训练`,
      subtitle: info.subtitle,
      badgeVal: info.badgeVal,
      badgeTag: info.badgeTag,
      to: `/sports?focus=${latestExtra.sport}`,
    };
  }
  if (!latestClimbing) return null;
  let bestSend: number | null = null;
  let sends = 0;
  let flashes = 0;
  for (const c of latestClimbing.climbs) {
    if (c.result !== 'project') {
      sends += 1;
      if (bestSend === null || c.grade > bestSend) bestSend = c.grade;
    }
    if (c.result === 'flash') flashes += 1;
  }
  return {
    id: latestClimbing.id,
    sport: 'climbing',
    date: latestClimbing.date,
    startedAt: latestClimbing.startedAt,
    title: latestClimbing.gym || '抱石馆',
    subtitle: `${latestClimbing.climbs.length} 条线路 · ${sends} 完攀${flashes > 0 ? ` · ${flashes} FLASH` : ''}`,
    badgeVal: bestSend !== null ? `V${bestSend}` : '—',
    badgeTag: bestSend !== null ? '本场最高' : '热身',
    to: `/session/${latestClimbing.id}`,
  };
}

export function formatHoursShort(sec: number): string {
  if (sec <= 0) return '0m';
  const hrs = sec / 3600;
  if (hrs >= 10) return `${Math.round(hrs)}h`;
  if (hrs >= 1) return `${hrs.toFixed(1)}h`;
  return `${Math.max(1, Math.round(sec / 60))}m`;
}

/** 响应式订阅 localStorage 中的多运动记录（零重依赖，跨页实时更新） */
export function useLiteMultiSportActivities(): LiteRawActivity[] {
  const [list, setList] = useState<LiteRawActivity[]>(() => readLiteMultiSportActivities());

  useEffect(() => {
    const refresh = () => setList(readLiteMultiSportActivities());
    window.addEventListener('sendit:multisport-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('sendit:multisport-changed', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return list;
}
