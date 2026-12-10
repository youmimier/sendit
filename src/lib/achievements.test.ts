import { describe, it, expect } from 'vitest';
import type { Climb, ClimbResult, Session } from '@/types';
import { addDays, toDateStr, weekStart } from '@/lib/date';
import { evaluate, BADGES } from './achievements';

let seq = 0;
function climb(result: ClimbResult, grade: number, attempts: number): Climb {
  seq += 1;
  return { id: `c${seq}`, sessionId: 's', grade, attempts, result, createdAt: seq };
}

function session(date: string, climbs: Climb[], hour = 19): Session {
  const [y, m, d] = date.split('-').map(Number);
  const startedAt = new Date(y, m - 1, d, hour, 0).getTime();
  return { id: `s-${date}-${seq++}`, date, startedAt, endedAt: startedAt + 3_600_000, climbs };
}

const today = toDateStr();
const weekAgo = (n: number) => addDays(weekStart(today), -7 * n);
const byId = (list: ReturnType<typeof evaluate>, id: string) => {
  const found = list.find((b) => b.def.id === id);
  if (!found) throw new Error(`missing badge ${id}`);
  return found;
};

describe('徽章定义', () => {
  it('共 14 枚,id 唯一,进度函数无副作用', () => {
    expect(BADGES).toHaveLength(14);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(14);
    expect(BADGES.every((b) => b.target > 0 && b.name && b.en && b.desc && b.icon)).toBe(true);
  });

  it('空数据:全部锁定,进度为 0', () => {
    const list = evaluate([]);
    expect(list).toHaveLength(14);
    expect(list.every((b) => !b.unlocked && b.progress === 0)).toBe(true);
    expect(list.every((b) => b.unlockedOn === undefined)).toBe(true);
  });
});

