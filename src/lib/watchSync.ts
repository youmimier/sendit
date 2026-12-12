import type { Climb, Session, VideoClip, WatchHrPoint, WatchMetrics, WatchSource } from '@/types';
import { normalizeGymName } from './gym';

export interface IncomingWatchClimb {
  grade: Climb['grade'];
  attempts: number;
  result: Climb['result'];
  name?: string;
  holdColor?: Climb['holdColor'];
  note?: string;
  routeId?: string;
  feel?: Climb['feel'];
  starred?: boolean;
  projectKey?: string;
  watchClimbId?: string;
  hrAtClimb?: number;
  restSec?: number;
  createdAt?: number;
}

export interface IncomingWatchSession {
  date: string;
  startedAt: number;
  endedAt: number;
  gym?: string;
  note?: string;
  watch: WatchMetrics;
  climbs?: IncomingWatchClimb[];
}

export interface WatchConflictMatch {
  kind: 'duplicate' | 'overlap';
  session: Session;
  reason: string;
}

/** 计算场次级幂等去重指纹：同品牌 + 5 分钟起点桶 + 5 分钟时长桶 + 归一化岩馆 */
export function computeWatchFingerprint(input: {
  source: WatchSource;
  startedAt: number;
  endedAt?: number;
  durationSec?: number;
  gym?: string;
}): string {
  const startBucket = Math.round(input.startedAt / 300_000);
  const rawDur =
    input.durationSec && input.durationSec > 0
      ? input.durationSec
      : input.endedAt && input.endedAt > input.startedAt
        ? Math.round((input.endedAt - input.startedAt) / 1000)
        : 3600;
  const durBucket = Math.max(1, Math.round(rawDur / 300));
  const gymKey = normalizeGymName(input.gym ?? '') || 'any';
  return `${input.source}:${startBucket}:${durBucket}:${gymKey}`;
}

/** 将心率时间序列均匀降采样至最多 maxPoints 个点，确保本地存储轻量 */
export function downsampleHrTimeline(points: WatchHrPoint[], maxPoints = 48): WatchHrPoint[] {
  const clean = points
    .filter((p) => Number.isFinite(p.offsetSec) && p.offsetSec >= 0 && Number.isFinite(p.bpm) && p.bpm >= 35 && p.bpm <= 240)
    .map((p) => ({ offsetSec: Math.round(p.offsetSec), bpm: Math.round(p.bpm) }))
    .sort((a, b) => a.offsetSec - b.offsetSec);
  if (clean.length <= maxPoints) return clean;
  const out: WatchHrPoint[] = [];
  const step = (clean.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i++) {
    out.push(clean[Math.round(i * step)]);
  }
  return out;
}

/** 检查待同步的手表场次是否与本地已有场次重复或时间重叠 */
export function findWatchSyncConflict(
  sessions: Session[],
  incoming: Pick<IncomingWatchSession, 'date' | 'startedAt' | 'endedAt' | 'gym' | 'watch'>,
): WatchConflictMatch | null {
  const fp =
    incoming.watch.syncFingerprint ||
    computeWatchFingerprint({
      source: incoming.watch.source,
      startedAt: incoming.startedAt,
      endedAt: incoming.endedAt,
      durationSec: incoming.watch.durationSec,
      gym: incoming.gym,
    });

  // L1: 精确指纹命中（含显式 fingerprint 或按字段推算指纹完全一致）
  for (const s of sessions) {
    if (s.watch?.syncFingerprint && s.watch.syncFingerprint === fp) {
      return {
        kind: 'duplicate',
        session: s,
        reason: '这条手表运动记录已经同步过，已自动拦截重复建场。',
      };
    }
    if (s.watch) {
      const existingFp = computeWatchFingerprint({
        source: s.watch.source,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        durationSec: s.watch.durationSec,
        gym: s.gym,
      });
      if (existingFp === fp) {
        return {
          kind: 'duplicate',
          session: s,
          reason: '检测到同品牌同时段手表记录，已自动防重。',
        };
      }
    }
  }

  // L2: 同日期且时间窗口重叠（±30 分钟容差，支持手机先开场 + 手表稍后开始）
  const PAD_MS = 30 * 60_000;
  const inStart = incoming.startedAt - PAD_MS;
  const inEnd = Math.max(incoming.endedAt, incoming.startedAt + 60_000) + PAD_MS;
  const inGym = normalizeGymName(incoming.gym ?? '');

  let bestOverlap: { session: Session; score: number } | null = null;
  for (const s of sessions) {
    if (s.date !== incoming.date) continue;
    const sEnd = s.endedAt ?? Math.max(s.startedAt + 5400_000, Date.now());
    const overlaps = s.startedAt <= inEnd && sEnd >= inStart;
    if (!overlaps) continue;
    const sGym = normalizeGymName(s.gym ?? '');
    // 若双方都有明确岩馆名且完全不同，则不自动合并（可能一天赶了两家馆）
    if (inGym && sGym && inGym !== sGym) continue;
    const score = (inGym && sGym && inGym === sGym ? 2 : 1) + (s.watch ? 0 : 1);
    if (!bestOverlap || score > bestOverlap.score) {
      bestOverlap = { session: s, score };
    }
  }

  if (bestOverlap) {
    return {
      kind: 'overlap',
      session: bestOverlap.session,
      reason: `发现 ${bestOverlap.session.date} 同期场次${bestOverlap.session.gym ? `（${bestOverlap.session.gym}）` : ''}，可智能合并体能与线路且不重复。`,
    };
  }

  return null;
}

