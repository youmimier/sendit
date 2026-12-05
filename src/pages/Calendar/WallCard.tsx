import type { RouteSet } from '@/types';
import type { WallGroup } from '@/features/routes/logic';
import { daysBetween, effectiveTeardown } from '@/features/routes/logic';
import Card from '@/ui/Card';
import GradeBadge from '@/ui/GradeBadge';
import Sticker from '@/ui/Sticker';
import { cx } from '@/ui/cx';
import s from './WallCard.module.css';

export interface WallCardProps {
  group: WallGroup;
  today: string;
  /** 这一批共几条 / 完攀几条 */
  stats: { total: number; sent: number; flashed: number };
  /** 最高难度(没爬过就是 null) */
  hardest: number | null;
  rotate?: number;
  onOpen: (set: RouteSet) => void;
  /** 这面墙有 ≥2 批都标在墙上:把旧的标为已拆 */
  onFixOverlap?: () => void;
  /** 日期存疑:直接去改这一批的日期 */
  onFixDate?: (set: RouteSet) => void;
}

/** 向上的线路:5 个岩点,爬上去的亮荧光 */
const NODES = [
  { x: 20, y: 82 },
  { x: 40, y: 66 },
  { x: 23, y: 48 },
  { x: 44, y: 32 },
  { x: 30, y: 15 },
];

function ClimbLine({ ratio, label }: { ratio: number; label: string }) {
  const total = NODES.length;
  const filled = ratio >= 1 ? total : Math.floor(ratio * total);
  return (
    <svg
      viewBox="0 0 62 96"
      className={s.line}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
    >
      <polyline
        points={NODES.map((n) => `${n.x},${n.y}`).join(' ')}
        fill="none"
        stroke="var(--c-black)"
        strokeWidth="2"
        strokeDasharray="4 5"
        strokeLinecap="round"
      />
      {NODES.map((n, i) => {
        const on = i < filled;
        return (
          <g key={i}>
            <circle
              cx={n.x}
              cy={n.y}
              r={on ? 7 : 5.5}
              fill={on ? 'var(--c-neon)' : 'var(--c-paper)'}
              stroke="var(--c-black)"
              strokeWidth="2"
            />
            {on && <circle cx={n.x - 2} cy={n.y - 2} r="1.6" fill="var(--c-black)" opacity="0.35" />}
          </g>
        );
      })}
    </svg>
  );
}

/** 「墙上现在有什么」:一面墙一张带胶带的卡片。 */
export default function WallCard({ group, today, stats, hardest, rotate = 0, onOpen, onFixOverlap, onFixDate }: WallCardProps) {
  const batch = group.current ?? group.batches[0];
  if (!batch) return null;
  const set = batch.set;
  const live = batch.onWall;
  const overlapped = group.onWall.length > 1;
  /** 这批还剩几条没上去(没完攀的都算:没爬过、还在磨的) */
  const remaining = Math.max(0, stats.total - stats.sent);
  const ratio = stats.total === 0 ? 0 : stats.sent / stats.total;

  const tearHint =
    batch.daysLeft === null
      ? '没填预计拆线日'
      : batch.daysLeft > 0
        ? `距预计拆线 ${batch.daysLeft} 天`
        : batch.daysLeft === 0
          ? '预计今天拆线'
          : `预计拆线日已过 ${Math.abs(batch.daysLeft)} 天`;

  return (
    <Card tone="paper" tape={live ? 'tl' : undefined} rotate={rotate} className={s.card}>
      <button type="button" className={s.hit} onClick={() => onOpen(set)} aria-label={`看 ${group.gym} ${group.wall ?? ''} 这批 ${stats.total} 条线路`}>
        <div className={s.head}>
          <span className={s.gym}>{group.gym}</span>
          <span className={s.wall}>{group.wall ?? '没写哪面墙'}</span>
          {!live && <Sticker tone="black" size="sm" rotate={4} className={s.tag}>已拆</Sticker>}
        </div>

        <div className={s.body}>
          <div className={s.chart}>
            <ClimbLine ratio={ratio} label={`这批 ${stats.total} 条,完攀 ${stats.sent} 条`} />
          </div>
          <div className={s.facts}>
            <div className={s.bigRow}>
              <div className={s.bigItem}>
                <span className={s.big}>
                  {live ? batch.daysOnWall : daysBetween(effectiveTeardown(set).date ?? set.setDate, today)}
                </span>
                <span className={s.bigUnit}>{live ? '天上墙' : '天前拆'}</span>
              </div>
              <div className={s.bigItem}>
                <span className={cx(s.big, s.bigLeft, remaining === 0 && s.bigDone)}>{remaining}</span>
                <span className={s.bigUnit}>{remaining === 0 && stats.total > 0 ? '条没上 · 全清了' : '条没上'}</span>
              </div>
            </div>
            <div className={s.meta}>
              <span>共 <b>{stats.total}</b> 条</span>
              <span>完攀 <b>{stats.sent}</b>{stats.flashed > 0 ? ` · FLASH ${stats.flashed}` : ''}</span>
            </div>
            <div className={s.bars}>
              <span className={s.chip}>{tearHint}</span>
              {hardest !== null && (
                <span className={s.hard}>
                  最难 <GradeBadge grade={hardest} size="sm" flat />
                </span>
              )}
            </div>
          </div>
        </div>

        <div className={s.foot}>
          <span className={s.date}>{set.setDate} 上墙</span>
          <span className={s.more}>看这批线路 →</span>
        </div>
      </button>

      {/* 日期存疑:贴纸本身就是入口,点了直接去改 */}
      {batch.suspect && onFixDate && (
        <button
          type="button"
          className={s.suspectBtn}
          onClick={() => onFixDate(set)}
          aria-label={`这批日期存疑,去修正 ${group.gym} ${group.wall ?? ''} 的日期`}
        >
          <Sticker tone="orange" size="sm" rotate={-6}>日期存疑 · 改</Sticker>
        </button>
      )}

      {/* 同一面墙好几批都挂着:数据自相矛盾,得给个出口 */}
      {overlapped && onFixOverlap && (
        <div className={s.overlap}>
          <p className={s.overlapText}>
            <b>{group.onWall.length} 批</b>都标在墙上,是不是忘了标拆线?旧的那几批还挂在墙上,进度会重复算。
          </p>
          <button type="button" className={s.overlapBtn} onClick={onFixOverlap}>
            把旧的 {group.onWall.length - 1} 批标为已拆
          </button>
        </div>
      )}
    </Card>
  );
}
