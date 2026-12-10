import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import type { GradeBucket } from '@/lib/stats';
import { gradeLabel } from '@/lib/grades';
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

/** 不规则"岩点"多边形,柱子顶端的那颗石头 */
function rockPath(cx: number, cy: number, r: number): string {
  const angles = [0, 50, 104, 156, 208, 258, 312];
  const pts = angles.map((deg, i) => {
    const rad = (deg * Math.PI) / 180;
    const rr = r * (i % 2 === 0 ? 1 : 0.8);
    return `${(cx + Math.cos(rad) * rr).toFixed(2)},${(cy + Math.sin(rad) * rr).toFixed(2)}`;
  });
  return `M${pts.join('L')}Z`;
}

const labelStyle: CSSProperties = {
  fontFamily: 'var(--f-mono)',
  fontSize: 9,
  fill: 'var(--c-paper)',
  letterSpacing: '0.02em',
};

const W = 360;
const PAD_X = 8;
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
 * 难度分布「攀爬柱」:每级一根柱,自下而上堆叠 完攀 / Flash / 未完成,柱顶落一颗岩点。
 * 交互:整列平铺命中,命中区最小 44 CSS px(列距不足时与相邻列重叠,选中仍按最近列中心判定);
 * 按住拖动会按 x 坐标实时切换选中列,纵向滑动仍交给页面滚动;左右方向键也能切换。
 * 纯展示组件,不依赖 store。
 */
