import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ClimbResult, Grade, WatchSource } from '@/types';
import { useStore } from '@/store';
import { copyText } from '@/lib/backup';
import { formatDuration } from '@/lib/date';
import { gradeLabel } from '@/lib/grades';
import {
  WATCH_BRANDS,
  buildWatchShortcutUrl,
  createWatchSample,
  parseWatchFile,
  parseWatchShortcutParams,
  type ParsedWatchWorkout,
} from '@/lib/watchImport';
import {
  WATCH_COMPATIBILITY_MATRIX,
  findWatchSyncConflict,
  type IncomingWatchClimb,
} from '@/lib/watchSync';
import { Button, SegmentedControl, Sheet, haptic, useToast } from '@/ui';
import s from './WatchSyncSheet.module.css';

const BananaStorePickerSheet = lazy(() => import('@/features/gym/BananaStorePickerSheet'));

export interface WatchSyncSheetProps {
  open: boolean;
  onClose: () => void;
  /** 从 iPhone/Apple Watch 快捷指令深链自动带入的手表记录 */
  initialWorkout?: ParsedWatchWorkout | null;
  /** 或直接传入 URL search（懒加载内部解析，零主包增量） */
  shortcutSearch?: string | null;
  /** 保存成功后回调新场次 id */
  onSaved?: (sessionId: string) => void;
}

type Mode = 'watch' | 'import' | 'shortcut';

interface QuickEntry {
  key: string;
  grade: Grade;
  result: ClimbResult;
  count: number;
}

const MODE_OPTIONS = [
  { value: 'watch', label: '表端模式' },
  { value: 'import', label: '去重导入' },
  { value: 'shortcut', label: '快捷指令' },
];

