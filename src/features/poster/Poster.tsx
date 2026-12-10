import { forwardRef } from 'react';
import { gradeLabel } from '@/lib/grades';
import { BigBananaMark, BigBananaSpark } from '@/ui';
import { MiniGradeBars } from '@/features/report/parts';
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

/* 条码：由字符串确定性地生成，纯 CSS 元素，100% 适配 PNG 导出 */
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
  color = '#1B1917',
  height = 68,
  bars = 36,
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

/* ---------------- 模板 1：大香蕉经典金 ---------------- */

function BananaGoldTemplate({ data, nickname }: { data: PosterData; nickname: string }) {
  const [w0, ...rest] = data.headline.split(' ');
  const w1 = rest.join(' ');
  const hardest = data.hardestSend !== null ? gradeLabel(data.hardestSend) : '—';

  return (
    <div className={cx(p.canvas, p.t1)}>
      <div className={p.t1Halo} aria-hidden="true" />
      <div className={p.t1Art} aria-hidden="true">
        <BigBananaMark size={450} className={p.t1ArtSvg} />
      </div>

      {/* 顶栏品牌与期号 */}
      <div className={p.t1Top}>
        <span className={p.t1Brand}>
          <BigBananaMark size={44} className={p.flatSvg} />
          <span>SEND IT. 岩记</span>
        </span>
        <span className={p.t1Stamp}>{data.stamp}</span>
      </div>

      {/* 标题与大数字 */}
      <div className={p.t1Hero}>
        <div className={p.t1Head}>
          <span>{w0}</span>
          {w1 && <span className={p.t1HeadDim}>{w1}</span>}
        </div>
        <div className={p.t1Sub}>{data.subline}</div>

        <div className={p.t1NumRow}>
          <span className={p.t1Num}>{data.climbs}</span>
          <div className={p.t1NumSide}>
            <span className={p.t1Unit}>条攀爬记录</span>
            <span className={p.t1RatePill}>完攀率 {pct(data.sendRate)}</span>
          </div>
        </div>
      </div>

      {/* 纯净浮起白卡 Bento 数据面板 */}
      <div className={p.t1Card}>
        <div className={p.t1Stats}>
          <div className={p.t1StatCell}>
            <b>{data.sessions}</b>
            <span>进馆次数</span>
          </div>
          <div className={p.t1StatCell}>
            <b>{data.climbs}</b>
            <span>攀爬条数</span>
          </div>
          <div className={p.t1StatCell}>
            <b>{pct(data.sendRate)}</b>
            <span>完攀率</span>
          </div>
          <div className={cx(p.t1StatCell, p.t1StatGold)}>
            <b>{hardest}</b>
            <span>最高完攀</span>
          </div>
        </div>

        <div className={p.t1ChartWrap}>
          <div className={p.t1ChartHead}>
            <span>GRADE SPECTRUM · 难度分布</span>
            <span>{data.gradeDist.filter((g) => g.total > 0).length} 个级别</span>
          </div>
          <div className={p.t1Mini}>
            <MiniGradeBars
              dist={data.gradeDist}
              color="#2A2825"
              highlightColor="#F0B400"
              labelColor="#606067"
            />
          </div>
        </div>

        <div className={p.t1Highlights}>
          {data.highlights.map((h) => (
            <div key={h.label} className={p.t1HlItem}>
              <span className={p.t1HlLabel}>{h.label}</span>
              <b className={p.t1HlVal}>{h.value}</b>
            </div>
          ))}
        </div>
      </div>

      {/* 称号黑金徽章条 + 底部落款 */}
      <div className={p.t1TitleBar}>
        <div className={p.t1TitleLeft}>
          <span className={p.t1TitleEn}>
            <BigBananaSpark size={22} />
            <span>{data.title.en}</span>
          </span>
          <span className={p.t1TitleName}>{data.title.name}</span>
        </div>
        <span className={p.t1TitleMark} aria-hidden="true">
          <BigBananaMark size={74} className={p.flatSvg} />
        </span>
      </div>

      <div className={p.t1Foot}>
        <span className={p.t1Nick}>BY {nickname}</span>
        <span className={p.t1Sign}>SEND IT. 岩记 · {data.kind === 'month' ? '月度回顾' : '单次战绩'}</span>
      </div>
    </div>
  );
}

