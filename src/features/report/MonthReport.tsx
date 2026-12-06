import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { currentYM, monthCn, splitYM } from '@/lib/date';
import { HoldIcon, Marquee, Scribble, Sticker } from '@/ui';
import { PosterSheet, posterDataFromMonth } from '@/features/poster';
import { monthStats } from '@/lib/stats';
import { monthTitle } from './title';
import { buildCards, type ReportView } from './cards';
import s from './MonthReport.module.css';

const YM_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const SWIPE_MIN = 48;

export interface MonthReportProps {
  /** 路由参数 /report/:ym;不合法时回退到最近有数据(否则当月) */
  ymParam?: string;
}

/**
 * 月度战报:7 张竖版故事卡,左右点按 / 滑动切换。
 * 全屏 fixed 覆盖 AppShell 的底部导航(路由外壳由 W1 维护,这里不改它)。
 */
export function MonthReport({ ymParam }: MonthReportProps) {
  const sessions = useStore((st) => st.sessions);
  const navigate = useNavigate();

  const months = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((ses) => set.add(ses.date.slice(0, 7)));
    return [...set].sort().reverse();
  }, [sessions]);

  const fallback = months[0] ?? currentYM();
  const ym = ymParam && YM_RE.test(ymParam) ? ymParam : fallback;
  const hasMonth = useMemo(() => sessions.some((ses) => ses.date.slice(0, 7) === ym), [sessions, ym]);

  const st = useMemo(() => monthStats(sessions, ym), [sessions, ym]);
  const title = useMemo(() => monthTitle(st), [st]);

  // 日历用真实记录;stats 给出的活跃日做兜底(开发期 mock 与真实数据可能不一致)
  const dayCounts = useMemo(() => {
    const map: Record<string, number> = {};
    sessions.forEach((ses) => {
      if (ses.date.slice(0, 7) !== ym) return;
      map[ses.date] = (map[ses.date] ?? 0) + ses.climbs.length;
    });
    st.days.forEach((d) => {
      if (map[d] == null) map[d] = 1;
    });
    return map;
  }, [sessions, ym, st]);

  const [index, setIndex] = useState(0);
  const [posterOpen, setPosterOpen] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const cardCount = hasMonth ? 7 : 1;

  useEffect(() => {
    setIndex(0);
  }, [ym]);

  // 全屏战报期间锁住背后的页面滚动(portal 到 body,脱离 AppShell 的 z-index 上下文)
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const go = useCallback(
    (d: number) => {
      setIndex((i) => Math.min(cardCount - 1, Math.max(0, i + d)));
    },
    [cardCount],
  );

  const back = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  }, [navigate]);

  const switchMonth = useCallback(
    (target: string | null) => {
      if (target) navigate(`/report/${target}`, { replace: true });
    },
    [navigate],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (posterOpen) return;
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, back, posterOpen]);

  const openPoster = useCallback(() => setPosterOpen(true), []);

  const view: ReportView = useMemo(
    () => ({ ym, st, title, dayCounts, sessions, active: false, onPoster: openPoster }),
    [ym, st, title, dayCounts, sessions, openPoster],
  );
  const cards = useMemo(() => buildCards(view, index), [view, index]);
  const posterData = useMemo(() => posterDataFromMonth(st, title), [st, title]);

  const older = months.find((m) => m < ym) ?? null;
  const newer = [...months].reverse().find((m) => m > ym) ?? null;
  const { year, month } = splitYM(ym);

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1);
  };

  const onClickViewport = (e: MouseEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement;
    if (el.closest('button,a,input,textarea,label')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const r = (e.clientX - rect.left) / rect.width;
    if (r > 0.7) go(1);
    else if (r < 0.25) go(-1);
  };

  const content = (
    <div className={s.root} role="region" aria-label="月度战报">
      <div className={s.bar}>
        <button type="button" className={s.iconBtn} onClick={back} aria-label="返回">
          ←
        </button>

        <div className={s.monthSwitch}>
          <button
            type="button"
            className={s.monthArrow}
            onClick={() => switchMonth(older)}
            disabled={!older}
            aria-label="上一个月"
          >
            ‹
          </button>
          <span className={s.monthLabel}>
            {year} 年 {month} 月
          </span>
          <button
            type="button"
            className={s.monthArrow}
            onClick={() => switchMonth(newer)}
            disabled={!newer}
            aria-label="下一个月"
          >
            ›
          </button>
        </div>

        {hasMonth ? (
          <button type="button" className={s.posterBtn} onClick={openPoster}>
            海报
          </button>
        ) : (
          <span className={s.barSpacer} />
        )}
      </div>

      {hasMonth && (
        <div className={s.segments} role="tablist" aria-label="战报卡片">
          {Array.from({ length: cardCount }, (_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`第 ${i + 1} 张`}
              className={s.segBtn}
              onClick={() => setIndex(i)}
            >
              <span className={`${s.seg} ${i < index ? s.segDone : ''} ${i === index ? s.segOn : ''}`} />
            </button>
          ))}
        </div>
      )}

      {hasMonth ? (
        <div className={s.viewport} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClick={onClickViewport}>
          <div className={s.track} style={{ transform: `translate3d(${-index * 100}%, 0, 0)` }}>
            {cards.map((card, i) => (
              <div key={i} className={s.slide} aria-hidden={i !== index}>
                {card}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className={s.empty}>
          <div className={s.emptyBody}>
            <div className={s.emptyArt} aria-hidden="true">
              <span className={s.emptyZeroWrap}>
                <span className={s.emptyZero}>0</span>
                <Scribble kind="circle" color="var(--c-orange)" weight={7} className={s.emptyZeroCircle} />
              </span>
              <span className={s.emptyHoldA}>
                <HoldIcon shape="hive" color="var(--c-blue)" size={64} />
              </span>
              <span className={s.emptyHoldB}>
                <HoldIcon shape="sloper" color="var(--c-blue)" size={44} />
              </span>
              <span className={s.emptySticker}>
                <Sticker tone="paper" rotate={-7}>
                  本月空手
                </Sticker>
              </span>
            </div>

            <span className={s.emptyKicker}>NO RECORDS · {ym}</span>
            <h1 className={s.emptyTitle}>这个月墙上没有你</h1>
            <p className={s.emptyText}>
              岩点不会跑。去补录一次,或者等下个月把场子找回来 —— 反正墙一直在。
            </p>
            <div className={s.emptyActions}>
              <button type="button" className={s.emptyBtn} onClick={() => navigate('/log')}>
                去记录一条
              </button>
              {months[0] && months[0] !== ym ? (
                <button type="button" className={s.emptyBtnGhost} onClick={() => switchMonth(months[0])}>
                  看 {splitYM(months[0]).year} 年 {splitYM(months[0]).month} 月
                </button>
              ) : (
                <button type="button" className={s.emptyBtnGhost} onClick={back}>
                  返回
                </button>
              )}
            </div>
          </div>

          <div className={s.emptyTape}>
            <Marquee tone="neon" rotate={-2} speed={18} items={['NO CLIMBS', 'SEND IT. 岩记', '下个月见']} />
          </div>
        </div>
      )}

      {posterOpen && (
        <PosterSheet
          open={posterOpen}
          onClose={() => setPosterOpen(false)}
          data={posterData}
          heading={`${monthCn(ym)}战报海报`}
        />
      )}
    </div>
  );

  // 必须 portal 到 body:AppShell 的 .main 有 z-index:1 的独立堆叠上下文,
  // 留在里面再怎么调 z-index 也盖不过 BottomNav(500)。
  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}

export default MonthReport;
