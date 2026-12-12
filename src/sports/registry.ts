import type { Session } from '@/types';
import { totals } from '@/lib/stats';
import { runningPlugin } from './plugins/running';
import { fitnessPlugin } from './plugins/fitness';
import { cyclingPlugin } from './plugins/cycling';
import { hikingPlugin } from './plugins/hiking';
import { swimmingPlugin } from './plugins/swimming';
import {
  DATA_SOURCE_LABELS,
  formatDurationShort,
  type AnySportActivity,
  type ExtendedSportType,
  type SportActivity,
  type SportInsightItem,
  type SportMeta,
  type SportPlugin,
  type SportType,
  type UnifiedActivityItem,
} from './types';

export const CLIMBING_META: SportMeta = {
  id: 'climbing',
  name: '攀岩',
  enName: 'CLIMBING',
  tagline: '抱石 V 级、完攀率、项目线与岩馆换线日历',
  accent: '#F0B900',
  softBg: '#FFF5C2',
  iconKey: 'climbing',
};

const CLIMBING_DETECT_KEYWORDS = [
  'climb', 'climbing', 'boulder', 'bouldering', 'rock', '攀岩', '抱石', '上墙',
] as const;

/** 模块化可扩展运动插件注册表：新增第 7 项运动只需在此注册插件 */
export const SPORT_PLUGINS: { [K in ExtendedSportType]: SportPlugin<K> } = {
  running: runningPlugin,
  fitness: fitnessPlugin,
  cycling: cyclingPlugin,
  hiking: hikingPlugin,
  swimming: swimmingPlugin,
};

export const EXTENDED_SPORT_IDS: readonly ExtendedSportType[] = [
  'running',
  'fitness',
  'cycling',
  'hiking',
  'swimming',
];

export const ALL_SPORTS: readonly SportMeta[] = [
  CLIMBING_META,
  runningPlugin,
  fitnessPlugin,
  cyclingPlugin,
  hikingPlugin,
  swimmingPlugin,
];

export function getSportPlugin<T extends ExtendedSportType>(sport: T): SportPlugin<T> {
  return SPORT_PLUGINS[sport];
}

export function getSportMeta(sport: SportType): SportMeta {
  if (sport === 'climbing') return CLIMBING_META;
  return SPORT_PLUGINS[sport];
}

/** 运动自动识别：根据手表文件运动名、标题或快捷指令参数自动判定运动类型 */
export function detectSportType(hint?: string | null): SportType | null {
  const s = (hint ?? '').trim().toLowerCase();
  if (!s) return null;

  if (CLIMBING_DETECT_KEYWORDS.some((kw) => s.includes(kw))) return 'climbing';

  for (const id of EXTENDED_SPORT_IDS) {
    const plugin = SPORT_PLUGINS[id];
    if (plugin.id === s || plugin.detectKeywords.some((kw) => s.includes(kw))) {
      return id;
    }
  }
  return null;
}

/** 跨运动综合档案（整合现有攀岩 Session + 全部 5 项扩展运动） */
export interface MultiSportProfile {
  totalActivities: number;
  totalDurationSec: number;
  totalCalories: number;
  activeDays: number;
  activeSportCount: number;
  recent7dCount: number;
  recent7dDurationSec: number;
  /** 综合运动能量等级 1..6 */
  athleteLevel: number;
  athleteTitle: string;
  perSportCounts: Record<SportType, number>;
}

