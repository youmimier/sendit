import type { ReactNode } from 'react';
import type { MonthStats } from '@/lib/stats';
import type { Grade, Session } from '@/types';
import { gradeLabel } from '@/lib/grades';
import { monthEn, splitYM } from '@/lib/date';
import { evaluate } from '@/lib/achievements';
import { BigBananaHeroArt, BigBananaMark, BigBananaSpark } from '@/ui';
import BadgeIcon from '@/features/badges/BadgeIcon';
import { GradeColumns, MonthHeat, useCountUp } from './parts';
import type { MonthTitle } from './title';
import s from './cards.module.css';

const cx = (...v: (string | false | undefined | null)[]) => v.filter(Boolean).join(' ');
const pct = (n: number) => `${Math.round(n * 100)}%`;

export interface ReportView {
  ym: string;
  st: MonthStats;
  title: MonthTitle;
  dayCounts: Record<string, number>;
  sessions: Session[];
  /** 当前停留的卡片是否就是这张(用于数字滚动动画) */
  active: boolean;
  onPoster: () => void;
}

/* ---------- 共用小件 ---------- */

function CardHead({ kicker, title, surface = 'light' }: { kicker: string; title: string; surface?: 'light' | 'gold' | 'dark' }) {
  return (
    <header className={cx(s.head, s[`head_${surface}`])}>
      <span className={s.kicker}>{kicker}</span>
      <h2 className={s.headTitle}>{title}</h2>
    </header>
  );
}

function BigKpi({ value, unit, active }: { value: number; unit: string; active: boolean }) {
  const n = useCountUp(value, active);
  return (
    <div className={s.kpiTile}>
      <span className={s.kpiNum}>{n}</span>
      <span className={s.kpiUnit}>{unit}</span>
    </div>
  );
}

const md = (date: string) => {
  const [, m, d] = date.split('-');
  return `${Number(m)}/${Number(d)}`;
};

/* ---------- 1 封面：大香蕉雕塑金全幅圆角英雄卡 ---------- */

function CoverCard({ view }: { view: ReportView }) {
  const { ym, st } = view;
  const { year, month } = splitYM(ym);
  return (
    <div className={cx(s.card, s.cover)}>
      <div className={s.coverSheen} aria-hidden="true" />
      <BigBananaHeroArt className={s.coverArt} />

      <div className={s.coverTop}>
        <span className={s.coverBrand}>
          <BigBananaMark size={22} className={s.coverBrandMark} />
          <span>SEND IT. 岩记</span>
        </span>
        <span className={s.coverYear}>{year}</span>
      </div>

      <div className={s.coverBody}>
        <span className={s.coverPill}>
          <BigBananaSpark size={12} />
          MONTHLY REPLAY · {year}.{String(month).padStart(2, '0')}
        </span>
        <div className={s.coverWords}>
          <span className={s.coverWord}>{monthEn(ym)}</span>
          <span className={s.coverWordSub}>WRAPPED</span>
        </div>
        <p className={s.coverCn}>你的 {month} 月攀岩回顾</p>
      </div>

      <div className={s.coverFoot}>
        <div className={s.coverMeta}>
          <span>
            <b>{st.climbs}</b> 条线路
          </span>
          <span className={s.coverMetaDot} aria-hidden="true" />
          <span>
            <b>{st.sessions}</b> 次进馆
          </span>
          <span className={s.coverMetaDot} aria-hidden="true" />
          <span>
            完攀 <b>{pct(st.sendRate)}</b>
          </span>
        </div>
        <p className={s.coverHint}>左滑或点按右侧继续 ›</p>
      </div>
    </div>
  );
}

/* ---------- 2 出勤：纯净浮起白卡 ---------- */

