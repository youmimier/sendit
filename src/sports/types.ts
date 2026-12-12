import type { WatchMetrics } from '@/types';

/** 全平台支持的运动类型（模块化可扩展：新增运动只需扩展此联合类型并注册 SportPlugin） */
export type SportType =
  | 'climbing'
  | 'running'
  | 'fitness'
  | 'cycling'
  | 'hiking'
  | 'swimming';

export type ExtendedSportType = Exclude<SportType, 'climbing'>;

/** 数据来源可追溯标记 */
export type ActivitySource =
  | 'manual'
  | 'live_gps'
  | 'live_timer'
  | 'watch_tcx'
  | 'watch_gpx'
  | 'watch_csv'
  | 'watch_json'
  | 'watch_shortcut';

export type ActivityDataSource = ActivitySource;

export const DATA_SOURCE_LABELS: Record<ActivitySource, string> = {
  manual: '手动记录',
  live_gps: 'GPS 实时采集',
  live_timer: '实时计时采集',
  watch_tcx: '手表导入 · TCX',
  watch_gpx: '手表导入 · GPX',
  watch_csv: '手表导入 · CSV',
  watch_json: '手表导入 · JSON',
  watch_shortcut: '快捷指令联动',
};

export const SOURCE_LABELS = DATA_SOURCE_LABELS;

/* ==================== 各运动专属专业指标（严禁套用攀岩逻辑） ==================== */

export type RunType = 'easy' | 'tempo' | 'interval' | 'long' | 'trail' | 'treadmill';

export interface RunningMetrics {
  distanceKm: number;
  durationSec: number;
  /** 配速：秒 / 公里 */
  paceSecPerKm?: number;
  /** 平均步频：步 / 分钟 */
  cadenceSpm?: number;
  elevationGainM?: number;
  runType: RunType;
  splits?: { km: number; paceSec: number }[];
}

export type FitnessFocus = 'push' | 'pull' | 'legs' | 'core' | 'full' | 'hiit';

export interface FitnessSet {
  weightKg: number;
  reps: number;
  rpe?: number;
}

export interface FitnessExercise {
  id: string;
  name: string;
  muscleGroup?: string;
  sets: FitnessSet[];
}

export interface FitnessMetrics {
  durationSec: number;
  focus: FitnessFocus;
  exercises: FitnessExercise[];
  /** 总容量 Σ(weightKg × reps) */
  totalVolumeKg: number;
  totalSets: number;
  totalReps: number;
}

export type RideType = 'road' | 'commute' | 'mtb' | 'indoor';

export interface CyclingMetrics {
  distanceKm: number;
  durationSec: number;
  /** 平均速度 km/h */
  avgSpeedKmh?: number;
  maxSpeedKmh?: number;
  elevationGainM?: number;
  /** 平均功率 W */
  avgPowerW?: number;
  /** 平均踏频 rpm */
  cadenceRpm?: number;
  rideType: RideType;
}

export type HikeDifficulty = 'easy' | 'moderate' | 'hard' | 'alpine';

export interface HikingMetrics {
  distanceKm: number;
  durationSec: number;
  elevationGainM: number;
  maxAltitudeM?: number;
  trailName?: string;
  difficulty: HikeDifficulty;
  packWeightKg?: number;
}

export type SwimStroke = 'freestyle' | 'breaststroke' | 'backstroke' | 'butterfly' | 'mixed';

export interface SwimmingMetrics {
  distanceM: number;
  durationSec: number;
  /** 25m / 50m 标准池，0 表示公开水域 */
  poolLengthM: 25 | 50 | 0;
  laps: number;
  stroke: SwimStroke;
  /** 百米配速：秒 / 100m */
  paceSecPer100m?: number;
  /** SWOLF 效率值（每趟秒数 + 划水次数，越低越高效） */
  swolf?: number;
}

export interface SportMetricsByType {
  running: RunningMetrics;
  fitness: FitnessMetrics;
  cycling: CyclingMetrics;
  hiking: HikingMetrics;
  swimming: SwimmingMetrics;
}

export interface SportActivity<T extends ExtendedSportType = ExtendedSportType> {
  id: string;
  sport: T;
  /** 'YYYY-MM-DD' 本地日期 */
  date: string;
  startedAt: number;
  endedAt: number;
  location?: string;
  note?: string;
  /** 来源类型（可追溯） */
  source: ActivitySource;
  /** 来源明细（如文件名、设备名、GPS 采样点数） */
  sourceDetail?: string;
  /** 手表心率 / 消耗等体能指标 */
  watch?: WatchMetrics;
  /** 关联本地视频 ID（复用 IndexedDB videoStore） */
  videoIds?: string[];
  /** 本运动专属指标 */
  metrics: SportMetricsByType[T];
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export type AnySportActivity =
  | SportActivity<'running'>
  | SportActivity<'fitness'>
  | SportActivity<'cycling'>
  | SportActivity<'hiking'>
  | SportActivity<'swimming'>;

export interface SportKPI {
  label: string;
  value: string;
  unit?: string;
}

export interface SportAggregateSummary {
  count: number;
  totalDurationSec: number;
  totalCalories: number;
  kpis: SportKPI[];
  bestRecord?: string;
}

export interface SportInsightItem {
  id: string;
  sport: SportType | 'all';
  tone: 'positive' | 'focus' | 'caution';
  title: string;
  detail: string;
  action: string;
  basis: string;
}

export interface SportMeta {
  id: SportType;
  name: string;
  enName: string;
  tagline: string;
  accent: string;
  softBg: string;
  iconKey: SportType;
}

/** 统一可扩展运动插件接口：新增运动只需实现此接口并注册到 registry */
export interface SportPlugin<T extends ExtendedSportType = ExtendedSportType> extends SportMeta {
  id: T;
  detectKeywords: readonly string[];
  normalizeMetrics(raw: SportMetricsByType[T]): SportMetricsByType[T];
  primaryKPIs(activity: SportActivity<T>): SportKPI[];
  aggregate(activities: SportActivity<T>[]): SportAggregateSummary;
  analyze(activities: SportActivity<T>[]): SportInsightItem[];
  formatShareText(activity: SportActivity<T>): string;
}

/** 跨运动统一历史时间线只读视图 */
export interface UnifiedActivityItem {
  id: string;
  sport: SportType;
  date: string;
  startedAt: number;
  durationSec: number;
  title: string;
  subtitle: string;
  sourceLabel: string;
  kpis: SportKPI[];
  hasWatch: boolean;
  calories?: number;
  avgHr?: number;
  rawClimbingId?: string;
  rawSportActivity?: AnySportActivity;
}

/** 格式化配速（秒 → m'ss"） */
export function formatPace(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}'${String(s).padStart(2, '0')}"`;
}

/** 格式化时长（秒 → 1h 25m 或 42 分钟） */
export function formatDurationShort(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0 分钟';
  const min = Math.max(1, Math.round(sec / 60));
  if (min >= 60) {
    const h = Math.floor(min / 60);
    const rem = min % 60;
    return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
  }
  return `${min} 分钟`;
}