/* ---------------- 模板 2：阳光岩粉白 ---------------- */

function ChalkGalleryTemplate({ data, nickname }: { data: PosterData; nickname: string }) {
  const rows = data.gradeDist.filter((g) => g.total > 0);
  const max = Math.max(1, ...rows.map((r) => r.total));
  const serial = (hash(data.slug) % 9000) + 1000;
  const hardest = data.hardestSend !== null ? gradeLabel(data.hardestSend) : '—';

  return (
    <div className={cx(p.canvas, p.t2)}>
      <div className={p.t2GridBg} aria-hidden="true" />

      {/* 杂志级顶部栏 */}
      <div className={p.t2Top}>
        <div className={p.t2Brand}>
          <span className={p.t2Logo}>
            <BigBananaMark size={50} className={p.flatSvg} />
          </span>
          <div>
            <div className={p.t2Mast}>SEND IT. 岩记</div>
            <div className={p.t2MastSub}>APPLE CRAFT CLIMBING JOURNAL</div>
          </div>
        </div>
        <div className={p.t2StampBox}>
          <span className={p.t2Stamp}>{data.stamp}</span>
          <span className={p.t2Serial}>NO.{serial}</span>
        </div>
      </div>

      {/* 标题与香蕉金称号胶囊 */}
      <div className={p.t2Hero}>
        <div className={p.t2Headline}>{data.headline}</div>
        <div className={p.t2SubRow}>
          <span className={p.t2Sub}>{data.subline}</span>
          <span className={p.t2TitlePill}>
            <BigBananaSpark size={20} />
            <span>{data.title.name}</span>
          </span>
        </div>
      </div>

      {/* 2×2 苹果画廊 Bento 卡片 */}
      <div className={p.t2Bento}>
        <div className={p.t2Tile}>
          <span className={p.t2TileK}>LINES CLIMBED · 条数</span>
          <b className={p.t2TileV}>{data.climbs}</b>
        </div>
        <div className={p.t2Tile}>
          <span className={p.t2TileK}>SEND RATE · 完攀率</span>
          <b className={p.t2TileV}>{pct(data.sendRate)}</b>
        </div>
        <div className={p.t2Tile}>
          <span className={p.t2TileK}>SESSIONS · 进馆</span>
          <b className={p.t2TileV}>{data.sessions}</b>
        </div>
        <div className={cx(p.t2Tile, p.t2TileGold)}>
          <span className={p.t2TileK}>HARDEST · 最高完攀</span>
          <b className={p.t2TileV}>{hardest}</b>
        </div>
      </div>

      {/* 极简难度条目录 */}
      <div className={p.t2Section}>
        <div className={p.t2SecHead}>
          <span>DIFFICULTY INDEX · 难度分布</span>
          <span>{data.title.en}</span>
        </div>
        <div className={p.t2Bars}>
          {rows.length > 0 ? (
            rows.slice(0, 7).map((r) => (
              <div key={r.grade} className={p.t2BarRow}>
                <span className={p.t2BarGrade}>{gradeLabel(r.grade)}</span>
                <span className={p.t2BarTrack}>
                  <span
                    className={cx(p.t2BarFill, r.total === max && p.t2BarFillHot)}
                    style={{ width: `${Math.max(10, (r.total / max) * 100)}%` }}
                  />
                </span>
                <span className={p.t2BarNum}>{r.total}</span>
              </div>
            ))
          ) : (
            <div className={p.t2Empty}>NO CLIMBS RECORDED</div>
          )}
        </div>
      </div>

      {/* 极简索引行 */}
      <div className={p.t2Leaders}>
        {data.highlights.map((h) => (
          <div key={h.label} className={p.t2Row}>
            <span className={p.t2RowLabel}>{h.label}</span>
            <span className={p.t2Dots} />
            <span className={p.t2RowValue}>{h.value}</span>
          </div>
        ))}
      </div>

      {/* 底部落款与条码 */}
      <div className={p.t2Foot}>
        <div className={p.t2FootLeft}>
          <span className={p.t2Nick}>CLIMBER / {nickname}</span>
          <span className={p.t2FootSub}>SEND IT. 岩记 · ARCHIVE EDITION</span>
        </div>
        <Barcode seed={`${data.slug}-${nickname}`} color="#1B1917" height={60} bars={30} />
      </div>
    </div>
  );
}