function DaysCard({ view }: { view: ReportView }) {
  const { st, ym, dayCounts, active } = view;
  return (
    <div className={cx(s.card, s.whiteCard)}>
      <CardHead kicker="02 · 出勤" title="墙上有你的日子" surface="light" />
      <div className={s.pair}>
        <BigKpi value={st.sessions} unit="次进馆" active={active} />
        <BigKpi value={st.activeDays} unit="天在墙上" active={active} />
      </div>
      <div className={s.heatCard}>
        <MonthHeat ym={ym} counts={dayCounts} accent="banana" />
      </div>
      <p className={s.caption}>
        {st.activeDays >= 8
          ? '岩馆的空气都快被你吸完了，保持这份热爱。'
          : st.activeDays >= 4
            ? '节奏刚刚好，手指一直在状态里。'
            : '来得不多，但每一次上墙都很用力。'}
      </p>
    </div>
  );
}

/* ---------- 3 线路总量：深邃黑金高光卡 ---------- */

function VolumeCard({ view }: { view: ReportView }) {
  const { st, active } = view;
  const climbs = useCountUp(st.climbs, active);
  const ratePct = Math.round(st.sendRate * 100);
  return (
    <div className={cx(s.card, s.darkCard)}>
      <div className={s.darkAura} aria-hidden="true" />
      <CardHead kicker="03 · 线路" title="你摸过的线" surface="dark" />

      <div className={s.volHero}>
        <div className={s.volNumRow}>
          <span className={s.volNum}>{climbs}</span>
          <span className={s.volUnit}>条</span>
        </div>
        <span className={s.volSub}>TOTAL CLIMBS THIS MONTH</span>
      </div>

      <div className={s.rateCard}>
        <div className={s.rateTop}>
          <span className={s.rateLabel}>本月完攀率</span>
          <span className={s.rateVal}>{ratePct}%</span>
        </div>
        <div className={s.rateTrack} aria-hidden="true">
          <div className={s.rateFill} style={{ width: `${Math.max(4, Math.min(100, ratePct))}%` }} />
        </div>
        <div className={s.volSplit}>
          <span>
            <b>{st.sends}</b> 完攀
          </span>
          <span>
            <b>{st.flashes}</b> 一把过
          </span>
          <span>
            <b>{st.attempts}</b> 次尝试
          </span>
        </div>
      </div>

      <p className={s.captionDark}>
        {st.sends} 条被你稳稳收掉{st.flashes > 0 ? `，其中 ${st.flashes} 条直接一把 FLASH` : ''}。
      </p>
    </div>
  );
}

/* ---------- 4 难度分布：纯净浮起白卡 ---------- */