export function computeMultiSportProfile(
  climbingSessions: Session[],
  activities: SportActivity[],
  nowMs = Date.now(),
): MultiSportProfile {
  const perSportCounts: Record<SportType, number> = {
    climbing: climbingSessions.length,
    running: 0,
    fitness: 0,
    cycling: 0,
    hiking: 0,
    swimming: 0,
  };

  const daySet = new Set<string>();
  let totalDurationSec = 0;
  let totalCalories = 0;
  let recent7dCount = 0;
  let recent7dDurationSec = 0;
  const weekCutoff = nowMs - 7 * 86400_000;

  for (const s of climbingSessions) {
    daySet.add(s.date);
    const durSec = s.endedAt && s.endedAt > s.startedAt
      ? Math.round((s.endedAt - s.startedAt) / 1000)
      : Math.max(1800, s.climbs.length * 300);
    totalDurationSec += durSec;
    totalCalories += s.watch?.calories ?? Math.round((durSec / 60) * 6.2);
    if (s.startedAt >= weekCutoff) {
      recent7dCount += 1;
      recent7dDurationSec += durSec;
    }
  }

  for (const a of activities) {
    perSportCounts[a.sport] += 1;
    daySet.add(a.date);
    const durSec = Math.max(60, Math.round((a.endedAt - a.startedAt) / 1000));
    totalDurationSec += durSec;
    totalCalories += a.watch?.calories ?? Math.round((durSec / 60) * 7);
    if (a.startedAt >= weekCutoff) {
      recent7dCount += 1;
      recent7dDurationSec += durSec;
    }
  }

  const totalActivities = climbingSessions.length + activities.length;
  const activeSportCount = (Object.values(perSportCounts) as number[]).filter((n) => n > 0).length;

  let athleteLevel = 1;
  let athleteTitle = '萌新运动猴';
  if (totalActivities >= 40 && activeSportCount >= 3) {
    athleteLevel = 5;
    athleteTitle = '全能大圣';
  } else if (totalActivities >= 20 || activeSportCount >= 4) {
    athleteLevel = 4;
    athleteTitle = '多栖运动王';
  } else if (totalActivities >= 10 || activeSportCount >= 3) {
    athleteLevel = 3;
    athleteTitle = '跨界能量猴';
  } else if (totalActivities >= 3 || activeSportCount >= 2) {
    athleteLevel = 2;
    athleteTitle = '活力双栖猴';
  }

  return {
    totalActivities,
    totalDurationSec,
    totalCalories,
    activeDays: daySet.size,
    activeSportCount,
    recent7dCount,
    recent7dDurationSec,
    athleteLevel,
    athleteTitle,
    perSportCounts,
  };
}

/** 构造统一跨运动历史时间线（攀岩与 5 项新运动各自展示专属专业指标） */
export function buildUnifiedTimeline(
  climbingSessions: Session[],
  activities: SportActivity[],
  filterSport: SportType | 'all' = 'all',
): UnifiedActivityItem[] {
  const out: UnifiedActivityItem[] = [];

  if (filterSport === 'all' || filterSport === 'climbing') {
    for (const s of climbingSessions) {
      const sends = s.climbs.filter((c) => c.result !== 'project').length;
      const flashes = s.climbs.filter((c) => c.result === 'flash').length;
      let hardest: number | null = null;
      for (const c of s.climbs) {
        if (c.result !== 'project' && (hardest === null || c.grade > hardest)) hardest = c.grade;
      }
      const durSec = s.endedAt && s.endedAt > s.startedAt
        ? Math.round((s.endedAt - s.startedAt) / 1000)
        : 0;

      out.push({
        id: `climb:${s.id}`,
        sport: 'climbing',
        date: s.date,
        startedAt: s.startedAt,
        durationSec: durSec,
        title: s.gym || '抱石攀岩',
        subtitle: s.note?.trim() || `${s.climbs.length} 条线路 · ${sends} 完攀`,
        sourceLabel: s.watch ? `手表同步 · ${s.watch.activityName || '攀岩'}` : '攀岩记录',
        kpis: [
          { label: '完攀', value: String(sends), unit: '条' },
          { label: '最高', value: hardest !== null ? `V${hardest}` : '—' },
          { label: 'FLASH', value: String(flashes) },
        ],
        hasWatch: Boolean(s.watch),
        calories: s.watch?.calories,
        avgHr: s.watch?.avgHr,
        rawClimbingId: s.id,
      });
    }
  }

  for (const act of activities) {
    if (filterSport !== 'all' && act.sport !== filterSport) continue;
    const plugin = SPORT_PLUGINS[act.sport];
    const durSec = Math.max(60, Math.round((act.endedAt - act.startedAt) / 1000));
    out.push({
      id: act.id,
      sport: act.sport,
      date: act.date,
      startedAt: act.startedAt,
      durationSec: durSec,
      title: act.location || `${plugin.name}训练`,
      subtitle: act.note?.trim() || act.sourceDetail || formatDurationShort(durSec),
      sourceLabel: DATA_SOURCE_LABELS[act.source],
      kpis: plugin.primaryKPIs(act as never),
      hasWatch: Boolean(act.watch),
      calories: act.watch?.calories,
      avgHr: act.watch?.avgHr,
      rawSportActivity: act as AnySportActivity,
    });
  }

  return out.sort((a, b) => b.startedAt - a.startedAt);
}

