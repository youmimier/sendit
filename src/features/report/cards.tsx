import type { CSSProperties, ReactNode } from 'react';
import type { MonthStats } from '@/lib/stats';
import type { Grade, Session } from '@/types';
import { gradeLabel } from '@/lib/grades';
import { monthEn, splitYM } from '@/lib/date';
import { evaluate } from '@/lib/achievements';
import { HoldIcon, Marquee, Scribble, Sticker, type HoldShape } from '@/ui';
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

function CardHead({ kicker, title, dark }: { kicker: string; title: string; dark?: boolean }) {
  return (
    <header className={cx(s.head, dark && s.headDark)}>
      <span className={s.kicker}>{kicker}</span>
      <h2 className={s.headTitle}>{title}</h2>
    </header>
  );
}

function BigNumber({ value, unit, active }: { value: number; unit: string; active: boolean }) {
  const n = useCountUp(value, active);
  return (
    <div className={s.big}>
      <span className={s.bigNum}>{n}</span>
      <span className={s.bigUnit}>{unit}</span>
    </div>
  );
}

function Row({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className={s.row}>
      <span className={s.rowLabel}>{label}</span>
      <span className={s.rowValue}>
        {value}
        {sub && <em className={s.rowSub}>{sub}</em>}
      </span>
    </div>
  );
}

const md = (date: string) => {
  const [, m, d] = date.split('-');
  return `${Number(m)}/${Number(d)}`;
};

/* ---------- 1 封面 ---------- */

function CoverCard({ view }: { view: ReportView }) {
  const { ym, st } = view;
  const { year } = splitYM(ym);
  const holds: { shape: HoldShape; c: string; st: CSSProperties }[] = [
    { shape: 'round', c: 'var(--c-neon)', st: { top: '18%', right: '-4%', width: '38%', transform: 'rotate(14deg)' } },
    { shape: 'hive', c: 'var(--c-orange)', st: { top: '54%', left: '-6%', width: '34%', transform: 'rotate(-18deg)' } },
    { shape: 'sloper', c: 'var(--c-blue)', st: { bottom: '4%', right: '8%', width: '26%', transform: 'rotate(24deg)' } },
    { shape: 'jug', c: 'var(--c-paper)', st: { top: '34%', left: '8%', width: '16%', transform: 'rotate(-8deg)' } },
  ];
  return (
    <div className={cx(s.card, s.cover)}>
      <div className={s.collage} aria-hidden="true">
        {holds.map((h, i) => (
          <span key={i} className={s.holdWrap} style={h.st}>
            <HoldIcon shape={h.shape} color={h.c} size={200} />
          </span>
        ))}
      </div>
      <div className={s.coverTop}>
        <Sticker tone="paper" rotate={-3}>
          SEND IT. 岩记
        </Sticker>
        <span className={s.coverYear}>{year}</span>
      </div>
      <div className={s.coverWords}>
        <span className={s.coverWord}>{monthEn(ym)}</span>
        <span className={s.coverWordOutline}>WRAPPED</span>
      </div>
      <p className={s.coverCn}>你的 {splitYM(ym).month} 月战绩</p>
      <div className={s.coverMeta}>
        <Sticker tone="neon" rotate={2}>
          {st.climbs} 条线路
        </Sticker>
        <Sticker tone="orange" rotate={-2}>
          {st.sessions} 次进馆
        </Sticker>
      </div>
      <p className={s.coverHint}>左右滑动 / 点按继续 ›</p>
    </div>
  );
}

/* ---------- 2 出勤 ---------- */

function DaysCard({ view }: { view: ReportView }) {
  const { st, ym, dayCounts, active } = view;
  return (
    <div className={cx(s.card, s.orange)}>
      <CardHead kicker="02 / 出勤" title="墙上有你的日子" dark />
      <div className={s.pair}>
        <BigNumber value={st.sessions} unit="次进馆" active={active} />
        <BigNumber value={st.activeDays} unit="天在墙上" active={active} />
      </div>
      <MonthHeat ym={ym} counts={dayCounts} accent="neon" />
      <p className={s.caption}>
        {st.activeDays >= 8
          ? '岩馆的空气都快被你吸完了。'
          : st.activeDays >= 4
            ? '节奏刚刚好,别断。'
            : '来得少,但每次都很用力。'}
      </p>
    </div>
  );
}

/* ---------- 3 线路总量 ---------- */

function VolumeCard({ view }: { view: ReportView }) {
  const { st, active } = view;
  const climbs = useCountUp(st.climbs, active);
  return (
    <div className={cx(s.card, s.blue)}>
      <CardHead kicker="03 / 线路" title="你摸过的线" />
      <div className={s.bgWord} aria-hidden="true">
        CLIMB
      </div>
      <div className={s.hero}>
        <span className={s.heroNum}>{climbs}</span>
        <span className={s.heroUnit}>条</span>
      </div>
      <div className={s.markerRow}>
        <span className={s.markedUnder}>
          <span className={s.rateText}>完攀率 {pct(st.sendRate)}</span>
          <Scribble kind="underline" color="var(--c-neon)" weight={7} />
        </span>
      </div>
      <p className={s.caption}>
        {st.sends} 条被你收掉{st.flashes > 0 ? `,其中 ${st.flashes} 条一把过` : ''}。尝试了 {st.attempts} 次。
      </p>
    </div>
  );
}

