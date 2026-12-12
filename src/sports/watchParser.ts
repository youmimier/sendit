import type { WatchMetrics, WatchSource } from '@/types';
import { toDateStr } from '@/lib/date';
import { detectWatchSource, WATCH_BRANDS } from '@/lib/watchImport';
import { detectSportType, getSportPlugin } from './registry';
import type {
  ActivitySource,
  ExtendedSportType,
  SportMetricsByType,
  SportType,
} from './types';

export interface ParsedMultiSportWorkout<T extends ExtendedSportType = ExtendedSportType> {
  detectedSport: SportType;
  /** 若识别为非攀岩运动则直接映射为对应插件类型；攀岩也会提供完整指标便于分流 */
  sport: T;
  date: string;
  startedAt: number;
  endedAt: number;
  location?: string;
  note?: string;
  source: ActivitySource;
  sourceDetail: string;
  watch: WatchMetrics;
  metrics: SportMetricsByType[T];
}

function minMax(arr: number[]): { min: number; max: number } | null {
  if (arr.length === 0) return null;
  let min = arr[0];
  let max = arr[0];
  for (let i = 1; i < arr.length; i++) {
    const v = arr[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function avgNum(arr: number[]): number | undefined {
  if (arr.length === 0) return undefined;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

function clampInt(n: number | undefined, min: number, max: number): number | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n)) return undefined;
  const r = Math.round(n);
  return r >= min && r <= max ? r : undefined;
}

/** Haversine 球面距离（米），用于 GPX 坐标点与实时 GPS 轨迹累计里程 */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calcElevation(eles: number[]): { gainM?: number; maxAltM?: number } {
  if (eles.length === 0) return {};
  const mm = minMax(eles);
  let gain = 0;
  for (let i = 1; i < eles.length; i++) {
    const diff = eles[i] - eles[i - 1];
    if (diff > 0.5 && diff < 40) gain += diff;
  }
  return {
    gainM: gain >= 1 ? Math.round(gain) : undefined,
    maxAltM: mm && mm.max > 0 ? Math.round(mm.max) : undefined,
  };
}

function buildMetricsForSport(
  sport: ExtendedSportType,
  raw: {
    durationSec: number;
    distanceM?: number;
    elevationGainM?: number;
    maxAltitudeM?: number;
    cadence?: number;
    avgPowerW?: number;
    laps?: number;
    location?: string;
  },
): SportMetricsByType[ExtendedSportType] {
  const durationSec = Math.max(60, Math.round(raw.durationSec || 1800));
  const distKm = raw.distanceM ? Math.round((raw.distanceM / 1000) * 100) / 100 : 0;

  if (sport === 'running') {
    return getSportPlugin('running').normalizeMetrics({
      distanceKm: distKm,
      durationSec,
      cadenceSpm: raw.cadence ? (raw.cadence < 120 ? raw.cadence * 2 : raw.cadence) : undefined,
      elevationGainM: raw.elevationGainM,
      runType: (raw.elevationGainM ?? 0) >= 200 ? 'trail' : distKm >= 15 ? 'long' : 'easy',
    });
  }
  if (sport === 'cycling') {
    return getSportPlugin('cycling').normalizeMetrics({
      distanceKm: distKm,
      durationSec,
      elevationGainM: raw.elevationGainM,
      avgPowerW: raw.avgPowerW,
      cadenceRpm: raw.cadence,
      rideType: 'road',
    });
  }
  if (sport === 'hiking') {
    return getSportPlugin('hiking').normalizeMetrics({
      distanceKm: distKm,
      durationSec,
      elevationGainM: raw.elevationGainM ?? 0,
      maxAltitudeM: raw.maxAltitudeM,
      trailName: raw.location,
      difficulty: (raw.elevationGainM ?? 0) >= 800 ? 'hard' : 'moderate',
    });
  }
  if (sport === 'swimming') {
    const distanceM = Math.round(raw.distanceM || 0);
    const poolLengthM: 25 | 50 | 0 = distanceM > 0 && distanceM % 50 === 0 ? 50 : distanceM > 0 && distanceM % 25 === 0 ? 25 : 25;
    return getSportPlugin('swimming').normalizeMetrics({
      distanceM,
      durationSec,
      poolLengthM,
      laps: raw.laps ?? (poolLengthM > 0 ? Math.round(distanceM / poolLengthM) : 0),
      stroke: 'freestyle',
    });
  }
  return getSportPlugin('fitness').normalizeMetrics({
    durationSec,
    focus: 'full',
    exercises: [],
    totalVolumeKg: 0,
    totalSets: 0,
    totalReps: 0,
  });
}

function parseIsoMs(raw?: string | null): number | null {
  if (!raw) return null;
  const ms = Date.parse(raw.trim());
  return Number.isFinite(ms) ? ms : null;
}

/** 自动识别并解析多运动手表文件（.tcx / .gpx / .csv / .json），带完整数据来源追溯 */
export function parseMultiSportWatchFile(
  fileName: string,
  content: string,
): ParsedMultiSportWorkout | null {
  const trimmed = content.trim();
  if (!trimmed) return null;
  const lower = fileName.toLowerCase();

  // 1. TCX
  if (lower.endsWith('.tcx') || /<TrainingCenterDatabase|<Activity/i.test(trimmed)) {
    const sportAttr = trimmed.match(/<Activity[^>]*Sport=["']([^"']+)["']/i)?.[1] ?? '';
    const creator = trimmed.match(/<(?:Creator|Author)[^>]*>[\s\S]*?<Name>([^<]+)<\/Name>/i)?.[1]?.trim() ?? '';
    const watchSource = detectWatchSource(`${creator} ${trimmed.slice(0, 400)}`);
    const detected = detectSportType(`${sportAttr} ${fileName}`) ?? 'running';
    const sport: ExtendedSportType = detected === 'climbing' ? 'hiking' : detected;

    const startRaw =
      trimmed.match(/<Lap[^>]*StartTime=["']([^"']+)["']/i)?.[1]
      ?? trimmed.match(/<Activity[\s\S]*?<Id>([^<]+)<\/Id>/i)?.[1]
      ?? trimmed.match(/<Time>([^<]+)<\/Time>/i)?.[1];
    const startedAt = parseIsoMs(startRaw);
    if (!startedAt) return null;

    const lapDurs = [...trimmed.matchAll(/<TotalTimeSeconds>([\d.]+)<\/TotalTimeSeconds>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 0);
    let durationSec = lapDurs.reduce((a, b) => a + b, 0);
    if (durationSec <= 0) {
      const times = [...trimmed.matchAll(/<Time>([^<]+)<\/Time>/gi)]
        .map((m) => parseIsoMs(m[1]))
        .filter((t): t is number => t !== null);
      const mm = minMax(times);
      durationSec = mm && mm.max > mm.min ? Math.round((mm.max - mm.min) / 1000) : 1800;
    }

    const distVals = [...trimmed.matchAll(/<DistanceMeters>([\d.]+)<\/DistanceMeters>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 0);
    const lapDistMatch = [...trimmed.matchAll(/<Lap[\s\S]*?<DistanceMeters>([\d.]+)<\/DistanceMeters>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 0);
    const distanceM = lapDistMatch.length > 0
      ? lapDistMatch.reduce((a, b) => a + b, 0)
      : (minMax(distVals)?.max ?? 0);

    const cals = [...trimmed.matchAll(/<Calories>([\d.]+)<\/Calories>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 0);
    const calories = clampInt(cals.length ? cals.reduce((a, b) => a + b, 0) : undefined, 1, 9999);

    const avgHrs = [...trimmed.matchAll(/<AverageHeartRateBpm[^>]*>[\s\S]*?<Value>([\d.]+)<\/Value>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 30 && n < 240);
    const maxHrs = [...trimmed.matchAll(/<MaximumHeartRateBpm[^>]*>[\s\S]*?<Value>([\d.]+)<\/Value>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 30 && n < 240);
    const ptHrs = [...trimmed.matchAll(/<HeartRateBpm[^>]*>[\s\S]*?<Value>([\d.]+)<\/Value>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 30 && n < 240);
    const hrMM = minMax(ptHrs);
    const maxHrMM = minMax(maxHrs);

    const avgHr = clampInt(avgNum(avgHrs) ?? avgNum(ptHrs), 40, 230);
    const maxHr = clampInt(maxHrMM?.max ?? hrMM?.max, 40, 240);

    const alts = [...trimmed.matchAll(/<AltitudeMeters>(-?[\d.]+)<\/AltitudeMeters>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n));
    const { gainM, maxAltM } = calcElevation(alts);

    const cads = [...trimmed.matchAll(/<(?:ns\d+:)?(?:RunCadence|Cadence)>([\d.]+)<\/(?:ns\d+:)?(?:RunCadence|Cadence)>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 20 && n < 240);
    const watts = [...trimmed.matchAll(/<(?:ns\d+:)?Watts>([\d.]+)<\/(?:ns\d+:)?Watts>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 10 && n < 1500);

    const metrics = buildMetricsForSport(sport, {
      durationSec,
      distanceM,
      elevationGainM: gainM,
      maxAltitudeM: maxAltM,
      cadence: avgNum(cads),
      avgPowerW: avgNum(watts),
    });

    return {
      detectedSport: detected,
      sport,
      date: toDateStr(new Date(startedAt)),
      startedAt,
      endedAt: startedAt + Math.round(durationSec) * 1000,
      source: 'watch_tcx',
      sourceDetail: `${creator || WATCH_BRANDS[watchSource].name} · ${fileName}`,
      watch: {
        source: watchSource,
        avgHr,
        maxHr,
        calories,
        elevationGainM: gainM,
        durationSec: Math.round(durationSec),
        activityName: sportAttr || fileName,
      },
      metrics,
    };
  }

  // 2. GPX
  if (lower.endsWith('.gpx') || /<gpx[\s>]/i.test(trimmed)) {
    const creator = trimmed.match(/<gpx[^>]*creator=["']([^"']+)["']/i)?.[1]?.trim() ?? '';
    const trkName = trimmed.match(/<trk>[\s\S]*?<name>([^<]+)<\/name>/i)?.[1]?.trim() ?? '';
    const trkType = trimmed.match(/<type>([^<]+)<\/type>/i)?.[1]?.trim() ?? '';
    const watchSource = detectWatchSource(`${creator} ${trkName}`);
    const detected = detectSportType(`${trkType} ${trkName} ${fileName}`) ?? 'running';
    const sport: ExtendedSportType = detected === 'climbing' ? 'hiking' : detected;

    const times = [...trimmed.matchAll(/<time>([^<]+)<\/time>/gi)]
      .map((m) => parseIsoMs(m[1]))
      .filter((t): t is number => t !== null);
    const timeMM = minMax(times);
    if (!timeMM) return null;

    const startedAt = timeMM.min;
    const durationSec = Math.max(60, Math.round((timeMM.max - timeMM.min) / 1000) || 1800);

    // 由经纬度逐点计算真实球面里程
    const coords = [...trimmed.matchAll(/<trkpt[^>]*lat=["'](-?[\d.]+)["'][^>]*lon=["'](-?[\d.]+)["']/gi)]
      .map((m) => [Number(m[1]), Number(m[2])] as const)
      .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));
    let distanceM = 0;
    for (let i = 1; i < coords.length; i++) {
      const seg = haversineMeters(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
      if (seg > 0.3 && seg < 10_000) distanceM += seg;
    }

    const hrs = [...trimmed.matchAll(/<(?:[a-z0-9_]+:)?hr>([\d.]+)<\/(?:[a-z0-9_]+:)?hr>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 30 && n < 240);
    const hrMM = minMax(hrs);

    const eles = [...trimmed.matchAll(/<ele>(-?[\d.]+)<\/ele>/gi)]
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n));
    const { gainM, maxAltM } = calcElevation(eles);

    const calMatch = trimmed.match(/<(?:[a-z0-9_]+:)?calories>([\d.]+)<\/(?:[a-z0-9_]+:)?calories>/i);
    const calories = clampInt(calMatch ? Number(calMatch[1]) : undefined, 1, 9999);

    const metrics = buildMetricsForSport(sport, {
      durationSec,
      distanceM,
      elevationGainM: gainM,
      maxAltitudeM: maxAltM,
      location: trkName || undefined,
    });

    return {
      detectedSport: detected,
      sport,
      date: toDateStr(new Date(startedAt)),
      startedAt,
      endedAt: startedAt + durationSec * 1000,
      location: trkName || undefined,
      source: 'watch_gpx',
      sourceDetail: `${creator || WATCH_BRANDS[watchSource].name} · ${fileName}`,
      watch: {
        source: watchSource,
        avgHr: clampInt(avgNum(hrs), 40, 230),
        maxHr: clampInt(hrMM?.max, 40, 240),
        calories,
        elevationGainM: gainM,
        durationSec,
        activityName: trkName || trkType || fileName,
      },
      metrics,
    };
  }

  // 3. JSON
  if (lower.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const raw = JSON.parse(trimmed);
      const obj = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | null;
      if (!obj || typeof obj !== 'object') return null;

      const sportHint = String(obj.sport ?? obj.activityName ?? obj.type ?? fileName);
      const detected = detectSportType(sportHint) ?? 'running';
      const sport: ExtendedSportType = detected === 'climbing' ? 'fitness' : detected;
      const watchSource = detectWatchSource(String(obj.source ?? obj.device ?? obj.watch ?? ''));

      const startRaw = typeof obj.startedAt === 'number'
        ? obj.startedAt
        : parseIsoMs(String(obj.startDate ?? obj.date ?? ''));
      const dateStr = typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date)
        ? obj.date
        : startRaw
          ? toDateStr(new Date(startRaw))
          : null;
      if (!dateStr) return null;

      const startedAt = startRaw ?? (() => {
        const [y, m, d] = dateStr.split('-').map(Number);
        return new Date(y, m - 1, d, 19, 0).getTime();
      })();
      const durationSec = typeof obj.durationSec === 'number' && obj.durationSec > 0
        ? Math.round(obj.durationSec)
        : typeof obj.durationMin === 'number' && obj.durationMin > 0
          ? Math.round(obj.durationMin * 60)
          : 2400;
      const distKm = Number(obj.distanceKm ?? 0);
      const distM = Number(obj.distanceM ?? (distKm > 0 ? distKm * 1000 : 0));

      const metrics = buildMetricsForSport(sport, {
        durationSec,
        distanceM: Number.isFinite(distM) ? distM : 0,
        elevationGainM: clampInt(Number(obj.elevationGainM ?? obj.elevation), 1, 6000),
        cadence: clampInt(Number(obj.cadence ?? obj.cadenceSpm ?? obj.cadenceRpm), 30, 240),
        avgPowerW: clampInt(Number(obj.avgPowerW ?? obj.power), 20, 1500),
      });

      return {
        detectedSport: detected,
        sport,
        date: dateStr,
        startedAt,
        endedAt: startedAt + durationSec * 1000,
        location: typeof obj.location === 'string' ? obj.location.trim().slice(0, 32) : undefined,
        note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 80) : undefined,
        source: 'watch_json',
        sourceDetail: `${WATCH_BRANDS[watchSource].name} · ${fileName}`,
        watch: {
          source: watchSource,
          avgHr: clampInt(Number(obj.avgHr ?? obj.averageHeartRate), 40, 230),
          maxHr: clampInt(Number(obj.maxHr ?? obj.maxHeartRate), 40, 240),
          calories: clampInt(Number(obj.calories ?? obj.kcal), 1, 9999),
          elevationGainM: clampInt(Number(obj.elevationGainM ?? obj.elevation), 1, 6000),
          durationSec,
          activityName: sportHint,
        },
        metrics,
      };
    } catch {
      return null;
    }
  }

  // 4. CSV（自动识别运动列、距离列、心率与时长）
  const lines = trimmed.replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const splitLine = (line: string) => line.split(',').map((s) => s.replace(/^"|"$/g, '').trim());
  const headers = splitLine(lines[0]).map((h) => h.toLowerCase());
  const row = splitLine(lines[1]);
  const pick = (patterns: RegExp[]) => {
    const idx = headers.findIndex((h) => patterns.some((re) => re.test(h)));
    return idx >= 0 ? row[idx] : undefined;
  };

  const dateRaw = pick([/date|start|日期|时间|开始/]);
  let startedAt = parseIsoMs(dateRaw);
  let dateStr: string | null = startedAt ? toDateStr(new Date(startedAt)) : null;
  if (!startedAt && dateRaw && /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(dateRaw)) {
    const [y, m, d] = dateRaw.split(/[-/\sT]/).map(Number);
    startedAt = new Date(y, m - 1, d, 19, 0).getTime();
    dateStr = toDateStr(new Date(startedAt));
  }
  if (!startedAt || !dateStr) return null;

  const actRaw = pick([/activity|sport|workout|type|类型|运动/]) ?? fileName;
  const detected = detectSportType(actRaw) ?? 'running';
  const sport: ExtendedSportType = detected === 'climbing' ? 'fitness' : detected;
  const watchSource = detectWatchSource(`${pick([/source|device|watch|设备|手表/]) ?? ''} ${actRaw}`);

  const durNum = parseFloat(pick([/duration|elapsed|时长|耗时|分钟/]) ?? '');
  const durationSec = Number.isFinite(durNum) && durNum > 0 ? Math.round(durNum * 60) : 2400;
  const distRaw = pick([/distance|km|距离|里程/]);
  const distVal = parseFloat(distRaw ?? '');
  const distanceM = Number.isFinite(distVal) && distVal > 0
    ? (sport === 'swimming' && distVal > 50 ? distVal : distVal * 1000)
    : 0;
  const gainM = clampInt(parseFloat(pick([/elev|ascent|爬升|海拔/]) ?? ''), 1, 6000);
  const avgHr = clampInt(parseFloat(pick([/avg.*hr|平均心率/]) ?? ''), 40, 230);
  const maxHr = clampInt(parseFloat(pick([/max.*hr|最高心率|最大心率/]) ?? ''), 40, 240);
  const calories = clampInt(parseFloat(pick([/cal|kcal|卡路里|消耗|千卡/]) ?? ''), 1, 9999);

  const metrics = buildMetricsForSport(sport, {
    durationSec,
    distanceM,
    elevationGainM: gainM,
  });

  return {
    detectedSport: detected,
    sport,
    date: dateStr,
    startedAt,
    endedAt: startedAt + durationSec * 1000,
    location: pick([/location|place|gym|地点|场馆/]) || undefined,
    source: 'watch_csv',
    sourceDetail: `${WATCH_BRANDS[watchSource].name} · ${fileName}`,
    watch: {
      source: watchSource,
      avgHr,
      maxHr,
      calories,
      elevationGainM: gainM,
      durationSec,
      activityName: actRaw,
    },
    metrics,
  };
}

/** 解析多运动快捷指令深链（/sports?watch=apple&sport=running&distance=5.2&duration=28&avgHr=154&kcal=350） */
export function parseMultiSportShortcutParams(
  params: URLSearchParams,
): ParsedMultiSportWorkout | null {
  const watchParam = params.get('watch');
  const sportParam = params.get('sport');
  if (!watchParam && !sportParam) return null;

  const detected = detectSportType(sportParam ?? '') ?? 'running';
  const sport: ExtendedSportType = detected === 'climbing' ? 'running' : detected;
  const watchSource = detectWatchSource(watchParam ?? 'apple');

  const dateParam = params.get('date');
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : toDateStr();
  const durMin = parseFloat(params.get('duration') ?? params.get('durationMin') ?? '45');
  const durationSec = Number.isFinite(durMin) && durMin > 0 && durMin <= 720
    ? Math.round(durMin * 60)
    : 2700;

  const nowMs = Date.now();
  const endedAt = date === toDateStr(new Date(nowMs))
    ? nowMs
    : (() => {
        const [y, m, d] = date.split('-').map(Number);
        return new Date(y, m - 1, d, 20, 0).getTime();
      })();
  const startedAt = endedAt - durationSec * 1000;

  const distNum = parseFloat(params.get('distance') ?? params.get('distanceKm') ?? '');
  const distanceM = Number.isFinite(distNum) && distNum > 0
    ? (sport === 'swimming' && distNum > 50 ? distNum : distNum * 1000)
    : 0;
  const gainM = clampInt(parseFloat(params.get('elev') ?? ''), 1, 6000);
  const avgHr = clampInt(parseFloat(params.get('avgHr') ?? ''), 40, 230);
  const maxHr = clampInt(parseFloat(params.get('maxHr') ?? ''), 40, 240);
  const calories = clampInt(parseFloat(params.get('kcal') ?? params.get('calories') ?? ''), 1, 9999);

  return {
    detectedSport: detected,
    sport,
    date,
    startedAt,
    endedAt,
    location: params.get('location')?.trim().slice(0, 32) || undefined,
    source: 'watch_shortcut',
    sourceDetail: `${WATCH_BRANDS[watchSource].name} · iOS 快捷指令`,
    watch: {
      source: watchSource,
      avgHr,
      maxHr,
      calories,
      elevationGainM: gainM,
      durationSec,
      activityName: `${WATCH_BRANDS[watchSource].name} ${getSportPlugin(sport).name}`,
    },
    metrics: buildMetricsForSport(sport, {
      durationSec,
      distanceM,
      elevationGainM: gainM,
    }),
  };
}

/** 生成内置多运动手表样本，支持即点即验 */
export function createMultiSportWatchSample(
  sport: ExtendedSportType,
  watchSource: WatchSource = 'apple',
): ParsedMultiSportWorkout {
  const nowMs = Date.now();
  const date = toDateStr(new Date(nowMs));
  const brand = WATCH_BRANDS[watchSource].name;

  const configs: Record<
    ExtendedSportType,
    { durSec: number; distM?: number; gainM?: number; maxAltM?: number; cad?: number; power?: number; hr: [number, number]; cal: number; loc: string }
  > = {
    running: { durSec: 32 * 60 + 18, distM: 6020, gainM: 38, cad: 176, hr: [152, 174], cal: 412, loc: '奥森南园 6K 慢跑' },
    fitness: { durSec: 54 * 60, hr: [124, 158], cal: 345, loc: '综合力量训练区' },
    cycling: { durSec: 78 * 60, distM: 31800, gainM: 285, cad: 86, power: 192, hr: [144, 172], cal: 710, loc: '滨江绿道绕圈骑行' },
    hiking: { durSec: 165 * 60, distM: 11400, gainM: 640, maxAltM: 892, hr: [132, 162], cal: 920, loc: '香山—鬼见愁环线' },
    swimming: { durSec: 38 * 60, distM: 1500, hr: [136, 159], cal: 385, loc: '标准 50m 恒温泳池' },
  };
  const cfg = configs[sport];
  const metrics = buildMetricsForSport(sport, {
    durationSec: cfg.durSec,
    distanceM: cfg.distM,
    elevationGainM: cfg.gainM,
    maxAltitudeM: cfg.maxAltM,
    cadence: cfg.cad,
    avgPowerW: cfg.power,
    location: cfg.loc,
  });

  if (sport === 'fitness') {
    (metrics as SportMetricsByType['fitness']).exercises = [
      { id: 'ex-1', name: '杠铃深蹲', muscleGroup: '腿', sets: [{ weightKg: 60, reps: 8 }, { weightKg: 65, reps: 8 }, { weightKg: 65, reps: 8 }] },
      { id: 'ex-2', name: '杠铃卧推', muscleGroup: '胸', sets: [{ weightKg: 50, reps: 8 }, { weightKg: 55, reps: 8 }, { weightKg: 55, reps: 6 }] },
    ];
    const norm = getSportPlugin('fitness').normalizeMetrics(metrics as SportMetricsByType['fitness']);
    return {
      detectedSport: sport,
      sport,
      date,
      startedAt: nowMs - cfg.durSec * 1000,
      endedAt: nowMs,
      location: cfg.loc,
      source: 'watch_tcx',
      sourceDetail: `${brand} 真实样本`,
      watch: {
        source: watchSource,
        avgHr: cfg.hr[0],
        maxHr: cfg.hr[1],
        calories: cfg.cal,
        durationSec: cfg.durSec,
        activityName: `${brand} 力量训练`,
      },
      metrics: norm,
    };
  }

  return {
    detectedSport: sport,
    sport,
    date,
    startedAt: nowMs - cfg.durSec * 1000,
    endedAt: nowMs,
    location: cfg.loc,
    source: 'watch_gpx',
    sourceDetail: `${brand} 真实样本`,
    watch: {
      source: watchSource,
      avgHr: cfg.hr[0],
      maxHr: cfg.hr[1],
      calories: cfg.cal,
      elevationGainM: cfg.gainM,
      durationSec: cfg.durSec,
      activityName: `${brand} ${getSportPlugin(sport).name}`,
    },
    metrics,
  };
}
