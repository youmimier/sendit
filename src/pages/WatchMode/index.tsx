import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ClimbResult, Grade, HoldColor, WatchHrPoint, WatchSource } from '@/types';
import { useStore } from '@/store';
import { toDateStr } from '@/lib/date';
import { gradeLabel } from '@/lib/grades';
import { groupGymNames, normalizeGymName } from '@/lib/gym';
import { GYM_DIRECTORY } from '@/lib/gymDirectory';
import { deriveProjects } from '@/lib/projects';
import {
  connectBleHeartRate,
  detectBleEnvironment,
  isWebBluetoothSupported,
  type BleHeartRateConnection,
} from '@/lib/watchBle';
import { WATCH_BRANDS } from '@/lib/watchImport';
import {
  computeWatchFingerprint,
  downsampleHrTimeline,
  type IncomingWatchClimb,
} from '@/lib/watchSync';
import { useImmersive } from '@/layout/AppShell';
import { Button, Sheet, haptic, useToast } from '@/ui';
import s from './WatchModePage.module.css';

const BananaStorePickerSheet = lazy(() => import('@/features/gym/BananaStorePickerSheet'));

type DialStep = 'gym' | 'climb';
type PickTab = 'grade' | 'routes' | 'projects';

interface LoggedWatchClimb extends IncomingWatchClimb {
  watchClimbId: string;
  createdAt: number;
}

