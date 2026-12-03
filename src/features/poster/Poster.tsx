import { forwardRef, type CSSProperties } from 'react';
import { gradeLabel } from '@/lib/grades';
import { MarkerCircle, MiniGradeBars } from '@/features/report/parts';
import type { PosterData, PosterTemplateId } from './types';
import { POSTER_H, POSTER_W } from './types';
import p from './Poster.module.css';

const pct = (n: number) => `${Math.round(n * 100)}%`;
const cx = (...v: (string | false | undefined | null)[]) => v.filter(Boolean).join(' ');

export interface PosterProps {
  data: PosterData;
  template: PosterTemplateId;
  nickname: string;
  className?: string;
}

/* 条码:由字符串确定性地生成,不需要图片 */
function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function Barcode({
  seed,
  color = 'var(--c-black)',
  height = 90,
  bars = 42,
}: {
  seed: string;
  color?: string;
  height?: number;
  bars?: number;
}) {
  const h = hash(seed);
  const items = Array.from({ length: bars }, (_, i) => {
    const v = Math.abs((h >>> (i % 16)) ^ Math.imul(i + 7, 2654435761));
    return { w: 3 + (v % 3) * 3, gap: 4 + ((v >> 3) % 3) * 2 };
  });
  return (
    <div className={p.barcode} style={{ height }} aria-hidden="true">
      {items.map((b, i) => (
        <span key={i} style={{ width: b.w, marginRight: b.gap, background: color }} />
      ))}
    </div>
  );
}

function Tear({ flip = false, color = 'var(--c-paper)', style }: { flip?: boolean; color?: string; style?: CSSProperties }) {
  return (
    <svg className={cx(p.tear, flip && p.tearFlip)} viewBox="0 0 1080 44" preserveAspectRatio="none" style={style} aria-hidden="true">
      <path
        d="M0 44 L0 26 L54 14 L128 30 L206 12 L284 28 L366 10 L452 26 L536 14 L620 32 L704 12 L790 28 L872 14 L952 30 L1030 16 L1080 26 L1080 44 Z"
        fill={color}
      />
    </svg>
  );
}

/* ---------------- T1 街头贴纸 ---------------- */

function StickerTemplate({ data, nickname }: { data: PosterData; nickname: string }) {
  const [w0, ...rest] = data.headline.split(' ');
  const w1 = rest.join(' ');
  return (
    <div className={cx(p.canvas, p.t1)}>
      <div className={p.t1Noise} aria-hidden="true" />

      <header className={p.t1Top}>
        <span className={p.t1Brand}>
          SEND IT.<em>岩记</em>
        </span>
        <span className={p.t1Stamp}>{data.stamp}</span>
      </header>

      <div className={p.t1Head}>
        <span>{w0}</span>
        {w1 && <span className={p.t1Outline}>{w1}</span>}
      </div>
      <div className={p.t1Sub}>{data.subline}</div>

      <div className={p.t1Hero}>
        <span className={p.t1HeroNum}>{data.climbs}</span>
        <div className={p.t1HeroSide}>
          <span className={p.t1Label}>LINES CLIMBED</span>
          <span className={p.t1RateWrap}>
            <MarkerCircle color="var(--c-neon)">
              <span className={p.t1Rate}>{pct(data.sendRate)}</span>
            </MarkerCircle>
          </span>
          <span className={p.t1LabelSm}>SEND RATE</span>
        </div>
      </div>

      <div className={p.t1PaperWrap}>
        <Tear style={{ top: -30 }} />
        <div className={p.t1Paper}>
          <div className={p.t1Stats}>
            <div>
              <b>{data.sessions}</b>
              <span>SESSIONS</span>
            </div>
            <div>
              <b>{data.climbs}</b>
              <span>LINES</span>
            </div>
            <div>
              <b>{pct(data.sendRate)}</b>
              <span>SEND RATE</span>
            </div>
            <div>
              <b>{data.hardestSend !== null ? gradeLabel(data.hardestSend) : '—'}</b>
              <span>HARDEST</span>
            </div>
          </div>
          <div className={p.t1Mini}>
            <MiniGradeBars dist={data.gradeDist} color="var(--c-black)" />
          </div>
        </div>
        <Tear flip style={{ bottom: -30 }} />
      </div>

      <div className={p.t1TitleRow}>
        <span className={p.t1TitleSticker}>{data.title.name}</span>
        <span className={p.t1TitleEn}>{data.title.en}</span>
      </div>

      <footer className={p.t1Foot}>
        <span className={p.t1Name}>BY {nickname}</span>
        <span className={p.t1Mark}>SEND IT. 岩记 · 月度战报</span>
      </footer>
    </div>
  );
}

