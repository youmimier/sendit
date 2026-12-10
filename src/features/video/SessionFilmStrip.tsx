import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '@/store';
import { gradeLabel } from '@/lib/grades';
import HoldIcon from '@/ui/HoldIcon';
import { useToast } from '@/ui/Toast';
import type { Session } from '@/types';
import AddVideoSheet from './AddVideoSheet';
import VideoViewer from './VideoViewer';
import { formatDuration } from './format';
import s from './SessionFilmStrip.module.css';

export interface SessionFilmStripProps {
  session: Session;
}

/** 一次攀岩详情里的视频条：纯本地回看，支持给本场拍一段/选一段。 */
export default function SessionFilmStrip({ session }: SessionFilmStripProps) {
  const videos = useStore((st) => st.videos);
  const videosReady = useStore((st) => st.videosReady);
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const clips = videos.filter((v) => v.sessionId === session.id);
  const viewing = clips.find((v) => v.id === viewingId) ?? null;

  return (
    <section className={s.wrap} aria-label="本场视频">
      <div className={s.head}>
        <h2 className={s.title}>本场视频</h2>
        <span className={s.hint}>
          {videosReady ? (clips.length ? `${clips.length} 段 · 仅本机` : '仅本机') : '翻相册中…'}
        </span>
        <Link to="/videos" className={s.allLink}>全部视频 →</Link>
      </div>
      <div className={s.strip}>
        {clips.map((c) => {
          const climb = c.climbId ? session.climbs.find((x) => x.id === c.climbId) : undefined;
          const sub = climb ? (climb.name || gradeLabel(climb.grade)) : '整场';
          return (
            <button
              key={c.id}
              type="button"
              className={s.card}
              onClick={() => setViewingId(c.id)}
              aria-label={`播放视频，${sub}`}
            >
              <span className={s.thumb}>
                {c.thumbDataUrl ? (
                  <img src={c.thumbDataUrl} alt="" className={s.img} />
                ) : (
                  <span className={s.fallback} aria-hidden="true">
                    <HoldIcon shape="jug" color="var(--text-2)" size={28} />
                  </span>
                )}
                {c.durationSec ? <em className={s.dur}>{formatDuration(c.durationSec)}</em> : null}
              </span>
              <span className={s.sub}>{sub}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={s.add}
          onClick={() => setAdding(true)}
          disabled={!videosReady}
        >
          <span className="sr-only">给这次攀岩加一段视频：</span>
          <span className={s.plus} aria-hidden="true">+</span>
          <span>拍一段</span>
        </button>
      </div>

      <AddVideoSheet
        open={adding}
        onClose={() => setAdding(false)}
        onImported={() => toast('视频存好了', { tone: 'paper' })}
        defaultSessionId={session.id}
      />
      <VideoViewer clip={viewing} onClose={() => setViewingId(null)} />
    </section>
  );
}
