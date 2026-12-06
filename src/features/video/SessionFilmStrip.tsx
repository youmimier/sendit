import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Session } from '@/types';
import { useStore } from '@/store';
import { gradeLabel } from '@/lib/grades';
import { HoldIcon } from '@/ui';
import { useToast } from '@/ui/Toast';
import AddVideoSheet from './AddVideoSheet';
import VideoViewer from './VideoViewer';
import { formatDuration } from './format';
import s from './SessionFilmStrip.module.css';

/**
 * 攀岩详情页的视频胶片条:这次攀岩拍的每一段 + 末尾「+ 拍一段」。
 * 视频↔线路的关系只存在 VideoClip.climbId,这里不往线路行里塞,线路名当副标题。
 */
export default function SessionFilmStrip({ session }: { session: Session }) {
  const toast = useToast();
  const videos = useStore((st) => st.videos);
  const videosReady = useStore((st) => st.videosReady);
  const [adding, setAdding] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const clips = useMemo(
    () => videos.filter((v) => v.sessionId === session.id).sort((a, b) => a.createdAt - b.createdAt),
    [videos, session.id],
  );
  const viewing = clips.find((c) => c.id === viewingId) ?? null;

  return (
    <section className={s.wrap} aria-label="这次攀岩的视频">
      <div className={s.head}>
        <h2 className={s.title}>视频</h2>
        <span className={s.hint}>{videosReady ? (clips.length ? `${clips.length} 段 · 只在这台手机上` : '只在这台手机上') : '翻相册中…'}</span>
        <Link to="/videos" className={s.allLink}>全部视频 →</Link>
      </div>
      <div className={s.strip}>
        {clips.map((c, i) => {
          const climb = c.climbId ? session.climbs.find((x) => x.id === c.climbId) : undefined;
          const sub = climb ? (climb.name || gradeLabel(climb.grade)) : '整场';
          return (
            <button
              key={c.id}
              type="button"
              className={s.card}
              style={{ transform: `rotate(${i % 2 ? 1.2 : -1.4}deg)` }}
              onClick={() => setViewingId(c.id)}
              aria-label={`播放视频,${sub}`}
            >
              <span className={s.thumb}>
                {c.thumbDataUrl ? (
                  <img src={c.thumbDataUrl} alt="" className={s.img} />
                ) : (
                  <span className={s.fallback} aria-hidden="true">
                    <HoldIcon shape="jug" color="rgba(242, 238, 227, 0.35)" size={30} />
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
          <span className="sr-only">给这次攀岩加一段视频:</span>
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
