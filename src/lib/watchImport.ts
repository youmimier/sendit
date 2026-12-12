import type { WatchHrPoint, WatchMetrics, WatchSource } from '@/types';
import { toDateStr } from './date';
import { computeWatchFingerprint, downsampleHrTimeline } from './watchSync';

export interface ParsedWatchWorkout {
  date: string;
  startedAt: number;
  endedAt: number;
  gym?: string;
  note?: string;
  watch: WatchMetrics;
  /** 从海拔/气压爬升波形粗估的上墙趟数（仅供参考） */
  estimatedClimbs?: number;
}

export interface WatchBrandInfo {
  source: WatchSource;
  name: string;
  shortName: string;
  color: string;
  bg: string;
}

export const WATCH_BRANDS: Record<WatchSource, WatchBrandInfo> = {
  apple: {
    source: 'apple',
    name: 'Apple Watch',
    shortName: 'Apple Watch',
    color: '#18181b',
    bg: '#f2f2f7',
  },
  garmin: {
    source: 'garmin',
    name: 'Garmin 佳明',
    shortName: '佳明',
    color: '#0062cc',
    bg: '#eaf4ff',
  },
  coros: {
    source: 'coros',
    name: 'COROS 高驰',
    shortName: '高驰',
    color: '#c2410c',
    bg: '#fff0e8',
  },
  huawei: {
    source: 'huawei',
    name: '华为手表',
    shortName: '华为',
    color: '#b91c1c',
    bg: '#ffeceb',
  },
  other: {
    source: 'other',
    name: '运动手表',
    shortName: '手表',
    color: '#574a00',
    bg: '#fff5c2',
  },
};

export function detectWatchSource(hint?: string | null): WatchSource {
  const s = (hint ?? '').toLowerCase();
  if (!s) return 'other';
  if (s.includes('apple') || s.includes('watchos') || s.includes('healthfit') || s.includes('workoutdoors') || s.includes('苹果')) return 'apple';
  if (s.includes('garmin') || s.includes('fenix') || s.includes('forerunner') || s.includes('instinct') || s.includes('佳明')) return 'garmin';
  if (s.includes('coros') || s.includes('pace') || s.includes('apex') || s.includes('vertix') || s.includes('高驰')) return 'coros';
  if (s.includes('huawei') || s.includes('harmony') || s.includes('gt') || s.includes('华为')) return 'huawei';
  return 'other';
}

function clampInt(n: number | undefined, min: number, max: number): number | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n)) return undefined;
  const r = Math.round(n);
  if (r < min || r > max) return undefined;
  return r;
}

function parseIsoMs(raw?: string | null): number | null {
  if (!raw) return null;
  const ms = Date.parse(raw.trim());
  return Number.isFinite(ms) ? ms : null;
}

function calcElevationStats(elevations: number[]): { gainM?: number; climbs?: number } {
  if (elevations.length < 2) return {};
  let gain = 0;
  let climbCount = 0;
  let ascentAccum = 0;
  for (let i = 1; i < elevations.length; i++) {
    const diff = elevations[i] - elevations[i - 1];
    if (diff > 0.3 && diff < 25) {
      gain += diff;
      ascentAccum += diff;
    } else if (diff < -1.2) {
      if (ascentAccum >= 2.2) climbCount += 1;
      ascentAccum = 0;
    }
  }
  if (ascentAccum >= 2.2) climbCount += 1;
  return {
    gainM: gain >= 1 ? Math.round(gain) : undefined,
    climbs: climbCount > 0 ? Math.min(80, climbCount) : undefined,
  };
}

