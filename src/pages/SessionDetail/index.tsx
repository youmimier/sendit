import { lazy, Suspense, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Climb, Session } from '@/types';
import { useStore } from '@/store';
import { formatDuration, weekdayCn } from '@/lib/date';
import { groupGymNames } from '@/lib/gym';
import { findGymInDirectory } from '@/lib/gymDirectory';
import { WATCH_BRANDS } from '@/lib/watchImport';
import { gradeColor, gradeLabel } from '@/lib/grades';
import { buildShareUrl } from '@/lib/shareLink';
import { BabyBanana, ClimberBanana } from '@/ui/BananaMascots';
import Button from '@/ui/Button';
import Card from '@/ui/Card';
import ConfirmDialog from '@/ui/ConfirmDialog';
import EmptyState from '@/ui/EmptyState';
import SectionHeader from '@/ui/SectionHeader';
import Sheet from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import { haptic } from '@/ui/haptic';
import {
  APPLE_SHEET_CLASS,
  ArrowLeftIcon,
  ClimbEditor,
  ClimbRow,
  PencilIcon,
  ShareIcon,
  StatGrid,
  TrashIcon,
  sessionStats,
  useDemoPreview,
} from '@/features/log';
import SessionFilmStrip from '@/features/video/SessionFilmStrip';
import VideoViewer from '@/features/video/VideoViewer';
import s from './SessionDetailPage.module.css';

const SessionPosterSheet = lazy(() => import('@/features/poster/SessionPosterSheet'));
const AiClimbingReport = lazy(() => import('@/features/report/AiClimbingReport'));
const BananaStorePickerSheet = lazy(() => import('@/features/gym/BananaStorePickerSheet'));