function GradeCard({ view }: { view: ReportView }) {
  const { st } = view;
  const main = st.gradeDist.reduce<{ grade: Grade | null; total: number }>(
    (best, g) => (g.total > best.total ? { grade: g.grade, total: g.total } : best),
    { grade: null, total: 0 },
  );
  return (
    <div className={cx(s.card, s.whiteCard)}>
      <CardHead kicker="04 · 难度" title="你都爬了什么" surface="light" />
      {main.grade !== null ? (
        <>
          <div className={s.gradeWrap}>
            <GradeColumns dist={st.gradeDist} highlight={main.grade} />
          </div>
          <div className={s.mainPill}>
            <span>你的主战场是</span>
            <b className={s.mainGrade}>{gradeLabel(main.grade)}</b>
            <span className={s.mainCount}>{main.total} 条</span>
          </div>
        </>
      ) : (
        <div className={s.gradeEmpty}>
          <BigBananaMark size={72} subtle />
          <p className={s.gradeEmptyText}>
            这个月一条都没记。
            <br />
            岩点还在墙上等你。
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------- 5 高光时刻：阳光香蕉金卡 ---------- */

function MomentTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className={s.momentTile}>
      <span className={s.momentLabel}>{label}</span>
      <span className={s.momentValue}>{value}</span>
      {sub && <span className={s.momentSub}>{sub}</span>}
    </div>
  );
}

function HighlightCard({ view }: { view: ReportView }) {
  const { st } = view;
  return (
    <div className={cx(s.card, s.goldCard)}>
      <div className={s.goldWatermark} aria-hidden="true">
        <BigBananaMark size={150} subtle />
      </div>
      <CardHead kicker="05 · 高光" title="值得记住的时刻" surface="gold" />

      <div className={s.hlHero}>
        <div className={s.hlBadge}>
          {st.hardestSend !== null ? (
            <span className={s.hlNum}>{gradeLabel(st.hardestSend)}</span>
          ) : (
            <span className={s.hlNone}>NO SEND</span>
          )}
        </div>
        <span className={s.hlCap}>最难完攀 · 本月天花板</span>
      </div>

      <div className={s.moments}>
        <MomentTile
          label="最佳单日"
          value={st.bestDay ? `${st.bestDay.climbs} 条` : '—'}
          sub={st.bestDay ? md(st.bestDay.date) : '本月暂无'}
        />
        <MomentTile
          label="一把过 FLASH"
          value={`${st.flashes} 次`}
          sub={st.flashes > 0 ? '干脆利落' : '下月拿下'}
        />
        <MomentTile
          label="死磕钉子户"
          value={st.grindiest ? gradeLabel(st.grindiest.grade) : '—'}
          sub={st.grindiest ? `${st.grindiest.attempts} 次完攀` : '本月暂无'}
        />
      </div>
    </div>
  );
}

/* ---------- 6 成长对比：纯净浮起白卡 ---------- */

function TrendIcon({ up }: { up: boolean }) {
  return (
    <span className={cx(s.trendBadge, up ? s.trendUp : s.trendDown)} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
        <path
          d={up ? 'M12 19V5m0 0-6 6m6-6 6 6' : 'M12 5v14m0 0-6-6m6 6 6-6'}
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function GrowthCard({ view }: { view: ReportView }) {
  const { st } = view;
  const d = st.delta;
  const up = (d?.climbs ?? 0) >= 0;
  const rateUp = (d?.sendRate ?? 0) >= 0;
  const big = d ? `${d.climbs >= 0 ? '+' : ''}${d.climbs}` : '';
  return (
    <div className={cx(s.card, s.whiteCard)}>
      <CardHead kicker="06 · 对比" title="跟上个月比" surface="light" />
      {d ? (
        <>
          <div className={s.growthHero}>
            <span className={cx(s.growthNum, big.length > 3 && s.growthNumSm)}>{big}</span>
            <span className={s.growthUnit}>条线路</span>
            <TrendIcon up={up} />
          </div>

          <div className={s.growthChips}>
            <span className={cx(s.growthChip, rateUp && s.growthChipPos)}>
              完攀率 {d.sendRate >= 0 ? '+' : ''}
              {Math.round(d.sendRate * 100)}%
            </span>
            <span className={cx(s.growthChip, d.sessions >= 0 && s.growthChipPos)}>
              进馆 {d.sessions >= 0 ? '+' : ''}
              {d.sessions} 次
            </span>
          </div>

          {st.prev && (
            <div className={s.growthBars} aria-hidden="true">
              <div className={s.growthBarCol}>
                <span className={s.growthBarNum}>{st.prev.climbs}</span>
                <span
                  className={cx(s.growthBar, s.growthBarPrev)}
                  style={{ height: 22 + 116 * (st.prev.climbs / Math.max(1, st.prev.climbs, st.climbs)) }}
                />
                <span className={s.growthBarLabel}>上月</span>
              </div>
              <div className={s.growthBarCol}>
                <span className={cx(s.growthBarNum, s.growthBarNumCur)}>{st.climbs}</span>
                <span
                  className={cx(s.growthBar, s.growthBarCur)}
                  style={{ height: 22 + 116 * (st.climbs / Math.max(1, st.prev.climbs, st.climbs)) }}
                />
                <span className={s.growthBarLabel}>本月</span>
              </div>
            </div>
          )}

          <p className={s.caption}>
            {up && rateUp
              ? '手感滚烫，量质齐飞。上个月的你在下面给你递粉。'
              : up
                ? '量已经先上去了，多摸一条就是多一条肌肉记忆。'
                : rateUp
                  ? '爬得更精了，每条线都更准，这叫效率。'
                  : '蓄力的一个月，手指热开后下个月直接起飞。'}
          </p>
        </>
      ) : (
        <div className={s.growthFirst}>
          <div className={s.growthHero}>
            <span className={s.growthNum}>01</span>
            <span className={s.growthUnit}>第一份战报</span>
            <TrendIcon up />
          </div>
          <p className={s.caption}>这是你的起点，下个月开始就能看见自己的跃升轨迹。</p>
        </div>
      )}
    </div>
  );
}

/* ---------- 7 称号 + 新徽章 + 海报 CTA：深邃黑金终章卡 ---------- */

function TitleCard({ view }: { view: ReportView }) {
  const { st, title, ym, sessions, onPoster } = view;
  const all = evaluate(sessions);
  const newBadges = all.filter((b) => b.unlocked && b.unlockedOn && b.unlockedOn.startsWith(ym)).slice(0, 3);
  const nextBadge = all
    .filter((b) => !b.unlocked && b.def.target > 0)
    .sort((a, b) => b.progress / b.def.target - a.progress / a.def.target)[0];

  return (
    <div className={cx(s.card, s.darkCard, s.finale)}>
      <div className={s.darkAura} aria-hidden="true" />
      <div className={s.finaleWatermark} aria-hidden="true">
        <BigBananaMark size={136} subtle />
      </div>

      <CardHead kicker="07 · 称号" title="你的本月注脚" surface="dark" />

      <div className={s.titleBlock}>
        <span className={s.titleEn}>
          <BigBananaSpark size={12} />
          {title.en}
        </span>
        <h3 className={s.titleName}>{title.name}</h3>
        <p className={s.titleDesc}>{title.desc}</p>
      </div>

      <div className={s.badgeBox}>
        <span className={s.badgeHead}>本月新徽章</span>
        {newBadges.length > 0 ? (
          <ul className={s.badgeList}>
            {newBadges.map((b) => (
              <li key={b.def.id} className={s.badgeChip}>
                <span className={s.badgeIcon}>
                  <BadgeIcon icon={b.def.icon} size={26} />
                </span>
                <span className={s.badgeName}>{b.def.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className={s.badgeEmptyRow}>
            <span className={s.badgeGhost} aria-hidden="true">
              <BadgeIcon icon="first" size={24} />
            </span>
            <span className={s.badgeGhost} aria-hidden="true">
              <BadgeIcon icon="bolt" size={24} />
            </span>
            <p className={s.badgeEmpty}>还没解锁新的，下一条线就能撞见。</p>
          </div>
        )}
      </div>

      {nextBadge && (
        <div className={s.nextBadge}>
          <span className={s.nextBadgeLabel}>下一枚 · {nextBadge.def.name}</span>
          <span className={s.nextBadgeBar}>
            <span
              className={s.nextBadgeFill}
              style={{ width: `${Math.min(100, Math.max(6, (nextBadge.progress / nextBadge.def.target) * 100))}%` }}
            />
          </span>
          <span className={s.nextBadgeNum}>
            {Math.min(nextBadge.progress, nextBadge.def.target)} / {nextBadge.def.target}
          </span>
        </div>
      )}

      <div className={s.ctaWrap}>
        <button type="button" className={s.cta} onClick={onPoster}>
          <span>生成专属海报</span>
          <span aria-hidden="true">↗</span>
        </button>
        <p className={s.ctaHint}>
          {st.climbs} 条 · 完攀 {pct(st.sendRate)} · 1080×1920 高清 PNG
        </p>
      </div>
    </div>
  );
}

/* ---------- 卡片列表 ---------- */

export const CARD_COUNT = 7;

export function buildCards(view: ReportView, activeIndex: number): ReactNode[] {
  const at = (i: number): ReportView => ({ ...view, active: i === activeIndex });
  return [
    <CoverCard key="cover" view={at(0)} />,
    <DaysCard key="days" view={at(1)} />,
    <VolumeCard key="volume" view={at(2)} />,
    <GradeCard key="grade" view={at(3)} />,
    <HighlightCard key="highlight" view={at(4)} />,
    <GrowthCard key="growth" view={at(5)} />,
    <TitleCard key="title" view={at(6)} />,
  ];
}
