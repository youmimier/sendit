import type { Grade, Session } from '@/types';
import { MAX_GRADE } from '@/types';
import { gradeLabel } from '@/lib/grades';
import { gradeDistribution } from '@/lib/stats';
import { activeProjectsForGym, type ProjectLine } from '@/lib/projects';

export interface PyramidTier {
  grade: Grade;
  sends: number;
  target: number;
  done: boolean;
  /** 0..1 */
  ratio: number;
}

export interface GradePyramid {
  peakGrade: Grade | null;
  targetGrade: Grade | null;
  tiers: PyramidTier[];
  /** 冲下一级前最紧迫需要补齐的那一层；null 表示底座已稳，可直接冲顶 */
  bottleneck: { grade: Grade; remaining: number } | null;
  summary: string;
}

export interface NextGoalAdvice {
  headline: string;
  reason: string;
  tags: string[];
  focusGrade: Grade | null;
  focusProject?: ProjectLine;
}

/** 抱石经典难度金字塔目标（冲 V(N+1) 前，下 3 层建议分别稳固 4 / 8 / 12 条完攀） */
const PYRAMID_TARGETS = [4, 8, 12] as const;

/** 根据全部完攀记录构建难度金字塔（纯规则，无副作用） */
export function buildGradePyramid(sessions: Session[]): GradePyramid {
  const dist = gradeDistribution(sessions);
  const byGrade = new Map<number, number>();
  let peakGrade: Grade | null = null;
  for (const b of dist) {
    byGrade.set(b.grade, b.sends);
    if (b.sends > 0 && (peakGrade === null || b.grade > peakGrade)) {
      peakGrade = b.grade as Grade;
    }
  }

  if (peakGrade === null) {
    return {
      peakGrade: null,
      targetGrade: 0,
      tiers: [],
      bottleneck: null,
      summary: '完攀第一条线后，这里会生成你的难度金字塔',
    };
  }

  const targetGrade = (peakGrade < MAX_GRADE ? peakGrade + 1 : MAX_GRADE) as Grade;
  const tiers: PyramidTier[] = [];

  // 顶层：目标突破级（若已 V12 则以 V12 为顶）
  if (peakGrade < MAX_GRADE) {
    tiers.push({
      grade: targetGrade,
      sends: 0,
      target: 1,
      done: false,
      ratio: 0,
    });
  }

  // 下三层底座：peakGrade、peakGrade-1、peakGrade-2（≥0）
  for (let offset = 0; offset < PYRAMID_TARGETS.length; offset++) {
    const g = peakGrade - offset;
    if (g < 0) break;
    const sends = byGrade.get(g) ?? 0;
    const target = PYRAMID_TARGETS[offset];
    tiers.push({
      grade: g as Grade,
      sends,
      target,
      done: sends >= target,
      ratio: Math.min(1, sends / target),
    });
  }

  // 找最靠近顶部的未满底座
  const baseTiers = peakGrade < MAX_GRADE ? tiers.slice(1) : tiers;
  const firstGap = baseTiers.find((t) => !t.done);
  const bottleneck = firstGap
    ? { grade: firstGap.grade, remaining: firstGap.target - firstGap.sends }
    : null;

  let summary: string;
  if (peakGrade >= MAX_GRADE) {
    summary = `已登顶 ${gradeLabel(MAX_GRADE)}，继续刷量巩固顶尖实力`;
  } else if (bottleneck) {
    summary = `想冲 ${gradeLabel(targetGrade)}，建议先补 ${bottleneck.remaining} 条 ${gradeLabel(bottleneck.grade)} 稳固底座`;
  } else {
    summary = `${gradeLabel(peakGrade)} 底座已满，今天可以直接挑一条 ${gradeLabel(targetGrade)} 开磨！`;
  }

  return { peakGrade, targetGrade, tiers, bottleneck, summary };
}

/**
 * 进馆前目标建议（纯规则，不接 AI；每条建议附带清晰原因「为什么这么说」）。
 */
export function computeNextGoal(
  sessions: Session[],
  activeProjects: ProjectLine[],
  currentGym?: string,
): NextGoalAdvice | null {
  if (sessions.length === 0 && activeProjects.length === 0) return null;

  const pyramid = buildGradePyramid(sessions);
  const gymProjects = activeProjectsForGym(activeProjects, currentGym);
  const focusProject = gymProjects[0] ?? activeProjects[0];

  if (pyramid.peakGrade === null) {
    return {
      headline: '今天先拿下 2 条 V0/V1 完攀，建立节奏',
      reason: '你还没有完攀记录，从最稳的入门线热身最容易找到脚感',
      tags: ['热身完攀 ×2'],
      focusGrade: 0,
      focusProject,
    };
  }

  const tags: string[] = [];
  if (pyramid.bottleneck) {
    const count = Math.min(2, pyramid.bottleneck.remaining);
    const gLbl = gradeLabel(pyramid.bottleneck.grade);
    tags.push(`底座 ${gLbl} ×${count}`);
    if (focusProject) {
      tags.push(`磨线：${focusProject.title}`);
      return {
        headline: `今天送 ${count} 条 ${gLbl} + 去磨一下「${focusProject.title}」`,
        reason: `${pyramid.summary}；你在${focusProject.gym}有 ${gymProjects.length || activeProjects.length} 条标星在磨线`,
        tags,
        focusGrade: pyramid.bottleneck.grade,
        focusProject,
      };
    }
    return {
      headline: `今天冲 ${count} 条 ${gLbl}，把金字塔底座补齐`,
      reason: pyramid.summary,
      tags,
      focusGrade: pyramid.bottleneck.grade,
    };
  }

  const targetLbl = gradeLabel(pyramid.targetGrade ?? pyramid.peakGrade);
  tags.push(`破级尝试 ${targetLbl}`);
  if (focusProject) {
    tags.push(`磨线：${focusProject.title}`);
    return {
      headline: `底座已稳！今天主攻「${focusProject.title}」并试 1 条 ${targetLbl}`,
      reason: `${pyramid.summary}；这条项目线已磨 ${focusProject.sessionCount} 场（共 ${focusProject.totalAttempts} 把）`,
      tags,
      focusGrade: pyramid.targetGrade,
      focusProject,
    };
  }

  return {
    headline: `底座已稳，今天挑 1–2 条 ${targetLbl} 开始突破！`,
    reason: pyramid.summary,
    tags,
    focusGrade: pyramid.targetGrade,
  };
}
