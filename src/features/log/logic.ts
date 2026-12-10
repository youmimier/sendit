import type { Climb, ClimbFeel, ClimbResult, Grade, HoldColor, Session } from '@/types';
import { MAX_GRADE } from '@/types';
import type { NewClimb } from '@/store';
import { evaluate, type BadgeState } from '@/lib/achievements';
import { gradeDistribution, totals } from '@/lib/stats';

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
  /** 挂到换线日历里的某条线路(可选) */
  routeId?: string;
  /** 关联在磨项目线(可选) */
  projectKey?: string;
  /** 标星状态(可选) */
  starred?: boolean;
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
  if (draft.routeId) base.routeId = draft.routeId;
  if (draft.projectKey) base.projectKey = draft.projectKey;
  if (draft.starred !== undefined) base.starred = draft.starred;
  return base;
}

/** 由已有线路生成草稿(编辑用)。routeId 一起带上,线路不存在时由调用方清掉 */
export function draftFromClimb(c: Climb): ClimbDraft {
  return {
    grade: clampGrade(c.grade),
    result: c.result,
    attempts: normalizeAttempts(c.result, c.attempts),
    name: c.name ?? '',
    holdColor: c.holdColor ?? null,
    note: c.note ?? '',
    routeId: c.routeId,
    projectKey: c.projectKey,
    starred: c.starred,
  };
}

export interface ClimbEditorState {
  draft: ClimbDraft;
  /** null = 没标或因改难度已清空 */
  feel: ClimbFeel | null;
  /** true = 本次编辑中因改难度清空了原有体感,用于提示用户按需重标 */
  feelClearedByGrade: boolean;
}

/** 初始化线路编辑态 */
export function createClimbEditorState(climb: Climb): ClimbEditorState {
  return {
    draft: draftFromClimb(climb),
    feel: climb.feel ?? null,
    feelClearedByGrade: false,
  };
}

/**
 * 编辑线路时修改难度对体感的状态转移:
 * - 点到当前相同难度:不改动 feel,也不改变提示态;
 * - 难度确实变动且此前有 feel:清空 feel 并提示已清空;
 * - 难度变动但此前 feel 为 null:不新弹「已清空」提示(若本次编辑先前已因改难度清空过,保持提示直到重选体感)。
 */
export function changeEditorGrade(state: ClimbEditorState, grade: Grade): ClimbEditorState {
  const nextGrade = clampGrade(grade);
  if (nextGrade === state.draft.grade) return state;
  const hadFeel = state.feel !== null;
  return {
    draft: chooseGrade(state.draft, nextGrade),
    feel: null,
    feelClearedByGrade: hadFeel || state.feelClearedByGrade,
  };
}

/** 编辑线路时点选/取消体感;一旦用户点选体感,改难度清空提示自动消失 */
export function toggleEditorFeel(state: ClimbEditorState, feel: ClimbFeel): ClimbEditorState {
  return {
    ...state,
    feel: state.feel === feel ? null : feel,
    feelClearedByGrade: false,
  };
}

/** 编辑态 → store.updateClimb 的 patch;取消标注或改难度清空时 feel 传 undefined,由 normalizeClimb 删键 */
export function toClimbEditPatch(state: ClimbEditorState): Partial<Climb> | null {
  if (!state.draft.result) return null;
  return {
    grade: clampGrade(state.draft.grade),
    result: state.draft.result,
    attempts: normalizeAttempts(state.draft.result, state.draft.attempts),
    name: state.draft.name.trim() || undefined,
    note: state.draft.note.trim() || undefined,
    holdColor: state.draft.holdColor ?? undefined,
    feel: state.feel ?? undefined,
  };
}

/**
 * 同步提交锁:enter() 成功后,同一任务里的重复调用一律返回 false。
 * releaseAfterTask() 把释放推到微任务 —— 同一帧的后续 click 不会拿到旧闭包重复提交;
 * 真正的用户下一次点击是新的任务,锁已经释放。
 */
export function createSyncLock() {
  let locked = false;
  return {
    enter(): boolean {
      if (locked) return false;
      locked = true;
      return true;
    },
    release(): void {
      locked = false;
    },
    releaseAfterTask(): void {
      queueMicrotask(() => {
        locked = false;
      });
    },
  };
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
  const empty: SessionStats = {
    climbs: 0, sends: 0, flashes: 0, projects: 0, attempts: 0,
    sendRate: 0, flashRate: 0, hardestSend: null, hardestFlash: null, gradeCounts: [],
  };
  if (!session) return empty;
  // 单场统计复用 W3 的纯函数,保证与数据页/战报口径一致(完攀含 FLASH)
  const list = [session];
  const t = totals(list);
  return {
    climbs: t.climbs,
    sends: t.sends,
    flashes: t.flashes,
    projects: t.climbs - t.sends,
    attempts: t.attempts,
    sendRate: t.sendRate,
    flashRate: t.flashRate,
    hardestSend: t.hardestSend,
    hardestFlash: t.hardestFlash,
    gradeCounts: gradeDistribution(list)
      .filter((b) => b.total > 0)
      .map((b) => ({ grade: b.grade, total: b.total })),
  };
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

/**
 * 刚刚添加/修改一条线之后,新解锁了哪些徽章。
 * 对比"变更前"和"变更后"两份完整数据的解锁集合,只返回差集(按档位从高到低,稀有的先弹)。
 * 与 badgesUnlockedBySession 的区别:那个是"整场相对空场"的差集,给结束小结用;
 * 这个是"单次变更前后"的差集,给完攀那一刻的即时提醒用。
 */
export function newlyUnlockedBadges(before: Session[], after: Session[]): BadgeState[] {
  const had = new Set(evaluate(before).filter((b) => b.unlocked).map((b) => b.def.id));
  const tierRank = { epic: 0, rare: 1, common: 2 } as const;
  return evaluate(after)
    .filter((b) => b.unlocked && !had.has(b.def.id))
    .sort((a, b) => tierRank[a.def.tier] - tierRank[b.def.tier]);
}

/** 场次时长(ms):已结束用 endedAt,进行中用到 now;异常数据回退 0 */
export function sessionDuration(session: Session | undefined | null, now: number): number {
  if (!session) return 0;
  const end = session.endedAt ?? now;
  return Math.max(0, end - session.startedAt);
}
