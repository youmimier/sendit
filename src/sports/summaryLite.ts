import { useEffect, useState } from 'react';
import type { Session } from '@/types';

export type LiteSportId = 'climbing' | 'running' | 'fitness' | 'cycling' | 'hiking' | 'swimming';

export interface LiteSportMeta {
  id: LiteSportId;
  name: string;
  mascotShort: string;
  enBadge: string;
  accent: string;
  softBg: string;
  heroGrad: string;
  heroGlow: string;
  ctaLabel: string;
  missionTitle: string;
  missionSub: string;
}

/** 轻量 6 项运动视觉元数据（零重依赖，供首页/底栏/数据/我的复用，不拖入插件和解析器进主包） */
export const LITE_SPORTS: readonly LiteSportMeta[] = [
  {
    id: 'climbing',
    name: '攀岩',
    mascotShort: 'CLIMB',
    enBadge: 'CLIMB',
    accent: '#F0B900',
    softBg: '#FFF7CC',
    heroGrad: 'linear-gradient(135deg, #FFE44D 0%, #FFC400 100%)',
    heroGlow: 'rgba(240, 185, 0, 0.34)',
    ctaLabel: '开始攀岩 →',
    missionTitle: '去上墙',
    missionSub: '抱稳这颗点，上面风景更好 · 记录完攀与 FLASH',
  },
  {
    id: 'running',
    name: '跑步',
    mascotShort: 'RUN',
    enBadge: 'RUN',
    accent: '#FF621F',
    softBg: '#FFE9DF',
    heroGrad: 'linear-gradient(135deg, #FFF1E6 0%, #FFD4B8 100%)',
    heroGlow: 'rgba(255, 98, 31, 0.24)',
    ctaLabel: '开始跑步 →',
    missionTitle: '出发开跑',
    missionSub: '迈出第一步，晚风就站在你这边 · GPS 配速步频',
  },
  {
    id: 'fitness',
    name: '健身',
    mascotShort: 'LIFT',
    enBadge: 'LIFT',
    accent: '#7C3AED',
    softBg: '#F1EAFF',
    heroGrad: 'linear-gradient(135deg, #F4EDFF 0%, #DFD0FF 100%)',
    heroGlow: 'rgba(124, 58, 237, 0.22)',
    ctaLabel: '开始健身 →',
    missionTitle: '力量训练',
    missionSub: '每一组力竭，都是在给自己叠甲 · 组次与容量',
  },
  {
    id: 'cycling',
    name: '骑行',
    mascotShort: 'RIDE',
    enBadge: 'RIDE',
    accent: '#0062CC',
    softBg: '#E6F1FF',
    heroGrad: 'linear-gradient(135deg, #EAF4FF 0%, #C7E3FF 100%)',
    heroGlow: 'rgba(0, 98, 204, 0.22)',
    ctaLabel: '开始骑行 →',
    missionTitle: '破风骑行',
    missionSub: '把烦心事甩在踏频后面 · 里程均速与爬升',
  },
  {
    id: 'hiking',
    name: '徒步',
    mascotShort: 'HIKE',
    enBadge: 'HIKE',
    accent: '#14A85D',
    softBg: '#E4F9EE',
    heroGrad: 'linear-gradient(135deg, #E8FAEF 0%, #C0F0D4 100%)',
    heroGlow: 'rgba(20, 168, 93, 0.22)',
    ctaLabel: '开始徒步 →',
    missionTitle: '山野徒步',
    missionSub: '山不会跑，但登顶的你更自由 · 轨迹与海拔',
  },
  {
    id: 'swimming',
    name: '游泳',
    mascotShort: 'SWIM',
    enBadge: 'SWIM',
    accent: '#0891B2',
    softBg: '#E3F8FC',
    heroGrad: 'linear-gradient(135deg, #E6FAFE 0%, #BAECF8 100%)',
    heroGlow: 'rgba(8, 145, 178, 0.22)',
    ctaLabel: '开始游泳 →',
    missionTitle: '入水畅游',
    missionSub: '潜进水里，世界立刻静音 · 趟数与 SWOLF',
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

export interface WeeklyDaySlot {
  date: string;
  label: string;
  isToday: boolean;
  count: number;
  sports: LiteSportId[];
}

export interface MultiSportLiteSummary {
  extraCount: number;
  extraDurationSec: number;
  extraCalories: number;
  perSportCounts: Record<LiteSportId, number>;
  activeDays: number;
  streakDays: number;
  activeSportCount: number;
  recent7dCount: number;
  totalCount: number;
  totalDurationSec: number;
  totalCalories: number;
  latestExtra: LiteRawActivity | null;
  weeklyDays: WeeklyDaySlot[];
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
  const daySportMap = new Map<string, { count: number; sports: Set<LiteSportId> }>();
  const markDay = (d: string, sp: LiteSportId) => {
    daySet.add(d);
    const cur = daySportMap.get(d);
    if (cur) {
      cur.count += 1;
      cur.sports.add(sp);
    } else {
      daySportMap.set(d, { count: 1, sports: new Set([sp]) });
    }
  };
  const cutoff7 = nowMs - 7 * 86_400_000;
  let recent7d = 0;

  let climbDur = 0;
  let climbCal = 0;
  for (const s of climbingSessions) {
    markDay(s.date, 'climbing');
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
    if (a.sport in counts) {
      counts[a.sport] += 1;
      markDay(a.date, a.sport);
    } else {
      daySet.add(a.date);
    }
    if (a.startedAt >= cutoff7) recent7d += 1;
    const dur = Math.max(60, Math.round((a.endedAt - a.startedAt) / 1000));
    extraDur += dur;
    extraCal += a.watch?.calories ?? Math.round((dur / 60) * 6.5);
    if (!latestExtra || a.startedAt > latestExtra.startedAt) latestExtra = a;
  }

  const activeSportCount = LITE_SPORTS.filter((sp) => counts[sp.id] > 0).length;

  const formatDayKey = (ms: number) => {
    const dt = new Date(ms);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // 全 6 项运动连续打卡天数：若今日未练但昨日已练，保留连击势能直到今晚结束
  let streakDays = 0;
  const todayKey = formatDayKey(nowMs);
  const startOffset = daySet.has(todayKey) ? 0 : 1;
  if (daySet.has(formatDayKey(nowMs - startOffset * 86_400_000))) {
    for (let offset = startOffset; offset < 366; offset += 1) {
      if (daySet.has(formatDayKey(nowMs - offset * 86_400_000))) {
        streakDays += 1;
      } else {
        break;
      }
    }
  }

  const WD = ['日', '一', '二', '三', '四', '五', '六'];
  const weeklyDays: WeeklyDaySlot[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(nowMs - offset * 86_400_000);
    const dateStr = formatDayKey(nowMs - offset * 86_400_000);
    const entry = daySportMap.get(dateStr);
    weeklyDays.push({
      date: dateStr,
      label: offset === 0 ? '今' : WD[dt.getDay()],
      isToday: offset === 0,
      count: entry?.count ?? 0,
      sports: entry ? Array.from(entry.sports) : [],
    });
  }

  return {
    extraCount: extraActivities.length,
    extraDurationSec: extraDur,
    extraCalories: extraCal,
    perSportCounts: counts,
    activeDays: daySet.size,
    streakDays,
    activeSportCount,
    recent7dCount: recent7d,
    totalCount: climbingSessions.length + extraActivities.length,
    totalDurationSec: climbDur + extraDur,
    totalCalories: climbCal + extraCal,
    latestExtra,
    weeklyDays,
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
