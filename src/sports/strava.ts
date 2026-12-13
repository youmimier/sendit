import type { Session, WatchMetrics } from '@/types';
import { getSportPlugin } from './registry';
import type { ExtendedSportType, SportActivity, SportType } from './types';

export interface StravaConnection {
  mode: 'oauth' | 'token';
  accessToken: string;
  refreshToken?: string;
  /** 秒级 Unix 时间戳 */
  expiresAt?: number;
  workerUrl?: string;
  athleteId?: number;
  athleteName?: string;
  lastSyncAt?: number;
  autoSyncOnOpen?: boolean;
}

/** Strava v3 /athlete/activities 返回的单条活动子集 */
export interface StravaSummaryActivity {
  id: number;
  name: string;
  type?: string;
  sport_type?: string;
  start_date: string;
  start_date_local?: string;
  moving_time: number;
  elapsed_time: number;
  distance: number; // 米
  total_elevation_gain?: number;
  elev_high?: number;
  average_speed?: number; // m/s
  max_speed?: number; // m/s
  average_cadence?: number;
  average_watts?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  kilojoules?: number;
  calories?: number;
  device_name?: string;
}

export interface StravaSyncReport {
  totalFetched: number;
  addedClimbing: number;
  addedExtended: number;
  skippedDuplicate: number;
  syncedAt: number;
}

const STRAVA_STORAGE_KEY = 'sendit.strava.v1';
const STRAVA_API_BASE = 'https://www.strava.com/api/v3';

export function readStravaConnection(): StravaConnection | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STRAVA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StravaConnection>;
    if (!parsed || typeof parsed.accessToken !== 'string' || !parsed.accessToken.trim()) {
      return null;
    }
    return {
      mode: parsed.mode === 'oauth' ? 'oauth' : 'token',
      accessToken: parsed.accessToken.trim(),
      refreshToken: parsed.refreshToken,
      expiresAt: parsed.expiresAt,
      workerUrl: parsed.workerUrl,
      athleteId: parsed.athleteId,
      athleteName: parsed.athleteName,
      lastSyncAt: parsed.lastSyncAt,
      autoSyncOnOpen: parsed.autoSyncOnOpen ?? true,
    };
  } catch {
    return null;
  }
}

export function saveStravaConnection(conn: StravaConnection): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STRAVA_STORAGE_KEY, JSON.stringify(conn));
  } catch {
    // ignore
  }
}

