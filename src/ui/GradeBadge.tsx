import type { CSSProperties } from 'react';
import type { Grade } from '@/types';
import { gradeColor, gradeLabel, gradeTextColor, gradeTier } from '@/lib/grades';
import { cx } from './cx';
import s from './GradeBadge.module.css';

export interface GradeBadgeProps {
  grade: Grade;
  size?: 'sm' | 'md' | 'lg';
  /** 去掉阴影(嵌在密集列表里时用) */
  flat?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** 难度徽章:背景按 gradeColor(V0–2 绿 / V3–4 蓝 / V5–6 橙 / V7+ 黑底荧光字)。 */
export default function GradeBadge({ grade, size = 'md', flat, className, style }: GradeBadgeProps) {
  return (
    <span
      className={cx(s.badge, s[size], s[gradeTier(grade)], flat && s.flat, className)}
      style={{ background: gradeColor(grade), color: gradeTextColor(grade), ...style }}
    >
      {gradeLabel(grade)}
    </span>
  );
}
