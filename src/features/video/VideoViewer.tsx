import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useStore } from '@/store';
import { gradeLabel } from '@/lib/grades';
import { buildReport } from '@/lib/insights';
import { deleteVideo, getVideoBlob } from '@/lib/videoStore';
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import Sheet from '@/ui/Sheet';
import { useLockBodyScroll } from '@/ui/useLockBodyScroll';
import { haptic } from '@/ui/haptic';
import type { VideoClip } from '@/types';
import { formatBytes, formatDuration, splitDate } from './format';
import { useVideoBlob } from './useVideoBlob';
import s from './VideoViewer.module.css';

export interface VideoViewerProps {
  clip: VideoClip | null;
  onClose: () => void;
}

function extOf(mime: string): string {
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('quicktime')) return 'mov';
  if (mime.includes('3gpp')) return '3gp';
  return 'mp4';
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** 苹果相册风格丝滑全屏回看：播放 / 分享 / 本场分析 / 删除。 */
export default function VideoViewer({ clip, onClose }: VideoViewerProps) {
  const session = useStore((st) => (clip ? st.sessions.find((x) => x.id === clip.sessionId) : undefined));
  const climb = useStore((st) =>
    clip?.climbId ? st.sessions.flatMap((x) => x.climbs).find((c) => c.id === clip.climbId) : undefined,
  );
  const removeVideoMeta = useStore((st) => st.removeVideo);
  const sessions = useStore((st) => st.sessions);
  const blob = useVideoBlob(clip?.id ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [playFailed, setPlayFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useLockBodyScroll(Boolean(clip));

  const analysis = useMemo(() => {
    if (!clip) return [];
    const all = buildReport(sessions).insights;
    const g = climb ? gradeLabel(climb.grade) : null;
    const score = (ins: (typeof all)[number]) =>
      (g && ins.evidence.some((e) => e.value.includes(g)) ? 2 : 0) + (ins.kind === 'watch' ? 1 : 0);
    return [...all].sort((a, b) => score(b) - score(a) || b.priority - a.priority).slice(0, 3);
  }, [sessions, clip, climb]);

  useEffect(() => {
    setPlayFailed(false);
    setMsg(null);
  }, [clip?.id]);

  useEffect(() => {
    if (!clip || confirmDelete || analysisOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clip, confirmDelete, analysisOpen, onClose]);

  if (!clip) return null;

  const fileName = `sendit-${clip.id}.${extOf(clip.mime)}`;
  const broken = blob.status === 'missing' || blob.status === 'error' || playFailed;

  const share = async () => {
    setBusy(true);
    setMsg(clip.sizeBytes > 200 * 1024 * 1024 ? `这段有 ${formatBytes(clip.sizeBytes)}，分享/下载要等一会儿` : null);
    try {
      const raw = await getVideoBlob(clip.id);
      if (!raw) {
        setMsg('视频文件不在这台手机上了，分享不了');
        return;
      }
      const file = new File([raw], fileName, { type: clip.mime });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: '蕉跃 · SEND IT.' });
          return;
        } catch (err) {
          if ((err as DOMException)?.name === 'AbortError') return;
        }
      }
      downloadBlob(raw, fileName);
      setMsg('这个浏览器不支持分享面板，已开始下载');
    } catch {
      setMsg('分享失败，再试一次');
    } finally {
      setBusy(false);
    }
  };

  const downloadOnly = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const raw = await getVideoBlob(clip.id);
      if (!raw) {
        setMsg('视频文件真的不在了，只能删掉这条记录');
        return;
      }
      downloadBlob(raw, fileName);
      setMsg('已开始下载，可以用系统播放器打开');
    } catch {
      setMsg('下载失败，再试一次');
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      try {
        await deleteVideo(clip.id);
      } catch {
        // 文件删不掉也先把记录删了，下次打开相册会按孤儿清理
      }
      removeVideoMeta(clip.id);
      setConfirmDelete(false);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const date = session ? splitDate(session.date).label : '';

  return createPortal(
    <div className={s.root} role="dialog" aria-modal="true" aria-label="视频回看">
      <header className={s.head}>
        <button
          type="button"
          className={s.close}
          onClick={() => {
            haptic('light');
            onClose();
          }}
          aria-label="关闭"
        >
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path
              d="M5 5l10 10M15 5 5 15"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <div className={s.headText}>
          <span className={s.date}>{date || '未关联场次'}</span>
          <span className={s.gym}>{session?.gym ?? '未知岩馆'}</span>
        </div>
        {climb && <span className={s.headGrade}>{gradeLabel(climb.grade)}</span>}
      </header>

      <div className={s.stage}>
        {blob.status === 'loading' && <p className={s.hint}>正在加载视频…</p>}
        {blob.status === 'ready' && !playFailed && (
          <video
            className={s.video}
            src={blob.url}
            controls
            playsInline
            preload="metadata"
            onError={() => setPlayFailed(true)}
          />
        )}
        {broken && (
          <div className={s.missing}>
            <span className={s.missingKicker}>
              {blob.status === 'missing' ? 'FILE GONE' : 'PLAYBACK ERROR'}
            </span>
            <p className={s.missingText}>
              {blob.status === 'missing'
                ? '视频文件不在这台手机上了 —— 换过手机、或系统清理了网站存储。记录还在，文件找不回来了。'
                : '这个浏览器播不了这个格式。文件多半还在，可以先下载，再用系统播放器打开。'}
            </p>
            <div className={s.missingActions}>
              {blob.status !== 'missing' && (
                <Button variant="secondary" onClick={downloadOnly} disabled={busy}>
                  下载文件
                </Button>
              )}
              <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={busy}>
                删除这条记录
              </Button>
            </div>
          </div>
        )}
      </div>

      <footer className={s.foot}>
        <div className={s.meta}>
          {climb && <span className={s.badge}>{gradeLabel(climb.grade)}</span>}
          <span>{formatBytes(clip.sizeBytes)}</span>
          {clip.durationSec ? <span>· {formatDuration(clip.durationSec)}</span> : null}
          {session && (
            <Link className={s.link} to={`/session/${session.id}`} onClick={onClose}>
              看这次攀岩 ›
            </Link>
          )}
        </div>
        <button
          type="button"
          className={s.analysisBtn}
          onClick={() => {
            haptic('light');
            setAnalysisOpen(true);
          }}
        >
          <span className={s.analysisBtnText}>本场分析</span>
          <span className={s.analysisBtnMeta}>
            {analysis.length > 0 ? `${analysis.length} 条洞察` : '记录还不够'}
          </span>
          <span className={s.analysisBtnArrow} aria-hidden="true">›</span>
        </button>
        {msg && <p className={s.msg}>{msg}</p>}
        <div className={s.actions}>
          <Button variant="secondary" onClick={() => setConfirmDelete(true)} disabled={busy}>
            删除
          </Button>
          <Button variant="primary" onClick={share} disabled={busy || blob.status !== 'ready'}>
            分享
          </Button>
        </div>
      </footer>

      <Sheet
        open={analysisOpen}
        onClose={() => setAnalysisOpen(false)}
        surface="paper"
        className={s.appleSheet}
        title="本场分析"
        subtitle="基于记录数据，不是 AI 看动作"
      >
        {analysis.length > 0 ? (
          <ul className={s.analysisList}>
            {analysis.map((ins) => (
              <li key={ins.id} className={s.analysisItem}>
                <span className={`${s.analysisKind} ${s[ins.kind]}`}>
                  {ins.kind === 'watch' ? '留意' : ins.kind === 'good' ? '不错' : '观察'}
                </span>
                <h3 className={s.analysisTitle}>{ins.title}</h3>
                <p className={s.analysisBody}>{ins.body}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.analysisEmpty}>
            记录还不够，先多爬几次。没有数据的时候硬夸你，那叫忽悠。
          </p>
        )}
        <Link to="/insights" className={s.analysisAll} onClick={() => setAnalysisOpen(false)}>
          看完整分析 →
        </Link>
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        danger
        title="删除这段视频?"
        message="删了就从这台手机上消失，找不回来。备份 JSON 里也没有视频文件，换手机一样回不来。"
        confirmText="删除"
        cancelText="再想想"
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>,
    document.body,
  );
}
