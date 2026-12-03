import type { Climb, ClimbResult, Grade, HoldColor, Session } from '@/types';
import { MAX_GRADE } from '@/types';
import type { NewClimb } from '@/store';
import { evaluate, type BadgeState } from '@/lib/achievements';

// W2 私有逻辑:录入草稿的状态机 + 单次战绩统计。
// 这里强制契约 §3 的不变量,UI 只通过本文件产生 Climb 数据。

export const ATTEMPTS_MAX = 99;

export type DraftResult = ClimbResult | null;

export interface ClimbDraft {
  grade: Grade;
  /** null = 还没选结果,此时不能提交 */
  result: DraftResult;
  attempts: number;
  name: string;
  holdColor: HoldColor | null;
  note: string;
}

export const RESULT_LABEL: Record<ClimbResult, string> = {
  send: '完攀',
  flash: 'FLASH',
  project: '未完成',
};

export const RESULT_STICKER: Record<ClimbResult, string> = {
  send: 'SEND',
  flash: 'FLASH!',
  project: 'PROJECT',
};

export function clampGrade(g: number): Grade {
  if (!Number.isFinite(g)) return 0;
  return Math.max(0, Math.min(MAX_GRADE, Math.round(g)));
}

/** 结果对应的尝试次数合法区间:flash 锁 1,send ≥2,project ≥1 */
export function attemptsBounds(result: DraftResult): { min: number; max: number } {
  if (result === 'flash') return { min: 1, max: 1 };
  if (result === 'send') return { min: 2, max: ATTEMPTS_MAX };
  return { min: 1, max: ATTEMPTS_MAX };
}

export function normalizeAttempts(result: DraftResult, attempts: number): number {
  const { min, max } = attemptsBounds(result);
  const n = Number.isFinite(attempts) ? Math.floor(attempts) : min;
  return Math.max(min, Math.min(max, n));
}

export function createDraft(grade: Grade): ClimbDraft {
  return { grade: clampGrade(grade), result: null, attempts: 1, name: '', holdColor: null, note: '' };
}

/** 选结果:自动把尝试次数修正到合法区间(FLASH 自动锁 1,完攀自动 ≥2) */
export function chooseResult(draft: ClimbDraft, result: ClimbResult): ClimbDraft {
  return { ...draft, result, attempts: normalizeAttempts(result, draft.attempts) };
}

export function chooseGrade(draft: ClimbDraft, grade: Grade): ClimbDraft {
  return { ...draft, grade: clampGrade(grade) };
}

/** 尝试次数 ±1;FLASH 状态不可调。返回同一个对象表示没变化。 */
export function bumpAttempts(draft: ClimbDraft, delta: number): ClimbDraft {
  if (draft.result === 'flash') return draft;
  const next = normalizeAttempts(draft.result, draft.attempts + delta);
  return next === draft.attempts ? draft : { ...draft, attempts: next };
}

export function canSubmit(draft: ClimbDraft): boolean {
  return draft.result !== null;
}

/** 草稿 → store 的 NewClimb;非法/未选结果返回 null。空字段不写入。 */
export function toNewClimb(draft: ClimbDraft): NewClimb | null {
  if (!draft.result) return null;
  const base: NewClimb = {
    grade: clampGrade(draft.grade),
    attempts: normalizeAttempts(draft.result, draft.attempts),
    result: draft.result,
  };
  const name = draft.name.trim();
  if (name) base.name = name;
  const note = draft.note.trim();
  if (note) base.note = note;
  if (draft.holdColor) base.holdColor = draft.holdColor;
  return base;
}

/** 由已有线路生成草稿(编辑 / 长按复制) */
export function draftFromClimb(c: Climb): ClimbDraft {
  return {
    grade: clampGrade(c.grade),
    result: c.result,
    attempts: normalizeAttempts(c.result, c.attempts),
    name: c.name ?? '',
    holdColor: c.holdColor ?? null,
    note: c.note ?? '',
  };
}