/* ---------------- 模板 3：午夜黑金 ---------------- */

function MidnightGoldTemplate({ data, nickname }: { data: PosterData; nickname: string }) {
  const [w0, ...rest] = data.headline.split(' ');
  const w1 = rest.join(' ');
  const hardest = data.hardestSend !== null ? gradeLabel(data.hardestSend) : '—';

  return (
    <div className={cx(p.canvas, p.t3)}>
      <div className={p.t3Glow} aria-hidden="true" />
      <div className={p.t3RingOuter} aria-hidden="true" />
      <div className={p.t3RingInner} aria-hidden="true" />
      <div className={p.t3Art} aria-hidden="true">
        <BigBananaMark size={380} className={p.flatSvg} />
      </div>

      {/* 顶栏黑金标识 */}
      <div className={p.t3Top}>
        <span className={p.t3Brand}>
          <BigBananaMark size={40} className={p.flatSvg} />
          <span>SEND IT. 岩记</span>
        </span>
        <span className={p.t3Stamp}>{data.stamp}</span>
      </div>

      {/* 耀眼黑金主视觉 */}
      <div className={p.t3Hero}>
        <span className={p.t3Kicker}>
          <BigBananaSpark size={20} />
          <span>MIDNIGHT EDITION · {data.subline}</span>
        </span>
        <div className={p.t3Head}>
          <span>{w0}</span>
          {w1 && <span className={p.t3HeadGold}>{w1}</span>}
        </div>

        <div className={p.t3Metric}>
          <span className={p.t3BigNum}>{data.climbs}</span>
          <div className={p.t3MetricRight}>
            <span className={p.t3BigUnit}>LINES</span>
            <span className={p.t3RateBadge}>完攀 {pct(data.sendRate)}</span>
          </div>
        </div>
      </div>

      {/* 深炭黑金浮起数据舱 */}
      <div className={p.t3Panel}>
        <div className={p.t3Stats}>
          <div className={p.t3Stat}>
            <b>{data.sessions}</b>
            <span>进馆次数</span>
          </div>
          <div className={p.t3Stat}>
            <b>{pct(data.sendRate)}</b>
            <span>完攀率</span>
          </div>
          <div className={p.t3Stat}>
            <b className={p.t3StatGold}>{hardest}</b>
            <span>最高完攀</span>
          </div>
        </div>

        <div className={p.t3Mini}>
          <MiniGradeBars
            dist={data.gradeDist}
            color="rgba(255, 210, 0, 0.36)"
            highlightColor="#FFD200"
            labelColor="rgba(255, 255, 255, 0.62)"
          />
        </div>

        <div className={p.t3HlRow}>
          {data.highlights.map((h) => (
            <div key={h.label} className={p.t3HlCell}>
              <span>{h.label}</span>
              <b>{h.value}</b>
            </div>
          ))}
        </div>
      </div>

      {/* 耀眼香蕉金称号勋章条 */}
      <div className={p.t3Banner}>
        <div className={p.t3BannerCopy}>
          <span className={p.t3BannerEn}>{data.title.en}</span>
          <span className={p.t3BannerName}>{data.title.name}</span>
        </div>
        <span className={p.t3BannerSpark} aria-hidden="true">
          <BigBananaSpark size={48} />
        </span>
      </div>

      <div className={p.t3Foot}>
        <span className={p.t3Nick}>BY {nickname}</span>
        <span className={p.t3Sign}>SEND IT. 岩记 · MIDNIGHT GOLD</span>
      </div>
    </div>
  );
}

/* ---------------- 导出组件 ---------------- */

export const Poster = forwardRef<HTMLDivElement, PosterProps>(function Poster(
  { data, template, nickname, className },
  ref,
) {
  return (
    <div ref={ref} className={cx(p.root, className)} style={{ width: POSTER_W, height: POSTER_H }}>
      {template === 'banana' && <BananaGoldTemplate data={data} nickname={nickname} />}
      {template === 'chalk' && <ChalkGalleryTemplate data={data} nickname={nickname} />}
      {template === 'midnight' && <MidnightGoldTemplate data={data} nickname={nickname} />}
    </div>
  );
});

export default Poster;