describe('解锁判定', () => {
  it('第一条完攀解锁 FIRST SEND 并给出日期', () => {
    const list = evaluate([session('2025-01-05', [climb('send', 2, 3)])]);
    expect(byId(list, 'first-send')).toMatchObject({ unlocked: true, progress: 1, unlockedOn: '2025-01-05' });
    expect(byId(list, 'flash-first').unlocked).toBe(false);
  });

  it('难度突破只看完攀,project 不算', () => {
    const project = evaluate([session('2025-01-05', [climb('project', 7, 5)])]);
    expect(byId(project, 'v7-break').unlocked).toBe(false);
    const sent = evaluate([session('2025-01-05', [climb('flash', 7, 1)])]);
    expect(byId(sent, 'v7-break').unlocked).toBe(true);
    expect(byId(sent, 'v5-break').unlocked).toBe(true);
    expect(byId(sent, 'v3-break').unlocked).toBe(true);
  });

  it('累计 10 条完攀解锁 TEN DEEP,日期为凑满的那次', () => {
    const s1 = session('2025-01-05', Array.from({ length: 6 }, () => climb('send', 2, 2)));
    const s2 = session('2025-01-12', Array.from({ length: 4 }, () => climb('flash', 3, 1)));
    const list = evaluate([s2, s1]); // 乱序传入也要按时间算
    expect(byId(list, 'ten-deep')).toMatchObject({ progress: 10, unlocked: true, unlockedOn: '2025-01-12' });
    expect(byId(list, 'century').unlocked).toBe(false);
    expect(byId(list, 'century').progress).toBe(10);
  });

  it('单场相关:三连 Flash / 一日十条', () => {
    const list = evaluate([
      session('2025-02-01', [
        climb('flash', 2, 1), climb('flash', 3, 1), climb('flash', 4, 1),
        ...Array.from({ length: 7 }, () => climb('send', 5, 2)),
      ]),
    ]);
    expect(byId(list, 'hat-trick').unlocked).toBe(true);
    expect(byId(list, 'send-fest').unlocked).toBe(true);
    expect(byId(list, 'send-fest').progress).toBe(10);
  });

  it('钉子户:≥10 次尝试后完攀,project 的尝试不算', () => {
    const no = evaluate([session('2025-02-01', [climb('project', 6, 12)])]);
    expect(byId(no, 'never-quit').unlocked).toBe(false);
    expect(byId(no, 'never-quit').progress).toBe(0);
    const yes = evaluate([session('2025-02-01', [climb('send', 6, 12)])]);
    expect(byId(yes, 'never-quit')).toMatchObject({ unlocked: true, progress: 12, unlockedOn: '2025-02-01' });
  });

  it('脏数据(NaN 尝试次数)不会把钉子户进度清零', () => {
    const list = evaluate([session('2025-05-01', [climb('send', 5, NaN), climb('send', 6, 12)])]);
    expect(byId(list, 'never-quit')).toMatchObject({ unlocked: true, progress: 12 });
  });

  it('STREAK-4 连续四周解锁,断档不算', () => {
    const four = evaluate([0, 1, 2, 3].map((n) => session(weekAgo(n), [climb('flash', 2, 1)])));
    expect(byId(four, 'streak-4')).toMatchObject({ unlocked: true, progress: 4 });
    expect(byId(four, 'streak-4').unlockedOn).toBe(weekAgo(0)); // 凑满 4 周的是最近这一周
    const broken = evaluate([0, 2, 3, 4].map((n) => session(weekAgo(n), [climb('flash', 2, 1)])));
    expect(byId(broken, 'streak-4').unlocked).toBe(false);
    expect(byId(broken, 'streak-4').progress).toBe(3);
  });

  it('夜猫子按开始时间判定', () => {
    expect(byId(evaluate([session('2025-02-01', [climb('flash', 1, 1)], 20)]), 'night-owl').unlocked).toBe(false);
    expect(byId(evaluate([session('2025-02-01', [climb('flash', 1, 1)], 22)]), 'night-owl').unlocked).toBe(true);
  });

  it('一份"老手"数据能把除 LOCAL 外的徽章全部点亮', () => {
    const sessions: Session[] = [];
    // 连续 4 周、每周 3 场、每场 10 条完攀(含 3 个 Flash、1 条 V7、1 条磨 12 次的)
    for (let w = 0; w < 4; w++) {
      for (let d = 0; d < 3; d++) {
        const date = addDays(weekAgo(w), d);
        const climbs = [
          climb('flash', 3, 1), climb('flash', 4, 1), climb('flash', 5, 1),
          climb('send', 5, 3), climb('send', 6, 2), climb('send', 6, 4),
          climb('send', 7, 2), climb('send', 7, 12), climb('send', 4, 2),
          ...(w === 0 && d === 0 ? [climb('flash', 6, 1)] : []),
        ];
        sessions.push(session(date, climbs, w === 0 && d === 0 ? 21 : 19));
      }
    }
    const list = evaluate(sessions);
    const locked = list.filter((b) => !b.unlocked).map((b) => b.def.id);
    expect(locked).toEqual(['local']);
    expect(byId(list, 'night-owl').unlocked).toBe(true);
    expect(byId(list, 'century').progress).toBeGreaterThanOrEqual(100);
  });

  it('岩馆房东 LOCAL 的第 50 场解锁,日期为攒满的那一场', () => {
    const sessions = Array.from({ length: 50 }, (_, i) => session(addDays('2025-01-01', i), []));
    const local = byId(evaluate(sessions), 'local');
    expect(local).toMatchObject({ unlocked: true, progress: 50, unlockedOn: '2025-02-19' });
    // 49 场时还差一场
    expect(byId(evaluate(sessions.slice(0, 49)), 'local')).toMatchObject({ unlocked: false, progress: 49 });
  });

  it('常客按场次计数,空场次也算一次攀岩', () => {
    const list = evaluate(Array.from({ length: 10 }, (_, i) => session(addDays(today, -i), [])));
    expect(byId(list, 'regular')).toMatchObject({ unlocked: true, progress: 10 });
    expect(byId(list, 'local').unlocked).toBe(false);
  });
});