export function clearStravaConnection(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STRAVA_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function decodeBase64Url(raw: string): string {
  const padded = raw.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** 解析并消费从 Cloudflare Worker 回调传回的 #strava_auth= 或 #strava_err= */
export function consumeStravaHashCallback(): {
  connected?: StravaConnection;
  error?: string;
} {
  if (typeof window === 'undefined') return {};
  const hash = window.location.hash || '';
  const authMatch = hash.match(/strava_auth=([A-Za-z0-9_-]+)/);
  const errMatch = hash.match(/strava_err=([A-Za-z0-9_-]+)/);
  if (!authMatch && !errMatch) return {};

  // 立即清理 URL Hash 防止令牌留在地址栏或历史记录中
  try {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  } catch {
    // ignore
  }

  if (errMatch) {
    try {
      const parsed = JSON.parse(decodeBase64Url(errMatch[1])) as { error?: string };
      return { error: parsed.error || 'Strava 授权未完成' };
    } catch {
      return { error: 'Strava 授权已取消或失败' };
    }
  }

  if (authMatch) {
    try {
      const data = JSON.parse(decodeBase64Url(authMatch[1])) as {
        accessToken?: string;
        refreshToken?: string;
        expiresAt?: number;
        athleteId?: number;
        athleteName?: string;
        workerUrl?: string;
      };
      if (!data.accessToken) return { error: '未收到有效 Strava 访问令牌' };
      const conn: StravaConnection = {
        mode: 'oauth',
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        athleteId: data.athleteId,
        athleteName: data.athleteName || 'Strava 运动者',
        workerUrl: data.workerUrl,
        autoSyncOnOpen: true,
      };
      saveStravaConnection(conn);
      return { connected: conn };
    } catch {
      return { error: 'Strava 授权数据解析失败' };
    }
  }
  return {};
}

/** 构造跳转到 Cloudflare Worker OAuth 入口的安全链接 */
export function buildStravaOAuthStartUrl(workerBaseUrl: string, returnUrl: string): string {
  const cleanBase = workerBaseUrl.trim().replace(/\/$/, '');
  const u = new URL(`${cleanBase}/oauth/start`);
  u.searchParams.set('redirect', returnUrl);
  return u.toString();
}

/** 将 Strava sport_type / type 准确映射至 MiGo 6 项运动 */
export function mapStravaSportType(sportType?: string, fallbackType?: string, title = ''): SportType {
  const raw = `${sportType || ''} ${fallbackType || ''}`.toLowerCase();
  const titleLow = title.toLowerCase();

  if (
    raw.includes('rockclimbing') ||
    raw.includes('boulder') ||
    raw.includes('climb') ||
    titleLow.includes('攀岩') ||
    titleLow.includes('抱石')
  ) {
    return 'climbing';
  }
  if (raw.includes('swim') || titleLow.includes('游泳') || titleLow.includes('泳池')) {
    return 'swimming';
  }
  if (
    raw.includes('ride') ||
    raw.includes('cycl') ||
    raw.includes('velomobile') ||
    titleLow.includes('骑行')
  ) {
    return 'cycling';
  }
  if (
    raw.includes('hike') ||
    raw.includes('mountaineer') ||
    raw.includes('snowshoe') ||
    titleLow.includes('徒步') ||
    titleLow.includes('登山')
  ) {
    return 'hiking';
  }
  if (
    raw.includes('weight') ||
    raw.includes('crossfit') ||
    raw.includes('workout') ||
    raw.includes('hiit') ||
    raw.includes('yoga') ||
    raw.includes('pilates') ||
    titleLow.includes('健身') ||
    titleLow.includes('力量')
  ) {
    return 'fitness';
  }
  if (raw.includes('run') || raw.includes('walk') || titleLow.includes('跑')) {
    return 'running';
  }
  return 'fitness';
}

function extractDateStr(act: StravaSummaryActivity): string {
  const iso = act.start_date_local || act.start_date;
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(iso);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${da}`;
}

function detectWatchBrandFromDevice(deviceName?: string): WatchMetrics['source'] {
  const low = (deviceName || '').toLowerCase();
  if (low.includes('apple')) return 'apple';
  if (low.includes('garmin') || low.includes('forerunner') || low.includes('fenix') || low.includes('edge')) return 'garmin';
  if (low.includes('coros') || low.includes('pace') || low.includes('apex') || low.includes('vertix')) return 'coros';
  if (low.includes('huawei') || low.includes('honor') || low.includes('gt ')) return 'huawei';
  return 'other';
}

function buildWatchMeta(act: StravaSummaryActivity, durSec: number): WatchMetrics {
  const kcal =
    act.calories && act.calories > 0
      ? Math.round(act.calories)
      : act.kilojoules && act.kilojoules > 0
        ? Math.round(act.kilojoules * 1.05)
        : undefined;
  return {
    source: detectWatchBrandFromDevice(act.device_name),
    activityName: act.device_name ? `${act.name} · ${act.device_name}` : act.name,
    syncFingerprint: `strava:${act.id}`,
    syncChannel: 'shortcut',
    durationSec: durSec,
    calories: kcal,
    avgHr: act.average_heartrate ? Math.round(act.average_heartrate) : undefined,
    maxHr: act.max_heartrate ? Math.round(act.max_heartrate) : undefined,
    elevationGainM: act.total_elevation_gain ? Math.round(act.total_elevation_gain) : undefined,
  };
}

export function convertStravaToClimbingImport(act: StravaSummaryActivity): {
  date: string;
  startedAt: number;
  endedAt: number;
  gym?: string;
  note?: string;
  watch: WatchMetrics;
} {
  const startedAt = Date.parse(act.start_date) || Date.now();
  const durSec = Math.max(60, Math.round(act.elapsed_time || act.moving_time || 3600));
  return {
    date: extractDateStr(act),
    startedAt,
    endedAt: startedAt + durSec * 1000,
    gym: act.name?.trim() || 'Strava 攀岩记录',
    note: `来自 Strava 云同步${act.device_name ? ` · ${act.device_name}` : ''}`,
    watch: buildWatchMeta(act, durSec),
  };
}

export function convertStravaToExtendedActivity(
  act: StravaSummaryActivity,
  sport: ExtendedSportType,
): Omit<SportActivity, 'id' | 'createdAt' | 'updatedAt'> {
  const startedAt = Date.parse(act.start_date) || Date.now();
  const durSec = Math.max(60, Math.round(act.moving_time || act.elapsed_time || 1800));
  const distKm = Math.round(((act.distance || 0) / 1000) * 100) / 100;
  const elevGainM = act.total_elevation_gain ? Math.round(act.total_elevation_gain) : undefined;
  const watch = buildWatchMeta(act, durSec);
  const plugin = getSportPlugin(sport);

  let rawMetrics: Record<string, unknown>;
  if (sport === 'running') {
    const rawType = (act.sport_type || act.type || '').toLowerCase();
    rawMetrics = {
      distanceKm: distKm,
      durationSec: durSec,
      cadenceSpm: act.average_cadence ? Math.round(act.average_cadence * 2) : undefined,
      elevationGainM: elevGainM,
      runType: rawType.includes('trail') ? 'trail' : rawType.includes('virtual') ? 'treadmill' : 'easy',
    };
  } else if (sport === 'cycling') {
    const rawType = (act.sport_type || act.type || '').toLowerCase();
    rawMetrics = {
      distanceKm: distKm,
      durationSec: durSec,
      avgSpeedKmh: act.average_speed ? Math.round(act.average_speed * 3.6 * 10) / 10 : undefined,
      maxSpeedKmh: act.max_speed ? Math.round(act.max_speed * 3.6 * 10) / 10 : undefined,
      elevationGainM: elevGainM,
      avgPowerW: act.average_watts ? Math.round(act.average_watts) : undefined,
      cadenceRpm: act.average_cadence ? Math.round(act.average_cadence) : undefined,
      rideType: rawType.includes('mountain') ? 'mtb' : rawType.includes('virtual') ? 'indoor' : 'road',
    };
  } else if (sport === 'hiking') {
    rawMetrics = {
      distanceKm: distKm,
      durationSec: durSec,
      elevationGainM: elevGainM ?? 0,
      maxAltitudeM: act.elev_high ? Math.round(act.elev_high) : undefined,
      difficulty: (elevGainM ?? 0) >= 600 ? 'hard' : (elevGainM ?? 0) >= 250 ? 'moderate' : 'easy',
    };
  } else if (sport === 'swimming') {
    const distM = Math.max(0, Math.round(act.distance || 0));
    rawMetrics = {
      distanceM: distM,
      durationSec: durSec,
      poolLengthM: 25 as const,
      laps: distM > 0 ? Math.round(distM / 25) : 0,
      stroke: 'freestyle' as const,
    };
  } else {
    rawMetrics = {
      durationSec: durSec,
      focus: 'full' as const,
      exercises: [],
      totalVolumeKg: 0,
      totalSets: 0,
      totalReps: 0,
    };
  }

  return {
    sport,
    date: extractDateStr(act),
    startedAt,
    endedAt: startedAt + durSec * 1000,
    location: act.name?.trim() || undefined,
    note: act.device_name ? `设备：${act.device_name}` : undefined,
    source: 'watch_json',
    sourceDetail: `Strava 云同步 (#${act.id})`,
    watch,
    metrics: plugin.normalizeMetrics(rawMetrics as never) as never,
  };
}

/** 令牌若即将在 5 分钟内过期，自动通过 Worker 静默续期 */
export async function ensureFreshStravaToken(conn: StravaConnection): Promise<StravaConnection> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (!conn.expiresAt || conn.expiresAt - nowSec > 300) return conn;
  if (conn.mode !== 'oauth' || !conn.refreshToken || !conn.workerUrl) return conn;

  const res = await fetch(`${conn.workerUrl.replace(/\/$/, '')}/oauth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: conn.refreshToken }),
  });
  if (!res.ok) {
    throw new Error('Strava 授权已过期，请重新授权绑定');
  }
  const nextTokens = (await res.json()) as {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
  };
  const updated: StravaConnection = {
    ...conn,
    accessToken: nextTokens.accessToken,
    refreshToken: nextTokens.refreshToken,
    expiresAt: nextTokens.expiresAt,
  };
  saveStravaConnection(updated);
  return updated;
}

/** 直接从 Strava v3 API 拉取当前用户信息（用于校验开发者 Token 或展示昵称） */
export async function fetchStravaAthlete(accessToken: string): Promise<{ id: number; name: string }> {
  const res = await fetch(`${STRAVA_API_BASE}/athlete`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Access Token 无效或已过期（需包含 activity:read_all 权限）');
    throw new Error(`Strava 接口响应异常 (${res.status})`);
  }
  const data = (await res.json()) as { id: number; firstname?: string; lastname?: string; username?: string };
  const name = [data.firstname, data.lastname].filter(Boolean).join(' ').trim() || data.username || 'Strava 运动者';
  return { id: data.id, name };
}

/** 拉取最近 N 天的 Strava 活动列表 */
export async function fetchStravaRecentActivities(
  conn: StravaConnection,
  daysBack = 30,
): Promise<{ conn: StravaConnection; activities: StravaSummaryActivity[] }> {
  const fresh = await ensureFreshStravaToken(conn);
  const afterSec = Math.floor(Date.now() / 1000) - Math.max(1, daysBack) * 86_400;
  const url = `${STRAVA_API_BASE}/athlete/activities?after=${afterSec}&per_page=50`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${fresh.accessToken}` },
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Strava 访问令牌已失效，请重新授权或更新 Token');
    throw new Error(`拉取 Strava 运动失败 (${res.status})`);
  }
  const list = (await res.json()) as unknown;
  return {
    conn: fresh,
    activities: Array.isArray(list) ? (list as StravaSummaryActivity[]) : [],
  };
}

