import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import type { GradeBucket } from '@/lib/stats';
import { gradeLabel } from '@/lib/grades';
import { haptic } from '@/ui/haptic';
import ChartEmpty from './ChartEmpty';
import styles from './GradeBars.module.css';

export interface GradeBarsProps {
  data: GradeBucket[];
  /** 画布高度(px),宽度按 360 等比缩放 */
  height?: number;
  /** 当前高亮的难度;null = 不高亮 */
  selectedGrade?: number | null;
  onSelect?: (grade: number) => void;
  /** 轻点已经选中的那一列时回调(用于取消选中) */
  onClear?: () => void;
  /** 完攀段颜色 */
  sendColor?: string;
  /** Flash 段颜色 */
  flashColor?: string;
}

/** 圆顶竖柱剪裁路径（大圆角顶部 + 柔和底角） */
function roundedBarPath(x: number, y: number, w: number, h: number): string {
  const rt = Math.min(w / 2, h / 2, 10);
  const rb = Math.min(3, h / 2, w / 2);
  const x2 = x + w;
  const y2 = y + h;
  return [
    `M${x.toFixed(2)},${(y + rt).toFixed(2)}`,
    `Q${x.toFixed(2)},${y.toFixed(2)} ${(x + rt).toFixed(2)},${y.toFixed(2)}`,
    `L${(x2 - rt).toFixed(2)},${y.toFixed(2)}`,
    `Q${x2.toFixed(2)},${y.toFixed(2)} ${x2.toFixed(2)},${(y + rt).toFixed(2)}`,
    `L${x2.toFixed(2)},${(y2 - rb).toFixed(2)}`,
    `Q${x2.toFixed(2)},${y2.toFixed(2)} ${(x2 - rb).toFixed(2)},${y2.toFixed(2)}`,
    `L${(x + rb).toFixed(2)},${y2.toFixed(2)}`,
    `Q${x.toFixed(2)},${y2.toFixed(2)} ${x.toFixed(2)},${(y2 - rb).toFixed(2)}`,
    'Z',
  ].join(' ');
}

const labelStyle: CSSProperties = {
  fontFamily: 'var(--f-body)',
  fontSize: 10,
  fontWeight: 600,
  fill: 'var(--text-2)',
  letterSpacing: '-0.01em',
};

const W = 360;
const PAD_X = 10;
/** 命中区最小宽度(CSS px)。13 级 × 44px 在 375 屏上放不下,所以列距不足时
 *  命中区允许与相邻列重叠;选中判定走 gradeAt 的「最近列中心」,不受重叠影响。
 *  +0.5 是给 viewBox→px 换算留的取整余量,避免量出来是 43.99。 */
const HIT_MIN_PX = 44.5;

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  mode: 'pending' | 'drag' | 'cancel';
  grade: number;
  wasSelected: boolean;
}

/**
 * 难度分布图（Apple Health 圆顶竖柱）：
 * 每级一根圆顶堆叠柱（底→顶：FLASH 蜜橘橙 / 完攀 森林绿 / 未完 柔灰），
 * 点击或横向滑动弹出干净的白底微阴影统计气泡；再次轻点已选列取消选中。
 * 保留 pointerMode 防止触控点选后残留焦点虚线框。
 */
