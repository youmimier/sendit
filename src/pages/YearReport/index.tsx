import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '@/store';
import { availableYears, yearStats, type YearStats } from '@/lib/yearStats';
import { computeBananaRank, type BananaMascotKind, type BananaRankResult } from '@/lib/bananaRank';
import { gradeLabel } from '@/lib/grades';
import { useImmersive } from '@/layout/AppShell';
import {
  BabyBanana,
  BananaClimbLogo,
  Button,
  ClimberBanana,
  EmptyState,
  WarriorBanana,
  haptic,
} from '@/ui';
import YearPosterSheet from './YearPosterSheet';
import s from './YearReport.module.css';

interface StorySlide {
  key: string;
  label: string;
  theme: 'banana' | 'paper' | 'mint' | 'ink';
  render: () => React.ReactNode;
}

function Mascot({ kind, size = 126 }: { kind: BananaMascotKind; size?: number }) {
  if (kind === 'baby') return <BabyBanana size={size} floating />;
  if (kind === 'warrior') return <WarriorBanana size={size} floating />;
  return <ClimberBanana size={size} floating />;
}

function buildSlides(stat: YearStats, rank: BananaRankResult, onOpenPoster: () => void): StorySlide[] {
  const maxMonthClimbs = Math.max(1, ...stat.monthly.map((m) => m.climbs));
  const scoredMonths = stat.monthly.filter((m) => m.avgScore !== null);
  const maxScore = Math.max(1, ...scoredMonths.map((m) => m.avgScore ?? 0));

  const coverSlide: StorySlide = {
    key: 'cover',
    label: '封面',
    theme: 'banana',
    render: () => (
      <>
        <div className={s.cardTop}>
          <span className={s.brandChip}>
            <BananaClimbLogo size="sm" />
          </span>
          <span className={s.yearTag}>{stat.year}</span>
        </div>

        <div className={s.cardCenter}>
          <Mascot kind={rank.tier.mascot} size={132} />
          <span className={s.rankPill}>Lv.{rank.tier.level} {rank.tier.title}</span>
          <h1 className={s.heroTitle}>{stat.year} MiGo 香蕉派年报</h1>
          <p className={s.heroSub}>
            {stat.isCompact
              ? `${stat.year} 年记下了 ${stat.sessions} 次上墙，每一次都算数`
              : `${stat.year} YEAR IN REVIEW · 全年战绩回顾`}
          </p>
        </div>

        <div className={s.statGrid4}>
          <div className={s.statBox}>
            <span className={s.statVal}>{stat.sessions}</span>
            <span className={s.statLbl}>全年出勤(次)</span>
          </div>
          <div className={s.statBox}>
            <span className={s.statVal}>{stat.climbs}</span>
            <span className={s.statLbl}>累计线路(条)</span>
          </div>
          <div className={s.statBox}>
            <span className={s.statVal}>{stat.hardestSend !== null ? gradeLabel(stat.hardestSend) : '—'}</span>
            <span className={s.statLbl}>最高完攀</span>
          </div>
          <div className={s.statBox}>
            <span className={s.statVal}>{Math.round(stat.sendRate * 100)}%</span>
            <span className={s.statLbl}>全年完攀率</span>
          </div>
        </div>
      </>
    ),
  };

  const rhythmSlide: StorySlide = {
    key: 'rhythm',
    label: '节奏',
    theme: 'paper',
    render: () => (
      <>
        <span className={s.kicker}>02 · RHYTHM & STREAK</span>
        <div>
          <h2 className={s.heroTitle}>全年出勤节奏</h2>
          <p className={s.heroSub}>
            覆盖 {stat.activeMonths} 个月 · 最长连续 {stat.bestStreakWeeks} 周上墙
          </p>
        </div>

        <div className={s.bigMetric}>
          {stat.bestStreakWeeks}
          <span className={s.bigUnit}>周连击</span>
        </div>

        <div className={s.monthBars} aria-label="12 个月线路柱状图">
          {stat.monthly.map((m) => {
            const pct = m.climbs > 0 ? Math.max(12, Math.round((m.climbs / maxMonthClimbs) * 100)) : 4;
            return (
              <div key={m.month} className={s.barCol}>
                <div
                  className={`${s.barFill} ${m.climbs === 0 ? s.barFillEmpty : ''}`}
                  style={{ height: `${pct}%` }}
                />
                <span className={s.barLbl}>{m.month}</span>
              </div>
            );
          })}
        </div>

        <div className={`${s.infoCard} ${s.infoCardLight}`}>
          <div className={s.infoRow}>
            <span>最燃月份</span>
            <strong>
              {stat.bestMonth ? `${stat.bestMonth.month} 月（${stat.bestMonth.climbs} 条）` : '—'}
            </strong>
          </div>
          <div className={s.infoRow}>
            <span>总尝试把数</span>
            <strong>{stat.attempts} 把</strong>
          </div>
        </div>
      </>
    ),
  };

  const breakthroughSlide: StorySlide = {
    key: 'breakthrough',
    label: '破级',
    theme: 'mint',
    render: () => (
      <>
        <span className={s.kicker}>BREAKTHROUGH TIMELINE</span>
        <div>
          <h2 className={s.heroTitle}>
            {stat.breakthroughs.length > 0 ? '你的年度破级阶梯' : '每一次上墙都在蓄力'}
          </h2>
          <p className={s.heroSub}>
            {stat.hardestSend !== null
              ? `全年最高完攀 ${gradeLabel(stat.hardestSend)}${stat.hardestFlash !== null ? ` · 最高 FLASH ${gradeLabel(stat.hardestFlash)}` : ''}`
              : '完攀第一条线后，这里会记下你的破级轨迹'}
          </p>
        </div>

        <div className={s.timeline}>
          {stat.breakthroughs.slice(-5).map((b) => (
            <div key={`${b.date}-${b.grade}`} className={s.tlItem}>
              <span className={s.tlGrade}>{gradeLabel(b.grade)}</span>
              <div className={s.tlBody}>
                <span className={s.tlGym}>{b.gym}</span>
                <span className={s.tlDate}>{b.date}</span>
              </div>
              {b.isAllTimePB && <span className={s.pbBadge}>NEW PB</span>}
            </div>
          ))}
        </div>

        <p className={s.heroSub}>共记录 {stat.breakthroughs.length} 次难度台阶跃升</p>
      </>
    ),
  };

  const gymSlide: StorySlide = {
    key: 'gym',
    label: '主场',
    theme: 'paper',
    render: () => (
      <>
        <span className={s.kicker}>HOME GYM · 年度主场</span>
        <div className={s.cardCenter}>
          <ClimberBanana size={110} floating />
          <h2 className={s.heroTitle}>{stat.topGym?.name ?? '探索中的岩者'}</h2>
          <p className={s.heroSub}>
            {stat.topGym
              ? `今年在这里打卡 ${stat.topGym.sessions} 次（占全年 ${Math.round(stat.topGym.share * 100)}%）`
              : '下次上墙填上岩馆名，就能生成你的年度主场'}
          </p>
        </div>

        <div className={`${s.infoCard} ${s.infoCardLight}`}>
          <div className={s.infoRow}>
            <span>年度打卡岩馆数</span>
            <strong>{stat.uniqueGyms} 家</strong>
          </div>
          <div className={s.infoRow}>
            <span>主场累计线路</span>
            <strong>{stat.topGym?.climbs ?? 0} 条</strong>
          </div>
          {stat.grindiest && (
            <div className={s.infoRow}>
              <span>最磨的一条完攀</span>
              <strong>
                {gradeLabel(stat.grindiest.grade)} · {stat.grindiest.attempts} 把
              </strong>
            </div>
          )}
        </div>
      </>
    ),
  };

  const grindSlide: StorySlide = {
    key: 'grind',
    label: '高光',
    theme: 'ink',
    render: () => (
      <>
        <span className={s.kicker}>GRIND & FLASH · 磨线与闪电</span>
        <div className={s.cardCenter}>
          <WarriorBanana size={118} floating />
          <h2 className={s.heroTitle}>
            {stat.grindiest
              ? `磨了 ${stat.grindiest.attempts} 把终送 ${gradeLabel(stat.grindiest.grade)}`
              : `${stat.flashes} 条一把过 FLASH`}
          </h2>
          <p className={s.heroSub}>
            {stat.grindiest
              ? `${stat.grindiest.date} · ${stat.grindiest.gym}`
              : '每一次果断出手都写进了今年的肌肉记忆'}
          </p>
        </div>

        <div className={s.infoCard}>
          <div className={s.infoRow}>
            <span>全年 FLASH 完攀</span>
            <strong>{stat.flashes} 条（{Math.round(stat.flashRate * 100)}%）</strong>
          </div>
          <div className={s.infoRow}>
            <span>全年累计完攀</span>
            <strong>{stat.sends} / {stat.climbs} 条</strong>
          </div>
        </div>
      </>
    ),
  };

  const scoreSlide: StorySlide = {
    key: 'score',
    label: '评分',
    theme: 'paper',
    render: () => (
      <>
        <span className={s.kicker}>PERFORMANCE CURVE · 年度评分曲线</span>
        <div>
          <h2 className={s.heroTitle}>状态走势</h2>
          <p className={s.heroSub}>
            {stat.bestSession
              ? `年度巅峰场次：${stat.bestSession.date} · ${stat.bestSession.score} 分`
              : '多记录几场后将呈现月度评分趋势'}
          </p>
        </div>

        <div className={s.monthBars} aria-label="12 个月表现评分趋势">
          {stat.monthly.map((m) => {
            const pct = m.avgScore ? Math.max(14, Math.round((m.avgScore / maxScore) * 100)) : 4;
            return (
              <div key={m.month} className={s.barCol}>
                <div
                  className={`${s.barFill} ${m.avgScore === null ? s.barFillEmpty : ''}`}
                  style={{ height: `${pct}%` }}
                />
                <span className={s.barLbl}>{m.month}</span>
              </div>
            );
          })}
        </div>

        {stat.bestSession && (
          <div className={`${s.infoCard} ${s.infoCardLight}`}>
            <div className={s.infoRow}>
              <span>年度高光场次</span>
              <strong>{stat.bestSession.gym}</strong>
            </div>
            <div className={s.infoRow}>
              <span>当日战绩</span>
              <strong>
                {stat.bestSession.climbs} 条 · {stat.bestSession.sends} 完攀 · {stat.bestSession.score} 分
              </strong>
            </div>
          </div>
        )}
      </>
    ),
  };

  const outroSlide: StorySlide = {
    key: 'outro',
    label: '收官',
    theme: 'banana',
    render: () => (
      <>
        <div className={s.cardTop}>
          <span className={s.brandChip}>
            <BananaClimbLogo size="sm" />
          </span>
          <span className={s.yearTag}>Lv.{rank.tier.level}</span>
        </div>

        <div className={s.cardCenter}>
          <Mascot kind={rank.tier.mascot} size={136} />
          <span className={s.rankPill}>年度关键词</span>
          <h2 className={s.heroTitle}>{stat.personaTitle}</h2>
          <p className={s.heroSub}>{stat.personaSubtitle}</p>
        </div>

        <Button variant="primary" size="lg" full onClick={onOpenPoster}>
          ✦ 生成 {stat.year} 年度海报 PNG
        </Button>
      </>
    ),
  };

  // 全年 <5 次进馆显示简版 4 张卡，不硬凑 7 张
  if (stat.isCompact) {
    return [coverSlide, breakthroughSlide, gymSlide, outroSlide];
  }
  return [coverSlide, rhythmSlide, breakthroughSlide, gymSlide, grindSlide, scoreSlide, outroSlide];
}