/* ---------------- T2 复古目录 ---------------- */

function LeaderRow({ label, value }: { label: string; value: string }) {
  return (
    <div className={p.t2Row}>
      <span className={p.t2RowLabel}>{label}</span>
      <span className={p.t2Dots} />
      <span className={p.t2RowValue}>{value}</span>
    </div>
  );
}

function CatalogTemplate({ data, nickname }: { data: PosterData; nickname: string }) {
  const rows = data.gradeDist.filter((g) => g.total > 0);
  const max = Math.max(1, ...rows.map((r) => r.total));
  const serial = (hash(data.slug) % 9000) + 1000;

  return (
    <div className={cx(p.canvas, p.t2)}>
      <div className={p.t2Halftone} aria-hidden="true" />

      <header className={p.t2Top}>
        <div>
          <div className={p.t2Mast}>SEND IT.</div>
          <div className={p.t2MastCn}>岩记 · 月度档案</div>
        </div>
        <div className={p.t2Vol}>
          VOL. {data.stamp.replace(/\s/g, '')}
          <em>NO. {serial}</em>
        </div>
      </header>

      <div className={p.t2Rule} />
      <div className={p.t2Head}>{data.headline}</div>
      <div className={p.t2Sub}>{data.subline}</div>

      <section className={p.t2Sec}>
        <div className={p.t2SecHead}>01 — PERFORMANCE</div>
        <LeaderRow label="SESSIONS" value={`${data.sessions}`} />
        <LeaderRow label="LINES" value={`${data.climbs}`} />
        <LeaderRow label="SEND RATE" value={pct(data.sendRate)} />
        <LeaderRow label="HARDEST SEND" value={data.hardestSend !== null ? gradeLabel(data.hardestSend) : '—'} />
        {data.highlights.slice(0, 2).map((h, i) => (
          <LeaderRow key={i} label={h.label.toUpperCase()} value={h.value} />
        ))}
      </section>

      <section className={p.t2Sec}>
        <div className={p.t2SecHead}>02 — GRADE PROFILE</div>
        <div className={p.t2Grades}>
          {rows.length === 0 && <div className={p.t2RowLabel}>NO RECORDS</div>}
          {rows.map((g) => (
            <div key={g.grade} className={p.t2GradeRow}>
              <span className={p.t2GradeLabel}>{gradeLabel(g.grade)}</span>
              <span className={p.t2GradeTrack}>
                <span className={p.t2GradeFill} style={{ width: `${Math.max(4, (g.total / max) * 100)}%` }} />
              </span>
              <span className={p.t2GradeNum}>{g.total}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={p.t2TitleBlock}>
        <div className={p.t2SecHeadInv}>03 — TITLE</div>
        <div className={p.t2Title}>{data.title.name}</div>
        <div className={p.t2TitleEn}>{data.title.en}</div>
      </section>

      <div className={p.t2Climber}>
        <span>CLIMBER</span>
        <b>{nickname}</b>
      </div>

      <footer className={p.t2Foot}>
        <Barcode seed={data.slug} height={74} bars={36} />
        <div className={p.t2FootText}>
          <span>SEND IT. 岩记 · 每月一册</span>
          <span>PRINTED LOCALLY · NO SIGNAL REQUIRED</span>
        </div>
      </footer>
    </div>
  );
}

/* ---------------- T3 战绩票根 ---------------- */

function RouteArt() {
  const holds = [
    { x: 70, y: 282, c: 'var(--c-orange)', r: 17 },
    { x: 220, y: 202, c: 'var(--c-black)', r: 14 },
    { x: 386, y: 224, c: 'var(--c-orange)', r: 19 },
    { x: 530, y: 92, c: 'var(--c-black)', r: 16 },
  ];
  return (
    <svg viewBox="0 0 600 340" className={p.t3Route} aria-hidden="true">
      <path
        d="M70 282 C 130 282 160 202 220 202 S 322 244 386 224 S 470 122 530 92"
        fill="none"
        stroke="rgba(11, 11, 11, 0.35)"
        strokeWidth="5"
        strokeDasharray="14 12"
        strokeLinecap="round"
      />
      {holds.map((h, i) => (
        <g key={i} transform={`rotate(${28 - i * 18} ${h.x} ${h.y})`}>
          <rect
            x={h.x - h.r}
            y={h.y - h.r * 0.7}
            width={h.r * 2}
            height={h.r * 1.4}
            rx={h.r * 0.45}
            fill={h.c}
            stroke="var(--c-black)"
            strokeWidth="5"
          />
          <circle cx={h.x} cy={h.y} r={3.5} fill="var(--c-black)" opacity="0.5" />
        </g>
      ))}
    </svg>
  );
}

function TicketTemplate({ data, nickname }: { data: PosterData; nickname: string }) {
  const serial = (hash(`${data.slug}-t`) % 90000) + 10000;
  return (
    <div className={cx(p.canvas, p.t3)}>
      <header className={p.t3Top}>
        <span>SEND IT. 岩记</span>
        <span>BOULDER TICKET</span>
      </header>

      <div className={p.t3TicketWrap}>
        <div className={p.t3Ticket}>
          <span className={cx(p.t3Punch, p.t3PunchL)} style={{ top: '12%' }} />
          <span className={cx(p.t3Punch, p.t3PunchR)} style={{ top: '12%' }} />
          <span className={cx(p.t3Punch, p.t3PunchL)} style={{ top: '52%' }} />
          <span className={cx(p.t3Punch, p.t3PunchR)} style={{ top: '52%' }} />
          <span className={cx(p.t3Punch, p.t3PunchL)} style={{ top: '88%' }} />
          <span className={cx(p.t3Punch, p.t3PunchR)} style={{ top: '88%' }} />

          <div className={p.t3Head}>
            <span>ADMIT ONE CLIMBER</span>
            <span>NO. {serial}</span>
          </div>
          <div className={p.t3Date}>{data.stamp}</div>
          <div className={p.t3Venue}>{data.subline}</div>

          <div className={p.t3Dash} />

          <div className={p.t3GradeBox}>
            {data.hardestSend !== null ? (
              <span className={p.t3Grade}>{gradeLabel(data.hardestSend)}</span>
            ) : (
              <span className={p.t3GradeNone}>NO SEND</span>
            )}
            <em>HARDEST SEND</em>
          </div>

          <div className={p.t3Rows}>
            <div>
              <b>{data.climbs}</b>
              <span>LINES</span>
            </div>
            <div>
              <b>{data.sessions}</b>
              <span>SESSIONS</span>
            </div>
            <div>
              <b>{pct(data.sendRate)}</b>
              <span>SEND RATE</span>
            </div>
          </div>

          <div className={p.t3Bars}>
            <MiniGradeBars dist={data.gradeDist} color="var(--c-orange)" />
          </div>

          <div className={p.t3Dash} />

          <div className={p.t3Title}>{data.title.name}</div>
          <div className={p.t3TitleEn}>{data.title.en}</div>

          <div className={p.t3RouteWrap}>
            <RouteArt />
            <span className={p.t3RouteLabel}>THE LINE YOU TOOK · 本月越过的路</span>
          </div>

          <div className={p.t3BarcodeWrap}>
            <Barcode seed={data.slug} height={78} bars={34} />
          </div>
          <div className={p.t3Name}>
            <span>NAME</span>
            <b>{nickname}</b>
          </div>
        </div>
      </div>

      <footer className={p.t3Foot}>
        <span>SEND IT. 岩记 · SCORE TICKET</span>
        <span>{data.stamp}</span>
      </footer>
    </div>
  );
}

/* ---------------- 导出 ---------------- */

export const Poster = forwardRef<HTMLDivElement, PosterProps>(function Poster(
  { data, template, nickname, className },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cx(p.canvasFrame, className)}
      style={{ width: POSTER_W, height: POSTER_H }}
      data-poster-template={template}
    >
      {template === 'sticker' && <StickerTemplate data={data} nickname={nickname} />}
      {template === 'catalog' && <CatalogTemplate data={data} nickname={nickname} />}
      {template === 'ticket' && <TicketTemplate data={data} nickname={nickname} />}
    </div>
  );
});

export default Poster;