export default function GradeBars({
  data,
  height = 204,
  selectedGrade = null,
  onSelect,
  onClear,
  sendColor = 'var(--send)',
  flashColor = 'var(--flash)',
}: GradeBarsProps) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  // 指针操作时不要显示键盘焦点框:SVG 的 <g> 在 Chrome 里永远匹配 :focus-visible,
  // 手指点一下就会留一圈虚线,所以用「最近一次输入是不是指针」自己判断
  const [pointerMode, setPointerMode] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') setPointerMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** 1 个 viewBox 单位对应多少 CSS px;0 = 还没量到 */
  const [pxPerUnit, setPxPerUnit] = useState(0);
  /** 按下中的列：避免命中区重叠时 :active 落到后绘制的邻居上 */
  const [pressedGrade, setPressedGrade] = useState<number | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setPxPerUnit(w / W);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data.length]);

  if (data.length === 0) {
    return <ChartEmpty label="还没有线路记录" hint="去爬一条，这里就长出来了" height={height} />;
  }

  const padX = PAD_X;
  const top = 26;
  const bottom = 28;
  const plotH = height - top - bottom;
  const slot = (W - padX * 2) / data.length;
  const hitW = pxPerUnit > 0 ? Math.max(slot, HIT_MIN_PX / pxPerUnit) : slot;
  const barW = Math.max(10, Math.min(slot - 8, 22));
  const maxTotal = Math.max(1, ...data.map((d) => d.total));
  const showTotals = data.length <= 9;
  const baseY = height - bottom;

  const selectedIndex = selectedGrade === null ? -1 : data.findIndex((d) => d.grade === selectedGrade);
  const selectedBucket = selectedIndex >= 0 ? data[selectedIndex] : null;
  // 选中态以「数据里真的还有这一级」为准,不是以 selectedGrade 为准。
  // 删掉/导入后那一级可能没了,selectedGrade 还停在旧值 —— 那时若按 selectedGrade 判 dimmed,
  // 会变成「没有一列高亮、所有列都压到 0.36」,整张图灰掉。
  const hasSelection = selectedBucket !== null;

  /** 把 DOM 焦点挪到某一列(不滚动页面),保证键盘操作跟着当前选中列 */
  const focusGrade = (grade: number) => {
    const el = svgRef.current?.querySelector(`[data-grade="${grade}"]`);
    (el as SVGGElement | null)?.focus({ preventScroll: true });
  };

  /** 把屏幕上某个 clientX 映射到最近的难度 */
  const gradeAt = (clientX: number): number | null => {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0) return null;
    const x = ((clientX - rect.left) / rect.width) * W;
    const idx = Math.floor((x - padX) / slot);
    return data[Math.max(0, Math.min(data.length - 1, idx))].grade;
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!onSelect) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setPointerMode(true);
    const grade = gradeAt(e.clientX);
    if (grade === null) return;
    const wasSelected = grade === selectedGrade;
    gesture.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      mode: 'pending',
      grade,
      wasSelected,
    };
    if (!wasSelected) {
      haptic('light');
      onSelect(grade);
    }
    setPressedGrade(grade);
    focusGrade(grade);
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const dx = Math.abs(e.clientX - g.startX);
    const dy = Math.abs(e.clientY - g.startY);

    if (g.mode === 'pending') {
      if (dx > 8 && dx > dy) {
        g.mode = 'drag';
        try {
          svgRef.current?.setPointerCapture?.(e.pointerId);
        } catch {
          /* ignore */
        }
      } else if (dy > 8 && dy > dx) {
        g.mode = 'cancel';
        return;
      } else {
        return;
      }
    }
    if (g.mode !== 'drag') return;

    const grade = gradeAt(e.clientX);
    if (grade !== null && grade !== g.grade) {
      g.grade = grade;
      g.wasSelected = false;
      haptic('light');
      onSelect?.(grade);
      setPressedGrade(grade);
      focusGrade(grade);
    }
  };

  const endGesture = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    if (g.mode === 'pending' && g.wasSelected) {
      haptic('light');
      onClear?.();
    }
    gesture.current = null;
    setPressedGrade(null);
  };

  const cancelGesture = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (gesture.current?.pointerId === e.pointerId) gesture.current = null;
    setPressedGrade(null);
  };

  // 气泡指针横向对齐百分比（仅用于指示小三角位置）
  const pointerPct = selectedIndex >= 0
    ? ((padX + slot * selectedIndex + slot / 2) / W) * 100
    : 50;

  return (
    <div className={styles.wrap}>
      {/* 干净白底微阴影统计气泡：选中某柱弹出，未选时显示轻提示 */}
      <div className={styles.popoverArea} aria-live="polite">
        {selectedBucket ? (
          <div className={styles.popover} role="status">
            <span className={styles.popoverGrade}>{gradeLabel(selectedBucket.grade)}</span>
            <div className={styles.popoverStats}>
              <span className={styles.popStat}>
                <i>总计</i>
                <b>{selectedBucket.total}</b>
              </span>
              <span className={styles.popStat}>
                <em className={styles.dotSend} aria-hidden="true" />
                <i>完攀</i>
                <b>{selectedBucket.sends}</b>
              </span>
              <span className={styles.popStat}>
                <em className={styles.dotFlash} aria-hidden="true" />
                <i>FLASH</i>
                <b>{selectedBucket.flashes}</b>
              </span>
              <span className={styles.popStat}>
                <em className={styles.dotProj} aria-hidden="true" />
                <i>未完</i>
                <b>{selectedBucket.total - selectedBucket.sends}</b>
              </span>
            </div>
            <span
              className={styles.popoverArrow}
              style={{ left: `clamp(16px, ${pointerPct.toFixed(1)}%, calc(100% - 16px))` }}
              aria-hidden="true"
            />
          </div>
        ) : (
          <p className={styles.hint}>轻点或横向滑过柱子，查看该难度细节</p>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${height}`}
        width="100%"
        role="group"
        aria-label="难度分布:每个 V 级的线路数量,可横向滑动或按方向键切换"
        className={styles.root}
        data-pointer={pointerMode ? '1' : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
        onPointerCancel={cancelGesture}
        onPointerLeave={() => {
          if (!gesture.current || gesture.current.mode !== 'drag') setPressedGrade(null);
        }}
      >
        <defs>
          {data.map((d, i) => {
            const cx = padX + slot * i + slot / 2;
            const h = d.total === 0 ? 0 : Math.max(8, (d.total / maxTotal) * plotH);
            const y = baseY - h;
            return h > 0 ? (
              <clipPath key={`clip-${d.grade}`} id={`${uid}-clip-${i}`}>
                <path d={roundedBarPath(cx - barW / 2, y, barW, h)} />
              </clipPath>
            ) : null;
          })}
        </defs>

        {/* 苹果健康极轻网格参考线 */}
        {[0, 0.5, 1].map((r) => (
          <line
            key={r}
            x1={padX}
            x2={W - padX}
            y1={top + (1 - r) * plotH}
            y2={top + (1 - r) * plotH}
            stroke={r === 0 ? 'var(--line-strong)' : 'var(--grid-line)'}
            strokeWidth={1}
            strokeDasharray={r === 0 ? undefined : '3 4'}
          />
        ))}

        {data.map((d, i) => {
          const cx = padX + slot * i + slot / 2;
          const h = d.total === 0 ? 0 : Math.max(8, (d.total / maxTotal) * plotH);
          const y = baseY - h;
          const flashH = d.total === 0 ? 0 : (d.flashes / d.total) * h;
          const sendOnly = d.sends - d.flashes;
          const sendH = d.total === 0 ? 0 : (sendOnly / d.total) * h;
          const projH = Math.max(0, h - flashH - sendH);
          const active = hasSelection && selectedBucket.grade === d.grade;
          const dimmed = hasSelection && !active;

          return (
            <g
              key={d.grade}
              data-grade={d.grade}
              className={`${styles.slot} ${pressedGrade === d.grade ? styles.slotPressed : ''}`}
              style={{ opacity: dimmed ? 0.36 : 1 }}
              role={onSelect ? 'button' : undefined}
              tabIndex={onSelect ? 0 : undefined}
              aria-pressed={onSelect ? active : undefined}
              aria-label={`${gradeLabel(d.grade)}:总计 ${d.total} 条,完攀 ${d.sends} 条,FLASH ${d.flashes} 条`}
              onKeyDown={
                onSelect
                  ? (e) => {
                      setPointerMode(false);
                      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
                        e.preventDefault();
                        const next =
                          e.key === 'Home'
                            ? 0
                            : e.key === 'End'
                              ? data.length - 1
                              : Math.max(0, Math.min(data.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)));
                        const target = data[next].grade;
                        onSelect(target);
                        focusGrade(target);
                      } else if (e.key === 'Escape' && selectedGrade !== null) {
                        e.preventDefault();
                        onClear?.();
                      } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (active) onClear?.();
                        else onSelect(d.grade);
                      }
                    }
                  : undefined
              }
            >
              {/* 命中区：整列平铺，最小 44 CSS px */}
              {onSelect && (
                <rect
                  x={cx - hitW / 2}
                  y={2}
                  width={hitW}
                  height={height - 4}
                  fill="transparent"
                  className={styles.hit}
                />
              )}

              {/* 选中列的柔和暖金柱底高光 */}
              {active && (
                <rect
                  x={cx - Math.max(barW + 8, slot * 0.72) / 2}
                  y={top - 6}
                  width={Math.max(barW + 8, slot * 0.72)}
                  height={plotH + 10}
                  rx={10}
                  fill="var(--banana-tint)"
                  className={styles.activeTrack}
                  aria-hidden="true"
                />
              )}

              {/* 键盘焦点框：仅键盘导航时显示，pointerMode 下彻底隐藏；宽度按列宽 slot 避免相邻重影 */}
              <rect
                x={cx - slot / 2 + 2}
                y={3}
                width={Math.max(0, slot - 4)}
                height={height - 6}
                rx={10}
                fill="none"
                stroke="var(--banana-deep)"
                strokeWidth={2.5}
                strokeDasharray="5 4"
                className={styles.focusRing}
                aria-hidden="true"
              />

              {/* 柱体：圆顶剪裁，自下而上堆叠 FLASH(橙) / 完攀(绿) / 未完(柔灰) */}
              {h > 0 ? (
                <g
                  className={styles.bar}
                  style={{ '--i': i } as CSSProperties}
                  clipPath={`url(#${uid}-clip-${i})`}
                >
                  {projH > 0 && (
                    <rect
                      x={cx - barW / 2}
                      y={y}
                      width={barW}
                      height={projH + 0.6}
                      fill="#D8D5CC"
                    />
                  )}
                  {sendH > 0 && (
                    <rect
                      x={cx - barW / 2}
                      y={y + projH}
                      width={barW}
                      height={sendH + 0.6}
                      fill={sendColor}
                    />
                  )}
                  {flashH > 0 && (
                    <rect
                      x={cx - barW / 2}
                      y={y + projH + sendH}
                      width={barW}
                      height={flashH + 0.6}
                      fill={flashColor}
                    />
                  )}
                </g>
              ) : (
                <rect
                  x={cx - barW / 2}
                  y={baseY - 4}
                  width={barW}
                  height={4}
                  rx={2}
                  fill="var(--surface-2)"
                />
              )}

              {(showTotals || active) && d.total > 0 && (
                <text
                  x={cx}
                  y={y - 7}
                  textAnchor="middle"
                  style={{
                    fontFamily: 'var(--f-display)',
                    fontSize: active ? 11 : 9.5,
                    fontWeight: active ? 800 : 600,
                    fill: active ? 'var(--text-1)' : 'var(--text-2)',
                  }}
                >
                  {d.total}
                </text>
              )}

              {/* 选中时的底部 V 级胶囊高亮 */}
              {active && (
                <rect
                  x={cx - 14}
                  y={height - 21}
                  width={28}
                  height={17}
                  rx={8.5}
                  fill="var(--banana)"
                  aria-hidden="true"
                />
              )}

              {' '}
              <text
                x={cx}
                y={height - 9}
                textAnchor="middle"
                style={{
                  ...labelStyle,
                  fill: active ? 'var(--banana-ink)' : 'var(--text-2)',
                  fontWeight: active ? 800 : 600,
                }}
              >
                {gradeLabel(d.grade)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
