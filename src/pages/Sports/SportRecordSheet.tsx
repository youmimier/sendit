import { useEffect, useMemo, useRef, useState } from 'react';
import { toDateStr } from '@/lib/date';
import { Button, SPORT_MASCOT_NAMES, Sheet, SportMascot, haptic, useToast } from '@/ui';
import { getSportPlugin } from '@/sports/registry';
import { RUN_TYPE_LABELS } from '@/sports/plugins/running';
import {
  FITNESS_EXERCISE_PRESETS,
  FITNESS_FOCUS_LABELS,
  summarizeExercises,
} from '@/sports/plugins/fitness';
import { RIDE_TYPE_LABELS } from '@/sports/plugins/cycling';
import { HIKE_DIFFICULTY_LABELS } from '@/sports/plugins/hiking';
import { SWIM_STROKE_LABELS } from '@/sports/plugins/swimming';
import { haversineMeters } from '@/sports/watchParser';
import { useSportStore } from '@/sports/store';
import {
  formatPace,
  type ActivitySource,
  type ExtendedSportType,
  type FitnessExercise,
  type FitnessFocus,
  type HikeDifficulty,
  type RideType,
  type RunType,
  type SwimStroke,
} from '@/sports/types';
import s from './Sports.module.css';

export interface SportRecordSheetProps {
  open: boolean;
  sport: ExtendedSportType;
  onClose: () => void;
  onSaved?: (id: string) => void;
}

const GPS_SPORTS = new Set<ExtendedSportType>(['running', 'cycling', 'hiking']);

