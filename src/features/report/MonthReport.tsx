import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { computeBananaRank } from '@/lib/bananaRank';
import { currentYM, monthCn, splitYM } from '@/lib/date';
import { BabyBanana, BigBananaSpark, haptic } from '@/ui';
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
 * 香蕉攀岩月度报告：7 张圆角故事卡左右点按/滑动切换。
 * 全屏 fixed 覆盖 AppShell 的底部导航(portal 到 body)。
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
  const rank = useMemo(() => computeBananaRank(sessions), [sessions]);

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

  // 全屏战报期间锁住背后的页面滚动
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const go = useCallback(
    (d: number) => {
      setIndex((i) => {
        const next = Math.min(cardCount - 1, Math.max(0, i + d));
        if (next !== i) haptic('light');
        return next;
      });
    },
    [cardCount],
  );

  const back = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  }, [navigate]);

  const switchMonth = useCallback(
    (target: string | null) => {
      if (target) {
        haptic('light');
        navigate(`/report/${target}`, { replace: true });
      }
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

  const openPoster = useCallback(() => {
    haptic('medium');
    setPosterOpen(true);
  }, []);

  const view: ReportView = useMemo(
    () => ({ ym, st, title, rank, dayCounts, sessions, active: false, onPoster: openPoster }),
    [ym, st, title, rank, dayCounts, sessions, openPoster],
  );
  const cards = useMemo(() => buildCards(view, index), [view, index]);
  const posterData = useMemo(() => posterDataFromMonth(st, title, rank), [st, title, rank]);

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
    <div className={s.root} role="region" aria-label="MiGo 香蕉派月度报告">
      <div className={s.bar}>
        <button type="button" className={s.iconBtn} onClick={back} aria-label="返回">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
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
            <BigBananaSpark size={12} />
            <span>海报</span>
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
              onClick={() => {
                haptic('light');
                setIndex(i);
              }}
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
          <div className={s.emptyCard}>
            <div className={s.emptyEmblem} aria-hidden="true">
              <BabyBanana size={110} floating />
            </div>
            <span className={s.emptyKicker}>SEND IT. · {ym}</span>
            <h1 className={s.emptyTitle}>这个月墙上还没有你</h1>
            <p className={s.emptyText}>
              小岩猴还在岩壁底下等你热身呢。去记上一条新线，或者切换回有记录的月份看看高光时刻。
            </p>
            <div className={s.emptyActions}>
              <button type="button" className={s.emptyBtn} onClick={() => navigate('/log')}>
                去记录一条
              </button>
              {months[0] && months[0] !== ym ? (
                <button type="button" className={s.emptyBtnGhost} onClick={() => switchMonth(months[0])}>
                  看 {monthCn(months[0])} 月报
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      <PosterSheet
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        data={posterData}
        heading={`MiGo 香蕉派 · ${month} 月海报`}
      />
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}

export default MonthReport;
