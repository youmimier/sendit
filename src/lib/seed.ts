import type { Climb, ClimbResult, Grade, Session } from '@/types';
import { addDays, toDateStr } from './date';

// 演示数据:确定性伪随机,近 ~16 周、约 28 次攀岩,难度逐步成长,
// 保证有 flash / send / project、有"钉子户"线路、有 ≥10 条的大场次、有连续周。

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GYMS = ['岩时攀岩馆', '蜂巢抱石', 'BLOC 41', '野猫岩舍'];
const COLORS = ['green', 'orange', 'blue', 'black', 'white', 'pink', 'yellow', 'purple', 'red'] as const;

export function generateDemoSessions(today: Date = new Date()): Session[] {
  const rand = rng(20250311);
  const sessions: Session[] = [];
  const todayStr = toDateStr(today);
  const totalWeeks = 16;

  for (let w = totalWeeks - 1; w >= 0; w--) {
    // 每周 1-3 次,偶尔缺席一周(第 9 周)
    if (w === 8) continue;
    const times = 1 + Math.floor(rand() * 3);
    const usedDays = new Set<number>();
    for (let t = 0; t < times; t++) {
      let dayOffset = Math.floor(rand() * 7);
      while (usedDays.has(dayOffset)) dayOffset = (dayOffset + 1) % 7;
      usedDays.add(dayOffset);
      const date = addDays(todayStr, -(w * 7 + dayOffset));
      if (date > todayStr) continue;
      sessions.push(makeSession(date, w, t, rand));
    }
  }
  // 保证"本月"一定有数据:首页/战报/月度统计的演示首屏不能是空状态
  const ym = todayStr.slice(0, 7);
  if (!sessions.some((s) => s.date.startsWith(ym))) {
    sessions.push(makeSession(todayStr, 0, 9, rand));
    const first = `${ym}-01`;
    if (first < todayStr) sessions.push(makeSession(first, 0, 8, rand));
  }
  // 一次爆发场次(≥10 条完攀)
  const big = sessions.find((s) => s.date >= addDays(todayStr, -30)) ?? sessions[sessions.length - 1];
  if (big) topUpBig(big, rand);

  return sessions.sort((a, b) => b.startedAt - a.startedAt);
}

function makeSession(date: string, weeksAgo: number, idx: number, rand: () => number): Session {
  const id = `demo-${date}-${idx}`;
  const [y, m, d] = date.split('-').map(Number);
  const startedAt = new Date(y, m - 1, d, 18 + Math.floor(rand() * 3), Math.floor(rand() * 60)).getTime();
  const count = 6 + Math.floor(rand() * 9); // 6-14
  // 成长:越近,基准难度越高(V1 → V5 左右)
  const progress = 1 - weeksAgo / 16;
  const base = 1 + progress * 3.5;
  const climbs: Climb[] = [];
  for (let i = 0; i < count; i++) {
    const g: Grade = Math.max(0, Math.min(12, Math.round(base + (rand() - 0.5) * 4 + (rand() < 0.08 ? 2 : 0))));
    const diff = g - base; // 越难越难完攀
    const pFlash = Math.max(0.04, 0.4 - diff * 0.14);
    const pSend = Math.max(0.2, 0.8 - diff * 0.12);
    const r = rand();
    let result: ClimbResult;
    let attempts: number;
    if (r < pFlash) { result = 'flash'; attempts = 1; }
    else if (r < pSend) { result = 'send'; attempts = 2 + Math.floor(rand() * 4); }
    else { result = 'project'; attempts = 2 + Math.floor(rand() * 6); }
    climbs.push({
      id: `${id}-c${i}`,
      sessionId: id,
      grade: g,
      attempts,
      result,
      holdColor: COLORS[Math.floor(rand() * COLORS.length)],
      createdAt: startedAt + (i + 1) * 4 * 60 * 1000,
    });
  }
  // 钉子户:个别场次里加一条 ≥10 次才完攀的线
  if (idx === 0 && weeksAgo % 5 === 2) {
    climbs.push({
      id: `${id}-nail`, sessionId: id, grade: Math.round(base) + 1, attempts: 10 + Math.floor(rand() * 5),
      result: 'send', name: '那条黄色的', holdColor: 'yellow', createdAt: startedAt + (count + 1) * 4 * 60 * 1000,
    });
  }
  return {
    id, date, startedAt,
    endedAt: startedAt + (60 + Math.floor(rand() * 90)) * 60 * 1000,
    gym: GYMS[Math.floor(rand() * GYMS.length)],
    climbs,
  };
}

function topUpBig(s: Session, rand: () => number) {
  const sends = s.climbs.filter((c) => c.result !== 'project').length;
  let need = Math.max(0, 11 - sends);
  const last = s.climbs[s.climbs.length - 1]?.createdAt ?? s.startedAt;
  let n = 0;
  while (need > 0) {
    const g = 2 + Math.floor(rand() * 3);
    s.climbs.push({
      id: `${s.id}-x${n}`, sessionId: s.id, grade: g,
      attempts: n % 3 === 0 ? 1 : 2, result: n % 3 === 0 ? 'flash' : 'send',
      createdAt: last + (n + 1) * 3 * 60 * 1000,
    });
    n++; need--;
  }
  s.climbs.sort((a, b) => a.createdAt - b.createdAt);
}