/** 解析 TCX (.tcx) 运动记录（Garmin / COROS / 华为 / Strava / Keep 通用 XML） */
export function parseWatchTCX(xml: string): ParsedWatchWorkout | null {
  if (!xml || !/<TrainingCenterDatabase|<Activity/i.test(xml)) return null;

  const sportMatch = xml.match(/<Activity[^>]*Sport=["']([^"']+)["']/i);
  const creatorMatch = xml.match(/<(?:Creator|Author)[^>]*>[\s\S]*?<Name>([^<]+)<\/Name>/i);
  const source = detectWatchSource(`${creatorMatch?.[1] ?? ''} ${xml.slice(0, 400)}`);

  const lapStartMatch = xml.match(/<Lap[^>]*StartTime=["']([^"']+)["']/i);
  const idTimeMatch = xml.match(/<Activity[\s\S]*?<Id>([^<]+)<\/Id>/i);
  const firstTimeMatch = xml.match(/<Time>([^<]+)<\/Time>/i);
  const startedAt =
    parseIsoMs(lapStartMatch?.[1]) ?? parseIsoMs(idTimeMatch?.[1]) ?? parseIsoMs(firstTimeMatch?.[1]);
  if (!startedAt) return null;

  const lapDurations = [...xml.matchAll(/<TotalTimeSeconds>([\d.]+)<\/TotalTimeSeconds>/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n > 0);
  let durationSec = lapDurations.reduce((a, b) => a + b, 0);

  const allTimes = [...xml.matchAll(/<Time>([^<]+)<\/Time>/gi)]
    .map((m) => parseIsoMs(m[1]))
    .filter((t): t is number => t !== null);
  if (durationSec <= 0 && allTimes.length >= 2) {
    durationSec = Math.max(60, Math.round((allTimes[allTimes.length - 1] - allTimes[0]) / 1000));
  }
  if (durationSec <= 0) durationSec = 3600;

  const calVals = [...xml.matchAll(/<Calories>([\d.]+)<\/Calories>/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n > 0);
  const calories = clampInt(calVals.length ? calVals.reduce((a, b) => a + b, 0) : undefined, 1, 9999);

  const avgHrMatches = [...xml.matchAll(/<AverageHeartRateBpm[^>]*>[\s\S]*?<Value>([\d.]+)<\/Value>/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n > 30 && n < 240);
  const maxHrMatches = [...xml.matchAll(/<MaximumHeartRateBpm[^>]*>[\s\S]*?<Value>([\d.]+)<\/Value>/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n > 30 && n < 240);

  // 若 Lap 未汇总心率，则从 Trackpoint 逐点心率计算
  const ptHrs = [...xml.matchAll(/<HeartRateBpm[^>]*>[\s\S]*?<Value>([\d.]+)<\/Value>/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n > 30 && n < 240);

  const avgHr = clampInt(
    avgHrMatches.length
      ? avgHrMatches.reduce((a, b) => a + b, 0) / avgHrMatches.length
      : ptHrs.length
        ? ptHrs.reduce((a, b) => a + b, 0) / ptHrs.length
        : undefined,
    40,
    230,
  );
  const maxHr = clampInt(
    maxHrMatches.length
      ? Math.max(...maxHrMatches)
      : ptHrs.length
        ? Math.max(...ptHrs)
        : undefined,
    40,
    240,
  );

  const alts = [...xml.matchAll(/<AltitudeMeters>(-?[\d.]+)<\/AltitudeMeters>/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n));
  const { gainM, climbs } = calcElevationStats(alts);

  // 逐 Trackpoint 提取时间轴心率曲线（降采样至最多 48 点）
  const rawTimeline: WatchHrPoint[] = [];
  for (const tp of xml.matchAll(/<Trackpoint>([\s\S]*?)<\/Trackpoint>/gi)) {
    const body = tp[1];
    const tm = parseIsoMs(body.match(/<Time>([^<]+)<\/Time>/i)?.[1]);
    const hr = Number(body.match(/<HeartRateBpm[^>]*>[\s\S]*?<Value>([\d.]+)<\/Value>/i)?.[1]);
    if (tm !== null && Number.isFinite(hr) && hr > 30 && hr < 240) {
      rawTimeline.push({ offsetSec: Math.max(0, Math.round((tm - startedAt) / 1000)), bpm: hr });
    }
  }
  const hrTimeline = rawTimeline.length >= 2 ? downsampleHrTimeline(rawTimeline) : undefined;

  const endedAt = startedAt + Math.round(durationSec) * 1000;
  return {
    date: toDateStr(new Date(startedAt)),
    startedAt,
    endedAt,
    estimatedClimbs: climbs,
    watch: {
      source,
      avgHr,
      maxHr,
      calories,
      elevationGainM: gainM,
      durationSec: Math.round(durationSec),
      activityName: sportMatch?.[1]?.trim() || 'Indoor Climbing',
      syncFingerprint: computeWatchFingerprint({ source, startedAt, endedAt, durationSec: Math.round(durationSec) }),
      hrTimeline,
      syncChannel: 'file',
    },
  };
}

/** 解析 GPX (.gpx) 运动记录（Apple Watch HealthFit / WorkOutDoors / 佳明 / 高驰 / 华为） */
export function parseWatchGPX(xml: string): ParsedWatchWorkout | null {
  if (!xml || !/<gpx[\s>]/i.test(xml)) return null;

  const creatorMatch = xml.match(/<gpx[^>]*creator=["']([^"']+)["']/i);
  const nameMatch = xml.match(/<trk>[\s\S]*?<name>([^<]+)<\/name>/i) ?? xml.match(/<name>([^<]+)<\/name>/i);
  const source = detectWatchSource(`${creatorMatch?.[1] ?? ''} ${nameMatch?.[1] ?? ''}`);

  const times = [...xml.matchAll(/<time>([^<]+)<\/time>/gi)]
    .map((m) => parseIsoMs(m[1]))
    .filter((t): t is number => t !== null);
  if (times.length === 0) return null;

  const startedAt = Math.min(...times);
  const lastAt = Math.max(...times);
  const durationSec = Math.max(60, Math.round((lastAt - startedAt) / 1000) || 3600);
  const endedAt = startedAt + durationSec * 1000;

  const hrs = [...xml.matchAll(/<(?:[a-z0-9_]+:)?hr>([\d.]+)<\/(?:[a-z0-9_]+:)?hr>/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n > 30 && n < 240);
  const avgHr = clampInt(hrs.length ? hrs.reduce((a, b) => a + b, 0) / hrs.length : undefined, 40, 230);
  const maxHr = clampInt(hrs.length ? Math.max(...hrs) : undefined, 40, 240);

  const calMatch = xml.match(/<(?:[a-z0-9_]+:)?calories>([\d.]+)<\/(?:[a-z0-9_]+:)?calories>/i);
  const calories = clampInt(calMatch ? Number(calMatch[1]) : undefined, 1, 9999);

  const eles = [...xml.matchAll(/<ele>(-?[\d.]+)<\/ele>/gi)]
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n));
  const { gainM, climbs } = calcElevationStats(eles);

  const rawTimeline: WatchHrPoint[] = [];
  for (const pt of xml.matchAll(/<trkpt[^>]*>([\s\S]*?)<\/trkpt>/gi)) {
    const body = pt[1];
    const tm = parseIsoMs(body.match(/<time>([^<]+)<\/time>/i)?.[1]);
    const hr = Number(body.match(/<(?:[a-z0-9_]+:)?hr>([\d.]+)<\/(?:[a-z0-9_]+:)?hr>/i)?.[1]);
    if (tm !== null && Number.isFinite(hr) && hr > 30 && hr < 240) {
      rawTimeline.push({ offsetSec: Math.max(0, Math.round((tm - startedAt) / 1000)), bpm: hr });
    }
  }
  const hrTimeline = rawTimeline.length >= 2 ? downsampleHrTimeline(rawTimeline) : undefined;

  return {
    date: toDateStr(new Date(startedAt)),
    startedAt,
    endedAt,
    estimatedClimbs: climbs,
    watch: {
      source,
      avgHr,
      maxHr,
      calories,
      elevationGainM: gainM,
      durationSec,
      activityName: nameMatch?.[1]?.trim() || '攀岩训练',
      syncFingerprint: computeWatchFingerprint({ source, startedAt, endedAt, durationSec }),
      hrTimeline,
      syncChannel: 'file',
    },
  };
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseDurationToSec(raw?: string): number | undefined {
  if (!raw) return undefined;
  const s = raw.trim();
  if (!s) return undefined;
  const hms = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (hms) {
    const a = Number(hms[1]);
    const b = Number(hms[2]);
    const c = hms[3] !== undefined ? Number(hms[3]) : null;
    return c !== null ? a * 3600 + b * 60 + c : a * 60 + b;
  }
  const num = parseFloat(s);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  if (/小时|hr|hour|h$/i.test(s)) return Math.round(num * 3600);
  if (/秒|sec|s$/i.test(s)) return Math.round(num);
  // 默认按分钟（如 85 / 85min / 85分钟）
  return Math.round(num * 60);
}

/** 解析手表 / Apple 健康 / 佳明 / 华为导出的 CSV 表格（取第一条有效记录） */
export function parseWatchCSV(csv: string): ParsedWatchWorkout | null {
  const lines = csv
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const row = splitCsvLine(lines[1]);
  const pick = (patterns: RegExp[]): string | undefined => {
    const idx = headers.findIndex((h) => patterns.some((re) => re.test(h)));
    return idx >= 0 ? row[idx] : undefined;
  };

  const dateRaw = pick([/date|start|日期|时间|开始/]);
  let startedAt = parseIsoMs(dateRaw);
  let dateStr: string | null = null;
  if (startedAt) {
    dateStr = toDateStr(new Date(startedAt));
  } else if (dateRaw && /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(dateRaw)) {
    const [y, m, d] = dateRaw.split(/[-/\sT]/).map(Number);
    startedAt = new Date(y, m - 1, d, 19, 0).getTime();
    dateStr = toDateStr(new Date(startedAt));
  }
  if (!startedAt || !dateStr) return null;

  const durRaw = pick([/duration|time|elapsed|时长|耗时|分钟/]);
  const durationSec = parseDurationToSec(durRaw) ?? 4800;
  const avgHr = clampInt(parseFloat(pick([/avg.*hr|average.*heart|平均心率/]) ?? ''), 40, 230);
  const maxHr = clampInt(parseFloat(pick([/max.*hr|maximum.*heart|最高心率|最大心率/]) ?? ''), 40, 240);
  const calories = clampInt(parseFloat(pick([/cal|kcal|energy|卡路里|消耗|千卡/]) ?? ''), 1, 9999);
  const elevationGainM = clampInt(parseFloat(pick([/elev|ascent|climb.*m|爬升|海拔/]) ?? ''), 1, 5000);
  const gym = pick([/gym|location|place|岩馆|场馆|地点/])?.trim() || undefined;
  const sourceRaw = pick([/source|device|brand|watch|设备|手表|来源/]);
  const activityName = pick([/activity|workout|sport|title|类型|运动/])?.trim() || '室内攀岩';

  const resolvedSource = detectWatchSource(`${sourceRaw ?? ''} ${activityName}`);
  const endedAt = startedAt + durationSec * 1000;
  return {
    date: dateStr,
    startedAt,
    endedAt,
    gym,
    watch: {
      source: resolvedSource,
      avgHr,
      maxHr,
      calories,
      elevationGainM,
      durationSec,
      activityName,
      syncFingerprint: computeWatchFingerprint({ source: resolvedSource, startedAt, endedAt, durationSec, gym }),
      syncChannel: 'file',
    },
  };
}

/** 解析手表快捷指令或结构化 JSON 文件 */
export function parseWatchJSON(text: string): ParsedWatchWorkout | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const obj = Array.isArray(raw) ? raw[0] : raw;
  if (!obj || typeof obj !== 'object') return null;
  const o = obj as Record<string, unknown>;

  const startRaw = typeof o.startedAt === 'number'
    ? o.startedAt
    : parseIsoMs(String(o.startDate ?? o.start ?? o.date ?? ''));
  const dateStr = typeof o.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date)
    ? o.date
    : startRaw
      ? toDateStr(new Date(startRaw))
      : null;
  if (!dateStr) return null;

  const startedAt = startRaw ?? (() => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d, 19, 0).getTime();
  })();
  const durationSec =
    typeof o.durationSec === 'number' && o.durationSec > 0
      ? Math.round(o.durationSec)
      : typeof o.durationMin === 'number' && o.durationMin > 0
        ? Math.round(o.durationMin * 60)
        : 4800;

  const resolvedSource = detectWatchSource(String(o.source ?? o.device ?? o.watch ?? ''));
  const gymVal = typeof o.gym === 'string' && o.gym.trim() ? o.gym.trim().slice(0, 32) : undefined;
  const endedAt = startedAt + durationSec * 1000;
  return {
    date: dateStr,
    startedAt,
    endedAt,
    gym: gymVal,
    note: typeof o.note === 'string' && o.note.trim() ? o.note.trim().slice(0, 80) : undefined,
    watch: {
      source: resolvedSource,
      avgHr: clampInt(Number(o.avgHr ?? o.averageHeartRate), 40, 230),
      maxHr: clampInt(Number(o.maxHr ?? o.maxHeartRate), 40, 240),
      calories: clampInt(Number(o.calories ?? o.kcal ?? o.activeEnergy), 1, 9999),
      elevationGainM: clampInt(Number(o.elevationGainM ?? o.elevation), 1, 5000),
      durationSec,
      activityName: typeof o.activityName === 'string' ? o.activityName.trim() : '室内攀岩',
      syncFingerprint: computeWatchFingerprint({ source: resolvedSource, startedAt, endedAt, durationSec, gym: gymVal }),
      syncChannel: 'file',
    },
  };
}

/** 按文件名与内容自动识别并解析 TCX / GPX / CSV / JSON 运动手表文件 */
export function parseWatchFile(fileName: string, content: string): ParsedWatchWorkout | null {
  const lower = fileName.toLowerCase();
  const trimmed = content.trim();
  if (!trimmed) return null;

  if (lower.endsWith('.tcx') || /<TrainingCenterDatabase/i.test(trimmed)) {
    return parseWatchTCX(trimmed);
  }
  if (lower.endsWith('.gpx') || /<gpx[\s>]/i.test(trimmed)) {
    return parseWatchGPX(trimmed);
  }
  if (lower.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return parseWatchJSON(trimmed);
  }
  return parseWatchCSV(trimmed);
}

/** 解析 iPhone / Apple Watch 快捷指令深链参数（如 /log?watch=apple&gym=后海汇店&duration=85&avgHr=138&maxHr=168&kcal=420） */
export function parseWatchShortcutParams(params: URLSearchParams): ParsedWatchWorkout | null {
  const watchParam = params.get('watch');
  if (!watchParam) return null;

  const source = detectWatchSource(watchParam);
  const dateParam = params.get('date');
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : toDateStr();

  const durMin = Number(params.get('duration') ?? params.get('durationMin') ?? '75');
  const durationSec = Number.isFinite(durMin) && durMin > 0 && durMin <= 600
    ? Math.round(durMin * 60)
    : 4500;

  const nowMs = Date.now();
  const endedAt = date === toDateStr(new Date(nowMs))
    ? nowMs
    : (() => {
        const [y, m, d] = date.split('-').map(Number);
        return new Date(y, m - 1, d, 21, 0).getTime();
      })();
  const startedAt = endedAt - durationSec * 1000;

  const gymVal = params.get('gym')?.trim().slice(0, 32) || undefined;
  return {
    date,
    startedAt,
    endedAt,
    gym: gymVal,
    watch: {
      source,
      avgHr: clampInt(Number(params.get('avgHr') ?? ''), 40, 230),
      maxHr: clampInt(Number(params.get('maxHr') ?? ''), 40, 240),
      calories: clampInt(Number(params.get('kcal') ?? params.get('calories') ?? ''), 1, 9999),
      elevationGainM: clampInt(Number(params.get('elev') ?? ''), 1, 5000),
      durationSec,
      activityName: `${WATCH_BRANDS[source].name} 攀岩`,
      syncFingerprint: computeWatchFingerprint({ source, startedAt, endedAt, durationSec, gym: gymVal }),
      syncChannel: 'shortcut',
    },
  };
}

/** 生成 iPhone / Apple Watch 快捷指令自动化深链 */
export function buildWatchShortcutUrl(opts: {
  source: WatchSource;
  gym?: string;
  durationMin?: number;
  origin?: string;
  basePath?: string;
}): string {
  const origin = (opts.origin ?? (typeof window !== 'undefined' ? window.location.origin : 'https://youmimier.github.io')).replace(/\/+$/, '');
  const rawBase = opts.basePath ?? (typeof import.meta !== 'undefined' ? import.meta.env.BASE_URL : '/sendit/');
  const base = (rawBase.startsWith('/') ? rawBase : `/${rawBase}`).replace(/\/?$/, '/');

  const sp = new URLSearchParams();
  sp.set('watch', opts.source);
  if (opts.gym?.trim()) sp.set('gym', opts.gym.trim());
  if (opts.durationMin && opts.durationMin > 0) sp.set('duration', String(Math.round(opts.durationMin)));
  return `${origin}${base}log?${sp.toString()}`;
}

function buildSampleTimeline(durationSec: number, avgHr: number, maxHr: number): WatchHrPoint[] {
  const count = 20;
  const pts: WatchHrPoint[] = [];
  for (let i = 0; i < count; i++) {
    const ratio = i / (count - 1);
    const wave = Math.sin(i * 1.45) * 14 + (ratio > 0.25 && ratio < 0.78 ? 10 : -8);
    const bpm = Math.round(Math.min(maxHr, Math.max(96, avgHr + wave)));
    pts.push({ offsetSec: Math.round(ratio * durationSec), bpm });
  }
  return pts;
}

/** 内置 3 份真实格式样本，方便未带文件时一键体验手表联动完整流程 */
export function createWatchSample(source: 'apple' | 'garmin' | 'huawei', gym?: string): ParsedWatchWorkout {
  const nowMs = Date.now();
  const date = toDateStr(new Date(nowMs));
  if (source === 'apple') {
    const durationSec = 88 * 60;
    const startedAt = nowMs - durationSec * 1000;
    const g = gym || '香蕉攀岩 后海汇店';
    return {
      date,
      startedAt,
      endedAt: nowMs,
      gym: g,
      estimatedClimbs: 11,
      watch: {
        source: 'apple',
        avgHr: 136,
        maxHr: 171,
        calories: 438,
        elevationGainM: 46,
        durationSec,
        activityName: 'Apple Watch 室内抱石',
        syncFingerprint: computeWatchFingerprint({ source: 'apple', startedAt, endedAt: nowMs, durationSec, gym: g }),
        hrTimeline: buildSampleTimeline(durationSec, 136, 171),
        syncChannel: 'file',
      },
    };
  }
  if (source === 'garmin') {
    const durationSec = 102 * 60;
    const startedAt = nowMs - durationSec * 1000;
    const g = gym || 'GOAT Climbing 徐汇店';
    return {
      date,
      startedAt,
      endedAt: nowMs,
      gym: g,
      estimatedClimbs: 14,
      watch: {
        source: 'garmin',
        avgHr: 141,
        maxHr: 176,
        calories: 512,
        elevationGainM: 58,
        durationSec,
        activityName: 'Garmin 抱石训练',
        syncFingerprint: computeWatchFingerprint({ source: 'garmin', startedAt, endedAt: nowMs, durationSec, gym: g }),
        hrTimeline: buildSampleTimeline(durationSec, 141, 176),
        syncChannel: 'file',
      },
    };
  }
  const durationSec = 76 * 60;
  const startedAt = nowMs - durationSec * 1000;
  const g = gym || '岩时攀岩 望京店';
  return {
    date,
    startedAt,
    endedAt: nowMs,
    gym: g,
    estimatedClimbs: 9,
    watch: {
      source: 'huawei',
      avgHr: 132,
      maxHr: 165,
      calories: 376,
      elevationGainM: 38,
      durationSec,
      activityName: '华为手表 攀岩',
      syncFingerprint: computeWatchFingerprint({ source: 'huawei', startedAt, endedAt: nowMs, durationSec, gym: g }),
      hrTimeline: buildSampleTimeline(durationSec, 132, 165),
      syncChannel: 'file',
    },
  };
}
