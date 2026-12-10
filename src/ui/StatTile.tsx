import type { ReactNode } from 'react';
import { cx } from './cx';

export type StatTileTone = 'default' | 'send' | 'flash' | 'project' | 'data' | 'danger';

export interface StatTileProps {
  value: ReactNode;
  label: string;
  unit?: string;
  tone?: StatTileTone;
  size?: 'md' | 'lg';
  surface?: 'card' | 'plain';
  onPaper?: boolean;
  className?: string;
}

/** 空值占位：展示字里的 em dash 会渲染成一条粗横杠，像被涂掉，要换成等宽字 */
const EMPTY_VALUE = /^(—|–|-|--|N\/A)$/;

/** V5 数据格：Anton 大数字 + Space Mono 标签，可选语义色。 */
export default function StatTile({
  value, label, unit, tone = 'default', size = 'lg', surface = 'card', onPaper, className,
}: StatTileProps) {
  const isEmpty = typeof value === 'string' && EMPTY_VALUE.test(value.trim());

  return (
    <div
      className={cx('si-tile', className)}
      data-surface={surface}
      data-size={size}
      data-tone={tone}
      data-paper={onPaper ? 'true' : undefined}
    >
      <div className="si-tile-row">
        <span className={cx('si-tile-val', isEmpty && 'si-tile-val-empty')}>{value}</span>
        {unit && <span className="si-tile-unit">{unit}</span>}
      </div>
      <span className="si-tile-lbl">{label}</span>
    </div>
  );
}
