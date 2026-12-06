import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/store';
import { gradeLabel } from '@/lib/grades';
import { monthCn, monthEn, splitYM, weekdayCn } from '@/lib/date';
import { cleanupOrphansWhenReady, estimateUsage, type StorageUsage } from '@/lib/videoStore';
import { loadVideoMeta, saveVideoMeta } from '@/lib/videoMeta';
import { HoldIcon, Marquee, Sticker } from '@/ui';
import Button from '@/ui/Button';
import AddVideoSheet from '@/features/video/AddVideoSheet';
import VideoViewer from '@/features/video/VideoViewer';
import { formatBytes, formatDuration, splitDate } from '@/features/video/format';
import { groupVideos } from '@/features/video/group';
import type { VideoClip } from '@/types';
import s from './Videos.module.css';

const PAGE_SIZE = 24;

/** 相册:按月 → 按天/岩馆自动归档的攀岩视频。 */
export default function VideosPage() {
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
    if (videosLoad === 'pending') return; // 元数据还没读回,此刻 store.videos 是空的
    refreshUsage();
    // 清掉"有文件没记录"的过期孤儿(删过攀岩 / 导入过备份)。
    // videosLoad !== 'ok' 时一律不清;有效集合为空(用户真删光了)时才允许清,
    // 刚写入的文件由宽限期保护,不会误删另一个标签页正在导入的视频。
    const ids = useStore.getState().videos.map((v) => v.id);
    cleanupOrphansWhenReady(videosLoad, ids).catch(() => undefined);
  }, [refreshUsage, videosLoad]);

  useEffect(() => {
    // 元数据没落盘的提示要一直留着(带「再试一次」),不能被自动消失的 flash 带走
    if (!flash || metaPendingId) return;
    const t = window.setTimeout(() => setFlash(null), 4200);
    return () => window.clearTimeout(t);
  }, [flash, metaPendingId]);

  /** 元数据没写进 IndexedDB 时的补救:再写一次并读回校验 */
  const retryMeta = useCallback(async () => {
    if (!metaPendingId) return false;
    try {
      await saveVideoMeta(useStore.getState().videos);
    } catch {
      // 写失败也继续读回校验,下面按结果给文案
    }
    const list = await loadVideoMeta();
    const ok = !!list?.some((v) => v.id === metaPendingId);
    if (ok) {
      setMetaPendingId(null);
      setFlash('记录补存成功了。');
    } else {
      setFlash('记录还是没写进手机存储。先删几段旧的,再点「再试一次」。');
    }
    return ok;
  }, [metaPendingId]);

  // 页面重新可见 / 回到前台时自动再试一次(用户可能刚去清理了空间)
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
      setFlash('视频进相册了,但记录没写进手机存储。先删几段旧的腾点空间,再点「再试一次」。');
    } else {
      setMetaPendingId(null);
      setFlash(
        info.persisted
          ? '视频存好了,只在这台手机上。'
          : '视频存好了 —— 但浏览器没给持久化存储。把「岩记」添加到主屏幕,系统更不容易清理它。',
      );
    }
  };

  let budget = shown;

  return (
    <div className={s.page}>
      <header className={s.head}>
        <span className={s.kicker}>CLIP ROLL · 相册</span>
        <h1 className={s.title}>爬过的那些段</h1>
        <div className={s.headRow}>
          <span className={s.count}>{videosReady ? `${total} 段视频` : '读取中…'}</span>
          {videosReady && usage && usage.quota > 0 && (
            <span className={s.usage} title="整个网站在这个浏览器里占用的空间,不只是视频">
              本站已用 {formatBytes(usage.usage)} / {formatBytes(usage.quota)}
            </span>
          )}
          <Button variant="neon" shadow="neon" size="md" onClick={() => setAdding(true)} disabled={!videosReady}>
            添加视频
          </Button>
        </div>
        {videosReady && total > 0 && <p className={s.videoBytes}>视频文件共 {formatBytes(videoBytes)}</p>}
        {videosReady && usedPct >= 0.8 && (
          <div className={s.spaceWarn}>
            <Sticker tone="orange" rotate={-4} size="sm">
              空间快满了
            </Sticker>
            <span>删几段旧的,或者先把它们分享/下载到系统相册。</span>
          </div>
        )}
        <p className={s.disclaimer}>视频只存在这台手机上;备份 JSON 不含视频文件。</p>
      </header>

      {flash && (
        <div className={s.flash} role="status">
          {flash}
          {metaPendingId && (
            <button type="button" className={s.retryBtn} onClick={() => void retryMeta()}>
              再试一次
            </button>
          )}
        </div>
      )}

      {!videosReady ? (
        <div className={s.loading} role="status" aria-live="polite">
          <span className={s.loadingDot} aria-hidden="true" />
          <p className={s.loadingText}>正在翻相册…</p>
          <p className={s.loadingHint}>视频记录存在手机本地,第一次打开要读一会儿</p>
        </div>
      ) : total === 0 ? (
        <div className={s.empty}>
          <div className={s.emptyArt} aria-hidden="true">
            <span className={s.emptySticker}>
              <Sticker tone="paper" rotate={-6}>
                还没录
              </Sticker>
            </span>
            <span className={s.emptyHoldA}>
              <HoldIcon shape="round" color="var(--c-neon)" size={72} />
            </span>
            <span className={s.emptyHoldB}>
              <HoldIcon shape="hive" color="var(--c-blue)" size={48} />
            </span>
          </div>
          <h2 className={s.emptyTitle}>一段视频都没有</h2>
          <p className={s.emptyText}>
            下次爬完别急着走 —— 把那条磨了很久的线录下来,回看的时候你会发现自己是真慢。
          </p>
          <Button variant="neon" shadow="neon" onClick={() => setAdding(true)}>
            添加第一段
          </Button>
          <div className={s.emptyTape}>
            <Marquee tone="neon" rotate={-2} speed={20} items={['NO CLIPS', 'SEND IT. 岩记', '先录一段']} />
          </div>
        </div>
      ) : (
        <div className={s.list}>
          {months.map((m) => (
            <section key={m.ym} className={s.month} aria-label={`${m.ym} 的视频`}>
              <h2 className={s.monthTitle}>
                <span className={s.monthEn}>{monthEn(m.ym)}</span>
                <span className={s.monthCn}>
                  {splitYM(m.ym).year} · {monthCn(m.ym)} · {m.count} 段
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
                      <span className={s.dayNum}>{String(Number(day.date.slice(8, 10))).padStart(2, '0')}</span>
                      <span className={s.dayMeta}>
                        <b>{weekdayCn(day.date)}</b>
                        <span>{day.gym ?? '未记岩馆'}</span>
                      </span>
                    </div>
                    <div className={s.grid}>
                      {items.map((it, i) => (
                        <button
                          key={it.clip.id}
                          type="button"
                          className={s.card}
                          style={{ transform: `rotate(${i % 2 ? 1.4 : -1.8}deg)` }}
                          onClick={() => setViewingId(it.clip.id)}
                        >
                          {/* 卡片上只看得到时长/大小,日期和岩馆得补一句,否则同一天几段分不清 */}
                          <span className="sr-only">{`${label}${day.gym ? ` ${day.gym}` : ''}的视频:`}</span>
                          <span className={s.tape} aria-hidden="true" />
                          <span className={s.thumb}>
                            {it.clip.thumbDataUrl ? (
                              <img src={it.clip.thumbDataUrl} alt="" loading="lazy" className={s.thumbImg} />
                            ) : (
                              <span className={s.thumbFallback} aria-hidden="true">
                                <HoldIcon shape="jug" color="rgba(242, 238, 227, 0.35)" size={40} />
                              </span>
                            )}
                            {it.clip.durationSec ? (
                              <em className={s.duration}>{formatDuration(it.clip.durationSec)}</em>
                            ) : null}
                            {it.grade !== undefined && <em className={s.grade}>{gradeLabel(it.grade)}</em>}
                          </span>
                          <span className={s.meta}>
                            <span className={s.size}>{formatBytes(it.clip.sizeBytes)}</span>
                            <span className={s.cardTag}>
                              {it.climbName ?? (it.grade !== undefined ? '线路视频' : '整场')}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          ))}
          {more && <div ref={sentinelRef} className={s.sentinel} aria-hidden="true" />}
          {more && (
            <button
              type="button"
              className={s.moreBtn}
              onClick={() => setVisible((v) => Math.min(total, v + PAGE_SIZE))}
            >
              再看 {Math.min(PAGE_SIZE, total - shown)} 段
            </button>
          )}
        </div>
      )}

      <AddVideoSheet open={adding} onClose={() => setAdding(false)} onImported={onImported} />
      <VideoViewer
        clip={viewing}
        onClose={() => {
          setViewingId(null);
          refreshUsage(); // 删了视频之后已用空间要重算
        }}
      />
    </div>
  );
}