/* ---------- 4 难度分布 ---------- */

function GradeCard({ view }: { view: ReportView }) {
  const { st } = view;
  const main = st.gradeDist.reduce<{ grade: Grade | null; total: number }>(
    (best, g) => (g.total > best.total ? { grade: g.grade, total: g.total } : best),
    { grade: null, total: 0 },
  );
  return (
    <div className={cx(s.card, s.paper)}>
      <CardHead kicker="04 / 难度" title="你都爬了什么" dark />
      {main.grade !== null ? (
        <>
          <div className={s.gradeWrap}>
            <GradeColumns dist={st.gradeDist} highlight={main.grade} />
          </div>
          <p className={s.mainline}>
            你的主战场是
            <span className={s.markedCircle}>
              <b>{gradeLabel(main.grade)}</b>
              <Scribble kind="circle" color="var(--c-orange)" weight={6} />
            </span>
          </p>
        </>
      ) : (
        <div className={s.gradeEmpty}>
          <span className={s.gradeEmptyArt} aria-hidden="true">
            <HoldIcon shape="round" color="rgba(11, 11, 11, 0.1)" size={132} />
          </span>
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

/* ---------- 5 高光时刻 ---------- */

function TicketTag({ label, value, sub, rotate, offset }: { label: string; value: string; sub?: string; rotate: number; offset: number }) {
  return (
    <div className={s.ticketTag} style={{ transform: `rotate(${rotate}deg)`, marginLeft: offset }}>
      <span className={s.ticketLabel}>{label}</span>
      <span className={s.ticketValue}>{value}</span>
      {sub && <span className={s.ticketSub}>{sub}</span>}
    </div>
  );
}

function HighlightCard({ view }: { view: ReportView }) {
  const { st } = view;
  return (
    <div className={cx(s.card, s.dark, s.hl)}>
      <CardHead kicker="05 / 高光" title="值得记一辈子的" />
      <div className={s.hlHero}>
        {st.hardestSend !== null ? (
          <span className={s.hlNum}>{gradeLabel(st.hardestSend)}</span>
        ) : (
          <span className={s.hlNone}>NO SEND</span>
        )}
        <span className={s.hlCap}>最难完攀 · 本月天花板</span>
      </div>
      <div className={s.hlDeco} aria-hidden="true">
        <span className={s.hlStamp}>
          <Sticker tone="orange" rotate={5}>
            HIGHLIGHT
          </Sticker>
        </span>
      </div>
      <div className={s.tickets}>
        <TicketTag
          label="最佳单日"
          value={st.bestDay ? `${st.bestDay.climbs} 条` : '—'}
          sub={st.bestDay ? md(st.bestDay.date) : '本月没有'}
          rotate={-2}
          offset={0}
        />
        <TicketTag
          label="FLASH"
          value={`${st.flashes} 次`}
          sub={st.flashes > 0 ? '第一把就收' : '下个月见'}
          rotate={1.6}
          offset={22}
        />
        <TicketTag
          label="钉子户"
          value={st.grindiest ? gradeLabel(st.grindiest.grade) : '—'}
          sub={st.grindiest ? `${st.grindiest.attempts} 次才完攀` : '本月没有'}
          rotate={-1.2}
          offset={6}
        />
      </div>
    </div>
  );
}

/* ---------- 6 成长对比 ---------- */

function ArrowIcon({ down }: { down: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={cx(s.arrowSvg, down && s.arrowDown)} aria-hidden="true">
      <path
        d="M50 6 90 52H68v40H32V52H10Z"
        fill="var(--c-black)"
        stroke="var(--c-white)"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GrowthCard({ view }: { view: ReportView }) {
  const { st, title } = view;
  const d = st.delta;
  const up = (d?.climbs ?? 0) >= 0;
  const rateUp = (d?.sendRate ?? 0) >= 0;
  const big = d ? `${d.climbs >= 0 ? '+' : ''}${d.climbs}` : '';
  return (
    <div className={cx(s.card, up && rateUp ? s.neon : s.orange, s.growth)}>
      <CardHead kicker="06 / 对比" title="跟上个月比" dark />
      {d ? (
        <>
          <div className={s.growthHero}>
            <span className={cx(s.growthNum, big.length > 3 && s.growthNumSm)}>{big}</span>
            <span className={s.growthUnit}>条线路</span>
            <ArrowIcon down={!up} />
          </div>
          <div className={s.growthChips}>
            <span className={s.growthChip}>
              完攀率 {d.sendRate >= 0 ? '+' : ''}
              {Math.round(d.sendRate * 100)}%
            </span>
            <span className={s.growthChip}>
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
                  style={{ height: 16 + 124 * (st.prev.climbs / Math.max(1, st.prev.climbs, st.climbs)) }}
                />
                <span className={s.growthBarLabel}>上月</span>
              </div>
              <div className={s.growthBarCol}>
                <span className={s.growthBarNum}>{st.climbs}</span>
                <span
                  className={s.growthBar}
                  style={{ height: 16 + 124 * (st.climbs / Math.max(1, st.prev.climbs, st.climbs)) }}
                />
                <span className={s.growthBarLabel}>本月</span>
              </div>
            </div>
          )}
          <p className={s.growthCopy}>
            {up && rateUp
              ? '手感烫得能点烟。上个月的你在下面给你递粉。'
              : up
                ? '量上去了,质先别急。多爬一条就是多一条经验。'
                : rateUp
                  ? '爬得少了,但每条都更准。这叫效率。'
                  : '低气压的一个月。别复盘了,先去把手指热开。'}
          </p>
          <div className={s.stickerRow}>
            <Sticker tone="black" rotate={-3}>
              {title.en}
            </Sticker>
          </div>
          <div className={s.growthTape}>
            <Marquee
              tone="black"
              rotate={-2}
              speed={22}
              items={[up ? 'UP UP UP' : 'DOWN DOWN DOWN', title.en, `${st.climbs} LINES`]}
            />
          </div>
        </>
      ) : (
        <>
          <div className={s.growthHero}>
            <span className={s.growthNum}>01</span>
            <span className={s.growthUnit}>第一份战报</span>
            <ArrowIcon down={false} />
          </div>
          <p className={s.growthCopy}>没有上月数据 —— 下个月就有借口吹了。</p>
          <div className={s.stickerRow}>
            <Sticker tone="black" rotate={-3}>
              {title.en}
            </Sticker>
          </div>
          <div className={s.growthTape}>
            <Marquee tone="black" rotate={-2} speed={22} items={['FIRST ONE', title.en, 'NO DATA YET']} />
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- 7 称号 + 新徽章 + CTA ---------- */

function TitleCard({ view }: { view: ReportView }) {
  const { st, title, ym, sessions, onPoster } = view;
  const all = evaluate(sessions);
  const newBadges = all.filter((b) => b.unlocked && b.unlockedOn && b.unlockedOn.startsWith(ym)).slice(0, 3);
  const nextBadge = all
    .filter((b) => !b.unlocked && b.def.target > 0)
    .sort((a, b) => b.progress / b.def.target - a.progress / a.def.target)[0];

  return (
    <div className={cx(s.card, s.ink)}>
      <CardHead kicker="07 / 你" title="本月称号" />
      <div className={s.titleBlock}>
        <Sticker tone="neon" rotate={-4}>
          {title.en}
        </Sticker>
        <h3 className={s.titleName}>{title.name}</h3>
        <p className={s.titleDesc}>{title.desc}</p>
      </div>

      <div className={cx(s.badgeBox, newBadges.length === 0 && s.badgeBoxEmpty)}>
        <span className={s.badgeHead}>本月新徽章</span>
        {newBadges.length > 0 ? (
          <ul className={s.badgeList}>
            {newBadges.map((b) => (
              <li key={b.def.id} className={s.badgeChip}>
                <span className={s.badgeIcon}>
                  <BadgeIcon icon={b.def.icon} size={42} />
                </span>
                <span className={s.badgeName}>{b.def.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className={s.badgeEmptyRow}>
            <span className={s.badgeGhost} aria-hidden="true">
              <BadgeIcon icon="first" size={38} />
            </span>
            <span className={s.badgeGhost} aria-hidden="true">
              <BadgeIcon icon="bolt" size={38} />
            </span>
            <span className={s.badgeGhost} aria-hidden="true">
              <BadgeIcon icon="ten" size={38} />
            </span>
            <p className={s.badgeEmpty}>还没解锁新的。下次一定,真的。</p>
          </div>
        )}
      </div>

      <div className={s.titleStats}>
        <span>{st.climbs} 条</span>
        <span>·</span>
        <span>完攀 {pct(st.sendRate)}</span>
        <span>·</span>
        <span>{st.sessions} 次</span>
      </div>

      {nextBadge && (
        <div className={s.nextBadge}>
          <span className={s.nextBadgeLabel}>下一枚 · {nextBadge.def.name}</span>
          <span className={s.nextBadgeBar}>
            <span
              className={s.nextBadgeFill}
              style={{ width: `${Math.min(100, Math.max(4, (nextBadge.progress / nextBadge.def.target) * 100))}%` }}
            />
          </span>
          <span className={s.nextBadgeNum}>
            {Math.min(nextBadge.progress, nextBadge.def.target)} / {nextBadge.def.target}
          </span>
        </div>
      )}

      <div className={s.endMark} aria-hidden="true">
        SEND IT.
      </div>

      <button type="button" className={s.cta} onClick={onPoster}>
        生成海报
        <span aria-hidden="true">↗</span>
      </button>
      <p className={s.ctaHint}>1080×1920 · 3 套模板 · 可直接发朋友圈</p>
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
