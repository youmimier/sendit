import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { Climb, ClimbResult, VideoClip } from '@/types';
import { STORAGE_ERROR_EVENT, useStore, type NewClimb } from '@/store';
import { formatDuration, toDateStr, weekdayCn } from '@/lib/date';
import { groupGymNames } from '@/lib/gym';
import { deriveProjects } from '@/lib/projects';
import { computeNextGoal } from '@/lib/nextGoal';
import { useImmersive } from '@/layout/AppShell';
import { BabyBanana, BananaClimbLogo, ClimberBanana } from '@/ui/BananaMascots';
import { SportMascot } from '@/ui/SportMascots';
import { LITE_SPORTS } from '@/sports/summaryLite';
import Button from '@/ui/Button';
import Card from '@/ui/Card';
import EmptyState from '@/ui/EmptyState';
import GradeBadge from '@/ui/GradeBadge';
import SectionHeader from '@/ui/SectionHeader';
import Sheet from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import { haptic } from '@/ui/haptic';
import {
  APPLE_SHEET_CLASS,
  ArrowLeftIcon,
  ClimbComposer,
  ClimbEditor,
  ClimbRow,
  Feedback,
  PencilIcon,
  RESULT_LABEL,
  StatGrid,
  UndoToast,
  VideoIcon,
  badgesUnlockedBySession,
  newlyUnlockedBadges,
  sessionStats,
  useDemoPreview,
  type FeedbackState,
} from '@/features/log';
import type { BadgeState } from '@/lib/achievements';
import s from './LogPage.module.css';

const BananaStorePickerSheet = lazy(() => import('@/features/gym/BananaStorePickerSheet'));
const WatchSyncSheet = lazy(() => import('@/features/watch/WatchSyncSheet'));
const BadgeUnlock = lazy(() => import('@/features/badges/BadgeUnlock'));
const AddVideoSheet = lazy(() => import('@/features/video/AddVideoSheet'));
const VideoViewer = lazy(() => import('@/features/video/VideoViewer'));
const EndSummary = lazy(() => import('@/features/log/EndSummary'));

