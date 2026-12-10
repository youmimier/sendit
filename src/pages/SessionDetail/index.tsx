import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Climb, Session } from '@/types';
import { useStore } from '@/store';
import { formatDuration, toYM, weekdayCn } from '@/lib/date';
import { gradeColor, gradeLabel } from '@/lib/grades';
import { BigBananaMark } from '@/ui/BananaArt';
import Button from '@/ui/Button';
import Card from '@/ui/Card';
import ConfirmDialog from '@/ui/ConfirmDialog';
import EmptyState from '@/ui/EmptyState';
import SectionHeader from '@/ui/SectionHeader';
import Sheet from '@/ui/Sheet';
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

export default function SessionDetailPage() {
  useDemoPreview();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const session = useStore((st) => st.sessions.find((x) => x.id === id) ?? null);
  const videos = useStore((st) => st.videos);
  const updateClimb = useStore((st) => st.updateClimb);
  const removeClimb = useStore((st) => st.removeClimb);
  const updateSession = useStore((st) => st.updateSession);
  const removeSession = useStore((st) => st.removeSession);

  const [editing, setEditing] = useState<Climb | null>(null);
  const [viewingVideoId, setViewingVideoId] = useState<string | null>(null);
  const [metaOpen, setMetaOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState('');
  const [gymDraft, setGymDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  if (!session) {
    return (
      <div className={s.notFound}>
        <EmptyState
          title="这次攀岩找不到了"
          description="可能已经被删掉了，或者链接不完整。"
          actionLabel="回历史看看"
          onAction={() => navigate('/history')}
        />
      </div>
    );
  }

  const stats = sessionStats(session);
  const active = !session.endedAt;
  const duration = (session.endedAt ?? Date.now()) - session.startedAt;
  const dateParts = session.date.split('-');
  const monthDay = `${dateParts[1]}.${dateParts[2]}`;
  const sendRatePct = `${Math.round(stats.sendRate * 100)}%`;

  const openMeta = () => {
    haptic('light');
    setDateDraft(session.date);
    setGymDraft(session.gym ?? '');
    setNoteDraft(session.note ?? '');
    setMetaOpen(true);
  };

  const saveMeta = () => {
    const patch: Partial<Pick<Session, 'date' | 'gym' | 'note'>> = {
      gym: gymDraft.trim() || undefined,
      note: noteDraft.trim() || undefined,
    };
    if (dateDraft) patch.date = dateDraft;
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
        <span className={s.topLabel}>SESSION</span>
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

      {/* 大香蕉阳光总结英雄卡 */}
      <Card variant="banana" pad="lg" className={s.heroCard}>
        <BigBananaMark size={120} subtle className={s.heroMark} />

        <div className={s.heroTop}>
          <div className={s.dateRow}>
            <span className={s.bigDate}>{monthDay}</span>
            <span className={s.dateMeta}>
              {dateParts[0]} · {weekdayCn(session.date)}
              <br />
              {active ? '进行中' : formatDuration(duration)}
            </span>
          </div>
          <span className={active ? s.liveTag : s.doneTag}>
            {active ? 'LIVE · 进行中' : '已完结'}
          </span>
        </div>

        <div className={s.heroIdentity}>
          <h1 className={s.gym}>{session.gym || '未命名岩馆'}</h1>
          {session.note ? <p className={s.note}>{session.note}</p> : null}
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

      <section className={s.stats} aria-label="本次战绩">
        <StatGrid
          columns={3}
          items={[
            { label: '完攀', value: stats.sends, accent: 'neon' },
            { label: 'FLASH', value: stats.flashes, accent: 'orange' },
            { label: '总尝试', value: stats.attempts, accent: 'paper' },
          ]}
        />
      </section>

      {stats.gradeCounts.length > 0 ? (
        <div className={s.gradeBarWrap}>
          <div className={s.gradeBarHead}>
            <span>难度分布</span>
            <span>{stats.gradeCounts.map((x) => `${gradeLabel(x.grade)}×${x.total}`).join(' · ')}</span>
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
          {active ? '继续记录' : '补录线路'}
        </Button>
        <Button
          variant="paper"
          size="lg"
          className={s.actionBtn}
          leading={<ShareIcon size={18} />}
          onClick={() => navigate(`/report/${toYM(session.date)}`)}
        >
          分享战绩
        </Button>
      </div>

      <SectionHeader title="线路" meta="点开编辑 · 左滑删除" className={s.listHead} />

      {session.climbs.length === 0 ? (
        <EmptyState
          title="这次还没记线路"
          description={active ? '点上面「继续记录」，三步记一条。' : '点上面「补录线路」把线补上。'}
        />
      ) : (
        <div className={s.list}>
          {session.climbs.map((c) => {
            const clips = videos.filter((v) => v.sessionId === session.id && v.climbId === c.id);
            return (
              <ClimbRow
                key={c.id}
                climb={c}
                onOpen={setEditing}
                onDelete={(cl) => removeClimb(session.id, cl.id)}
                videoCount={clips.length}
                videoThumb={clips[0]?.thumbDataUrl}
                onPlayVideo={clips.length > 0 ? () => setViewingVideoId(clips[0].id) : undefined}
              />
            );
          })}
        </div>
      )}

      <SessionFilmStrip session={session} />
      <VideoViewer
        clip={videos.find((v) => v.id === viewingVideoId) ?? null}
        onClose={() => setViewingVideoId(null)}
      />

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
          <input
            className={s.input}
            value={gymDraft}
            maxLength={24}
            placeholder="哪家岩馆?"
            onChange={(e) => setGymDraft(e.target.value)}
          />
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