export default function GradeBars({
  data,
  height = 210,
  selectedGrade = null,
  onSelect,
  onClear,
  sendColor = 'var(--c-neon)',
  flashColor = 'var(--c-orange)',
}: GradeBarsProps) {
  const hatchId = `hatch-${useId().replace(/:/g, '')}`;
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
  /** 按下中的列。命中区外扩后相邻列会重叠,`:active` 会落到后绘制的邻居身上,
   *  所以按下反馈改由 React 状态驱动,始终跟着真正选中的那一列 */
  const [pressedGrade, setPressedGrade] = useState<number | null>(null);

  // 命中区按 CSS 像素定尺(44px),而 svg 是等比缩放的,所以先量出缩放比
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
    return <ChartEmpty label="还没有线路记录" hint="去爬一条,这里就长出来了" height={height} />;
  }

  const padX = PAD_X;
  const top = 30;
  const bottom = 24;
  const plotH = height - top - bottom;
  const slot = (W - padX * 2) / data.length;
  // 命中区宽度:至少 44 CSS px;量到缩放比之前先退回列距
  const hitW = pxPerUnit > 0 ? Math.max(slot, HIT_MIN_PX / pxPerUnit) : slot;
  const barW = Math.max(6, Math.min(slot - 6, 24));
  const maxTotal = Math.max(1, ...data.map((d) => d.total));
  const showTotals = data.length <= 9;
  const baseY = height - bottom;

  /** 把 DOM 焦点挪到某一列(不滚动页面),保证键盘操作跟着当前选中列 */
  const focusGrade = (grade: number) => {
    const el = svgRef.current?.querySelector(`[data-grade="${grade}"]`);
    (el as SVGGElement | null)?.focus?.({ preventScroll: true });
  };

  /** 屏幕坐标 → 第几级;整列命中,不区分柱体。左右边缘的 px 内边距夹到首/末列,
   *  这样命中区外扩到 44px 后,贴边点击不会落空 */
  const gradeAt = (clientX: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return null;
    const vbX = ((clientX - rect.left) / rect.width) * W;
    const index = Math.floor((vbX - padX) / slot);
    if (!Number.isFinite(index)) return null;
    return data[Math.min(data.length - 1, Math.max(0, index))].grade;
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
    // 按下即选中:手指还没抬起就能看到反馈
    if (!wasSelected) onSelect(grade);
    setPressedGrade(grade);
    focusGrade(grade);
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const dx = Math.abs(e.clientX - g.startX);
    const dy = Math.abs(e.clientY - g.startY);

    if (g.mode === 'pending') {
      // 水平位移占优才接管;纵向留给页面滚动(touch-action: pan-y)
      if (dx > 8 && dx > dy) {
        g.mode = 'drag';
        try {
          svgRef.current?.setPointerCapture?.(e.pointerId);
        } catch {
          /* 合成就绪前/浏览器接管滚动时可能抛,忽略即可 */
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
      onSelect?.(grade);
      setPressedGrade(grade);
      // 焦点跟着选中列走,否则拖完再按方向键会从按下时那一列起跳
      focusGrade(grade);
    }
  };

  const endGesture = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    // 原地轻点已选中的那一列 = 取消选中;拖动过则保持
    if (g.mode === 'pending' && g.wasSelected) onClear?.();
    gesture.current = null;
    setPressedGrade(null);
  };

  const cancelGesture = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (gesture.current?.pointerId === e.pointerId) gesture.current = null;
    setPressedGrade(null);
  };

  return (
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
        // 没进入拖动就离开(不算这次按下),避免按下态卡住
        if (!gesture.current || gesture.current.mode !== 'drag') setPressedGrade(null);
      }}
    >
      <defs>
        <pattern
          id={hatchId}
          width={7}
          height={7}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1={0} y1={0} x2={0} y2={7} stroke="rgba(242,238,227,0.5)" strokeWidth={2.5} />
        </pattern>
      </defs>

      {/* 基线 */}
      <line
        x1={padX} x2={W - padX}
        y1={baseY} y2={baseY}
        stroke="rgba(242,238,227,0.45)" strokeWidth={1.5}
      />

      {data.map((d, i) => {
        const cx = padX + slot * i + slot / 2;
        const h = d.total === 0 ? 0 : Math.max(4, (d.total / maxTotal) * plotH);
        const y = baseY - h;
        const sendsOnly = Math.max(0, d.sends - d.flashes);
        const sendH = d.total > 0 ? (sendsOnly / d.total) * h : 0;
        const flashH = d.total > 0 ? (d.flashes / d.total) * h : 0;
        const projH = Math.max(0, h - sendH - flashH);
        const dim = selectedGrade !== null && selectedGrade !== d.grade;
        const active = selectedGrade === d.grade;

        // 以「当前选中列」为基准,而不是以焦点所在列;焦点万一滞后也不会跳错
        const moveSelection = (delta: number) => {
          const selectedIndex = selectedGrade === null ? -1 : data.findIndex((b) => b.grade === selectedGrade);
          const base = selectedIndex >= 0 ? selectedIndex : i;
          const next = data[Math.min(data.length - 1, Math.max(0, base + delta))];
          if (!next || next.grade === selectedGrade) return;
          onSelect?.(next.grade);
          focusGrade(next.grade);
        };

        return (
          <g
            key={d.grade}
            data-grade={d.grade}
            className={`${styles.slot}${pressedGrade === d.grade ? ` ${styles.slotPressed}` : ''}`}
            style={{ opacity: dim ? 0.4 : 1 }}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-label={`${d.total} ${gradeLabel(d.grade)},共 ${d.total} 条,完攀 ${d.sends} 条,Flash ${d.flashes} 条`}
            aria-pressed={onSelect ? active : undefined}
            onKeyDown={
              onSelect
                ? (e) => {
                    setPointerMode(false);
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(d.grade);
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      moveSelection(1);
                    } else if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      moveSelection(-1);
                    }
                  }
                : undefined
            }
          >
            {/* 命中区:整列平铺,最小 44 CSS px,覆盖岩点、柱体和底部 V 级标签。
                列距不足 44 时会与左右相邻列重叠,选中由 gradeAt 按最近列中心判定。 */}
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

            {/* 键盘焦点框:SVG 里的 outline 不可靠,用一根只在该列聚焦时出现的虚线框,
                和全站 3px 荧光绿焦点样式对齐(原来只把岩点描边从 3 加到 3.5,太弱) */}
            <rect
              x={cx - hitW / 2 + 2}
              y={3}
              width={Math.max(0, hitW - 4)}
              height={height - 6}
              rx={6}
              fill="none"
              stroke="var(--c-neon)"
              strokeWidth={3}
              strokeDasharray="7 5"
              className={styles.focusRing}
              aria-hidden="true"
            />

            {/* 柱体,自下而上堆叠 */}
            <g
              className={styles.bar}
              style={{ '--i': i } as CSSProperties}
            >
              {projH > 0 && (
                <rect
                  x={cx - barW / 2} y={y}
                  width={barW} height={projH}
                  fill={`url(#${hatchId})`}
                  stroke="rgba(242,238,227,0.32)"
                  strokeWidth={1}
                />
              )}
              {sendH > 0 && (
                <rect
                  x={cx - barW / 2} y={y + projH}
                  width={barW} height={sendH}
                  fill={sendColor}
                />
              )}
              {flashH > 0 && (
                <rect
                  x={cx - barW / 2} y={y + projH + sendH}
                  width={barW} height={flashH}
                  fill={flashColor}
                />
              )}
            </g>

            {/* 柱顶岩点;0 条的等级让岩点直接坐在基线上,不留半截空墩 */}
            <path
              d={rockPath(cx, d.total === 0 ? baseY - (active ? 9 : 7) : y - 10, active ? 9 : 7)}
              className={styles.rock}
              fill={active ? 'var(--c-paper)' : 'var(--c-black)'}
              stroke={
                active ? 'var(--c-neon)' : d.total === 0 ? 'rgba(242,238,227,0.35)' : 'var(--c-paper)'
              }
              strokeWidth={2}
            />

            {(showTotals || active) && d.total > 0 && (
              <text
                x={cx} y={y - 22}
                textAnchor="middle"
                style={{ ...labelStyle, fontSize: active ? 11 : 9, fill: active ? 'var(--c-neon)' : 'rgba(242,238,227,0.75)' }}
              >
                {d.total}
              </text>
            )}

            {/* 这里留一个空格:否则两条 <text> 的可见文字会粘成「2V3」,和读屏名字对不上 */}
            {' '}
            <text x={cx} y={height - 8} textAnchor="middle" style={labelStyle}>
              {gradeLabel(d.grade)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