/** L3: 线路级去重 —— 按 watchClimbId 或 (grade + result + route/name + 90秒窗口) 过滤重复线路 */
export function dedupeIncomingClimbs(
  existing: Climb[],
  incoming: IncomingWatchClimb[],
): { unique: IncomingWatchClimb[]; skipped: number } {
  const existingIds = new Set(existing.map((c) => c.watchClimbId).filter((x): x is string => Boolean(x)));
  const seenBatchIds = new Set<string>();
  const unique: IncomingWatchClimb[] = [];
  let skipped = 0;

  for (const item of incoming) {
    if (item.watchClimbId) {
      if (existingIds.has(item.watchClimbId) || seenBatchIds.has(item.watchClimbId)) {
        skipped += 1;
        continue;
      }
      seenBatchIds.add(item.watchClimbId);
    }

    const ts = item.createdAt;
    const dupByTime =
      typeof ts === 'number' &&
      existing.some(
        (ex) =>
          ex.grade === item.grade &&
          ex.result === item.result &&
          (ex.routeId ?? '') === (item.routeId ?? '') &&
          (ex.name ?? '') === (item.name ?? '') &&
          Math.abs(ex.createdAt - ts) <= 90_000,
      );
    if (dupByTime) {
      skipped += 1;
      continue;
    }

    unique.push(item);
  }

  return { unique, skipped };
}

/** 合并两份 WatchMetrics（保留已有较全指标，用新采集数据补齐空缺与更完整心率时间轴） */
export function mergeWatchMetrics(prev: WatchMetrics | undefined, next: WatchMetrics): WatchMetrics {
  if (!prev) return next;
  const pickTimeline =
    (next.hrTimeline?.length ?? 0) >= (prev.hrTimeline?.length ?? 0) ? next.hrTimeline : prev.hrTimeline;
  return {
    source: next.source !== 'other' ? next.source : prev.source,
    avgHr: next.avgHr ?? prev.avgHr,
    maxHr:
      next.maxHr && prev.maxHr ? Math.max(next.maxHr, prev.maxHr) : (next.maxHr ?? prev.maxHr),
    calories:
      next.calories && prev.calories ? Math.max(next.calories, prev.calories) : (next.calories ?? prev.calories),
    elevationGainM:
      next.elevationGainM && prev.elevationGainM
        ? Math.max(next.elevationGainM, prev.elevationGainM)
        : (next.elevationGainM ?? prev.elevationGainM),
    durationSec:
      next.durationSec && prev.durationSec
        ? Math.max(next.durationSec, prev.durationSec)
        : (next.durationSec ?? prev.durationSec),
    activityName: next.activityName || prev.activityName,
    syncFingerprint: next.syncFingerprint || prev.syncFingerprint,
    hrTimeline: pickTimeline,
    syncChannel: next.syncChannel || prev.syncChannel,
  };
}

export interface VideoMatchSuggestion {
  videoId: string;
  sessionId: string;
  climbId: string;
  deltaMs: number;
}

const SESSION_WINDOW_BEFORE_MS = 10 * 60_000;
const SESSION_WINDOW_AFTER_MS = 15 * 60_000;
const CLIMB_MATCH_MAX_DELTA_MS = 8 * 60_000;

/** 根据视频拍摄时间戳自动匹配所属场次与最接近的线路 */
export function matchVideoTimestampToSession(
  sessions: Session[],
  videoTs: number,
  preferredSessionId?: string,
): { sessionId: string; climbId?: string; deltaMs: number } | null {
  if (!Number.isFinite(videoTs) || videoTs <= 0) return null;

  const candidates = preferredSessionId
    ? sessions.filter((s) => s.id === preferredSessionId)
    : sessions.filter((s) => {
        const end = s.endedAt ?? s.startedAt + 4 * 3600_000;
        return videoTs >= s.startedAt - SESSION_WINDOW_BEFORE_MS && videoTs <= end + SESSION_WINDOW_AFTER_MS;
      });

  if (candidates.length === 0) return null;

  // 若多个场次窗口命中，取中点最接近的场次
  candidates.sort((a, b) => {
    const midA = (a.startedAt + (a.endedAt ?? a.startedAt + 5400_000)) / 2;
    const midB = (b.startedAt + (b.endedAt ?? b.startedAt + 5400_000)) / 2;
    return Math.abs(videoTs - midA) - Math.abs(videoTs - midB);
  });

  const session = candidates[0];
  let bestClimb: { id: string; deltaMs: number } | null = null;
  for (const c of session.climbs) {
    const delta = Math.abs(videoTs - c.createdAt);
    if (delta <= CLIMB_MATCH_MAX_DELTA_MS && (!bestClimb || delta < bestClimb.deltaMs)) {
      bestClimb = { id: c.id, deltaMs: delta };
    }
  }

  return {
    sessionId: session.id,
    climbId: bestClimb?.id,
    deltaMs: bestClimb?.deltaMs ?? 0,
  };
}