/** 跨运动 + 分项目专业 AI 智能分析 */
export function analyzeAllSports(
  climbingSessions: Session[],
  activities: SportActivity[],
): SportInsightItem[] {
  const items: SportInsightItem[] = [];
  const profile = computeMultiSportProfile(climbingSessions, activities);

  // 1. 跨运动协同与恢复负荷评估
  if (profile.totalActivities === 0) {
    return [
      {
        id: 'ms-welcome',
        sport: 'all',
        tone: 'focus',
        title: '记录你的第一场多运动训练',
        detail: '平台已就绪攀岩、跑步、健身、骑行、徒步、游泳 6 套独立指标引擎，也支持直接导入手表文件。',
        action: '点上方任意运动开始实时采集，或点「手表同步」体验自动识别导入。',
        basis: '多运动智能教练引擎',
      },
    ];
  }

  if (profile.activeSportCount >= 3) {
    items.push({
      id: 'ms-cross-synergy',
      sport: 'all',
      tone: 'positive',
      title: `已解锁 ${profile.activeSportCount} 项交叉运动，体能维度均衡`,
      detail: '力量/技巧（攀岩、健身）与有氧耐力（跑步、骑行、游泳、徒步）互补，能显著提升恢复速度并降低单一关节劳损。',
      action: '保持每周 2 次主项 + 1–2 次低冲击有氧交叉训练的黄金配比。',
      basis: `累计 ${profile.totalActivities} 次运动 · 覆盖 ${profile.activeDays} 个活跃日`,
    });
  } else if (climbingSessions.length >= 3 && activities.length === 0) {
    const t = totals(climbingSessions);
    items.push({
      id: 'ms-climb-crosstrain',
      sport: 'all',
      tone: 'focus',
      title: `已累计 ${t.sends} 条完攀，可加入拮抗肌与有氧交叉训练`,
      detail: '纯攀岩偏重拉力和前臂负荷，搭配推类力量健身或轻松有氧慢跑/游泳可大幅延缓泵手并防肩伤。',
      action: '本周尝试记录 1 次「健身·推类」或 1 次 30 分钟「跑步/游泳」恢复训。',
      basis: `基于本机 ${climbingSessions.length} 场攀岩记录`,
    });
  }

  if (profile.recent7dCount >= 6) {
    items.push({
      id: 'ms-load-watch',
      sport: 'all',
      tone: 'caution',
      title: `近 7 天已高强度运动 ${profile.recent7dCount} 次（${formatDurationShort(profile.recent7dDurationSec)}）`,
      detail: '连续高密度训练容易累积中枢疲劳，安排主动恢复日反而能让下周表现更强。',
      action: '明天优先安排休息、泡澡拉伸或低心率散步恢复。',
      basis: '近 7 天跨运动总训练负荷监测',
    });
  }

  // 2. 分项目专业插件分析（各自运行自己的科学规则）
  for (const id of EXTENDED_SPORT_IDS) {
    const subset = activities.filter((a) => a.sport === id);
    if (subset.length === 0) continue;
    const plugin = SPORT_PLUGINS[id];
    items.push(...plugin.analyze(subset as never));
  }

  return items;
}