const GRADES: Grade[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const HOLD_COLORS: Array<{ id: HoldColor; hex: string; label: string }> = [
  { id: 'green', hex: '#22c55e', label: '绿' },
  { id: 'blue', hex: '#3b82f6', label: '蓝' },
  { id: 'orange', hex: '#f97316', label: '橙' },
  { id: 'red', hex: '#ef4444', label: '红' },
  { id: 'yellow', hex: '#eab308', label: '黄' },
  { id: 'purple', hex: '#a855f7', label: '紫' },
  { id: 'pink', hex: '#ec4899', label: '粉' },
  { id: 'black', hex: '#27272a', label: '黑' },
  { id: 'white', hex: '#f8fafc', label: '白' },
];
const BRAND_LIST: WatchSource[] = ['apple', 'garmin', 'coros', 'huawei'];
const RESULT_CN: Record<ClimbResult, string> = {
  flash: '⚡ FLASH',
  send: '✓ 完攀',
  project: '☆ 在磨',
};

function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function WatchModePage() {
  useImmersive(true);
  const navigate = useNavigate();
  const toast = useToast();

  const sessions = useStore((st) => st.sessions);
  const routeSets = useStore((st) => st.routeSets);
  const routes = useStore((st) => st.routes);
  const lastGrade = useStore((st) => st.lastGrade);
  const syncWatchSession = useStore((st) => st.syncWatchSession);

  const [brand, setBrand] = useState<WatchSource>('apple');
  const [step, setStep] = useState<DialStep>('gym');
  const [gym, setGym] = useState<string>(() => sessions[0]?.gym || GYM_DIRECTORY[0]?.name || '香蕉攀岩 后海汇店');
  const [pickerOpen, setPickerOpen] = useState(false);

  // 实时运动数据采集状态
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSec, setRestSec] = useState(0);
  const [liveHr, setLiveHr] = useState(112);
  const [calories, setCalories] = useState(0);
  const [elevationM, setElevationM] = useState(0);
  const [hrTimeline, setHrTimeline] = useState<WatchHrPoint[]>([]);
  const hrSpikeRef = useRef(0);

  // BLE 蓝牙心率直连状态
  const bleRef = useRef<BleHeartRateConnection | null>(null);
  const [bleDevice, setBleDevice] = useState<string | null>(null);
  const [bleConnecting, setBleConnecting] = useState(false);
  const [bleHelperOpen, setBleHelperOpen] = useState(false);
  const [bleError, setBleError] = useState<string | null>(null);
  const bleEnv = useMemo(() => detectBleEnvironment(), []);

  // 表端选线 & 极速打卡状态
  const [pickTab, setPickTab] = useState<PickTab>('grade');
  const [activeGrade, setActiveGrade] = useState<Grade>(() => Math.min(9, Math.max(0, lastGrade || 3)));
  const [activeColor, setActiveColor] = useState<HoldColor | undefined>(undefined);
  const [selectedRoute, setSelectedRoute] = useState<{
    routeId?: string;
    name?: string;
    projectKey?: string;
  } | null>(null);
  const [attempts, setAttempts] = useState(1);
  const [climbs, setClimbs] = useState<LoggedWatchClimb[]>([]);
  const lastClimbAtRef = useRef<number | null>(null);

  const recentGyms = useMemo(() => {
    const rec = groupGymNames(sessions.map((x) => x.gym ?? ''))
      .map((g) => g.display)
      .slice(0, 3);
    const defaults = ['香蕉攀岩 后海汇店', 'GOAT Climbing 徐汇店', '岩时攀岩 望京店'];
    const merged = [...rec];
    for (const d of defaults) {
      if (merged.length >= 4) break;
      if (!merged.some((x) => normalizeGymName(x) === normalizeGymName(d))) merged.push(d);
    }
    return merged;
  }, [sessions]);

  // 所选岩馆的在墙线路（来自换线日历）
  const activeGymRoutes = useMemo(() => {
    const gKey = normalizeGymName(gym);
    const setIds = new Set(
      routeSets
        .filter((rs) => !rs.teardownDate && (!gKey || normalizeGymName(rs.gym) === gKey))
        .map((rs) => rs.id),
    );
    return routes.filter((r) => setIds.has(r.routeSetId)).slice(0, 24);
  }, [routeSets, routes, gym]);

  // 当前在磨的项目线
  const activeProjects = useMemo(
    () => deriveProjects(sessions, routeSets, routes).active.slice(0, 12),
    [sessions, routeSets, routes],
  );

  // 清理 BLE 连接
  useEffect(() => {
    return () => {
      bleRef.current?.disconnect();
      bleRef.current = null;
    };
  }, []);

  // 训练计时与实时心率/热量采集循环
  useEffect(() => {
    if (step !== 'climb') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const nextSec = prev + 1;
        // 非 BLE 连接时运行攀岩生理模型（上墙拉高心率，休息自然回落）
        if (!bleRef.current) {
          setLiveHr((prevHr) => {
            const target = hrSpikeRef.current > 0 ? 156 + Math.min(18, activeGrade * 2) : 114 + Math.sin(nextSec / 11) * 7;
            if (hrSpikeRef.current > 0) hrSpikeRef.current -= 1;
            const delta = (target - prevHr) * 0.16 + (Math.random() - 0.5) * 2.2;
            const nextHr = Math.round(Math.min(186, Math.max(92, prevHr + delta)));
            if (nextSec % 5 === 0) {
              setHrTimeline((tl) => [...tl.slice(-119), { offsetSec: nextSec, bpm: nextHr }]);
            }
            return nextHr;
          });
        }
        // 动态热量累加（约 5.5~8.5 kcal/min，随心率动态估算）
        setCalories((c) => c + (liveHr >= 145 ? 0.135 : 0.085));
        return nextSec;
      });
      setRestSec((r) => r + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, activeGrade, liveHr]);

  const runBleScan = async (acceptAll = false) => {
    haptic('medium');
    setBleError(null);
    if (!isWebBluetoothSupported()) {
      setBleHelperOpen(true);
      return;
    }
    setBleConnecting(true);
    try {
      const conn = await connectBleHeartRate(
        (sample) => {
          setLiveHr(sample.bpm);
          setHrTimeline((tl) => [
            ...tl.slice(-119),
            { offsetSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)), bpm: sample.bpm },
          ]);
        },
        () => {
          bleRef.current = null;
          setBleDevice(null);
        },
        { acceptAll },
      );
      bleRef.current = conn;
      setBleDevice(conn.deviceName);
      setBleHelperOpen(false);
      haptic('success');
      toast(`已直连蓝牙心率：${conn.deviceName}`, { tone: 'paper' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未连接到蓝牙心率设备';
      if (!/cancel|abort/i.test(msg)) {
        setBleError(msg);
        setBleHelperOpen(true);
      }
    } finally {
      setBleConnecting(false);
    }
  };

  const handleBleToggle = () => {
    haptic('light');
    if (bleRef.current) {
      bleRef.current.disconnect();
      bleRef.current = null;
      setBleDevice(null);
      toast('已断开蓝牙心率，切回表端模拟采集', { tone: 'paper' });
      return;
    }
    setBleError(null);
    setBleHelperOpen(true);
  };

  const startWatchWorkout = () => {
    haptic('medium');
    const nowMs = Date.now();
    setStartedAt(nowMs);
    setElapsedSec(0);
    setRestSec(0);
    setCalories(0);
    setElevationM(0);
    setClimbs([]);
    setAttempts(1);
    setHrTimeline([{ offsetSec: 0, bpm: liveHr }]);
    lastClimbAtRef.current = null;
    setStep('climb');
  };

  const recordAttempt = () => {
    haptic('light');
    setAttempts((a) => Math.min(30, a + 1));
    setRestSec(0);
    setElevationM((m) => m + 3.2);
    hrSpikeRef.current = 18;
    if (!bleRef.current) {
      const spikeHr = Math.min(182, Math.max(liveHr + 10, 146 + activeGrade * 2));
      setLiveHr(spikeHr);
      setHrTimeline((tl) => [
        ...tl.slice(-119),
        { offsetSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)), bpm: spikeHr },
      ]);
    }
  };

  const logClimb = (result: ClimbResult) => {
    const nowMs = Date.now();
    const isFlash = result === 'flash' || (result === 'send' && attempts <= 1);
    const finalResult: ClimbResult = isFlash ? 'flash' : result;
    const finalAttempts = finalResult === 'flash' ? 1 : Math.max(1, attempts);
    const gapSec = lastClimbAtRef.current
      ? Math.max(10, Math.round((nowMs - lastClimbAtRef.current) / 1000))
      : undefined;
    const climbHr = bleRef.current
      ? liveHr
      : Math.min(186, Math.max(liveHr + 14, 150 + activeGrade * 3));

    const entry: LoggedWatchClimb = {
      watchClimbId: `w-${startedAt.toString(36)}-${climbs.length + 1}-${nowMs.toString(36)}`,
      grade: activeGrade,
      attempts: finalAttempts,
      result: finalResult,
      holdColor: activeColor,
      routeId: selectedRoute?.routeId,
      name: selectedRoute?.name,
      projectKey: selectedRoute?.projectKey,
      starred: finalResult === 'project' ? true : undefined,
      hrAtClimb: climbHr,
      restSec: gapSec,
      createdAt: nowMs,
    };

    haptic(finalResult === 'flash' ? 'success' : 'medium');
    setClimbs((prev) => [...prev, entry]);
    setAttempts(1);
    setRestSec(0);
    setElevationM((m) => m + (finalResult === 'project' ? 3.5 : 4.6));
    hrSpikeRef.current = 22;
    if (!bleRef.current) {
      setLiveHr(climbHr);
      setHrTimeline((tl) => [
        ...tl.slice(-119),
        { offsetSec: Math.max(1, Math.round((nowMs - startedAt) / 1000)), bpm: climbHr },
      ]);
    }
    lastClimbAtRef.current = nowMs;
  };

  const undoLastClimb = () => {
    haptic('light');
    setClimbs((prev) => prev.slice(0, -1));
  };

  const finishAndSync = () => {
    haptic('success');
    const endedAt = Date.now();
    const durationSec = Math.max(60, Math.round((endedAt - startedAt) / 1000));
    const hrVals = hrTimeline.map((p) => p.bpm);
    const avgHr = hrVals.length > 0 ? Math.round(hrVals.reduce((a, b) => a + b, 0) / hrVals.length) : liveHr;
    const maxHr = hrVals.length > 0 ? Math.max(...hrVals, liveHr) : Math.max(liveHr, 148);
    const finalCals = Math.max(12, Math.round(calories || (durationSec / 60) * 6.2));
    const finalElev = elevationM >= 1 ? Math.round(elevationM) : Math.max(4, climbs.length * 4);

    const res = syncWatchSession(
      {
        date: toDateStr(new Date(startedAt)),
        startedAt,
        endedAt,
        gym: gym.trim() || undefined,
        watch: {
          source: brand,
          avgHr,
          maxHr,
          calories: finalCals,
          elevationGainM: finalElev,
          durationSec,
          activityName: `${WATCH_BRANDS[brand].name} 表端攀岩`,
          syncFingerprint: computeWatchFingerprint({
            source: brand,
            startedAt,
            endedAt,
            durationSec,
            gym,
          }),
          hrTimeline: downsampleHrTimeline(
            hrTimeline.length >= 2 ? hrTimeline : [{ offsetSec: 0, bpm: avgHr }, { offsetSec: durationSec, bpm: liveHr }],
          ),
          syncChannel: bleDevice ? 'ble' : 'watch-mode',
        },
        climbs,
      },
      { strategy: 'auto' },
    );

    bleRef.current?.disconnect();
    bleRef.current = null;
    toast(
      res.status === 'merged'
        ? `已智能合并到同期场次（+${res.addedClimbs} 条线，去重 ${res.skippedClimbs} 条），AI 战报已生成`
        : `手表数据与 ${res.addedClimbs} 条线路已同步，AI 攀岩战报已就绪！`,
      { tone: 'paper' },
    );
    navigate(`/session/${res.sessionId}?ai=1`, { replace: true });
  };

  // 构建迷你心率折线路径
  const sparkPath = useMemo(() => {
    const pts = hrTimeline.slice(-24);
    if (pts.length < 2) return '';
    const min = Math.min(...pts.map((p) => p.bpm), 95);
    const max = Math.max(...pts.map((p) => p.bpm), 165);
    const span = Math.max(12, max - min);
    return pts
      .map((p, idx) => {
        const x = (idx / (pts.length - 1)) * 280;
        const y = 46 - ((p.bpm - min) / span) * 38;
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [hrTimeline]);

  return (
    <div className={s.page}>
      <header className={s.topBar}>
        <button
          type="button"
          className={s.backBtn}
          aria-label="返回"
          onClick={() => {
            haptic('light');
            navigate(-1);
          }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
            <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className={s.topTitleWrap}>
          <h1 className={s.topTitle}>智能攀岩表端模式</h1>
          <span className={s.topSub}>镁粉手盲操 · 自动采集心率与热量</span>
        </div>
        <button
          type="button"
          className={s.bleBtn}
          data-connected={bleDevice ? 'true' : 'false'}
          disabled={bleConnecting}
          onClick={() => void handleBleToggle()}
        >
          <span>{bleConnecting ? '连接中…' : bleDevice ? 'BLE 已连' : '蓝牙心率'}</span>
        </button>
      </header>

      <div className={s.brandBar} role="radiogroup" aria-label="选择手表品牌">
        {BRAND_LIST.map((src) => (
          <button
            key={src}
            type="button"
            className={s.brandPill}
            data-active={brand === src}
            onClick={() => {
              haptic('light');
              setBrand(src);
            }}
          >
            {WATCH_BRANDS[src].shortName}
          </button>
        ))}
      </div>

      {/* 手表表盘主体 */}
      <main className={s.watchFrame} aria-label="智能攀岩手表表盘">
        <span className={s.crown} aria-hidden="true" />
        <span className={s.sideBtn} aria-hidden="true" />

        <div className={s.screen}>
          {step === 'gym' ? (
            <>
              <div className={s.hudRow}>
                <span className={s.clock}>MIGO WATCH</span>
                <span className={s.hrPill}>
                  <span className={s.hrDot} />
                  {liveHr} bpm
                </span>
              </div>

              <h2 className={s.gymStepTitle}>1. 选择今天爬的岩馆</h2>
              <p className={s.gymStepSub}>选定后即可收起手机，全程在表盘选线打卡，结束自动同步整理并生成 AI 战报。</p>

              <div className={s.gymList}>
                {recentGyms.map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={s.gymChoice}
                    data-selected={gym === g}
                    onClick={() => {
                      haptic('light');
                      setGym(g);
                    }}
                  >
                    <span>{g}</span>
                    <span className={s.gymChoiceMeta}>{gym === g ? '已选' : '选择'}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                className={s.secondaryWatchBtn}
                onClick={() => {
                  haptic('light');
                  setPickerOpen(true);
                }}
              >
                全国 74 家岩馆库里选 →
              </button>

              <button type="button" className={s.primaryWatchBtn} onClick={startWatchWorkout}>
                开始手表攀岩 →
              </button>
            </>
          ) : (
            <>
              <div className={s.hudRow}>
                <span className={s.clock}>{fmtClock(elapsedSec)}</span>
                <span className={s.hrPill}>
                  <span className={s.hrDot} />
                  {liveHr} bpm
                </span>
              </div>

              <div className={s.telemetryStrip}>
                <div className={s.teleMini}>
                  <strong>{Math.round(calories)}</strong>
                  <span>消耗 kcal</span>
                </div>
                <div className={s.teleMini}>
                  <strong>{Math.round(elevationM)}m</strong>
                  <span>累计爬升</span>
                </div>
                <div className={s.teleMini}>
                  <strong>{climbs.length}</strong>
                  <span>本场条数</span>
                </div>
              </div>

              <div className={s.restBar} data-ready={restSec >= 90}>
                <span>{restSec >= 90 ? '前臂回血充分 · 适合上墙' : '线间休息计时中'}</span>
                <span>{fmtClock(restSec)}</span>
              </div>

              {/* 选线路 / 选项目 / 选难度 */}
              <div className={s.modeTabs}>
                <button
                  type="button"
                  className={s.modeTab}
                  data-active={pickTab === 'grade'}
                  onClick={() => setPickTab('grade')}
                >
                  V 级快选
                </button>
                <button
                  type="button"
                  className={s.modeTab}
                  data-active={pickTab === 'routes'}
                  onClick={() => setPickTab('routes')}
                >
                  在墙线路 ({activeGymRoutes.length})
                </button>
                <button
                  type="button"
                  className={s.modeTab}
                  data-active={pickTab === 'projects'}
                  onClick={() => setPickTab('projects')}
                >
                  在磨项目 ({activeProjects.length})
                </button>
              </div>

              {pickTab === 'grade' ? (
                <>
                  <div className={s.gradeGrid}>
                    {GRADES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={s.gradeBtn}
                        data-active={activeGrade === g && !selectedRoute}
                        onClick={() => {
                          haptic('light');
                          setActiveGrade(g);
                          setSelectedRoute(null);
                          setAttempts(1);
                        }}
                      >
                        {gradeLabel(g)}
                      </button>
                    ))}
                  </div>
                  <div className={s.colorRow} aria-label="可选支点色标">
                    {HOLD_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={s.colorDotBtn}
                        data-active={activeColor === c.id}
                        aria-label={`${c.label}色支点`}
                        onClick={() => {
                          haptic('light');
                          setActiveColor((prev) => (prev === c.id ? undefined : c.id));
                        }}
                      >
                        <span className={s.colorSwatch} style={{ background: c.hex }} />
                      </button>
                    ))}
                  </div>
                </>
              ) : pickTab === 'routes' ? (
                <div className={s.routeScroll}>
                  {activeGymRoutes.length === 0 ? (
                    <p className={s.emptyRouteTip}>
                      {gym} 暂未录入换线日历，可直接用「V 级快选」打卡，或在换线日历添加在墙线路。
                    </p>
                  ) : (
                    activeGymRoutes.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={s.routeBtn}
                        data-active={selectedRoute?.routeId === r.id}
                        onClick={() => {
                          haptic('light');
                          setActiveGrade(r.grade);
                          setActiveColor(r.holdColor);
                          setSelectedRoute({ routeId: r.id, name: r.label });
                          setAttempts(1);
                        }}
                      >
                        <span>{r.label}</span>
                        <span>{gradeLabel(r.grade)}</span>
                      </button>
                    ))
                  )}
                </div>
              ) : (
                <div className={s.routeScroll}>
                  {activeProjects.length === 0 ? (
                    <p className={s.emptyRouteTip}>当前没有标星的在磨项目线，打卡时点「☆ 标为在磨」即可加入。</p>
                  ) : (
                    activeProjects.map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        className={s.routeBtn}
                        data-active={selectedRoute?.projectKey === p.key}
                        onClick={() => {
                          haptic('light');
                          setActiveGrade(p.grade);
                          setActiveColor(p.holdColor);
                          setSelectedRoute({
                            routeId: p.routeId,
                            name: p.title,
                            projectKey: p.key,
                          });
                          setAttempts(1);
                        }}
                      >
                        <span>{p.title}</span>
                        <span>{gradeLabel(p.grade)} · 已磨 {p.totalAttempts} 次</span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* 当前待打卡线路摘要 */}
              <div className={s.activeTarget}>
                <div className={s.targetLeft}>
                  <span className={s.targetGrade}>{gradeLabel(activeGrade)}</span>
                  <span className={s.targetName}>
                    {selectedRoute?.name || `${gym.split(' ').pop() || '抱石'}线路`}
                  </span>
                </div>
                <span className={s.attemptBadge}>第 {attempts} 次尝试</span>
              </div>

              {/* 镁粉手四宫格大按键 */}
              <div className={s.actionGrid}>
                <button type="button" className={s.actAttempt} onClick={recordAttempt}>
                  <span>+1 尝试</span>
                  <span className={s.actSub}>掉线记次 · 开始休息</span>
                </button>
                <button type="button" className={s.actFlash} onClick={() => logClimb('flash')}>
                  <span>⚡ FLASH</span>
                  <span className={s.actSub}>一击完攀</span>
                </button>
                <button type="button" className={s.actSend} onClick={() => logClimb('send')}>
                  <span>✓ 完攀 SEND</span>
                  <span className={s.actSub}>{attempts <= 1 ? '1次自动升格FLASH' : `${attempts}次完攀`}</span>
                </button>
                <button type="button" className={s.actProject} onClick={() => logClimb('project')}>
                  <span>☆ 标为在磨</span>
                  <span className={s.actSub}>留待下场攻坚</span>
                </button>
              </div>

              {climbs.length > 0 ? (
                <div className={s.recentFeed}>
                  {climbs.slice(-2).map((c, idx) => (
                    <div key={c.watchClimbId} className={s.feedRow}>
                      <span>
                        #{climbs.length - (climbs.slice(-2).length - 1 - idx)} {gradeLabel(c.grade)} · {RESULT_CN[c.result]} · {c.attempts}次
                        {c.hrAtClimb ? ` · ♥${c.hrAtClimb}` : ''}
                      </span>
                      {idx === climbs.slice(-2).length - 1 ? (
                        <button type="button" className={s.undoMini} onClick={undoLastClimb}>
                          撤回
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              <button type="button" className={s.finishBtn} onClick={finishAndSync}>
                结束训练并同步 AI 战报 ({climbs.length} 条)
              </button>
            </>
          )}
        </div>
      </main>

      {/* 实时心率曲线与多品牌采集说明 */}
      <section className={s.liveCard} aria-label="实时心率采集曲线">
        <div className={s.liveCardHead}>
          <span>{bleDevice ? `BLE 直连中 · ${bleDevice}` : '实时心率波形（模拟/蓝牙自动切换）'}</span>
          <span>{WATCH_BRANDS[brand].name}</span>
        </div>
        {sparkPath ? (
          <svg viewBox="0 0 280 54" className={s.sparkSvg} role="img" aria-label="实时心率波形图">
            <path d={sparkPath} fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <p className={s.tipText}>开始手表攀岩后，每 5 秒自动采集心率波形并关联每条线路的完攀瞬间。</p>
        )}
        <p className={s.tipText}>
          同步时自动启用 3 级幂等指纹去重（绝不重复建场或重复记线），并自动按拍摄时间关联本场视频与生成完整 AI 成长战报。
        </p>
      </section>

      {pickerOpen ? (
        <Suspense fallback={null}>
          <BananaStorePickerSheet
            open={pickerOpen}
            selected={gym}
            onClose={() => setPickerOpen(false)}
            onSelect={(store) => {
              setGym(store.name);
              setPickerOpen(false);
            }}
          />
        </Suspense>
      ) : null}

      <Sheet
        open={bleHelperOpen}
        onClose={() => setBleHelperOpen(false)}
        surface="paper"
        title="手表 / 手环连接助手"
        subtitle="自动检测当前手机环境，为你匹配最稳妥的联动方式"
      >
        <div className={s.helperBody}>
          <div className={s.helperEnvCard}>
            <span className={s.helperEnvBadge} data-ok={bleEnv.kind === 'supported' ? 'true' : 'false'}>
              {bleEnv.label}
            </span>
            <p className={s.helperEnvText}>{bleEnv.detail}</p>
            {bleError && <p className={s.helperErr}>{bleError}</p>}
          </div>

          {bleEnv.kind === 'supported' && (
            <div className={s.helperSection}>
              <strong className={s.helperSecTitle}>方式 1 · 蓝牙实时心率直连（BLE）</strong>
              <p className={s.helperSecSub}>
                小米手环 8/9、华为手表、佳明、高驰需先在设备端打开「心率广播」；若标准扫描搜不到设备，请改点下方「兼容全设备扫描」。
              </p>
              <div className={s.helperBtnRow}>
                <Button
                  variant="primary"
                  size="md"
                  full
                  disabled={bleConnecting}
                  onClick={() => void runBleScan(false)}
                >
                  {bleConnecting ? '正在扫描…' : '标准心率扫描'}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  full
                  disabled={bleConnecting}
                  onClick={() => void runBleScan(true)}
                >
                  兼容全设备扫描
                </Button>
              </div>
            </div>
          )}

          <div className={s.helperSection}>
            <strong className={s.helperSecTitle}>全品牌通用联动（iPhone / Android 均可用）</strong>
            <p className={s.helperSecSub}>
              受浏览器蓝牙权限限制时，可通过以下两种方式真实同步手表/手环运动数据与震动提醒：
            </p>
            <div className={s.helperLinkList}>
              <button
                type="button"
                className={s.helperLinkBtn}
                onClick={() => {
                  haptic('medium');
                  setBleHelperOpen(false);
                  navigate('/sports?strava=1');
                }}
              >
                <div>
                  <strong>Strava 云端全自动同步（推荐 · 免插线）</strong>
                  <span>Apple Watch / 佳明 / 高驰 / 华为 / 小米手环自动经云端同步全部 6 项运动</span>
                </div>
                <span>›</span>
              </button>
              <button
                type="button"
                className={s.helperLinkBtn}
                onClick={() => {
                  haptic('light');
                  setBleHelperOpen(false);
                  navigate('/sports?watch=1');
                }}
              >
                <div>
                  <strong>导入手表/手环运动文件</strong>
                  <span>支持 Apple Watch / 华为 / 小米 / 佳明 / 高驰 .GPX · .TCX · .CSV 自动识别 6 项运动</span>
                </div>
                <span>›</span>
              </button>
              <button
                type="button"
                className={s.helperLinkBtn}
                onClick={() => {
                  haptic('light');
                  setBleHelperOpen(false);
                  navigate('/schedule');
                }}
              >
                <div>
                  <strong>同步运动日程到手表提醒 (.ics)</strong>
                  <span>导入系统日历后，手表/手环息屏也能准点震动提醒</span>
                </div>
                <span>›</span>
              </button>
            </div>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