const QUICK_GRADES: Grade[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const RESULT_LABEL: Record<ClimbResult, string> = {
  send: '完攀',
  flash: 'FLASH',
  project: '在磨',
};

const SOURCE_LIST: WatchSource[] = ['apple', 'garmin', 'huawei', 'coros'];

/** 运动手表联动工作台：多品牌文件解析（TCX/GPX/CSV/JSON）+ 15 秒散场速记 + iOS/Watch 快捷指令自动化 */
export default function WatchSyncSheet({
  open,
  onClose,
  initialWorkout,
  shortcutSearch,
  onSaved,
}: WatchSyncSheetProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const sessions = useStore((st) => st.sessions);
  const syncWatchSession = useStore((st) => st.syncWatchSession);
  const lastGrade = useStore((st) => st.lastGrade);
  const fileRef = useRef<HTMLInputElement>(null);

  const resolvedInitial = useMemo(() => {
    if (initialWorkout) return initialWorkout;
    if (shortcutSearch) return parseWatchShortcutParams(new URLSearchParams(shortcutSearch));
    return null;
  }, [initialWorkout, shortcutSearch]);

  const [mode, setMode] = useState<Mode>(() => (resolvedInitial ? 'import' : 'watch'));
  const [workout, setWorkout] = useState<ParsedWatchWorkout | null>(resolvedInitial);
  const [gym, setGym] = useState(resolvedInitial?.gym ?? '');
  const [error, setError] = useState<string | null>(null);
  const [activeGrade, setActiveGrade] = useState<Grade>(() => Math.min(9, Math.max(0, lastGrade || 3)));
  const [entries, setEntries] = useState<QuickEntry[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [forceNew, setForceNew] = useState(false);

  // 快捷指令配置态
  const [scSource, setScSource] = useState<WatchSource>('apple');
  const [scGym, setScGym] = useState('');
  const [scDuration, setScDuration] = useState(90);

  useEffect(() => {
    if (resolvedInitial) {
      setWorkout(resolvedInitial);
      setGym(resolvedInitial.gym ?? '');
      setMode('import');
      setError(null);
      setForceNew(false);
    }
  }, [resolvedInitial]);

  const conflict = useMemo(() => {
    if (!workout) return null;
    return findWatchSyncConflict(sessions, {
      date: workout.date,
      startedAt: workout.startedAt,
      endedAt: workout.endedAt,
      gym: gym.trim() || workout.gym,
      watch: workout.watch,
    });
  }, [sessions, workout, gym]);

  const totalQuickClimbs = useMemo(
    () => entries.reduce((sum, e) => sum + e.count, 0),
    [entries],
  );

  const shortcutUrl = useMemo(
    () => buildWatchShortcutUrl({ source: scSource, gym: scGym, durationMin: scDuration }),
    [scSource, scGym, scDuration],
  );

  const addQuick = (result: ClimbResult) => {
    haptic('light');
    const key = `${activeGrade}-${result}`;
    setEntries((prev) => {
      const hit = prev.find((x) => x.key === key);
      if (hit) {
        return prev.map((x) => (x.key === key ? { ...x, count: Math.min(30, x.count + 1) } : x));
      }
      return [...prev, { key, grade: activeGrade, result, count: 1 }].sort(
        (a, b) => a.grade - b.grade || a.result.localeCompare(b.result),
      );
    });
  };

  const decQuick = (key: string) => {
    haptic('light');
    setEntries((prev) =>
      prev
        .map((x) => (x.key === key ? { ...x, count: x.count - 1 } : x))
        .filter((x) => x.count > 0),
    );
  };

  const onFilePick = async (file: File | null) => {
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseWatchFile(file.name, text);
      if (!parsed) {
        setError('未识别到有效运动记录，请确认是手表导出的 .tcx / .gpx / .csv / .json 文件。');
        return;
      }
      haptic('success');
      setWorkout(parsed);
      if (parsed.gym) setGym(parsed.gym);
      toast(`已解析 ${WATCH_BRANDS[parsed.watch.source].name} 运动数据`, { tone: 'paper' });
    } catch {
      setError('读取文件失败，请重新选择。');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const loadSample = (src: 'apple' | 'garmin' | 'huawei') => {
    haptic('light');
    const sample = createWatchSample(src, gym || undefined);
    setWorkout(sample);
    if (sample.gym && !gym) setGym(sample.gym);
    setError(null);
  };

  const saveWorkout = () => {
    if (!workout) return;
    haptic('success');
    const climbs: IncomingWatchClimb[] = [];
    const spanMs = Math.max(60_000, workout.endedAt - workout.startedAt);
    const totalCount = entries.reduce((acc, e) => acc + e.count, 0);
    let idx = 0;
    for (const item of entries) {
      for (let i = 0; i < item.count; i++) {
        idx += 1;
        climbs.push({
          grade: item.grade,
          result: item.result,
          attempts: item.result === 'flash' ? 1 : 2,
          createdAt: workout.startedAt + Math.round((spanMs * idx) / (totalCount + 1)),
        });
      }
    }
    const res = syncWatchSession(
      {
        date: workout.date,
        startedAt: workout.startedAt,
        endedAt: workout.endedAt,
        gym: gym.trim() || workout.gym,
        note: workout.note,
        watch: workout.watch,
        climbs,
      },
      { strategy: forceNew ? 'new' : 'auto' },
    );

    const linkNote = res.linkedVideos > 0 ? `，自动关联 ${res.linkedVideos} 段视频` : '';
    if (res.status === 'duplicate') {
      toast(`已防重拦截：该手表记录已存在（未重复建场${linkNote}）`, { tone: 'paper' });
    } else if (res.status === 'merged') {
      toast(
        `已智能合并至同期场次（新增 ${res.addedClimbs} 条，去重 ${res.skippedClimbs} 条${linkNote}）`,
        { tone: 'paper' },
      );
    } else {
      toast(
        res.addedClimbs > 0
          ? `已同步手表数据 + ${res.addedClimbs} 条线路，AI 战报已就绪！`
          : '已保存手表出勤与体能数据，AI 战报已就绪',
        { tone: 'paper' },
      );
    }
    setWorkout(null);
    setEntries([]);
    setForceNew(false);
    onClose();
    onSaved?.(res.sessionId);
  };

  const copyShortcut = async () => {
    haptic('light');
    const ok = await copyText(shortcutUrl);
    toast(ok ? '专属快捷指令链接已复制，贴到 iPhone 快捷指令即可' : '复制受限，请长按链接手动复制', {
      tone: 'paper',
    });
  };

  const brandMeta = workout ? WATCH_BRANDS[workout.watch.source] : null;
  const durMs = workout ? Math.max(60_000, workout.endedAt - workout.startedAt) : 0;

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        surface="paper"
        title="运动手表联动"
        subtitle="爬墙时不用拿手机 · 散场一键同步心率、时长与消耗"
        footer={
          mode === 'import' && workout ? (
            <div className={s.footRow}>
              <Button
                variant="secondary"
                onClick={() => {
                  setWorkout(null);
                  setEntries([]);
                }}
              >
                重选文件
              </Button>
              <Button variant="primary" className={s.footMain} onClick={saveWorkout}>
                {conflict && !forceNew
                  ? conflict.kind === 'duplicate'
                    ? '去重校验并打开原场次'
                    : `智能合并（+${totalQuickClimbs} 条线）`
                  : totalQuickClimbs > 0
                    ? `保存战绩并生成 AI 报告（+${totalQuickClimbs}）`
                    : '保存手表记录并生成 AI 报告'}
              </Button>
            </div>
          ) : null
        }
      >
        <div className={s.body}>
          <SegmentedControl
            label="手表联动方式"
            options={MODE_OPTIONS}
            value={mode}
            onChange={(v) => setMode(v as Mode)}
          />

          {mode === 'watch' ? (
            <div className={s.watchHub}>
              <div className={s.watchHero}>
                <div className={s.watchHeroTop}>
                  <span className={s.watchLiveTag}>WATCH COMPANION · 全闭环</span>
                  <strong className={s.watchHeroTitle}>手表选馆选线 · 全程不碰手机</strong>
                  <p className={s.watchHeroDesc}>
                    直接在表盘选岩馆、在墙线路/项目线与 V 级，单手点「+1 尝试 / 完攀 / FLASH」，自动采集时长、心率、热量与休息倒计时，结束一键去重同步 + 生成 AI 攀岩战报。
                  </p>
                </div>
                <Button
                  variant="primary"
                  full
                  onClick={() => {
                    haptic('medium');
                    onClose();
                    navigate('/watch');
                  }}
                >
                  启动智能手表表端模式 →
                </Button>
              </div>

              <div className={s.compatSection}>
                <span className={s.sectionLbl}>多品牌手表真实能力与推荐联动方案</span>
                <div className={s.compatList}>
                  {WATCH_COMPATIBILITY_MATRIX.map((item) => (
                    <article key={item.source} className={s.compatCard}>
                      <div className={s.compatHead}>
                        <strong className={s.compatBrand}>{item.brand}</strong>
                        <span className={s.compatTier}>{item.tier} · {item.tierLabel}</span>
                      </div>
                      <p className={s.compatFlow}>推荐：{item.recommendedFlow}</p>
                      <p className={s.compatLimit}>平台限制：{item.limitation}</p>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          ) : mode === 'import' ? (
            !workout ? (
              <div className={s.emptyFlow}>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".tcx,.gpx,.csv,.json,.xml,text/csv,application/json,text/xml"
                  className={s.hiddenInput}
                  onChange={(e) => void onFilePick(e.target.files?.[0] ?? null)}
                />

                <button
                  type="button"
                  className={s.dropZone}
                  onClick={() => {
                    haptic('light');
                    fileRef.current?.click();
                  }}
                >
                  <span className={s.watchBadge} aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="26" height="26" fill="none">
                      <rect x="6" y="5" width="12" height="14" rx="3.5" stroke="currentColor" strokeWidth="2" />
                      <path d="M9 5V2.8h6V5M9 19v2.2h6V19M9.5 12h1.6l1.1-2.5 1.4 4.5 1-2h1.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <strong className={s.dropTitle}>选择手表导出的攀岩记录</strong>
                  <span className={s.dropSub}>
                    支持 Apple Watch (HealthFit) · 佳明 Garmin · 高驰 COROS · 华为手表
                  </span>
                  <span className={s.formatPills}>.TCX · .GPX · .CSV · .JSON（纯本地解析）</span>
                </button>

                {error ? <p className={s.error} role="alert">{error}</p> : null}

                <div className={s.sampleBlock}>
                  <span className={s.sectionLbl}>还没导出文件？先用真实格式样本体验：</span>
                  <div className={s.sampleRow}>
                    <button type="button" className={s.sampleBtn} onClick={() => loadSample('apple')}>
                      Apple Watch 样本
                    </button>
                    <button type="button" className={s.sampleBtn} onClick={() => loadSample('garmin')}>
                      佳明 Garmin 样本
                    </button>
                    <button type="button" className={s.sampleBtn} onClick={() => loadSample('huawei')}>
                      华为手表样本
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className={s.parsedFlow}>
                {/* 手表体能数据摘要卡 */}
                <div className={s.telemetryCard}>
                  <div className={s.teleHead}>
                    <span
                      className={s.brandChip}
                      style={{ color: brandMeta?.color, background: brandMeta?.bg }}
                    >
                      {brandMeta?.name}
                    </span>
                    <span className={s.teleDate}>
                      {workout.date} · {formatDuration(durMs)}
                    </span>
                  </div>

                  <div className={s.teleGrid}>
                    <div className={s.teleTile}>
                      <strong>{workout.watch.avgHr ?? '—'}</strong>
                      <span>平均心率 bpm</span>
                    </div>
                    <div className={s.teleTile}>
                      <strong>{workout.watch.maxHr ?? '—'}</strong>
                      <span>峰值心率 bpm</span>
                    </div>
                    <div className={s.teleTile}>
                      <strong>{workout.watch.calories ?? '—'}</strong>
                      <span>消耗 kcal</span>
                    </div>
                    <div className={s.teleTile}>
                      <strong>{workout.watch.elevationGainM ? `${workout.watch.elevationGainM}m` : '—'}</strong>
                      <span>累计爬升</span>
                    </div>
                  </div>

                  {workout.estimatedClimbs ? (
                    <p className={s.teleHint}>
                      气压/海拔曲线估算出本场约上墙 {workout.estimatedClimbs} 趟，可在下方 15 秒快速标出难度
                    </p>
                  ) : null}
                </div>

                {/* 幂等防重 / 同期场次智能合并提示 */}
                {conflict ? (
                  <div className={s.conflictBox} data-kind={conflict.kind}>
                    <div className={s.conflictText}>
                      <strong>{conflict.kind === 'duplicate' ? '已启用幂等防重保护' : '检测到同期场次，建议智能合并'}</strong>
                      <span>{conflict.reason}</span>
                    </div>
                    {conflict.kind === 'overlap' ? (
                      <button
                        type="button"
                        className={s.conflictToggle}
                        onClick={() => {
                          haptic('light');
                          setForceNew((v) => !v);
                        }}
                      >
                        {forceNew ? '切回智能合并' : '仍新建独立场次'}
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {/* 岩馆确认 */}
                <div className={s.gymField}>
                  <label className={s.fieldLbl} htmlFor="watch-gym-input">
                    这次在哪家岩馆
                  </label>
                  <div className={s.gymInputRow}>
                    <input
                      id="watch-gym-input"
                      className={s.input}
                      value={gym}
                      maxLength={32}
                      placeholder="输入岩馆名，或点右侧速选"
                      onChange={(e) => setGym(e.target.value)}
                    />
                    <button
                      type="button"
                      className={s.pickGymBtn}
                      onClick={() => {
                        haptic('light');
                        setPickerOpen(true);
                      }}
                    >
                      选馆 ›
                    </button>
                  </div>
                </div>

                {/* 散场 15 秒 V 级批量计数器 */}
                <div className={s.quickBox}>
                  <div className={s.quickHead}>
                    <span className={s.fieldLbl}>散场 15 秒速记（可选）</span>
                    <span className={s.quickCount}>已点 {totalQuickClimbs} 条</span>
                  </div>

                  <div className={s.gradeRow} role="radiogroup" aria-label="选择要记的 V 级">
                    {QUICK_GRADES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        role="radio"
                        aria-checked={activeGrade === g}
                        className={`${s.gradeBtn} ${activeGrade === g ? s.gradeBtnOn : ''}`}
                        onClick={() => {
                          haptic('light');
                          setActiveGrade(g);
                        }}
                      >
                        {gradeLabel(g)}
                      </button>
                    ))}
                  </div>

                  <div className={s.actionRow}>
                    <button type="button" className={`${s.addBtn} ${s.addSend}`} onClick={() => addQuick('send')}>
                      + {gradeLabel(activeGrade)} 完攀
                    </button>
                    <button type="button" className={`${s.addBtn} ${s.addFlash}`} onClick={() => addQuick('flash')}>
                      + FLASH
                    </button>
                    <button type="button" className={`${s.addBtn} ${s.addProj}`} onClick={() => addQuick('project')}>
                      + 在磨
                    </button>
                  </div>

                  {entries.length > 0 ? (
                    <div className={s.pickedList} aria-label="已选线路，点一下减一条">
                      {entries.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          className={s.pickedChip}
                          onClick={() => decQuick(item.key)}
                          title="点一下减少一条"
                        >
                          <span>
                            {gradeLabel(item.grade)} {RESULT_LABEL[item.result]} ×{item.count}
                          </span>
                          <span className={s.pickedDel} aria-hidden="true">−</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className={s.quickTip}>点上方按钮快速累加今天爬的条数；也可直接点底栏先存手表记录。</p>
                  )}
                </div>
              </div>
            )
          ) : (
            /* Tab 2：iPhone / Apple Watch 快捷指令自动联动 */
            <div className={s.shortcutFlow}>
              <div className={s.scIntro}>
                <strong>手表结束「攀岩」训练时，自动拉起散场速记</strong>
                <p>借助 iPhone 自带「快捷指令」自动化，无需装原生 App，手表一停训手机立刻弹窗记录。</p>
              </div>

              <div className={s.scField}>
                <span className={s.fieldLbl}>你的手表</span>
                <div className={s.scBrandRow}>
                  {SOURCE_LIST.map((src) => (
                    <button
                      key={src}
                      type="button"
                      className={`${s.scPill} ${scSource === src ? s.scPillOn : ''}`}
                      onClick={() => {
                        haptic('light');
                        setScSource(src);
                      }}
                    >
                      {WATCH_BRANDS[src].shortName}
                    </button>
                  ))}
                </div>
              </div>

              <div className={s.gymField}>
                <label className={s.fieldLbl} htmlFor="sc-gym-input">
                  常去岩馆（自动预填）
                </label>
                <div className={s.gymInputRow}>
                  <input
                    id="sc-gym-input"
                    className={s.input}
                    value={scGym}
                    maxLength={32}
                    placeholder="如 香蕉攀岩 后海汇店 / GOAT"
                    onChange={(e) => setScGym(e.target.value)}
                  />
                  <button
                    type="button"
                    className={s.pickGymBtn}
                    onClick={() => {
                      haptic('light');
                      setPickerOpen(true);
                    }}
                  >
                    选馆 ›
                  </button>
                </div>
              </div>

              <div className={s.scField}>
                <span className={s.fieldLbl}>默认时长（快捷指令未传动态时长时兜底）</span>
                <div className={s.scBrandRow}>
                  {[60, 75, 90, 120].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`${s.scPill} ${scDuration === m ? s.scPillOn : ''}`}
                      onClick={() => {
                        haptic('light');
                        setScDuration(m);
                      }}
                    >
                      {m} 分钟
                    </button>
                  ))}
                </div>
              </div>

              <div className={s.urlCard}>
                <span className={s.urlLbl}>你的专属手表联动链接</span>
                <code className={s.urlCode}>{shortcutUrl}</code>
                <div className={s.urlActions}>
                  <Button variant="primary" size="sm" className={s.urlBtn} onClick={() => void copyShortcut()}>
                    复制链接
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className={s.urlBtn}
                    onClick={() => {
                      haptic('light');
                      loadSample(scSource === 'garmin' ? 'garmin' : scSource === 'huawei' ? 'huawei' : 'apple');
                      if (scGym.trim()) setGym(scGym.trim());
                      setMode('import');
                    }}
                  >
                    模拟触发效果
                  </Button>
                </div>
              </div>

              <ol className={s.steps}>
                <li>打开 iPhone <b>「快捷指令」</b> → 底部 <b>「自动化」</b> → 点右上角 <b>「+」</b></li>
                <li>触发条件选 <b>「体能训练」→ 结束「攀岩」时</b>（或选 <b>「离开」</b>常去岩馆）</li>
                <li>添加操作 <b>「打开 URL」</b> 并粘贴上面的链接；以后手表一停训，手机直接弹出 15 秒速记！</li>
              </ol>
            </div>
          )}
        </div>
      </Sheet>

      {pickerOpen ? (
        <Suspense fallback={null}>
          <BananaStorePickerSheet
            open={pickerOpen}
            selected={mode === 'import' ? gym : scGym}
            onClose={() => setPickerOpen(false)}
            onSelect={(store) => {
              if (mode === 'import') setGym(store.name);
              else setScGym(store.name);
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}
