import type { CSSProperties } from 'react';
import type { Grade } from '@/types';
import { gradeColor, gradeLabel, gradeTextColor, gradeTier } from '@/lib/grades';
import { cx } from './cx';

export interface GradeBadgeProps {
  grade: Grade;
  size?: 'sm' | 'md' | 'lg';
  flat?: boolean;
  className?: string;
  style?: CSSProperties;
}

export default function GradeBadge({ grade, size = 'md', flat, className, style }: GradeBadgeProps) {
  return (
    <span
      className={cx('si-gb', className)}
      data-size={size}
      data-tier={gradeTier(grade)}
      data-flat={flat ? 'true' : undefined}
      style={{ background: gradeColor(grade), color: gradeTextColor(grade), ...style }}
    >
      {gradeLabel(grade)}
    </span>
  );
}