/** 将拉取到的 Strava 活动按 6 项运动自动分流并幂等去重入库 */
export function ingestStravaActivities(params: {
  rawList: StravaSummaryActivity[];
  existingClimbing: Session[];
  existingExtended: SportActivity[];
  importClimbing: (input: ReturnType<typeof convertStravaToClimbingImport>) => string;
  addExtended: (input: ReturnType<typeof convertStravaToExtendedActivity>) => SportActivity;
}): StravaSyncReport {
  const { rawList, existingClimbing, existingExtended, importClimbing, addExtended } = params;

  const knownIds = new Set<string>();
  for (const s of existingClimbing) {
    if (s.watch?.syncFingerprint) knownIds.add(s.watch.syncFingerprint);
  }
  for (const a of existingExtended) {
    if (a.watch?.syncFingerprint) knownIds.add(a.watch.syncFingerprint);
    const m = a.sourceDetail?.match(/#(\d+)/);
    if (m) knownIds.add(`strava:${m[1]}`);
  }

  let addedClimbing = 0;
  let addedExtended = 0;
  let skippedDuplicate = 0;

  // 按时间从旧到新写入，保持时间线顺序自然
  const ordered = [...rawList].sort((a, b) => Date.parse(a.start_date) - Date.parse(b.start_date));

  for (const raw of ordered) {
    const extKey = `strava:${raw.id}`;
    if (knownIds.has(extKey)) {
      skippedDuplicate += 1;
      continue;
    }
    knownIds.add(extKey);
    const sport = mapStravaSportType(raw.sport_type, raw.type, raw.name);
    if (sport === 'climbing') {
      importClimbing(convertStravaToClimbingImport(raw));
      addedClimbing += 1;
    } else {
      addExtended(convertStravaToExtendedActivity(raw, sport));
      addedExtended += 1;
    }
  }

  return {
    totalFetched: rawList.length,
    addedClimbing,
    addedExtended,
    skippedDuplicate,
    syncedAt: Date.now(),
  };
}
