import type { Grade } from '@/types';
import { MAX_GRADE } from '@/types';

// 冻结。难度展示与配色统一入口。

export const GRADES: Grade[] = Array.from({ length: MAX_GRADE + 1 }, (_, i) => i);

export function gradeLabel(g: Grade): string {
  return `V${g}`;
}

/** 难度色阶:V0–2 荧光绿 / V3–4 蓝 / V5–6 橙 / V7+ 黑 */
export type GradeTier = 'neon' | 'blue' | 'orange' | 'black';

export function gradeTier(g: Grade): GradeTier {
  if (g <= 2) return 'neon';
  if (g <= 4) return 'blue';
  if (g <= 6) return 'orange';
  return 'black';
}

/** 背景色 CSS 值 */
export function gradeColor(g: Grade): string {
  return {
    neon: 'var(--c-neon)',
    blue: 'var(--c-blue)',
    orange: 'var(--c-orange)',
    black: 'var(--c-black)',
  }[gradeTier(g)];
}

/** 叠在 gradeColor 上的文字色 */
export function gradeTextColor(g: Grade): string {
  return {
    neon: 'var(--c-black)',
    blue: 'var(--c-white)',
    orange: 'var(--c-black)',
    black: 'var(--c-neon)',
  }[gradeTier(g)];
}