export default function YearReportPage() {
  useImmersive(true);
  const { year: yearParam } = useParams();
  const navigate = useNavigate();
  const sessions = useStore((st) => st.sessions);

  const fallbackYear = new Date().getFullYear();
  const years = useMemo(() => availableYears(sessions, fallbackYear), [sessions, fallbackYear]);
  const parsed = Number(yearParam);
  const year = Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100 ? parsed : years[0];

  const stat = useMemo(() => yearStats(sessions, year), [sessions, year]);
  const rank = useMemo(() => computeBananaRank(sessions), [sessions]);

  const [idx, setIdx] = useState(0);
  const [posterOpen, setPosterOpen] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const slides = useMemo(
    () => buildSlides(stat, rank, () => setPosterOpen(true)),
    [stat, rank],
  );

  useEffect(() => {
    setIdx(0);
  }, [year, slides.length]);

  useEffect(() => {
    if (stat.sessions === 0 || posterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setIdx((v) => Math.min(slides.length - 1, v + 1));
      } else if (e.key === 'ArrowLeft') {
        setIdx((v) => Math.max(0, v - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stat.sessions, posterOpen, slides.length]);

  const onStagePointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement | null)?.closest('button, a')) return;
    swipeStart.current = { x: e.clientX, y: e.clientY };
  };

  const onStagePointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const st = swipeStart.current;
    swipeStart.current = null;
    if (!st) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0 && idx < slides.length - 1) {
        haptic('light');
        setIdx((v) => v + 1);
      } else if (dx > 0 && idx > 0) {
        haptic('light');
        setIdx((v) => v - 1);
      }
    }
  };

  const currentSlide = slides[Math.min(idx, slides.length - 1)];
  const yearIndex = years.indexOf(year);
  const hasPrevYear = yearIndex >= 0 && yearIndex < years.length - 1;
  const hasNextYear = yearIndex > 0;

  const themeClass =
    currentSlide.theme === 'banana'
      ? s.cardBanana
      : currentSlide.theme === 'mint'
        ? s.cardMint
        : currentSlide.theme === 'ink'
          ? s.cardInk
          : s.cardPaper;

  return (
    <div className={s.page}>
      <header className={s.topBar}>
        <button
          type="button"
          className={s.iconBtn}
          aria-label="返回"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate('/');
          }}
        >
          ‹
        </button>

        <div className={s.yearSwitch} aria-label="切换年份">
          <button
            type="button"
            className={s.switchBtn}
            aria-label="上一年"
            disabled={!hasPrevYear}
            onClick={() => {
              if (hasPrevYear) navigate(`/year/${years[yearIndex + 1]}`, { replace: true });
            }}
          >
            ‹
          </button>
          <span className={s.yearLabel}>{year} 年报</span>
          <button
            type="button"
            className={s.switchBtn}
            aria-label="下一年"
            disabled={!hasNextYear}
            onClick={() => {
              if (hasNextYear) navigate(`/year/${years[yearIndex - 1]}`, { replace: true });
            }}
          >
            ›
          </button>
        </div>

        <button
          type="button"
          className={s.posterBtn}
          disabled={stat.sessions === 0}
          onClick={() => {
            haptic('light');
            setPosterOpen(true);
          }}
        >
          ✦ 海报
        </button>
      </header>

      {stat.sessions === 0 ? (
        <EmptyState
          icon={<BabyBanana size={116} floating />}
          title={`${year} 年还没有攀岩记录`}
          description="记下第一场攀岩，年末这里会自动生成你的年度战报和高清海报。"
          actionLabel="现在去上墙"
          onAction={() => navigate('/log')}
        />
      ) : (
        <>
          <div className={s.segments} role="tablist" aria-label="年报故事卡进度">
            {slides.map((sl, i) => (
              <button
                key={sl.key}
                type="button"
                role="tab"
                aria-selected={i === idx}
                aria-label={`第 ${i + 1} 张 ${sl.label}`}
                className={s.segBtn}
                onClick={() => {
                  haptic('light');
                  setIdx(i);
                }}
              >
                <span className={`${s.seg} ${i < idx ? s.segDone : ''} ${i === idx ? s.segOn : ''}`} />
              </button>
            ))}
          </div>

          <section
            className={s.stage}
            aria-live="polite"
            onPointerDown={onStagePointerDown}
            onPointerUp={onStagePointerUp}
          >
            <article key={currentSlide.key} className={`${s.card} ${themeClass}`}>
              {currentSlide.render()}
            </article>
          </section>

          <footer className={s.navRow}>
            <button
              type="button"
              className={s.navBtn}
              disabled={idx === 0}
              onClick={() => {
                haptic('light');
                setIdx((v) => Math.max(0, v - 1));
              }}
            >
              ‹ 上一张
            </button>
            <span className={s.pageHint}>
              {idx + 1} / {slides.length}
            </span>
            <button
              type="button"
              className={s.navBtn}
              disabled={idx === slides.length - 1}
              onClick={() => {
                haptic('light');
                setIdx((v) => Math.min(slides.length - 1, v + 1));
              }}
            >
              下一张 ›
            </button>
          </footer>
        </>
      )}

      <YearPosterSheet
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        stat={stat}
        rank={rank}
      />
    </div>
  );
}