export default function SessionDetailPage() {
  useDemoPreview();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const aiAutoOpen = searchParams.get('ai') === '1';
  const navigate = useNavigate();
  const toast = useToast();

  const allSessions = useStore((st) => st.sessions);
  const session = useMemo(() => allSessions.find((x) => x.id === id) ?? null, [allSessions, id]);
  const videos = useStore((st) => st.videos);
  const updateClimb = useStore((st) => st.updateClimb);
  const toggleClimbStar = useStore((st) => st.toggleClimbStar);
  const removeClimb = useStore((st) => st.removeClimb);
  const updateSession = useStore((st) => st.updateSession);
  const removeSession = useStore((st) => st.removeSession);
  const autoLinkSessionVideos = useStore((st) => st.autoLinkSessionVideos);

  const [editing, setEditing] = useState<Climb | null>(null);
  const [viewingVideoId, setViewingVideoId] = useState<string | null>(null);
  const [posterOpen, setPosterOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [storePickerOpen, setStorePickerOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState('');
  const [gymDraft, setGymDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  const recentGyms = useMemo(
    () => groupGymNames(allSessions.map((x) => x.gym ?? '')).map((g) => g.display).slice(0, 5),
    [allSessions],
  );

  const sessionVideos = useMemo(
    () => (session ? videos.filter((v) => v.sessionId === session.id) : []),
    [videos, session],
  );
  const unlinkedVideoCount = useMemo(
    () => sessionVideos.filter((v) => !v.climbId).length,
    [sessionVideos],
  );

  if (!session) {
    return (
      <div className={s.notFound}>
        <EmptyState
          icon={<BabyBanana size={108} floating />}
          title="这次攀岩找不到了"
          description="可能已经被删掉了，或者链接不完整。"
          actionLabel="回攀岩日记"
          onAction={() => navigate('/history')}
        />
      </div>
    );
  }

  const stats = sessionStats(session);
  const officialStore = findGymInDirectory(session.gym);
  const active = !session.endedAt;
  const duration = (session.endedAt ?? Date.now()) - session.startedAt;
  const dateParts = session.date.split('-');
  const monthDay = `${dateParts[1]}.${dateParts[2]}`;
  const sendRatePct = `${Math.round(stats.sendRate * 100)}%`;

  const copyShareLink = async () => {
    haptic('light');
    const url = buildShareUrl(session);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      toast('只读战绩链接已复制，发给搭子打开即看', { tone: 'paper' });
    } catch {
      toast('复制受限，可点「分享海报」发给搭子', { tone: 'paper' });
    }
  };

  const openMeta = () => {
    haptic('light');
    setDateDraft(session.date);
    setGymDraft(session.gym ?? '');
    setNoteDraft(session.note ?? '');
    setMetaOpen(true);
  };

  const saveMeta = () => {
    const patch: Partial<Pick<Session, 'date' | 'startedAt' | 'endedAt' | 'gym' | 'note'>> = {
      gym: gymDraft.trim() || undefined,
      note: noteDraft.trim() || undefined,
    };
    if (dateDraft && dateDraft !== session.date) {
      patch.date = dateDraft;
      const [y, m, d] = dateDraft.split('-').map(Number);
      if (Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d)) {
        const oldStart = new Date(session.startedAt);
        const nextStart = new Date(
          y,
          m - 1,
          d,
          oldStart.getHours(),
          oldStart.getMinutes(),
          oldStart.getSeconds(),
        ).getTime();
        patch.startedAt = nextStart;
        if (session.endedAt !== undefined) {
          const dur = Math.max(0, session.endedAt - session.startedAt);
          patch.endedAt = nextStart + dur;
        }
      }
    }
    updateSession(session.id, patch);
    setMetaOpen(false);
  };

  const confirmDeleteSession = () => {
    removeSession(session.id);
    setDeleteOpen(false);
    navigate('/history', { replace: true });
  };

  return (
    <div className={s.page}>
      <div className={s.topBar}>
        <button
          type="button"
          className={s.iconBtn}
          onClick={() => {
            haptic('light');
            navigate('/history');
          }}
          aria-label="返回历史"
        >
          <ArrowLeftIcon size={20} />
        </button>
        <span className={s.topLabel}>攀岩日记 · 详情</span>
        <div className={s.topActions}>
          <button type="button" className={s.iconBtn} onClick={openMeta} aria-label="编辑日期、岩馆和备注">
            <PencilIcon size={18} />
          </button>
          <button
            type="button"
            className={`${s.iconBtn} ${s.danger}`}
            onClick={() => {
              haptic('medium');
              setDeleteOpen(true);
            }}
            aria-label="删除这次攀岩"
          >
            <TrashIcon size={18} />
          </button>
        </div>
      </div>

      {/* 香蕉攀岩阳光总结英雄卡 */}
      <Card variant="banana" pad="lg" className={s.heroCard}>
        <div className={s.heroBrandRow}>
          <span className={s.brandPill}>
            <span className={s.brandCn}>MiGo 香蕉派</span>
            <span className={s.brandEn}>MIGO SPORT</span>
          </span>
          <span className={active ? s.liveTag : s.doneTag}>
            {active ? 'LIVE · 进行中' : '已完结'}
          </span>
        </div>

        <div className={s.heroHeader}>
          <div className={s.heroLeft}>
            <div className={s.dateRow}>
              <span className={s.bigDate}>{monthDay}</span>
              <span className={s.dateMeta}>
                {dateParts[0]} · {weekdayCn(session.date)}
                <br />
                {active ? '进行中' : formatDuration(duration)}
              </span>
            </div>
            <div className={s.heroIdentity}>
              <h1 className={s.gym}>{session.gym || '未命名岩馆'}</h1>
              {officialStore ? (
                <p className={s.storeInfo}>
                  {officialStore.cityName}
                  {officialStore.brand !== '特色名馆' ? ` · ${officialStore.brand}` : '热门岩馆'}
                  {officialStore.area ? ` · ${officialStore.area}㎡` : ''}
                  {officialStore.hours ? ` · ${officialStore.hours}` : ''}
                </p>
              ) : null}
              {session.note ? <p className={s.note}>{session.note}</p> : null}
            </div>
          </div>

          <div className={s.heroMascotWrap} aria-hidden="true">
            <ClimberBanana size={76} className={s.heroMascot} />
          </div>
        </div>

        <div className={s.heroMetrics} aria-label="本次核心指标">
          <div className={s.heroMetric}>
            <span className={s.heroMetricVal}>{stats.climbs}</span>
            <span className={s.heroMetricLbl}>总条数</span>
          </div>
          <div className={s.heroMetric}>
            <span className={s.heroMetricVal}>
              {stats.hardestSend === null ? '—' : gradeLabel(stats.hardestSend)}
            </span>
            <span className={s.heroMetricLbl}>最高 V 级</span>
          </div>
          <div className={s.heroMetric}>
            <span className={s.heroMetricVal}>{sendRatePct}</span>
            <span className={s.heroMetricLbl}>完攀率</span>
          </div>
        </div>
      </Card>

      <section className={s.stats} aria-label="详细数据">
        <StatGrid
          columns={3}
          items={[
            { label: '完攀', value: stats.sends, accent: 'neon' },
            { label: 'FLASH', value: stats.flashes, accent: 'orange' },
            { label: '总尝试', value: stats.attempts, accent: 'paper' },
          ]}
        />
      </section>

      {session.watch ? (
        <section className={s.watchCard} aria-label="运动手表体能数据">
          <div className={s.watchHead}>
            <span
              className={s.watchBrand}
              style={{
                color: WATCH_BRANDS[session.watch.source].color,
                background: WATCH_BRANDS[session.watch.source].bg,
              }}
            >
              {WATCH_BRANDS[session.watch.source].name}
            </span>
            <span className={s.watchSub}>{session.watch.activityName || '手表体能联动'}</span>
          </div>
          <div className={s.watchGrid}>
            <div className={s.watchTile}>
              <strong>{session.watch.avgHr ?? '—'}</strong>
              <span>平均心率</span>
            </div>
            <div className={s.watchTile}>
              <strong>{session.watch.maxHr ?? '—'}</strong>
              <span>峰值心率</span>
            </div>
            <div className={s.watchTile}>
              <strong>{session.watch.calories ?? '—'}</strong>
              <span>消耗 kcal</span>
            </div>
            <div className={s.watchTile}>
              <strong>{session.watch.elevationGainM ? `${session.watch.elevationGainM}m` : '—'}</strong>
              <span>累计爬升</span>
            </div>
          </div>
        </section>
      ) : null}

      <div className={s.aiReportWrap}>
        <Suspense fallback={null}>
          <AiClimbingReport
            session={session}
            allSessions={allSessions}
            videos={videos}
            defaultOpen={aiAutoOpen || Boolean(session.watch)}
          />
        </Suspense>
      </div>

      {stats.gradeCounts.length > 0 ? (
        <div className={s.gradeBarWrap}>
          <div className={s.gradeBarHead}>
            <span>难度分布</span>
            <span className={s.gradeBarSummary}>
              {stats.gradeCounts.map((x) => `${gradeLabel(x.grade)}×${x.total}`).join(' · ')}
            </span>
          </div>
          <div className={s.gradeBar} aria-label="难度分布" role="img">
            {stats.gradeCounts.map(({ grade, total }) => (
              <span
                key={grade}
                className={s.gradeSeg}
                style={{ flexGrow: total, background: gradeColor(grade) }}
              />
            ))}
          </div>
        </div>
      ) : null}

      <div className={s.actions}>
        <Button
          variant="primary"
          size="lg"
          className={s.actionBtn}
          trailing={<span aria-hidden="true">→</span>}
          onClick={() => navigate(active ? '/log' : `/log?session=${session.id}`)}
        >
          {active ? '继续打卡' : '补录线路'}
        </Button>
        <Button
          variant="paper"
          size="lg"
          className={s.actionBtn}
          leading={<ShareIcon size={18} />}
          onClick={() => {
            haptic('light');
            setPosterOpen(true);
          }}
        >
          分享海报
        </Button>
      </div>

      <button type="button" className={s.shareLinkBtn} onClick={copyShareLink}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 1 0-7.07-7.07L11.4 4.5M14 11a5 5 0 0 0-7.07 0l-2.83 2.83a5 5 0 1 0 7.07 7.07l1.42-1.42"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>复制只读战绩链接 · 发给搭子免登录打开</span>
      </button>

      {/* 强化视频画廊区：独立立体白卡呈现本场视频与快捷录制 + 一键按拍摄时间轴自动关联线路 */}
      <div className={s.videoGallery}>
        <div className={s.videoGalleryBar}>
          <span className={s.videoGalleryTag}>VIDEO GALLERY</span>
          <span className={s.videoGalleryCount}>
            {sessionVideos.length > 0 ? `已存 ${sessionVideos.length} 段高光` : '拍下你的完攀瞬间'}
          </span>
        </div>
        {unlinkedVideoCount > 0 && session.climbs.length > 0 ? (
          <button
            type="button"
            className={s.autoLinkVideoBtn}
            onClick={() => {
              haptic('light');
              const linked = autoLinkSessionVideos(session.id);
              toast(
                linked > 0
                  ? `已按拍摄时间轴自动将 ${linked} 段视频关联到对应线路！`
                  : '未找到 8 分钟时间窗口内的匹配线路，可在视频里手动选线',
                { tone: 'paper' },
              );
            }}
          >
            按时间轴自动关联 {unlinkedVideoCount} 段未绑定视频 →
          </button>
        ) : null}
        <SessionFilmStrip session={session} />
      </div>

      <SectionHeader title="线路" meta="点开编辑 · 左滑删除" className={s.listHead} />

      {session.climbs.length === 0 ? (
        <EmptyState
          icon={<BabyBanana size={100} floating />}
          title="这次还没记线路"
          description={active ? '点上面「继续打卡」，三步记一条。' : '点上面「补录线路」把线补上。'}
        />
      ) : (
        <div className={s.list}>
          {session.climbs.map((c) => {
            const clips = sessionVideos.filter((v) => v.climbId === c.id);
            return (
              <ClimbRow
                key={c.id}
                climb={c}
                onOpen={setEditing}
                onDelete={(cl) => removeClimb(session.id, cl.id)}
                onToggleStar={(cl) => {
                  const next = toggleClimbStar(session.id, cl.id);
                  toast(next ? '已标星为「在磨」项目线' : '已取消项目线标星', { tone: 'paper' });
                }}
                videoCount={clips.length}
                videoThumb={clips[0]?.thumbDataUrl}
                onPlayVideo={clips.length > 0 ? () => setViewingVideoId(clips[0].id) : undefined}
              />
            );
          })}
        </div>
      )}

      <VideoViewer
        clip={sessionVideos.find((v) => v.id === viewingVideoId) ?? null}
        onClose={() => setViewingVideoId(null)}
      />

      {posterOpen ? (
        <Suspense fallback={null}>
          <SessionPosterSheet
            open={posterOpen}
            onClose={() => setPosterOpen(false)}
            session={session}
          />
        </Suspense>
      ) : null}

      {editing ? (
        <ClimbEditor
          key={editing.id}
          climb={editing}
          onClose={() => setEditing(null)}
          onSave={(patch) => {
            updateClimb(session.id, editing.id, patch);
            setEditing(null);
          }}
          onDelete={() => {
            removeClimb(session.id, editing.id);
            setEditing(null);
          }}
        />
      ) : null}

      <Sheet
        open={metaOpen}
        surface="paper"
        className={APPLE_SHEET_CLASS}
        title="编辑这次攀岩"
        subtitle="改日期、岩馆名或备注"
        onClose={() => setMetaOpen(false)}
        footer={
          <Button variant="primary" full onClick={saveMeta}>
            保存
          </Button>
        }
      >
        <label className={s.field}>
          <span className={s.fieldLabel}>日期</span>
          <input
            className={s.input}
            type="date"
            value={dateDraft}
            onChange={(e) => setDateDraft(e.target.value)}
          />
        </label>
        <label className={s.field}>
          <span className={s.fieldLabel}>岩馆</span>
          <div className={s.inputRow}>
            <div className={s.inputWrap}>
              <input
                className={s.input}
                value={gymDraft}
                maxLength={32}
                placeholder="哪家岩馆?"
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
              className={s.pickGymBtn}
              onClick={() => {
                haptic('light');
                setStorePickerOpen(true);
              }}
            >
              选馆
            </button>
          </div>
          {recentGyms.length > 0 && (
            <div className={s.gymChips} role="group" aria-label="近期常去岩馆">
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
        <label className={s.field}>
          <span className={s.fieldLabel}>备注</span>
          <input
            className={s.input}
            value={noteDraft}
            maxLength={80}
            placeholder="这次的状态"
            onChange={(e) => setNoteDraft(e.target.value)}
          />
        </label>
      </Sheet>

      {storePickerOpen && (
        <Suspense fallback={null}>
          <BananaStorePickerSheet
            open={storePickerOpen}
            selected={gymDraft}
            onClose={() => setStorePickerOpen(false)}
            onSelect={(store) => setGymDraft(store.name)}
          />
        </Suspense>
      )}

      <ConfirmDialog
        open={deleteOpen}
        danger
        title="删除这次攀岩?"
        message={`${session.date} · ${session.climbs.length} 条线路会一起消失，不能撤销。`}
        confirmText="删除"
        cancelText="留着"
        onConfirm={confirmDeleteSession}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
