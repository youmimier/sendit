import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Climb, Session } from '@/types';
import { useStore } from '@/store';
import { formatDuration, toYM, weekdayCn } from '@/lib/date';
import { gradeColor, gradeTier } from '@/lib/grades';
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import GradeBadge from '@/ui/GradeBadge';
import Sheet from '@/ui/Sheet';
import {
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

  const session = useStore((st) => st.sessions.find((x) => x.id === id));
  const updateSession = useStore((st) => st.updateSession);
  const removeSession = useStore((st) => st.removeSession);
  const updateClimb = useStore((st) => st.updateClimb);
  const removeClimb = useStore((st) => st.removeClimb);
  const videos = useStore((st) => st.videos);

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
        <h1 className={s.nfTitle}>没有这次攀岩</h1>
        <p className={s.nfSub}>记录可能被删了,或者链接不对。</p>
        <Button variant="neon" size="lg" shadow="blue" onClick={() => navigate('/history')}>
          回历史看看
        </Button>
      </div>
    );
  }

  const stats = sessionStats(session);
  const active = !session.endedAt;
  const duration = session.endedAt ? session.endedAt - session.startedAt : Date.now() - session.startedAt;
  const dateParts = session.date.split('-');
  const monthDay = `${dateParts[1]}.${dateParts[2]}`;

  const openMeta = () => {
    setDateDraft(session.date);
    setGymDraft(session.gym ?? '');
    setNoteDraft(session.note ?? '');
    setMetaOpen(true);
  };

  const saveMeta = () => {
    const patch: Partial<Omit<Session, 'id' | 'climbs'>> = {
      gym: gymDraft.trim() || undefined,
      note: noteDraft.trim() || undefined,
    };
    if (dateDraft && dateDraft !== session.date) {
      const [y, m, d] = dateDraft.split('-').map(Number);
      const old = new Date(session.startedAt);
      const startedAt = new Date(y, (m || 1) - 1, d || 1, old.getHours(), old.getMinutes()).getTime();
      patch.date = dateDraft;
      patch.startedAt = startedAt;
      if (session.endedAt) patch.endedAt = startedAt + Math.max(0, session.endedAt - session.startedAt);
    }
    updateSession(session.id, patch);
    setMetaOpen(false);
  };

  const confirmDeleteSession = () => {
    removeSession(session.id);
    setDeleteOpen(false);
    navigate('/history');
  };

  return (
    <div className={s.page}>
      <div className={s.topBar}>
        <button type="button" className={s.iconBtn} onClick={() => navigate('/history')} aria-label="返回历史">
          <ArrowLeftIcon size={20} />
        </button>
        <span className={s.topLabel}>SESSION</span>
        <div className={s.topActions}>
          <button type="button" className={s.iconBtn} onClick={openMeta} aria-label="编辑日期、岩馆和备注">
            <PencilIcon size={18} />
          </button>
          <button type="button" className={`${s.iconBtn} ${s.danger}`} onClick={() => setDeleteOpen(true)} aria-label="删除这次攀岩">
            <TrashIcon size={18} />
          </button>
        </div>
      </div>

      <header className={s.head}>
        <div className={s.dateRow}>
          <span className={s.bigDate}>{monthDay}</span>
          <span className={s.dateMeta}>
            {dateParts[0]} · {weekdayCn(session.date)}
            <br />
            {active ? '进行中' : formatDuration(duration)}
          </span>
        </div>
        <h1 className={s.gym}>{session.gym || '未命名岩馆'}</h1>
        {session.note ? <p className={s.note}>{session.note}</p> : null}
        <span className={active ? s.liveTag : s.doneTag}>{active ? 'LIVE · 还没结束' : 'COMPLETED'}</span>
      </header>

      <section className={s.stats} aria-label="本次战绩">
        <StatGrid
          columns={3}
          items={[
            { label: '条数', value: stats.climbs, accent: 'paper' },
            { label: '完攀', value: stats.sends, accent: 'neon' },
            { label: 'FLASH', value: stats.flashes, accent: 'orange' },
            { label: '完攀率', value: `${Math.round(stats.sendRate * 100)}%`, accent: 'paper' },
            { label: '尝试', value: stats.attempts, accent: 'paper' },
            {
              label: '最高完攀',
              value: stats.hardestSend === null ? '—' : <GradeBadge grade={stats.hardestSend} size="sm" />,
              accent: 'paper',
            },
          ]}
        />
      </section>

      {stats.gradeCounts.length > 0 ? (
        <div className={s.gradeBar} aria-label="难度分布" role="img">
          {stats.gradeCounts.map(({ grade, total }) => (
            <span
              key={grade}
              className={`${s.gradeSeg} ${gradeTier(grade) === 'black' ? s.gradeSegDark : ''}`}
              style={{ flexGrow: total, background: gradeColor(grade) }}
            />
          ))}
        </div>
      ) : null}

      <div className={s.actions}>
        <Button
          variant="neon"
          size="lg"
          shadow="orange"
          className={s.actionBtn}
          trailing={<span aria-hidden="true">→</span>}
          onClick={() => navigate(active ? '/log' : `/log?session=${session.id}`)}
        >
          {active ? '继续记录' : '补录线路'}
        </Button>
        <Button
          variant="black"
          size="lg"
          shadow="paper"
          className={s.actionBtn}
          leading={<ShareIcon size={18} />}
          onClick={() => navigate(`/report/${toYM(session.date)}`)}
        >
          分享战绩
        </Button>
      </div>

      <div className={s.listHead}>
        <h2 className={s.listTitle}>线路</h2>
        <span className={s.listHint}>点开编辑</span>
      </div>

      {session.climbs.length === 0 ? (
        <div className={s.emptyList}>
          <p className={s.emptyTitle}>这次还没记线路。</p>
          <p className={s.emptySub}>{active ? '回到记录页,三步记一条。' : '用上面的「补录线路」补上。'}</p>
        </div>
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
        title="编辑这次攀岩"
        subtitle="日期、岩馆、备注"
        onClose={() => setMetaOpen(false)}
        footer={
          <Button variant="neon" full onClick={saveMeta}>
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
        message={`${session.date} · ${session.climbs.length} 条线路会一起消失,不能撤销。`}
        confirmText="删除"
        cancelText="留着"
        onConfirm={confirmDeleteSession}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