interface UndoState {
  sessionId: string;
  climbId: string;
  label: string;
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

function vibrate(kind: ClimbResult) {
  try {
    const nav = navigator as Navigator & { vibrate?: (pattern: number | number[]) => boolean };
    if (typeof nav.vibrate !== 'function') return;
    if (nav.userActivation && !nav.userActivation.isActive) return;
    nav.vibrate(kind === 'flash' ? [10, 40, 10] : kind === 'send' ? [14] : [8]);
  } catch {
    /* 部分浏览器不支持震动，忽略 */
  }
}

export default function LogPage() {
  useDemoPreview();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const paramId = params.get('session');
  const watchParam = params.get('watch');

  const sessions = useStore((st) => st.sessions);
  const routeSets = useStore((st) => st.routeSets);
  const routes = useStore((st) => st.routes);
  const videos = useStore((st) => st.videos);
  const activeSessionId = useStore((st) => st.activeSessionId);
  const lastGrade = useStore((st) => st.lastGrade);
  const startSession = useStore((st) => st.startSession);
  const endSession = useStore((st) => st.endSession);
  const addClimb = useStore((st) => st.addClimb);
  const updateClimb = useStore((st) => st.updateClimb);
  const toggleClimbStar = useStore((st) => st.toggleClimbStar);
  const removeClimb = useStore((st) => st.removeClimb);
  const removeSession = useStore((st) => st.removeSession);
  const updateSession = useStore((st) => st.updateSession);
  const createPastSession = useStore((st) => st.createPastSession);

  const [editing, setEditing] = useState<Climb | null>(null);
  const [fx, setFx] = useState<FeedbackState | null>(null);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  const [badgeBatches, setBadgeBatches] = useState<BadgeState[][]>([]);
  const [endOpen, setEndOpen] = useState(false);
  const [videoFor, setVideoFor] = useState<{ sessionId: string; climbId?: string } | null>(null);
  const [viewingVideoId, setViewingVideoId] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [gymDraft, setGymDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [panelH, setPanelH] = useState(210);

  const [date, setDate] = useState(() => toDateStr());
  const [gym, setGym] = useState(
    () => useStore.getState().sessions.find((x) => x.gym?.trim())?.gym?.trim() ?? '',
  );
  const [pastMode, setPastMode] = useState(false);
  const [storePickerOpen, setStorePickerOpen] = useState(false);
  const [infoStorePickerOpen, setInfoStorePickerOpen] = useState(false);
  const [watchOpen, setWatchOpen] = useState(() => Boolean(watchParam));
  const [watchSearch, setWatchSearch] = useState<string | null>(() => (watchParam ? params.toString() : null));

  useEffect(() => {
    if (watchParam) {
      setWatchSearch(params.toString());
      setWatchOpen(true);
    }
  }, [watchParam, params]);
  const recentGyms = useMemo(
    () => groupGymNames(sessions.map((x) => x.gym ?? '')).map((g) => g.display).slice(0, 5),
    [sessions],
  );
  const nextGoal = useMemo(() => {
    const { active } = deriveProjects(sessions, routeSets, routes);
    return computeNextGoal(sessions, active, gym);
  }, [sessions, routeSets, routes, gym]);

  const panelRef = useRef<HTMLDivElement>(null);
  const fxNonce = useRef(0);
  const badgeTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const id of badgeTimersRef.current) window.clearTimeout(id);
      badgeTimersRef.current = [];
    };
  }, []);

  const target = useMemo(() => {
    if (paramId) return sessions.find((x) => x.id === paramId) ?? null;
    const byActive = sessions.find((x) => x.id === activeSessionId);
    return byActive ?? sessions.find((x) => !x.endedAt) ?? null;
  }, [sessions, paramId, activeSessionId]);

  // 专注模式：有进行中或补录场次时自动隐藏底部导航，让毛玻璃录入面板贴底
  useImmersive(Boolean(target));

  const notFound = Boolean(paramId) && !target;
  const isPast = Boolean(target?.endedAt);
  const now = useNow(Boolean(target && !isPast));
  const stats = useMemo(() => sessionStats(target), [target]);
  const badges = useMemo(
    () => (endOpen && target ? badgesUnlockedBySession(sessions, target.id) : []),
    [endOpen, sessions, target],
  );

  const sessionVideos = useMemo(
    () => (target ? videos.filter((v) => v.sessionId === target.id) : []),
    [videos, target],
  );
  const videosByClimb = useMemo(() => {
    const map = new Map<string, VideoClip[]>();
    for (const v of sessionVideos) {
      if (!v.climbId) continue;
      const list = map.get(v.climbId);
      if (list) list.push(v);
      else map.set(v.climbId, [v]);
    }
    return map;
  }, [sessionVideos]);

  // 面板高度变化时给列表留出空间（含撤销条净空，不挡最后一条线路）
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const update = () => setPanelH(el.getBoundingClientRect().height);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [target?.id, isPast]);

  useEffect(() => {
    const onError = (e: Event) => {
      const detail = (e as CustomEvent<{ where?: string }>).detail;
      if (detail?.where !== 'local') return;
      setStorageFailed(true);
      setUndo(null);
    };
    window.addEventListener(STORAGE_ERROR_EVENT, onError);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onError);
  }, []);

  // 撤销条 5 秒后自动消失
  useEffect(() => {
    if (!undo) return;
    const t = window.setTimeout(() => setUndo(null), 5000);
    return () => window.clearTimeout(t);
  }, [undo]);

  const commit = useCallback(
    (payload: NewClimb): Climb | null => {
      if (!target) return null;
      setStorageFailed(false);
      const before = useStore.getState().sessions;
      const created = addClimb(target.id, payload);
      setLastAddedId(created.id);
      const unlocked = newlyUnlockedBadges(before, useStore.getState().sessions);
      if (unlocked.length > 0) {
        const sid = target.id;
        const cid = created.id;
        const timerId = window.setTimeout(() => {
          badgeTimersRef.current = badgeTimersRef.current.filter((id) => id !== timerId);
          const still = useStore.getState().sessions.find((x) => x.id === sid)?.climbs.some((c) => c.id === cid);
          if (still) setBadgeBatches((q) => [...q, unlocked]);
        }, 1000);
        badgeTimersRef.current.push(timerId);
      }
      fxNonce.current += 1;
      setFx({ kind: payload.result, nonce: fxNonce.current });
      vibrate(payload.result);
      if (payload.projectKey && (payload.result === 'send' || payload.result === 'flash')) {
        toast(`🎉 终于送掉项目线「${payload.name || `V${created.grade}`}」！`, { tone: 'orange', duration: 3600 });
      }
      setUndo({
        sessionId: target.id,
        climbId: created.id,
        label: `V${created.grade} ${RESULT_LABEL[payload.result]}`,
      });
      return created;
    },
    [addClimb, target, toast],
  );

  const undoAdd = () => {
    if (!undo) return;
    removeClimb(undo.sessionId, undo.climbId);
    setUndo(null);
    setBadgeBatches([]);
    toast('已撤销，那条线当没记过', { tone: 'paper' });
  };

  const openInfo = () => {
    if (!target) return;
    haptic('light');
    setGymDraft(target.gym ?? '');
    setNoteDraft(target.note ?? '');
    setInfoOpen(true);
  };

  const saveInfo = () => {
    if (!target) return;
    updateSession(target.id, {
      gym: gymDraft.trim() || undefined,
      note: noteDraft.trim() || undefined,
    });
    setInfoOpen(false);
  };

  const finish = (dest: 'detail' | 'home') => {
    if (!target) return;
    endSession(target.id);
    setEndOpen(false);
    navigate(dest === 'detail' ? `/session/${target.id}` : '/');
  };

  const begin = () => {
    const picked = gym.trim() || undefined;
    startSession({ date: date || undefined, gym: picked });
  };

  const beginPast = () => {
    if (!date) return;
    const id = createPastSession(date, gym.trim() || undefined);
    setPastMode(false);
    navigate(`/log?session=${id}`);
  };

  const discardEmptySession = () => {
    if (!target || target.climbs.length > 0) return;
    haptic('light');
    removeSession(target.id);
    setEndOpen(false);
    toast('已放弃空白场次，历史记录保持干净', { tone: 'neutral' });
    navigate('/', { replace: true });
  };

  const onFxDone = useCallback(() => setFx(null), []);

  /* ---------- 没有进行中的场次：香蕉攀岩上墙打卡开始页 / 补录 ---------- */
  if (!target) {
    return (
      <div className={s.startPage}>
        {notFound ? (
          <div className={s.notFound}>
            <EmptyState
              icon={<BabyBanana size={108} floating />}
              title="这次攀岩没找到"
              description="可能已经被删掉了，或者链接不完整。"
              actionLabel="回到打卡"
              onAction={() => navigate('/log')}
            />
          </div>
        ) : (
          <>
            <BananaClimbLogo
              size="sm"
              kicker={pastMode ? 'BACKFILL · 补录出勤' : 'CHECK-IN · 上墙打卡'}
              className={s.brandTop}
            />

            {/* 6 项运动快速切换条：在记录页也能 1 步切到跑/健/骑/徒/泳 */}
            <div className={s.sportSwitchBar} role="navigation" aria-label="切换记录运动类型">
              {LITE_SPORTS.map((sp) => {
                const isClimb = sp.id === 'climbing';
                return (
                  <button
                    key={sp.id}
                    type="button"
                    aria-current={isClimb ? 'page' : undefined}
                    className={`${s.sportSwitchChip} ${isClimb ? s.sportSwitchChipOn : ''}`}
                    onClick={() => {
                      haptic('light');
                      if (!isClimb) navigate(`/sports?focus=${sp.id}&record=1`);
                    }}
                  >
                    <SportMascot sport={sp.id} size={24} />
                    <span>{sp.name}</span>
                  </button>
                );
              })}
            </div>

            <Card variant="banana" pad="lg" className={s.heroCard}>
              <div className={s.heroTopRow}>
                <div className={s.heroContent}>
                  <span className={s.heroBadge}>{pastMode ? '补录模式' : 'MIGO · BOULDERING'}</span>
                  <h1 className={s.heroTitle}>{pastMode ? '补录一次攀岩' : '上墙打卡'}</h1>
                  <p className={s.heroSub}>
                    {pastMode ? '把错过的突破补回攀岩日记' : '选好岩馆，把今天的突破都记下来'}
                  </p>
                </div>
                <div className={s.heroMascotWrap} aria-hidden="true">
                  <ClimberBanana size={136} floating className={s.heroMascot} />
                </div>
              </div>
              <div className={s.heroGymPill}>
                <span className={s.heroGymDot} aria-hidden="true" />
                <span className={s.heroGymText}>
                  {gym.trim() || '选家岩馆，或直接开爬'}
                  {date ? ` · ${date.slice(5).replace('-', '.')}` : ''}
                </span>
              </div>
            </Card>

            {!pastMode && nextGoal && (
              <div className={s.goalCard} aria-label="今日训练建议">
                <span className={s.goalKicker}>今日目标建议 · 可忽略</span>
                <p className={s.goalHeadline}>{nextGoal.headline}</p>
                <p className={s.goalReason}>{nextGoal.reason}</p>
              </div>
            )}

            <Card variant="raised" pad="md" className={s.formCard}>
              <label className={s.startField}>
                <span className={s.startLabel}>{pastMode ? '补录日期' : '日期'}</span>
                <input
                  className={s.startInput}
                  type="date"
                  value={date}
                  max={toDateStr()}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>

              <label className={s.startField}>
                <span className={s.startLabel}>今天在哪爬（可选）</span>
                <div className={s.inputWrap}>
                  <input
                    className={s.startInput}
                    value={gym}
                    maxLength={32}
                    placeholder="输入岩馆名，或点下方选全国热门岩馆"
                    onChange={(e) => setGym(e.target.value)}
                  />
                  {gym && (
                    <button
                      type="button"
                      className={s.inputClear}
                      aria-label="清空岩馆名"
                      onClick={() => {
                        haptic('light');
                        setGym('');
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              </label>

              <button
                type="button"
                className={s.storePickerBtn}
                onClick={() => {
                  haptic('light');
                  setStorePickerOpen(true);
                }}
              >
                <span className={s.storePickerTag}>热门 74 馆</span>
                <span className={s.storePickerLabel}>从全国热门岩馆目录速选</span>
                <span className={s.storePickerArrow} aria-hidden="true">›</span>
              </button>

              {recentGyms.length > 0 && (
                <div className={s.gymBlock}>
                  <span className={s.startLabel}>近期常去</span>
                  <div className={s.gymChips} role="group" aria-label="最近去过的岩馆">
                    {recentGyms.map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`${s.gymChip} ${gym === g ? s.gymChipOn : ''}`}
                        aria-pressed={gym === g}
                        onClick={() => {
                          haptic('light');
                          setGym(gym === g ? '' : g);
                        }}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {pastMode ? (
              <div className={s.startActions}>
                <Button variant="primary" size="lg" full disabled={!date} onClick={beginPast}>
                  创建补录
                </Button>
                <Button variant="secondary" size="md" full onClick={() => setPastMode(false)}>
                  返回实时记录
                </Button>
              </div>
            ) : (
              <div className={s.startActions}>
                <Button
                  variant="primary"
                  size="lg"
                  full
                  trailing={<span aria-hidden="true">→</span>}
                  onClick={begin}
                >
                  开始攀岩
                </Button>
                <Button variant="secondary" size="md" full onClick={() => setPastMode(true)}>
                  补录过去的攀岩
                </Button>
                <div className={s.watchActionRow}>
                  <Button
                    variant="secondary"
                    size="md"
                    full
                    onClick={() => {
                      haptic('medium');
                      navigate('/watch');
                    }}
                  >
                    手表表端模式
                  </Button>
                  <Button
                    variant="paper"
                    size="md"
                    full
                    onClick={() => {
                      haptic('light');
                      setWatchSearch(null);
                      setWatchOpen(true);
                    }}
                  >
                    手表导入 / 快捷指令
                  </Button>
                </div>
              </div>
            )}

            {sessions.length === 0 ? (
              <p className={s.startHint}>
                还没有数据？去 <Link to="/settings">设置</Link> 载入演示数据，或者直接开始。
              </p>
            ) : (
              <p className={s.startHint}>
                最近一次：
                <Link to={`/session/${sessions[0].id}`}>
                  {sessions[0].date}{sessions[0].gym ? ` · ${sessions[0].gym}` : ''}
                </Link>
              </p>
            )}
            {storePickerOpen && (
              <Suspense fallback={null}>
                <BananaStorePickerSheet
                  open={storePickerOpen}
                  selected={gym}
                  onClose={() => setStorePickerOpen(false)}
                  onSelect={(store) => {
                    setGym(store.name);
                    toast(`已选 ${store.name}`);
                  }}
                />
              </Suspense>
            )}
            {watchOpen && (
              <Suspense fallback={null}>
                <WatchSyncSheet
                  open={watchOpen}
                  shortcutSearch={watchSearch}
                  onClose={() => {
                    setWatchOpen(false);
                    setWatchSearch(null);
                    if (watchParam) {
                      const next = new URLSearchParams(params);
                      ['watch', 'gym', 'duration', 'durationMin', 'avgHr', 'maxHr', 'kcal', 'calories', 'elev', 'date'].forEach((k) => next.delete(k));
                      setParams(next, { replace: true });
                    }
                  }}
                  onSaved={(sid) => navigate(`/session/${sid}?ai=1`)}
                />
              </Suspense>
            )}
          </>
        )}
      </div>
    );
  }

  /* ---------- 进行中 / 补录（Apple 专注模式） ---------- */
  const reversed = [...target.climbs].reverse();
  const undoBottom = `calc(${panelH}px + 12px)`;

  return (
    <div
      className={s.page}
      style={{ paddingBottom: `calc(${panelH}px + 88px)` }}
    >
      <h1 className="sr-only">{isPast ? '补录攀岩' : '上墙打卡'}</h1>

      <header className={s.topBar}>
        {isPast ? (
          <button
            type="button"
            className={s.iconBtn}
            onClick={() => {
              haptic('light');
              navigate(`/session/${target.id}`);
            }}
            aria-label="返回详情"
          >
            <ArrowLeftIcon size={20} />
          </button>
        ) : (
          <button
            type="button"
            className={s.collapseBtn}
            onClick={() => {
              haptic('light');
              navigate('/');
            }}
            aria-label="收起返回首页"
          >
            <ArrowLeftIcon size={16} />
            <span>收起</span>
          </button>
        )}

        <div className={s.centerGroup}>
          {!isPast && (
            <span className={s.timer}>
              <span className={s.liveDot} aria-hidden="true" />
              <span className={s.timerText} aria-label="已进行时间">
                {formatDuration(now - target.startedAt)}
              </span>
            </span>
          )}
          <button type="button" className={s.gymBtn} onClick={openInfo}>
            <span className={s.gymName}>{target.gym || '未命名岩馆'}</span>
            <PencilIcon size={12} className={s.gymEditIco} />
          </button>
        </div>

        {isPast ? (
          <Button variant="primary" size="sm" className={s.doneBtn} onClick={() => navigate(`/session/${target.id}`)}>
            完成
          </Button>
        ) : (
          <button
            type="button"
            className={s.endBtn}
            onClick={() => {
              haptic('medium');
              setEndOpen(true);
            }}
          >
            结束
          </button>
        )}
      </header>

      <div className={s.body}>
        <div className={s.dateStrip}>
          <div className={s.dateLeft}>
            <span className={s.dateText}>
              {target.date} · {weekdayCn(target.date)}
            </span>
            <span className={isPast ? s.pastTag : s.liveTag}>
              {isPast ? '补录' : '进行中'}
            </span>
          </div>

          <button
            type="button"
            className={s.videoQuickBtn}
            onClick={() => {
              haptic('light');
              setVideoFor({ sessionId: target.id });
            }}
          >
            <VideoIcon size={15} />
            <span>+ 传视频</span>
            {sessionVideos.length > 0 ? (
              <span className={s.videoCountBadge}>{sessionVideos.length}</span>
            ) : null}
          </button>
        </div>

        <section className={s.statWrap} aria-label="本次实时统计">
          <StatGrid
            columns={4}
            items={[
              { label: '条数', value: stats.climbs, accent: 'paper' },
              { label: '完攀', value: stats.sends, accent: 'neon' },
              { label: 'FLASH', value: stats.flashes, accent: 'orange' },
              {
                label: '最高完攀',
                value: stats.hardestSend === null ? '—' : <GradeBadge grade={stats.hardestSend} size="sm" />,
                accent: 'paper',
              },
            ]}
          />
        </section>

        <SectionHeader
          title="本次线路"
          meta={stats.climbs > 0 ? '点开编辑 · 左滑删除' : undefined}
          className={s.listHead}
        />

        {reversed.length === 0 ? (
          <div className={s.emptyList}>
            <BabyBanana size={92} floating />
            <p className={s.emptyTitle}>第一条线准备好了吗？</p>
            <p className={s.emptySub}>在下方点一下就记上</p>
          </div>
        ) : (
          <div className={s.list}>
            {reversed.map((c) => {
              const clips = videosByClimb.get(c.id);
              return (
                <ClimbRow
                  key={c.id}
                  climb={c}
                  isNew={c.id === lastAddedId}
                  onOpen={setEditing}
                  onDelete={(cl) => removeClimb(target.id, cl.id)}
                  onToggleStar={(cl) => {
                    const starred = toggleClimbStar(target.id, cl.id);
                    toast(starred ? '★ 已标星为在磨项目线' : '已取消项目线标星');
                  }}
                  videoCount={clips?.length ?? 0}
                  videoThumb={clips?.[0]?.thumbDataUrl}
                  onPlayVideo={clips && clips.length > 0 ? () => setViewingVideoId(clips[0].id) : undefined}
                />
              );
            })}
          </div>
        )}

        {isPast ? <p className={s.pastNote}>补录中：新增线路会写入这次攀岩。</p> : null}
      </div>

      <div className={s.panelDock}>
        <div ref={panelRef}>
          <ClimbComposer
            key={target.id}
            initialGrade={lastGrade}
            onSubmit={commit}
            gym={target.gym}
          />
        </div>
      </div>

      {endOpen ? null : storageFailed ? (
        <UndoToast
          message="⚠ 没存上"
          extra="先去导出备份，再把这条补回来"
          actionLabel="去导出备份"
          bottom={undoBottom}
          onAction={() => navigate('/settings')}
        />
      ) : undo ? (
        <UndoToast
          message={`已记下 ${undo.label}`}
          extra="5 秒内可撤销"
          {...(badgeBatches[0]
            ? { top: 'calc(var(--safe-t) + 12px)' }
            : { bottom: undoBottom })}
          onAction={undoAdd}
          secondaryLabel="+ 拍下"
          onSecondary={() => {
            setVideoFor({ sessionId: undo.sessionId, climbId: undo.climbId });
            setUndo(null);
          }}
        />
      ) : null}

      {videoFor !== null ? (
        <Suspense fallback={null}>
          <AddVideoSheet
            open={videoFor !== null}
            onClose={() => setVideoFor(null)}
            onImported={() => toast('视频存好了，在「相册」与日记里看', { tone: 'paper' })}
            defaultSessionId={videoFor.sessionId}
            defaultClimbId={videoFor.climbId}
          />
        </Suspense>
      ) : null}

      {viewingVideoId !== null ? (
        <Suspense fallback={null}>
          <VideoViewer
            clip={sessionVideos.find((v) => v.id === viewingVideoId) ?? null}
            onClose={() => setViewingVideoId(null)}
          />
        </Suspense>
      ) : null}

      <Feedback fx={fx} onDone={onFxDone} />
      {badgeBatches[0] ? (
        <Suspense fallback={null}>
          <BadgeUnlock
            key={badgeBatches[0].map((b) => b.def.id).join('|')}
            states={badgeBatches[0]}
            onClose={() => setBadgeBatches((q) => q.slice(1))}
          />
        </Suspense>
      ) : null}

      {editing ? (
        <ClimbEditor
          key={editing.id}
          climb={editing}
          onClose={() => setEditing(null)}
          onSave={(patch) => {
            updateClimb(target.id, editing.id, patch);
            setEditing(null);
          }}
          onDelete={() => {
            removeClimb(target.id, editing.id);
            setEditing(null);
          }}
        />
      ) : null}

      <Sheet
        open={infoOpen}
        surface="paper"
        className={APPLE_SHEET_CLASS}
        title="岩馆 / 备注"
        subtitle={`${target.date} · ${weekdayCn(target.date)}`}
        onClose={() => setInfoOpen(false)}
        footer={
          <Button variant="primary" full onClick={saveInfo}>
            保存
          </Button>
        }
      >
        <label className={s.sheetField}>
          <span className={s.sheetLabel}>岩馆</span>
          <div className={s.sheetInputRow}>
            <div className={s.inputWrap}>
              <input
                className={s.sheetInput}
                value={gymDraft}
                maxLength={32}
                placeholder="今天在哪爬?"
                onChange={(e) => setGymDraft(e.target.value)}
              />
              {gymDraft && (
                <button
                  type="button"
                  className={s.inputClear}
                  aria-label="清空岩馆名"
                  onClick={() => {
                    haptic('light');
                    setGymDraft('');
                  }}
                >
                  ×
                </button>
              )}
            </div>
            <button
              type="button"
              className={s.sheetPickBtn}
              onClick={() => {
                haptic('light');
                setInfoStorePickerOpen(true);
              }}
            >
              选馆
            </button>
          </div>
          {recentGyms.length > 0 && (
            <div className={s.sheetGymChips} role="group" aria-label="近期常去岩馆">
              {recentGyms.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`${s.gymChip} ${gymDraft === g ? s.gymChipOn : ''}`}
                  aria-pressed={gymDraft === g}
                  onClick={() => {
                    haptic('light');
                    setGymDraft(g);
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
          )}
        </label>
        <label className={s.sheetField}>
          <span className={s.sheetLabel}>这次的状态（可选）</span>
          <input
            className={s.sheetInput}
            value={noteDraft}
            maxLength={80}
            placeholder="比如 手感一般，但很开心"
            onChange={(e) => setNoteDraft(e.target.value)}
          />
        </label>
      </Sheet>

      {infoStorePickerOpen && (
        <Suspense fallback={null}>
          <BananaStorePickerSheet
            open={infoStorePickerOpen}
            selected={gymDraft}
            onClose={() => setInfoStorePickerOpen(false)}
            onSelect={(store) => setGymDraft(store.name)}
          />
        </Suspense>
      )}

      {endOpen ? (
        <Suspense fallback={null}>
          <EndSummary
            open={endOpen}
            session={target}
            stats={stats}
            badges={badges}
            now={now}
            onClose={() => setEndOpen(false)}
            onViewDetail={() => finish('detail')}
            onHome={() => finish('home')}
            onDiscardEmpty={target.climbs.length === 0 ? discardEmptySession : undefined}
            onSaveNote={(note) => updateSession(target.id, { note: note.trim() || undefined })}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
