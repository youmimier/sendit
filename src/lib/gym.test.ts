import { describe, it, expect } from 'vitest';
import type { Climb, Session } from '@/types';
import { normalizeGymName, groupGymNames } from './gym';
import { gymFeelStats, UNNAMED_GYM } from './insights';

let seq = 0;

/** feel 是契约外的额外字段,用断言绕开类型 */
function climb(feel?: unknown): Climb {
  seq += 1;
  const c = { id: `c${seq}`, sessionId: 's', grade: 5, attempts: 2, result: 'send', createdAt: seq };
  return (feel === undefined ? c : { ...c, feel }) as Climb;
}

function session(gym: string | undefined, feels: unknown[], date = '2025-06-01'): Session {
  seq += 1;
  const id = `s${seq}`;
  return {
    id,
    date,
    startedAt: seq,
    endedAt: seq + 1,
    gym,
    climbs: feels.map((f) => ({ ...climb(f), sessionId: id })),
  };
}

describe('normalizeGymName:同一家馆的不同写法', () => {
  it('去掉「攀岩馆」后缀:「岩时攀岩馆」和「岩时」归一成同一个键', () => {
    expect(normalizeGymName('岩时攀岩馆')).toBe('岩时');
    expect(normalizeGymName('岩时')).toBe('岩时');
  });

  it('「岩馆」「攀岩」后缀同样去掉', () => {
    expect(normalizeGymName('岩时岩馆')).toBe('岩时');
    expect(normalizeGymName('岩时攀岩')).toBe('岩时');
  });

  it('空白:首尾 trim、连续空白压成一个', () => {
    expect(normalizeGymName('  岩时  ')).toBe('岩时');
    expect(normalizeGymName('岩时   攀岩馆')).toBe('岩时');
  });

  it('全角转半角 + 拉丁字母小写:「ＲＯＣＫ　ＧＹＭ」与「rock gym」归一', () => {
    expect(normalizeGymName('ＲＯＣＫ　ＧＹＭ')).toBe('rock gym');
    expect(normalizeGymName('rock gym')).toBe('rock gym');
    expect(normalizeGymName('Rock Gym')).toBe('rock gym');
  });

  it('英文后缀:climbing gym / climbing / bouldering', () => {
    expect(normalizeGymName('Rock Climbing Gym')).toBe('rock');
    expect(normalizeGymName('Rock Climbing')).toBe('rock');
    expect(normalizeGymName('Rock Bouldering')).toBe('rock');
  });

  it('首尾分隔符(· - 空格)去掉', () => {
    expect(normalizeGymName('·岩时·')).toBe('岩时');
    expect(normalizeGymName('岩时-攀岩馆')).toBe('岩时');
  });

  it('空串 / 纯空白 → 空串', () => {
    expect(normalizeGymName('')).toBe('');
    expect(normalizeGymName('   ')).toBe('');
  });
});

describe('normalizeGymName:保守性(宁可漏合并,不可错合并)', () => {
  it('「攀岩馆」这种只有后缀的名字,不能变成空串', () => {
    // 去掉「攀岩馆」剩空串 → 不满足「剩余 ≥2」→ 保留原名
    expect(normalizeGymName('攀岩馆')).toBe('攀岩馆');
    expect(normalizeGymName('岩馆')).toBe('岩馆');
    expect(normalizeGymName('攀岩')).toBe('攀岩');
  });

  it('分店名必须保持不同:「岩时 A 店」≠「岩时 B 店」', () => {
    const a = normalizeGymName('岩时 A 店');
    const b = normalizeGymName('岩时 B 店');
    expect(a).toBe('岩时 a 店');
    expect(b).toBe('岩时 b 店');
    expect(a).not.toBe(b);
  });

  it('后缀不在结尾时不动:「岩时攀岩馆 A 店」保持原样', () => {
    expect(normalizeGymName('岩时攀岩馆 A 店')).toBe('岩时攀岩馆 a 店');
    expect(normalizeGymName('岩时攀岩馆 A 店')).not.toBe(normalizeGymName('岩时攀岩馆 B 店'));
  });

  it('不做模糊匹配:「岩时」和「岩石」不会被合并', () => {
    expect(normalizeGymName('岩时')).not.toBe(normalizeGymName('岩石'));
  });
});

