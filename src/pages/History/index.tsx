import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { VideoClip } from '@/types';
import { useStore } from '@/store';
import { monthCn, monthEn, splitYM } from '@/lib/date';
import { BabyBanana, ClimberBanana } from '@/ui/BananaMascots';
import EmptyState from '@/ui/EmptyState';
import PageHeader from '@/ui/PageHeader';
import SegmentedControl from '@/ui/SegmentedControl';
import { haptic } from '@/ui/haptic';
import { useDemoPreview } from '@/features/log';
import SessionTicket from './SessionTicket';
import {
  HISTORY_FILTERS,
  extractGymFilters,
  filterSessions,
  filterSessionsByGym,
  filterSessionsByQuery,
  groupByMonth,
  type HistoryFilter,
} from './filters';
import s from './HistoryPage.module.css';

export default function HistoryPage() {
  useDemoPreview();
  const navigate = useNavigate();
  const sessions = useStore((st) => st.sessions);
  const videos = useStore((st) => st.videos);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [gymFilter, setGymFilter] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const climbTotal = useMemo(() => sessions.reduce((n, x) => n + x.climbs.length, 0), [sessions]);
  const gymOptions = useMemo(() => extractGymFilters(sessions, 12), [sessions]);
  const activeGym = useMemo(
    () => (gymFilter && gymOptions.some((g) => g.key === gymFilter) ? gymFilter : null),
    [gymFilter, gymOptions],
  );

  // 预先按 sessionId 索引视频，避免每个卡片重复遍历 videos 数组，保证 130 场 60fps
  const videosBySession = useMemo(() => {
    const map = new Map<string, VideoClip[]>();
    for (const v of videos) {
      const list = map.get(v.sessionId);
      if (list) list.push(v);
      else map.set(v.sessionId, [v]);
    }
    return map;
  }, [videos]);

  const filtered = useMemo(() => {
    const byCore = filterSessions(sessions, filter);
    const byGym = filterSessionsByGym(byCore, activeGym);
    return filterSessionsByQuery(byGym, query);
  }, [sessions, filter, activeGym, query]);
  const groups = useMemo(() => groupByMonth(filtered), [filtered]);

  const subtitle =
    sessions.length > 0
      ? `${sessions.length} 次出勤 · ${climbTotal} 条线路${videos.length > 0 ? ` · ${videos.length} 段视频` : ''}`
      : '每次上墙的汗水与突破，都写进 MiGo 香蕉派';

  return (
    <div className={s.page}>
      <button
        type="button"
        className={s.backPill}
        onClick={() => {
          haptic('light');
          if (window.history.length > 1) navigate(-1);
          else navigate('/sports');
        }}
      >
        ‹ 返回
      </button>

      <PageHeader
        leading={
          <span className={s.headerMascot} aria-hidden="true">
            <ClimberBanana size={40} />
          </span>
        }
        kicker="MIGO · 攀岩日记"
        title="攀岩日记"
        subtitle={subtitle}
      />

      <SegmentedControl
        label="历史与换线日历"
        active="/history"
        items={[
          { to: '/history', label: '历史' },
          { to: '/calendar', label: '换线日历' },
        ]}
        className={s.seg}
      />

      {sessions.length >= 5 && (
        <div className={s.searchWrap}>
          <input
            type="search"
            className={s.searchInput}
            value={query}
            placeholder="搜岩馆、线路名、备注或 V 级（如 屋檐 / V4）"
            aria-label="搜索攀岩日记"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className={s.searchClear}
              aria-label="清空搜索"
              onClick={() => {
                haptic('light');
                setQuery('');
              }}
            >
              ×
            </button>
          )}
        </div>
      )}

      {sessions.length > 0 && (
        <div className={s.filters} role="group" aria-label="筛选攀岩记录">
          {HISTORY_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`${s.filter} ${filter === f.key ? s.filterOn : ''}`}
              aria-pressed={filter === f.key}
              onClick={() => {
                haptic('light');
                setFilter(f.key);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {gymOptions.length >= 2 && (
        <div className={s.gymBar} role="group" aria-label="按岩馆筛选">
          <button
            type="button"
            className={`${s.gymChip} ${activeGym === null ? s.gymChipOn : ''}`}
            aria-pressed={activeGym === null}
            onClick={() => {
              haptic('light');
              setGymFilter(null);
            }}
          >
            不限岩馆
          </button>
          {gymOptions.map((g) => {
            const on = activeGym === g.key;
            return (
              <button
                key={g.key}
                type="button"
                className={`${s.gymChip} ${on ? s.gymChipOn : ''}`}
                aria-pressed={on}
                onClick={() => {
                  haptic('light');
                  setGymFilter(on ? null : g.key);
                }}
              >
                <span className={s.gymChipName}>{g.display}</span>
                <span className={s.gymChipCount}>{g.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {groups.length === 0 ? (
        <div className={s.emptyWrap}>
          {sessions.length === 0 ? (
            <EmptyState
              icon={<BabyBanana size={108} floating />}
              title="攀岩日记还是空的"
              description="进馆爬一条，你的第一篇攀岩日记就开张了。"
              actionLabel="去上墙打卡"
              onAction={() => navigate('/log')}
            />
          ) : (
            <EmptyState
              icon={<BabyBanana size={108} floating />}
              title="这个筛选下没有日记"
              description="换个日期、难度或岩馆条件，或者看看全部日记。"
              actionLabel="看全部日记"
              onAction={() => {
                setFilter('all');
                setGymFilter(null);
                setQuery('');
              }}
            />
          )}
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.ym} className={s.group} aria-label={`${g.ym} 的记录`}>
            <h2 className={s.monthTitle}>
              <span className={s.monthEn}>{monthEn(g.ym)}</span>
              <span className={s.monthCn}>
                {splitYM(g.ym).year} · {monthCn(g.ym)} · {g.sessions.length} 次
              </span>
            </h2>
            <div className={s.timeline}>
              {g.sessions.map((session, i) => (
                <SessionTicket
                  key={session.id}
                  session={session}
                  clips={videosBySession.get(session.id)}
                  isLastInGroup={i === g.sessions.length - 1}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