/** 长按「记上去」= 复制上一条(同难度同结果同尝试) */
export function copyDraft(c: Climb): ClimbDraft {
  return draftFromClimb(c);
}

export interface SessionStats {
  climbs: number;
  /** 完攀 = send + flash */
  sends: number;
  flashes: number;
  projects: number;
  attempts: number;
  sendRate: number;
  flashRate: number;
  hardestSend: Grade | null;
  hardestFlash: Grade | null;
  /** 按难度升序,仅含出现过的难度 */
  gradeCounts: { grade: Grade; total: number }[];
}

export function sessionStats(session: Session | undefined | null): SessionStats {
  const out: SessionStats = {
    climbs: 0, sends: 0, flashes: 0, projects: 0, attempts: 0,
    sendRate: 0, flashRate: 0, hardestSend: null, hardestFlash: null, gradeCounts: [],
  };
  if (!session) return out;
  const gradeMap = new Map<Grade, number>();
  for (const c of session.climbs) {
    out.climbs += 1;
    out.attempts += c.attempts;
    gradeMap.set(c.grade, (gradeMap.get(c.grade) ?? 0) + 1);
    if (c.result === 'flash') {
      out.flashes += 1;
      if (out.hardestFlash === null || c.grade > out.hardestFlash) out.hardestFlash = c.grade;
      // FLASH 也是完攀的一种:最高完攀要把它算进去
      if (out.hardestSend === null || c.grade > out.hardestSend) out.hardestSend = c.grade;
    } else if (c.result === 'send') {
      if (out.hardestSend === null || c.grade > out.hardestSend) out.hardestSend = c.grade;
    } else {
      out.projects += 1;
    }
  }
  out.sends = out.flashes + session.climbs.filter((c) => c.result === 'send').length;
  out.sendRate = out.climbs ? out.sends / out.climbs : 0;
  out.flashRate = out.climbs ? out.flashes / out.climbs : 0;
  out.gradeCounts = [...gradeMap.entries()].sort((a, b) => a[0] - b[0]).map(([grade, total]) => ({ grade, total }));
  return out;
}

/** 本次小结的一句总评 */
export function sessionQuip(stats: SessionStats): string {
  if (stats.climbs === 0) return '一条都没记。墙没动,你也没动?';
  if (stats.flashes >= 3 && stats.flashRate >= 0.3) return '手是热的,粉是干的,FLASH 是你的。';
  if (stats.projects > stats.sends) return '今天线赢了。明天继续磨。';
  if (stats.climbs >= 10) return '在墙上待得够久,岩馆该给你发工资了。';
  if (stats.sendRate >= 0.8) return '稳。今天没给线留面子。';
  if (stats.hardestSend !== null && stats.hardestSend >= 6) return `V${stats.hardestSend} 都上去了,这周可以横着走。`;
  return '记下了,就是进步。';
}

/**
 * 本次场次"可能解锁"的徽章:把本次的线路视作未发生,对比 evaluate 前后结果。
 * W3 的 evaluate 目前是桩(返回 []),此时安全返回 []。
 */
export function badgesUnlockedBySession(sessions: Session[], sessionId: string): BadgeState[] {
  const after = evaluate(sessions);
  if (after.length === 0) return [];
  const beforeSessions = sessions.map((s) => (s.id === sessionId ? { ...s, climbs: [] } : s));
  const before = new Set(evaluate(beforeSessions).filter((b) => b.unlocked).map((b) => b.def.id));
  return after.filter((b) => b.unlocked && !before.has(b.def.id));
}

/** 场次时长(ms):已结束用 endedAt,进行中用到 now;异常数据回退 0 */
export function sessionDuration(session: Session | undefined | null, now: number): number {
  if (!session) return 0;
  const end = session.endedAt ?? now;
  return Math.max(0, end - session.startedAt);
}