describe('groupGymNames:分组与显示名', () => {
  it('显示名用出现次数最多的原始写法', () => {
    const groups = groupGymNames(['岩时', '岩时攀岩馆', '岩时', '岩时攀岩馆', '岩时']);
    expect(groups).toHaveLength(1);
    expect(groups[0].display).toBe('岩时');
  });

  it('并列时取字典序最小', () => {
    const groups = groupGymNames(['岩时攀岩馆', '岩时']);
    expect(groups).toHaveLength(1);
    expect(groups[0].display).toBe('岩时');
  });

  it('分店不会被合并成一组', () => {
    expect(groupGymNames(['岩时 A 店', '岩时 B 店'])).toHaveLength(2);
  });

  it('空串和空白被跳过', () => {
    expect(groupGymNames(['', '   ', '岩时'])).toHaveLength(1);
  });

  it('保持首次出现的顺序', () => {
    const groups = groupGymNames(['蜂巢', '岩时', '蜂巢攀岩馆']);
    expect(groups.map((g) => g.display)).toEqual(['蜂巢', '岩时']);
  });
});

describe('gymFeelStats:按归一后的名字聚合', () => {
  it('「岩时」3 次 + 「岩时攀岩馆」2 次 → 只有一行,显示名「岩时」,共 5 条', () => {
    const sessions = [
      session('岩时', ['soft']),
      session('岩时', ['fair']),
      session('岩时', ['hard']),
      session('岩时攀岩馆', ['soft']),
      session('岩时攀岩馆', ['fair']),
    ];
    const stats = gymFeelStats(sessions);
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({ gym: '岩时', soft: 2, fair: 2, hard: 1, labeled: 5 });
  });

  it('反向:「岩时 A 店」和「岩时 B 店」必须仍是两行', () => {
    const stats = gymFeelStats([
      session('岩时 A 店', ['soft']),
      session('岩时 B 店', ['hard']),
    ]);
    expect(stats).toHaveLength(2);
    expect(stats.map((s) => s.gym).sort()).toEqual(['岩时 A 店', '岩时 B 店']);
  });

  it('「攀岩馆」这种只有后缀的名字,聚合后不会变成空串', () => {
    const stats = gymFeelStats([session('攀岩馆', ['fair'])]);
    expect(stats).toHaveLength(1);
    expect(stats[0].gym).toBe('攀岩馆');
    expect(stats[0].gym).not.toBe('');
  });

  it('全角/大小写合并:「ＲＯＣＫ　ＧＹＭ」与「rock gym」是一行', () => {
    const stats = gymFeelStats([
      session('ＲＯＣＫ　ＧＹＭ', ['soft']),
      session('rock gym', ['hard']),
    ]);
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({ soft: 1, hard: 1, labeled: 2 });
  });

  it('没填岩馆的仍然单独一档,不会被归一吃掉', () => {
    const stats = gymFeelStats([session(undefined, ['fair']), session('岩时', ['soft'])]);
    expect(stats).toHaveLength(2);
    expect(stats.map((s) => s.gym)).toContain(UNNAMED_GYM);
  });

  it('归一后样本够了就能下结论(这正是这条改动的目的)', () => {
    // 单独看 6 + 4 都不够 10 条;合并后 10 条,能出结论
    const sessions = [
      ...Array.from({ length: 6 }, () => session('岩时', ['soft'])),
      ...Array.from({ length: 4 }, () => session('岩时攀岩馆', ['soft'])),
    ];
    const [stat] = gymFeelStats(sessions);
    expect(stat).toMatchObject({ gym: '岩时', labeled: 10, conclusive: true, need: 0 });
  });
});