export function SportRecordSheet({ open, sport, onClose, onSaved }: SportRecordSheetProps) {
  const addActivity = useSportStore((st) => st.addActivity);
  const toast = useToast();
  const plugin = getSportPlugin(sport);
  const supportsGps = GPS_SPORTS.has(sport);

  // 记录模式：手动记录 vs 实时计时/GPS 采集
  const [liveMode, setLiveMode] = useState(false);
  const [runningLive, setRunningLive] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'tracking' | 'denied' | 'unsupported'>('idle');
  const [gpsPoints, setGpsPoints] = useState(0);
  const [gpsDistM, setGpsDistM] = useState(0);
  const [gpsElevGainM, setGpsElevGainM] = useState(0);
  const lastCoordRef = useRef<{ lat: number; lon: number; alt: number | null } | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const liveStartRef = useRef<number | null>(null);

  // 通用字段
  const [date, setDate] = useState(() => toDateStr());
  const [durationMin, setDurationMin] = useState('45');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');

  // 跑步 / 骑行 / 徒步专属
  const [distanceKm, setDistanceKm] = useState('5');
  const [elevationGainM, setElevationGainM] = useState('');
  const [cadence, setCadence] = useState('');
  const [avgPowerW, setAvgPowerW] = useState('');
  const [maxAltM, setMaxAltM] = useState('');
  const [runType, setRunType] = useState<RunType>('easy');
  const [rideType, setRideType] = useState<RideType>('road');
  const [hikeDiff, setHikeDiff] = useState<HikeDifficulty>('moderate');

  // 健身专属
  const [fitnessFocus, setFitnessFocus] = useState<FitnessFocus>('full');
  const [exercises, setExercises] = useState<FitnessExercise[]>([
    { id: 'ex-init', name: '杠铃卧推', muscleGroup: '胸', sets: [{ weightKg: 50, reps: 8 }, { weightKg: 50, reps: 8 }, { weightKg: 50, reps: 8 }] },
  ]);
  const [customExName, setCustomExName] = useState('');

  // 游泳专属
  const [poolLengthM, setPoolLengthM] = useState<25 | 50 | 0>(25);
  const [swimLaps, setSwimLaps] = useState(40);
  const [openWaterM, setOpenWaterM] = useState('1000');
  const [swimStroke, setSwimStroke] = useState<SwimStroke>('freestyle');
  const [swolf, setSwolf] = useState('');

  const stopGps = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopGps();
      setRunningLive(false);
      return;
    }
    setDate(toDateStr());
    setLocation('');
    setNote('');
    setLiveMode(false);
    setRunningLive(false);
    setElapsedSec(0);
    setGpsStatus('idle');
    setGpsPoints(0);
    setGpsDistM(0);
    setGpsElevGainM(0);
    lastCoordRef.current = null;
    liveStartRef.current = null;

    if (sport === 'running') {
      setDurationMin('32');
      setDistanceKm('5.0');
      setElevationGainM('');
      setCadence('176');
    } else if (sport === 'cycling') {
      setDurationMin('65');
      setDistanceKm('24.0');
      setElevationGainM('180');
      setAvgPowerW('');
      setCadence('84');
    } else if (sport === 'hiking') {
      setDurationMin('140');
      setDistanceKm('8.5');
      setElevationGainM('480');
      setMaxAltM('');
    } else if (sport === 'swimming') {
      setDurationMin('35');
      setPoolLengthM(25);
      setSwimLaps(40);
      setSwolf('');
    } else if (sport === 'fitness') {
      setDurationMin('55');
    }
  }, [open, sport]);

  useEffect(() => {
    if (!runningLive) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [runningLive]);

  useEffect(() => () => stopGps(), []);

  const toggleLiveTimer = () => {
    haptic('medium');
    if (runningLive) {
      setRunningLive(false);
      stopGps();
      if (elapsedSec >= 60) {
        setDurationMin(String(Math.max(1, Math.round(elapsedSec / 60))));
      }
      if (gpsDistM >= 50) {
        setDistanceKm((gpsDistM / 1000).toFixed(2));
      }
      if (gpsElevGainM >= 1) {
        setElevationGainM(String(Math.round(gpsElevGainM)));
      }
      return;
    }

    if (!liveStartRef.current) liveStartRef.current = Date.now();
    setRunningLive(true);

    if (supportsGps) {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGpsStatus('unsupported');
        return;
      }
      setGpsStatus('tracking');
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, altitude, accuracy } = pos.coords;
          if (accuracy && accuracy > 60) return;
          setGpsPoints((p) => p + 1);
          const prev = lastCoordRef.current;
          if (prev) {
            const seg = haversineMeters(prev.lat, prev.lon, latitude, longitude);
            if (seg >= 2 && seg <= 200) {
              setGpsDistM((d) => d + seg);
            }
            if (prev.alt !== null && altitude !== null) {
              const dAlt = altitude - prev.alt;
              if (dAlt > 1 && dAlt < 25) setGpsElevGainM((g) => g + dAlt);
            }
          }
          lastCoordRef.current = { lat: latitude, lon: longitude, alt: altitude };
        },
        () => setGpsStatus('denied'),
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 10_000 },
      );
    }
  };

  const effectiveDurationSec = useMemo(() => {
    if (liveMode && elapsedSec >= 60) return elapsedSec;
    const min = parseFloat(durationMin);
    return Number.isFinite(min) && min > 0 ? Math.round(min * 60) : 1800;
  }, [liveMode, elapsedSec, durationMin]);

  const effectiveDistKm = useMemo(() => {
    if (liveMode && supportsGps && gpsDistM >= 50) return Math.round((gpsDistM / 1000) * 100) / 100;
    const km = parseFloat(distanceKm);
    return Number.isFinite(km) && km >= 0 ? km : 0;
  }, [liveMode, supportsGps, gpsDistM, distanceKm]);

  const swimDistM = poolLengthM > 0 ? swimLaps * poolLengthM : Math.max(0, Math.round(parseFloat(openWaterM) || 0));
  const fitnessSum = useMemo(() => summarizeExercises(exercises), [exercises]);

  const liveClock = `${String(Math.floor(elapsedSec / 3600)).padStart(2, '0')}:${String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;

  const addPresetExercise = (preset: (typeof FITNESS_EXERCISE_PRESETS)[number]) => {
    haptic('light');
    setExercises((prev) => [
      ...prev,
      {
        id: `ex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: preset.name,
        muscleGroup: preset.muscleGroup,
        sets: [
          { weightKg: preset.defaultKg, reps: preset.defaultReps },
          { weightKg: preset.defaultKg, reps: preset.defaultReps },
          { weightKg: preset.defaultKg, reps: preset.defaultReps },
        ],
      },
    ]);
  };

  const addCustomExercise = () => {
    const clean = customExName.trim().slice(0, 24);
    if (!clean) return;
    haptic('light');
    setExercises((prev) => [
      ...prev,
      {
        id: `ex_${Date.now().toString(36)}`,
        name: clean,
        sets: [{ weightKg: 20, reps: 10 }, { weightKg: 20, reps: 10 }, { weightKg: 20, reps: 10 }],
      },
    ]);
    setCustomExName('');
  };

  const updateExerciseSet = (exId: string, setIdx: number, field: 'weightKg' | 'reps', delta: number) => {
    haptic('light');
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((st, idx) =>
            idx === setIdx
              ? {
                  ...st,
                  [field]: Math.max(field === 'reps' ? 1 : 0, Math.round((st[field] + delta) * 2) / 2),
                }
              : st,
          ),
        };
      }),
    );
  };

  const addSetToExercise = (exId: string) => {
    haptic('light');
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1] ?? { weightKg: 20, reps: 10 };
        return { ...ex, sets: [...ex.sets, { ...last }] };
      }),
    );
  };

  const removeExercise = (exId: string) => {
    haptic('light');
    setExercises((prev) => prev.filter((ex) => ex.id !== exId));
  };

  const handleSave = () => {
    stopGps();
    setRunningLive(false);

    const endMs = Date.now();
    const startMs = liveStartRef.current ?? (endMs - effectiveDurationSec * 1000);
    const source: ActivitySource = liveMode
      ? (supportsGps && gpsPoints > 0 ? 'live_gps' : 'live_timer')
      : 'manual';
    const sourceDetail =
      source === 'live_gps'
        ? `浏览器 GPS 实时采集（${gpsPoints} 个轨迹点）`
        : source === 'live_timer'
          ? '应用内实时计时采集'
          : '手动录入';

    let savedId = '';
    if (sport === 'running') {
      savedId = addActivity({
        sport: 'running',
        date,
        startedAt: startMs,
        endedAt: endMs,
        location: location || undefined,
        note: note || undefined,
        source,
        sourceDetail,
        metrics: {
          distanceKm: effectiveDistKm,
          durationSec: effectiveDurationSec,
          cadenceSpm: parseFloat(cadence) || undefined,
          elevationGainM: parseFloat(elevationGainM) || (gpsElevGainM > 0 ? Math.round(gpsElevGainM) : undefined),
          runType,
        },
      }).id;
    } else if (sport === 'fitness') {
      savedId = addActivity({
        sport: 'fitness',
        date,
        startedAt: startMs,
        endedAt: endMs,
        location: location || undefined,
        note: note || undefined,
        source,
        sourceDetail,
        metrics: {
          durationSec: effectiveDurationSec,
          focus: fitnessFocus,
          exercises,
          ...fitnessSum,
        },
      }).id;
    } else if (sport === 'cycling') {
      savedId = addActivity({
        sport: 'cycling',
        date,
        startedAt: startMs,
        endedAt: endMs,
        location: location || undefined,
        note: note || undefined,
        source,
        sourceDetail,
        metrics: {
          distanceKm: effectiveDistKm,
          durationSec: effectiveDurationSec,
          elevationGainM: parseFloat(elevationGainM) || (gpsElevGainM > 0 ? Math.round(gpsElevGainM) : undefined),
          avgPowerW: parseFloat(avgPowerW) || undefined,
          cadenceRpm: parseFloat(cadence) || undefined,
          rideType,
        },
      }).id;
    } else if (sport === 'hiking') {
      savedId = addActivity({
        sport: 'hiking',
        date,
        startedAt: startMs,
        endedAt: endMs,
        location: location || undefined,
        note: note || undefined,
        source,
        sourceDetail,
        metrics: {
          distanceKm: effectiveDistKm,
          durationSec: effectiveDurationSec,
          elevationGainM: parseFloat(elevationGainM) || Math.round(gpsElevGainM),
          maxAltitudeM: parseFloat(maxAltM) || undefined,
          trailName: location || undefined,
          difficulty: hikeDiff,
        },
      }).id;
    } else {
      savedId = addActivity({
        sport: 'swimming',
        date,
        startedAt: startMs,
        endedAt: endMs,
        location: location || undefined,
        note: note || undefined,
        source,
        sourceDetail,
        metrics: {
          distanceM: swimDistM,
          durationSec: effectiveDurationSec,
          poolLengthM,
          laps: poolLengthM > 0 ? swimLaps : 0,
          stroke: swimStroke,
          swolf: parseFloat(swolf) || undefined,
        },
      }).id;
    }

    haptic('success');
    toast(`已保存这场${plugin.name}记录！`, { tone: 'flash' });
    onClose();
    onSaved?.(savedId);
  };

  const livePacePreview =
    sport === 'running' && effectiveDistKm > 0.05
      ? `${formatPace(effectiveDurationSec / effectiveDistKm)} /km`
      : sport === 'cycling' && effectiveDistKm > 0.1
        ? `${(effectiveDistKm / (effectiveDurationSec / 3600)).toFixed(1)} km/h`
        : sport === 'swimming' && swimDistM >= 25
          ? `${formatPace((effectiveDurationSec / swimDistM) * 100)} /100m`
          : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title={`记录${plugin.name}`}
      subtitle={plugin.tagline}
      footer={
        <Button variant="primary" full onClick={handleSave}>
          保存这场{plugin.name}记录
        </Button>
      }
    >
      <div className={s.sheetForm}>
        {/* 运动专属吉祥物伴练条 */}
        <div
          className={s.sheetMascotBanner}
          style={{ background: plugin.softBg }}
        >
          <SportMascot sport={sport} size={52} floating />
          <div className={s.sheetMascotCopy}>
            <strong>{SPORT_MASCOT_NAMES[sport]} 陪你开练</strong>
            <span>{plugin.tagline}</span>
          </div>
        </div>

        {/* 模式切换：手动录入 vs 实时计时/GPS 采集 */}
        <div className={s.modeRow} role="tablist" aria-label="记录方式">
          <button
            type="button"
            role="tab"
            aria-selected={!liveMode}
            className={`${s.modePill} ${!liveMode ? s.modePillOn : ''}`}
            onClick={() => {
              haptic('light');
              setLiveMode(false);
            }}
          >
            手动快速录入
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={liveMode}
            className={`${s.modePill} ${liveMode ? s.modePillOn : ''}`}
            onClick={() => {
              haptic('light');
              setLiveMode(true);
            }}
          >
            {supportsGps ? '实时 GPS + 计时采集' : '实时计时采集'}
          </button>
        </div>

        {/* 实时数据采集仪表盘 */}
        {liveMode && (
          <div className={s.liveBox}>
            <div className={s.liveTop}>
              <span className={s.liveClock}>{liveClock}</span>
              <span className={s.liveTag}>
                {supportsGps
                  ? gpsStatus === 'tracking'
                    ? `GPS 采集中 · ${gpsPoints} 点`
                    : gpsStatus === 'denied'
                      ? 'GPS 未授权 · 仅计时'
                      : gpsStatus === 'unsupported'
                        ? '设备无 GPS · 仅计时'
                        : 'GPS 就绪'
                  : runningLive
                    ? '计时进行中'
                    : '计时就绪'}
              </span>
            </div>
            {supportsGps && (
              <div className={s.liveMetrics}>
                <div>
                  <strong>{(gpsDistM / 1000).toFixed(2)}</strong>
                  <span>GPS 里程 km</span>
                </div>
                <div>
                  <strong>{Math.round(gpsElevGainM)}</strong>
                  <span>GPS 爬升 m</span>
                </div>
                <div>
                  <strong>{livePacePreview ?? '—'}</strong>
                  <span>{sport === 'cycling' ? '实时均速' : '实时配速'}</span>
                </div>
              </div>
            )}
            <button
              type="button"
              className={`${s.liveBtn} ${runningLive ? s.liveBtnStop : ''}`}
              onClick={toggleLiveTimer}
            >
              {runningLive ? '暂停并同步到下方表单' : elapsedSec > 0 ? '继续采集' : '开始实时采集'}
            </button>
          </div>
        )}

        {/* 日期与时长 */}
        <div className={s.twoCol}>
          <label className={s.field}>
            <span className={s.fieldLbl}>日期</span>
            <input type="date" className={s.input} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className={s.field}>
            <span className={s.fieldLbl}>时长（分钟）</span>
            <input
              type="number"
              min="1"
              max="720"
              className={s.input}
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
            />
          </label>
        </div>

        {/* ==================== 跑步专属表单 ==================== */}
        {sport === 'running' && (
          <>
            <div className={s.twoCol}>
              <label className={s.field}>
                <span className={s.fieldLbl}>跑步距离（km）</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  className={s.input}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                />
              </label>
              <label className={s.field}>
                <span className={s.fieldLbl}>平均步频（spm，选填）</span>
                <input
                  type="number"
                  min="100"
                  max="230"
                  className={s.input}
                  value={cadence}
                  placeholder="如 176"
                  onChange={(e) => setCadence(e.target.value)}
                />
              </label>
            </div>
            {livePacePreview && (
              <div className={s.autoCalcBanner}>自动推算平均配速：<strong>{livePacePreview}</strong></div>
            )}
            <div className={s.field}>
              <span className={s.fieldLbl}>跑步类型</span>
              <div className={s.chipWrap}>
                {(Object.entries(RUN_TYPE_LABELS) as [RunType, string][]).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={runType === k}
                    className={`${s.chip} ${runType === k ? s.chipOn : ''}`}
                    onClick={() => { haptic('light'); setRunType(k); }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ==================== 健身专属表单 ==================== */}
        {sport === 'fitness' && (
          <>
            <div className={s.field}>
              <span className={s.fieldLbl}>训练分化</span>
              <div className={s.chipWrap}>
                {(Object.entries(FITNESS_FOCUS_LABELS) as [FitnessFocus, string][]).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={fitnessFocus === k}
                    className={`${s.chip} ${fitnessFocus === k ? s.chipOn : ''}`}
                    onClick={() => { haptic('light'); setFitnessFocus(k); }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className={s.autoCalcBanner}>
              已录 <strong>{exercises.length}</strong> 动作 · <strong>{fitnessSum.totalSets}</strong> 组 · 总容量 <strong>{fitnessSum.totalVolumeKg} kg</strong>
            </div>

            <div className={s.field}>
              <span className={s.fieldLbl}>点选添加常用动作</span>
              <div className={s.chipWrap}>
                {FITNESS_EXERCISE_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    className={s.chip}
                    onClick={() => addPresetExercise(p)}
                  >
                    + {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className={s.customExRow}>
              <input
                type="text"
                className={s.input}
                value={customExName}
                maxLength={24}
                placeholder="或输入自定义动作名（如 哑铃划船）"
                onChange={(e) => setCustomExName(e.target.value)}
              />
              <button type="button" className={s.smallBtn} onClick={addCustomExercise}>
                添加
              </button>
            </div>

            <div className={s.exList}>
              {exercises.map((ex) => (
                <div key={ex.id} className={s.exCard}>
                  <div className={s.exHead}>
                    <strong>{ex.name}</strong>
                    <div className={s.exHeadActs}>
                      <button type="button" className={s.miniAct} onClick={() => addSetToExercise(ex.id)}>
                        + 加一组
                      </button>
                      <button type="button" className={s.miniDel} onClick={() => removeExercise(ex.id)}>
                        删除
                      </button>
                    </div>
                  </div>
                  {ex.sets.map((st, idx) => (
                    <div key={idx} className={s.setRow}>
                      <span className={s.setIdx}>组 {idx + 1}</span>
                      <div className={s.setCtrl}>
                        <button type="button" className={s.stepTiny} aria-label="减重量" onClick={() => updateExerciseSet(ex.id, idx, 'weightKg', -2.5)}>−</button>
                        <span>{st.weightKg}kg</span>
                        <button type="button" className={s.stepTiny} aria-label="加重量" onClick={() => updateExerciseSet(ex.id, idx, 'weightKg', 2.5)}>+</button>
                      </div>
                      <div className={s.setCtrl}>
                        <button type="button" className={s.stepTiny} aria-label="减次数" onClick={() => updateExerciseSet(ex.id, idx, 'reps', -1)}>−</button>
                        <span>{st.reps}次</span>
                        <button type="button" className={s.stepTiny} aria-label="加次数" onClick={() => updateExerciseSet(ex.id, idx, 'reps', 1)}>+</button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        {/* ==================== 骑行专属表单 ==================== */}
        {sport === 'cycling' && (
          <>
            <div className={s.twoCol}>
              <label className={s.field}>
                <span className={s.fieldLbl}>骑行里程（km）</span>
                <input type="number" step="0.5" min="0" className={s.input} value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} />
              </label>
              <label className={s.field}>
                <span className={s.fieldLbl}>累计爬升（m，选填）</span>
                <input type="number" min="0" className={s.input} value={elevationGainM} onChange={(e) => setElevationGainM(e.target.value)} />
              </label>
            </div>
            <div className={s.twoCol}>
              <label className={s.field}>
                <span className={s.fieldLbl}>平均功率（W，选填）</span>
                <input type="number" min="20" max="1500" className={s.input} value={avgPowerW} placeholder="如 185" onChange={(e) => setAvgPowerW(e.target.value)} />
              </label>
              <label className={s.field}>
                <span className={s.fieldLbl}>平均踏频（rpm，选填）</span>
                <input type="number" min="30" max="150" className={s.input} value={cadence} placeholder="如 85" onChange={(e) => setCadence(e.target.value)} />
              </label>
            </div>
            {livePacePreview && (
              <div className={s.autoCalcBanner}>自动推算平均速度：<strong>{livePacePreview}</strong></div>
            )}
            <div className={s.field}>
              <span className={s.fieldLbl}>骑行类型</span>
              <div className={s.chipWrap}>
                {(Object.entries(RIDE_TYPE_LABELS) as [RideType, string][]).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={rideType === k}
                    className={`${s.chip} ${rideType === k ? s.chipOn : ''}`}
                    onClick={() => { haptic('light'); setRideType(k); }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ==================== 徒步专属表单 ==================== */}
        {sport === 'hiking' && (
          <>
            <div className={s.twoCol}>
              <label className={s.field}>
                <span className={s.fieldLbl}>徒步里程（km）</span>
                <input type="number" step="0.5" min="0" className={s.input} value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} />
              </label>
              <label className={s.field}>
                <span className={s.fieldLbl}>累计爬升（m）</span>
                <input type="number" min="0" className={s.input} value={elevationGainM} onChange={(e) => setElevationGainM(e.target.value)} />
              </label>
            </div>
            <label className={s.field}>
              <span className={s.fieldLbl}>最高海拔（m，选填）</span>
              <input type="number" min="0" className={s.input} value={maxAltM} placeholder="如 920" onChange={(e) => setMaxAltM(e.target.value)} />
            </label>
            <div className={s.field}>
              <span className={s.fieldLbl}>路线强度</span>
              <div className={s.chipWrap}>
                {(Object.entries(HIKE_DIFFICULTY_LABELS) as [HikeDifficulty, string][]).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={hikeDiff === k}
                    className={`${s.chip} ${hikeDiff === k ? s.chipOn : ''}`}
                    onClick={() => { haptic('light'); setHikeDiff(k); }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ==================== 游泳专属表单 ==================== */}
        {sport === 'swimming' && (
          <>
            <div className={s.field}>
              <span className={s.fieldLbl}>泳池规格</span>
              <div className={s.chipWrap}>
                {([25, 50, 0] as const).map((len) => (
                  <button
                    key={len}
                    type="button"
                    aria-pressed={poolLengthM === len}
                    className={`${s.chip} ${poolLengthM === len ? s.chipOn : ''}`}
                    onClick={() => { haptic('light'); setPoolLengthM(len); }}
                  >
                    {len === 0 ? '公开水域' : `${len}m 池`}
                  </button>
                ))}
              </div>
            </div>

            {poolLengthM > 0 ? (
              <div className={s.field}>
                <span className={s.fieldLbl}>泳池趟数（自动换算总距离：{swimDistM} m）</span>
                <div className={s.lapStepper}>
                  <button type="button" className={s.stepBig} onClick={() => { haptic('light'); setSwimLaps((n) => Math.max(2, n - 4)); }}>−4</button>
                  <button type="button" className={s.stepBig} onClick={() => { haptic('light'); setSwimLaps((n) => Math.max(1, n - 1)); }}>−1</button>
                  <strong className={s.lapVal}>{swimLaps} 趟</strong>
                  <button type="button" className={s.stepBig} onClick={() => { haptic('light'); setSwimLaps((n) => Math.min(200, n + 1)); }}>+1</button>
                  <button type="button" className={s.stepBig} onClick={() => { haptic('light'); setSwimLaps((n) => Math.min(200, n + 4)); }}>+4</button>
                </div>
              </div>
            ) : (
              <label className={s.field}>
                <span className={s.fieldLbl}>公开水域距离（m）</span>
                <input type="number" min="50" step="50" className={s.input} value={openWaterM} onChange={(e) => setOpenWaterM(e.target.value)} />
              </label>
            )}

            <div className={s.twoCol}>
              <label className={s.field}>
                <span className={s.fieldLbl}>SWOLF 效率值（选填）</span>
                <input type="number" min="15" max="150" className={s.input} value={swolf} placeholder="如 39" onChange={(e) => setSwolf(e.target.value)} />
              </label>
              <div className={s.field}>
                <span className={s.fieldLbl}>百米配速</span>
                <div className={s.autoCalcInline}>{livePacePreview ?? '—'}</div>
              </div>
            </div>

            <div className={s.field}>
              <span className={s.fieldLbl}>主要泳姿</span>
              <div className={s.chipWrap}>
                {(Object.entries(SWIM_STROKE_LABELS) as [SwimStroke, string][]).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={swimStroke === k}
                    className={`${s.chip} ${swimStroke === k ? s.chipOn : ''}`}
                    onClick={() => { haptic('light'); setSwimStroke(k); }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* 地点 / 路线与备注 */}
        <label className={s.field}>
          <span className={s.fieldLbl}>{sport === 'hiking' ? '山野路线名' : '地点 / 场馆（选填）'}</span>
          <input
            type="text"
            maxLength={32}
            className={s.input}
            value={location}
            placeholder={sport === 'hiking' ? '如 香山环线 / 莫干山步道' : `填写本次${plugin.name}地点`}
            onChange={(e) => setLocation(e.target.value)}
          />
        </label>

        <label className={s.field}>
          <span className={s.fieldLbl}>状态与心得（选填）</span>
          <input
            type="text"
            maxLength={100}
            className={s.input}
            value={note}
            placeholder="记一句今天的状态或配速感受…"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </div>
    </Sheet>
  );
}