/** 扫描某场次下尚未绑定具体线路的视频，按拍摄时间戳自动匹配到最接近的线路 */
export function findAutoVideoLinks(session: Session, videos: VideoClip[]): VideoMatchSuggestion[] {
  if (session.climbs.length === 0) return [];
  const out: VideoMatchSuggestion[] = [];
  for (const v of videos) {
    if (v.sessionId !== session.id || v.climbId) continue;
    let best: { climbId: string; deltaMs: number } | null = null;
    for (const c of session.climbs) {
      const deltaMs = Math.abs(v.createdAt - c.createdAt);
      if (deltaMs <= CLIMB_MATCH_MAX_DELTA_MS && (!best || deltaMs < best.deltaMs)) {
        best = { climbId: c.id, deltaMs };
      }
    }
    if (best) {
      out.push({
        videoId: v.id,
        sessionId: session.id,
        climbId: best.climbId,
        deltaMs: best.deltaMs,
      });
    }
  }
  return out;
}

export interface WatchBrandCompat {
  source: WatchSource;
  brand: string;
  tier: 'Tier 1' | 'Tier 2' | 'Tier 3';
  tierLabel: string;
  capabilities: string[];
  limitation: string;
  recommendedFlow: string;
}

/** 各主流智能运动手表真实功能与接口兼容矩阵 */
export const WATCH_COMPATIBILITY_MATRIX: readonly WatchBrandCompat[] = [
  {
    source: 'apple',
    brand: 'Apple Watch (watchOS 10+)',
    tier: 'Tier 1',
    tierLabel: '快捷指令自动化 + 表端模式',
    capabilities: ['结束「攀岩」体能训练自动拉起同步', 'HealthFit 导出完整心率/爬升 GPX', '支持表端模式实时选线打卡'],
    limitation: 'Web 无法直读 Apple HealthKit，需经快捷指令或 HealthFit 桥接',
    recommendedFlow: '上墙开「攀岩」训练 → 下墙快捷指令自动弹出 MiGo 香蕉派同步 + 15 秒速记 V 级',
  },
  {
    source: 'garmin',
    brand: 'Garmin 佳明 (Fenix / Forerunner / Instinct)',
    tier: 'Tier 1',
    tierLabel: 'BLE 实时心率广播 + TCX 无损导出',
    capabilities: ['原生「广播心率」直连本软件实时采集', '内置抱石模式精准记录爬升高度', 'Garmin Connect 导出标准 TCX/GPX'],
    limitation: 'Connect IQ 表端内存仅 64-128KB，复杂线路库建议由手机/PWA 承载',
    recommendedFlow: '开启手表心率广播直连「表端模式」，或训练后导入 TCX 自动合并去重',
  },
  {
    source: 'coros',
    brand: 'COROS 高驰 (PACE / APEX / VERTIX)',
    tier: 'Tier 2',
    tierLabel: '气压爬升 + BLE 心率广播',
    capabilities: ['气压计爬升估算极准', '原生 BLE 心率广播直连', 'App 一键导出 TCX / GPX'],
    limitation: '第三方表端 App 生态受限，不支持独立安装网页/第三方表端',
    recommendedFlow: '高驰开「室内抱石」+ 广播心率，或散场导出 TCX 秒合线路与视频',
  },
  {
    source: 'huawei',
    brand: '华为手表 (GT / Watch 4 · HarmonyOS)',
    tier: 'Tier 2',
    tierLabel: '体能采集 + 散场速记 / 文件导入',
    capabilities: ['光学心率与热量全自动监测', '部分型号支持 BLE 心率广播', '支持导出 CSV / TCX / GPX'],
    limitation: 'GT 系列为 Lite Wearable，第三方 App 后台常驻与存储受限',
    recommendedFlow: '手表记录全过程体能，下墙用「散场速记」或文件导入一键融合',
  },
  {
    source: 'other',
    brand: 'Wear OS (小米 Watch / OPPO / Pixel / 三星)',
    tier: 'Tier 1',
    tierLabel: '表端 PWA / BLE 心率直连',
    capabilities: ['部分机型可直接打开 /watch 表端极速打卡', '兼容标准 BLE 0x180D 心率广播', '支持 Health Connect CSV/GPX 导出'],
    limitation: '小表盘屏幕交互空间有限，已针对 180-240px 表盘做防误触大按钮适配',
    recommendedFlow: '打开「表端模式」直连心率打卡，结束一键生成 AI 攀岩战报',
  },
];
