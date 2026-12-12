import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { gradeLabel } from '@/lib/grades';
import { monthCn, monthEn, splitYM, weekdayCn } from '@/lib/date';
import { cleanupOrphansWhenReady, estimateUsage, type StorageUsage } from '@/lib/videoStore';
import { loadVideoMeta, saveVideoMeta } from '@/lib/videoMeta';
import PageHeader from '@/ui/PageHeader';
import EmptyState from '@/ui/EmptyState';
import Card from '@/ui/Card';
import Button from '@/ui/Button';
import { BabyBanana, BigBananaMark } from '@/ui';
import { haptic } from '@/ui/haptic';
import AddVideoSheet from '@/features/video/AddVideoSheet';
import VideoViewer from '@/features/video/VideoViewer';
import { formatBytes, formatDuration, splitDate } from '@/features/video/format';
import { groupVideos } from '@/features/video/group';
import type { VideoClip } from '@/types';
import s from './Videos.module.css';

const PAGE_SIZE = 24;

/** 苹果相册风格攀岩视频库：按月 → 按天/岩馆自动归档。 */
export default function VideosPage() {
  const navigate = useNavigate();
  const videos = useStore((st) => st.videos);
  const videosReady = useStore((st) => st.videosReady);
  const videosLoad = useStore((st) => st.videosLoad);
  const sessions = useStore((st) => st.sessions);

  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [adding, setAdding] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [metaPendingId, setMetaPendingId] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const refreshUsage = useCallback(() => {
    estimateUsage().then(setUsage).catch(() => setUsage(null));
  }, []);

  useEffect(() => {
    if (videosLoad === 'pending') return;
    refreshUsage();
    const ids = useStore.getState().videos.map((v) => v.id);
    cleanupOrphansWhenReady(videosLoad, ids).catch(() => undefined);
  }, [refreshUsage, videosLoad]);

  useEffect(() => {
    if (!flash || metaPendingId) return;
    const t = window.setTimeout(() => setFlash(null), 4200);
    return () => window.clearTimeout(t);
  }, [flash, metaPendingId]);

  const retryMeta = useCallback(async () => {
    if (!metaPendingId) return false;
    try {
      await saveVideoMeta(useStore.getState().videos);
    } catch {
      // 写失败也继续读回校验
    }
    const list = await loadVideoMeta();
    const ok = !!list?.some((v) => v.id === metaPendingId);
    if (ok) {
      setMetaPendingId(null);
      setFlash('记录补存成功了。');
    } else {
      setFlash('记录还是没写进手机存储。先删几段旧的，再点「再试一次」。');
    }
    return ok;
  }, [metaPendingId]);

  useEffect(() => {
    if (!metaPendingId) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void retryMeta();
    };
    const onFocus = () => void retryMeta();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [metaPendingId, retryMeta]);

  const months = useMemo(() => groupVideos(videos, sessions), [videos, sessions]);
  const total = videos.length;
  const videoBytes = useMemo(() => videos.reduce((n, v) => n + (v.sizeBytes || 0), 0), [videos]);
  const shown = Math.min(total, visible);
  const more = shown < total;

  useEffect(() => {
    if (!more) return;
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible((v) => Math.min(total, v + PAGE_SIZE));
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [more, total]);

  const viewing = videos.find((v) => v.id === viewingId) ?? null;
  const usedPct = usage && usage.quota > 0 ? usage.usage / usage.quota : 0;

  const onImported = (clip: VideoClip, info: { persisted: boolean; metaDurable: boolean }) => {
    refreshUsage();
    if (!info.metaDurable) {
      setMetaPendingId(clip.id);
      setFlash('视频进相册了，但记录没写进手机存储。先删几段旧的腾点空间，再点「再试一次」。');
    } else {
      setMetaPendingId(null);
      setFlash(
        info.persisted
          ? '视频存好了，只在这台手机上。'
          : '视频存好了 —— 但浏览器没给持久化存储。把「MiGo 香蕉派」添加到主屏幕，系统更不容易清理它。',
      );
    }
  };

  let budget = shown;

  return (
    <div className={s.page}>
      <button
        type="button"
        className={s.backPill}
        onClick={() => {
          haptic('light');
          if (window.history.length > 1) navigate(-1);
          else navigate('/me');
        }}
      >
        ‹ 返回
      </button>

      <PageHeader
        kicker="MIGO · ALBUM"
        title="视频相册"
        subtitle="本地私密相册，只存在这台手机上。"
        action={total > 0 ? (
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              haptic('light');
              setAdding(true);
            }}
            disabled={!videosReady}
          >
            添加视频
          </Button>
        ) : undefined}
      />

      {videosReady && (total > 0 || (usage && usage.quota > 0)) && (
        <div className={s.metaBar}>
          <span className={s.metaPill}>{total} 段视频</span>
          {total > 0 && <span className={s.metaPill}>共 {formatBytes(videoBytes)}</span>}
          {usage && usage.quota > 0 && (
            <span className={s.metaPill} title="整个网站在这个浏览器里占用的空间，不只是视频">
              已用 {formatBytes(usage.usage)} / {formatBytes(usage.quota)}
            </span>
          )}
        </div>
      )}

      {videosReady && usedPct >= 0.8 && (
        <Card variant="raised" pad="sm" className={s.spaceWarn} role="status">
          <span className={s.warnTag}>空间快满了</span>
          <span className={s.warnText}>删几段旧的，或者先把它们分享/下载到系统相册。</span>
        </Card>
      )}

      {flash && (
        <Card variant="raised" pad="sm" className={s.flash} role="status">
          <p className={s.flashText}>{flash}</p>
          {metaPendingId && (
            <Button variant="secondary" size="md" onClick={() => void retryMeta()}>
              再试一次
            </Button>
          )}
        </Card>
      )}

      {!videosReady ? (
        <Card variant="raised" pad="md" className={s.loading} role="status" aria-live="polite">
          <BabyBanana size={72} floating />
          <p className={s.loadingText}>正在翻相册…</p>
          <p className={s.loadingHint}>视频记录存在本机存储，首次打开稍等片刻</p>
        </Card>
      ) : total === 0 ? (
        <EmptyState
          icon={<BabyBanana size={104} floating />}
          title="相册还是空的"
          description="把那条磨了很久终于完攀的线路录下来，回看才发现自己多稳。"
          actionLabel="添加第一段视频"
          onAction={() => {
            haptic('light');
            setAdding(true);
          }}
        />
      ) : (
        <div className={s.list}>
          {months.map((m) => {
            if (budget <= 0) return null;
            return (
              <section key={m.ym} className={s.month} aria-label={`${m.ym} 的视频`}>
                <h2 className={s.monthTitle}>
                  <span className={s.monthCn}>
                    {splitYM(m.ym).year} 年 {monthCn(m.ym)}
                  </span>
                  <span className={s.monthMeta}>
                    {monthEn(m.ym)} · {m.count} 段
                  </span>
                </h2>
                {m.days.map((day) => {
                  if (budget <= 0) return null;
                  const items = day.items.slice(0, budget);
                  budget -= items.length;
                  const { label } = splitDate(day.date);
                  return (
                    <div key={`${day.date}-${day.gym ?? ''}`} className={s.day}>
                      <div className={s.dayHead}>
                        <span className={s.dayBadge}>
                          {String(Number(day.date.slice(8, 10))).padStart(2, '0')}
                        </span>
                        <span className={s.dayMeta}>
                          <b>{weekdayCn(day.date)}</b>
                          <span>{day.gym ?? '未记岩馆'}</span>
                        </span>
                      </div>
                      <div className={s.grid}>
                        {items.map((it) => (
                          <button
                            key={it.clip.id}
                            type="button"
                            className={s.card}
                            onClick={() => {
                              haptic('light');
                              setViewingId(it.clip.id);
                            }}
                          >
                            <span className="sr-only">{`${label}${day.gym ? ` ${day.gym}` : ''}的视频：`}</span>
                            <span className={s.thumb}>
                              {it.clip.thumbDataUrl ? (
                                <img src={it.clip.thumbDataUrl} alt="" loading="lazy" className={s.thumbImg} />
                              ) : (
                                <span className={s.thumbFallback} aria-hidden="true">
                                  <BigBananaMark size={38} subtle />
                                </span>
                              )}
                              {it.grade !== undefined && (
                                <em className={s.grade}>{gradeLabel(it.grade)}</em>
                              )}
                              {it.clip.durationSec ? (
                                <em className={s.duration}>{formatDuration(it.clip.durationSec)}</em>
                              ) : null}
                            </span>
                            <span className={s.meta}>
                              <span className={s.cardTag}>
                                {it.climbName ?? (it.grade !== undefined ? '线路视频' : '整场记录')}
                              </span>
                              <span className={s.size}>{formatBytes(it.clip.sizeBytes)}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </section>
            );
          })}
          {more && <div ref={sentinelRef} className={s.sentinel} aria-hidden="true" />}
          {more && (
            <Button
              variant="secondary"
              size="md"
              full
              onClick={() => setVisible((v) => Math.min(total, v + PAGE_SIZE))}
            >
              再看 {Math.min(PAGE_SIZE, total - shown)} 段
            </Button>
          )}
        </div>
      )}

      <AddVideoSheet open={adding} onClose={() => setAdding(false)} onImported={onImported} />
      <VideoViewer
        clip={viewing}
        onClose={() => {
          setViewingId(null);
          refreshUsage();
        }}
      />
    </div>
  );
}
