// 数据模型契约 —— 见 docs/CONTRACTS.md §3。冻结:需要改动请先告知主控。

/** 0..12 对应 V0..V12;展示用 gradeLabel(g) => 'V3' */
export type Grade = number;

/** flash=首次尝试即完攀;send=多次尝试后完攀;project=未完成(还在磨) */
export type ClimbResult = 'flash' | 'send' | 'project';

/** 体感难度:比岩馆标的级偏软 / 相当 / 偏硬 */
export type ClimbFeel = 'soft' | 'fair' | 'hard';
export const CLIMB_FEELS: readonly ClimbFeel[] = ['soft', 'fair', 'hard'];
export const isClimbFeel = (v: unknown): v is ClimbFeel => typeof v === 'string' && (CLIMB_FEELS as readonly string[]).includes(v);

export type HoldColor =
  | 'green' | 'orange' | 'blue' | 'black' | 'white'
  | 'pink' | 'yellow' | 'purple' | 'red';

export interface Climb {
  id: string;
  sessionId: string;
  grade: Grade;
  /** ≥1 */
  attempts: number;
  result: ClimbResult;
  /** 线路名/编号,可选 */
  name?: string;
  holdColor?: HoldColor;
  note?: string;
  /** V2:这条记录对应的线路(换线日历里的 Route)。老数据没有此字段 */
  routeId?: string;
  /** T5 体感难度:这条线的实际难度 vs 岩馆标的那一级(不改 grade)。没有 = 没标 */
  feel?: ClimbFeel;
  /** V6 项目线:手动标星「☆ 在磨」(不点就是普通记录;送掉时自动取消标星) */
  starred?: boolean;
  /** V6 项目线:跨场次关联同一条项目线的稳定键(首次标星默认用 climb.id) */
  projectKey?: string;
  /** V8 手表联动:表端生成的稳定事件 ID，用于重试/多通道同步去重 */
  watchClimbId?: string;
  /** V8 手表联动:记录瞬间的心率快照 (bpm) */
  hrAtClimb?: number;
  /** V8 手表联动:距离上一条线路的休息间隔 (秒) */
  restSec?: number;
  /** ms 时间戳,用于排序 */
  createdAt: number;
  /** V5.1:ms 更新时间戳(老数据缺省按 createdAt 兜底) */
  updatedAt?: number;
  /** V5.1:ms 墓碑时间戳(活跃数组仅含未删除项) */
  deletedAt?: number;
}

export type WatchSource = 'apple' | 'garmin' | 'coros' | 'huawei' | 'other';

export type WatchSyncChannel = 'watch-mode' | 'ble' | 'file' | 'shortcut';

export interface WatchHrPoint {
  /** 距离场次开始的秒数 */
  offsetSec: number;
  /** 心率 (bpm) */
  bpm: number;
}

/** 运动手表联动体能数据（可选附加在场次上，向后兼容所有旧备份） */
export interface WatchMetrics {
  source: WatchSource;
  /** 平均心率 (bpm) */
  avgHr?: number;
  /** 最高心率 (bpm) */
  maxHr?: number;
  /** 动态消耗 (kcal) */
  calories?: number;
  /** 累计爬升高度 (m) */
  elevationGainM?: number;
  /** 原始记录时长 (秒) */
  durationSec?: number;
  /** 手表原始运动名/备注 */
  activityName?: string;
  /** V8 幂等去重指纹（source:start5m:dur5m:gym） */
  syncFingerprint?: string;
  /** V8 降采样心率时间轴（最多 48 点） */
  hrTimeline?: WatchHrPoint[];
  /** V8 同步通道来源 */
  syncChannel?: WatchSyncChannel;
}

export interface Session {
  id: string;
  /** 'YYYY-MM-DD' 本地日期 */
  date: string;
  startedAt: number;
  /** 未设置 = 进行中 */
  endedAt?: number;
  gym?: string;
  note?: string;
  /** 内嵌,按 createdAt 升序 */
  climbs: Climb[];
  /** 运动手表联动体能数据（心率 / 消耗 / 爬升 / 来源品牌） */
  watch?: WatchMetrics;
  /** V5.1:ms 更新时间戳(老数据缺省按 endedAt ?? startedAt 兜底) */
  updatedAt?: number;
  /** V5.1:ms 墓碑时间戳(活跃数组仅含未删除项) */
  deletedAt?: number;
}

export const MAX_GRADE = 12;

// ===================== V2 增补(只增不改;老数据没有这些字段/集合) =====================

/** 换线批次:某岩馆某面墙的一批线,从 setDate 上墙,teardownDate 拆线(空 = 还在墙上) */
export interface RouteSet {
  id: string;
  gym: string;
  wall?: string;
  /** 'YYYY-MM-DD' 上墙日期 */
  setDate: string;
  /** 'YYYY-MM-DD' 拆线日期;空 = 还在墙上 */
  teardownDate?: string;
  note?: string;
  /** V5.1:ms 更新时间戳(老数据缺省按 0 兜底) */
  updatedAt?: number;
  /** V5.1:ms 墓碑时间戳(活跃数组仅含未删除项) */
  deletedAt?: number;
}

/** 一条线路,属于某个换线批次 */
export interface Route {
  id: string;
  routeSetId: string;
  /** 如「红 12 号」 */
  label: string;
  grade: Grade;
  holdColor?: HoldColor;
  /** V5.1:ms 更新时间戳(老数据缺省按 0 兜底) */
  updatedAt?: number;
  /** V5.1:ms 墓碑时间戳(活跃数组仅含未删除项) */
  deletedAt?: number;
}

/**
 * 视频元数据。文件本体在 IndexedDB(由 lib/videoStore.ts 管理),按 id 取。
 * 视频 ↔ 线路的关系只存在这里(climbId),Climb 上不存 videoIds,避免两头不一致。
 */
export interface VideoClip {
  id: string;
  sessionId: string;
  /** 挂到某条线路记录上;空 = 只属于这次攀岩 */
  climbId?: string;
  createdAt: number;
  sizeBytes: number;
  mime: string;
  durationSec?: number;
  /** 小封面(data URL,压到几 KB),相册列表用 */
  thumbDataUrl?: string;
  /** V5.1:ms 更新时间戳(老数据缺省按 createdAt 兜底) */
  updatedAt?: number;
  /** V5.1:ms 墓碑时间戳(活跃数组仅含未删除项) */
  deletedAt?: number;
}
