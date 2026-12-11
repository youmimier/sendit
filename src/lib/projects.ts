import type { Climb, Grade, HoldColor, Route, RouteSet, Session } from '@/types';
import { gradeLabel } from '@/lib/grades';
import { normalizeGymName } from '@/lib/gym';

export interface ProjectAttemptEntry {
  date: string;
  sessionId: string;
  climbId: string;
  attempts: number;
  result: Climb['result'];
  grade: Grade;
}

export interface ProjectLine {
  key: string;
  title: string;
  grade: Grade;
  holdColor?: HoldColor;
  gym: string;
  gymKey: string;
  routeId?: string;
  status: 'active' | 'sent';
  sessionCount: number;
  totalAttempts: number;
  firstDate: string;
  lastDate: string;
  sentDate?: string;
  sentSessionId?: string;
  timeline: ProjectAttemptEntry[];
}

export interface DerivedProjects {
  active: ProjectLine[];
  sent: ProjectLine[];
}

/** 从历史会话中派生项目线（只包含手动标星或关联了 projectKey 的线路，宁可漏关联也不错关联） */
export function deriveProjects(
  sessions: Session[],
  routeSets: RouteSet[] = [],
  routes: Route[] = [],
): DerivedProjects {
  // 拆线的 routeSet 集合（通过 Route.id → Route.routeSetId 反查所属批次是否已拆线）
  const tornSetIds = new Set(routeSets.filter((r) => Boolean(r.teardownDate)).map((r) => r.id));
  const routeToSetId = new Map(routes.map((r) => [r.id, r.routeSetId]));

  // 先按时间升序扫描
  const ordered = sessions
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);

  // 收集所有参与项目线的 key（有 starred === true 或显式 projectKey）
  const groups = new Map<string, { session: Session; climb: Climb }[]>();
  for (const session of ordered) {
    for (const climb of session.climbs) {
      const key = climb.projectKey ?? (climb.starred ? climb.id : null);
      if (!key) continue;
      const list = groups.get(key) ?? [];
      list.push({ session, climb });
      groups.set(key, list);
    }
  }

  const active: ProjectLine[] = [];
  const sent: ProjectLine[] = [];

  for (const [key, items] of groups.entries()) {
    const hasStarred = items.some((x) => x.climb.starred === true);
    const sentEntry = items.find((x) => x.climb.result === 'send' || x.climb.result === 'flash');
    // 如果从未标星且从未送掉（例如用户标星后又取消标星），不再作为项目线展示
    if (!hasStarred && !sentEntry) continue;

    const latest = items[items.length - 1];
    const first = items[0];
    const customName = [...items].reverse().find((x) => x.climb.name?.trim())?.climb.name?.trim();
    const holdColor = [...items].reverse().find((x) => x.climb.holdColor)?.climb.holdColor;
    const gym = [...items].reverse().find((x) => x.session.gym?.trim())?.session.gym?.trim() ?? '未命名岩馆';
    const gymKey = normalizeGymName(gym);
    const routeId = [...items].reverse().find((x) => x.climb.routeId)?.climb.routeId;

    const uniqueSessions = new Set(items.map((x) => x.session.id));
    const totalAttempts = items.reduce((sum, x) => sum + Math.max(1, Math.floor(x.climb.attempts || 1)), 0);

    const line: ProjectLine = {
      key,
      title: customName || `${gradeLabel(latest.climb.grade)} 项目线`,
      grade: latest.climb.grade,
      holdColor,
      gym,
      gymKey,
      routeId,
      status: sentEntry ? 'sent' : 'active',
      sessionCount: uniqueSessions.size,
      totalAttempts,
      firstDate: first.session.date,
      lastDate: latest.session.date,
      sentDate: sentEntry?.session.date,
      sentSessionId: sentEntry?.session.id,
      timeline: items.map(({ session, climb }) => ({
        date: session.date,
        sessionId: session.id,
        climbId: climb.id,
        attempts: Math.max(1, Math.floor(climb.attempts || 1)),
        result: climb.result,
        grade: climb.grade,
      })),
    };

    if (line.status === 'sent') {
      sent.push(line);
    } else {
      const linkedSetId = routeId ? (routeToSetId.get(routeId) ?? routeId) : undefined;
      if (!linkedSetId || !tornSetIds.has(linkedSetId)) {
        active.push(line);
      }
    }
  }

  active.sort((a, b) => b.lastDate.localeCompare(a.lastDate) || b.grade - a.grade);
  sent.sort((a, b) => (b.sentDate ?? b.lastDate).localeCompare(a.sentDate ?? a.lastDate) || b.grade - a.grade);
  return { active, sent };
}

/** 过滤当前岩馆正在磨的项目线（岩馆为空时返回全部在磨；使用岩馆名归一精确匹配） */
export function activeProjectsForGym(active: ProjectLine[], gym?: string): ProjectLine[] {
  const key = gym ? normalizeGymName(gym) : '';
  if (!key) return active;
  return active.filter((p) => p.gymKey === key || !p.gymKey);
}

/** 某一场次里刚送掉的项目线（用于收工小结高光庆祝） */
export function projectsSentInSession(sessions: Session[], sessionId: string): ProjectLine[] {
  const { sent } = deriveProjects(sessions);
  return sent.filter((p) => p.sentSessionId === sessionId);
}
