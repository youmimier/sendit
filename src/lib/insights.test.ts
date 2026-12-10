import { describe, it, expect } from 'vitest';
import type { Climb, ClimbResult, Session } from '@/types';
import { addDays, toDateStr } from '@/lib/date';
import {
  ruleGradePlateau, ruleMainGrade, ruleGrind, ruleFlashTrend, ruleAttendance, ruleBreak,
  ruleMonthCompare, collectInsights, buildReport, INSIGHT_CONFIG,
  gymFeelStats, UNNAMED_GYM,
} from './insights';

let seq = 0;

function climb(result: ClimbResult, grade: number, attempts: number, extra: Partial<Climb> = {}): Climb {
  seq += 1;
  return { id: `c${seq}`, sessionId: 's', grade, attempts, result, createdAt: seq, ...extra };
}

function session(date: string, climbs: Climb[], id = `s${seq++}`): Session {
  const [y, m, d] = date.split('-').map(Number);
  const startedAt = new Date(y, m - 1, d, 19, 0).getTime();
  return {
    id,
    date,
    startedAt,
    endedAt: startedAt + 60 * 60 * 1000,
    climbs: climbs.map((c) => ({ ...c, sessionId: id })),
  };
}

/** 固定参考日期,让所有规则测试可重复(规则函数都接受 today 参数) */
const TODAY = '2025-06-15';
const at = (offsetDays: number) => addDays(TODAY, offsetDays);

// ===================== 难度停滞 =====================

describe('难度停滞', () => {
  /** 20 周前开始爬,8 周前拿下 V6,最近 6 周只爬 V4/V5 */
  function base() {
    const sessions: Session[] = [session(at(-140), [climb('send', 5, 2)])];
    sessions.push(session(at(-56), [climb('send', 6, 3)]));
    // 近 6 周(42 天)内 8 天,难度都低于 V6
    for (let i = 1; i <= 8; i += 1) {
      sessions.push(session(at(-5 * i), [climb('send', 4 + (i % 2), 2)]));
    }
    return sessions;
  }

  it('空数据 → null', () => {
    expect(ruleGradePlateau([], TODAY)).toBeNull();
  });

  it('历史不足 10 周 → null(谈不上「停滞」)', () => {
    const sessions = [
      session(at(-20), [climb('send', 5, 2)]),
      ...Array.from({ length: 8 }, (_, i) => session(at(-7 * (i + 1)), [climb('send', 5, 2)])),
    ];
    expect(ruleGradePlateau(sessions, TODAY)).toBeNull();
  });

  it('最近刚突破到更高难度 → null(没停)', () => {
    const sessions = base().concat([session(at(-7), [climb('send', 7, 4)])]);
    expect(ruleGradePlateau(sessions, TODAY)).toBeNull();
  });

  it('历史够、最高难度没涨,但最近 6 周几乎没去 → null(那是没去,不是停了)', () => {
    const sessions = [
      session(at(-140), [climb('send', 5, 2)]),
      session(at(-70), [climb('send', 6, 3)]),
      session(at(-3), [climb('send', 5, 2)]),
      session(at(-2), [climb('send', 5, 2)]),
    ];
    expect(ruleGradePlateau(sessions, TODAY)).toBeNull();
  });

  it('门槛满足 → 命中,evidence 里有具体难度与天数', () => {
    const insight = ruleGradePlateau(base(), TODAY);
    expect(insight).not.toBeNull();
    expect(insight!.kind).toBe('watch');
    expect(insight!.evidence.some((e) => e.value.includes('V6'))).toBe(true);
    expect(insight!.evidence.some((e) => e.value.includes('天'))).toBe(true);
    expect(insight!.minData).toBeTruthy();
  });

  it('正文不出现看视频才能下的结论', () => {
    const text = JSON.stringify(ruleGradePlateau(base(), TODAY));
    for (const word of ['脚法', '重心', '发力', '动作', '视频']) expect(text).not.toContain(word);
  });
});

// ===================== 主战场 =====================

describe('主战场', () => {
  it('只有 1 个难度 → null', () => {
    const sessions = [session(at(-1), Array.from({ length: 6 }, () => climb('flash', 5, 1)))];
    expect(ruleMainGrade(sessions)).toBeNull();
  });

  it('最高级别完攀不足 5 条 → null', () => {
    const sessions = [session(at(-1), [
      climb('flash', 5, 1), climb('flash', 5, 1), climb('flash', 5, 1),
      climb('flash', 4, 1), climb('flash', 6, 1),
    ])];
    expect(ruleMainGrade(sessions)).toBeNull();
  });

  it('主战场 + 下一级还没拿下 → info,并给出尝试次数', () => {
    const sessions = [session(at(-1), [
      ...Array.from({ length: 6 }, () => climb('flash', 5, 1)),
      climb('flash', 4, 1),
      climb('flash', 3, 1),
      climb('project', 6, 8),
      climb('project', 6, 5),
    ])];
    const insight = ruleMainGrade(sessions);
    expect(insight).not.toBeNull();
    expect(insight!.kind).toBe('info');
    expect(insight!.body).toContain('V5');
    expect(insight!.evidence.some((e) => e.label.includes('V6'))).toBe(true);
  });

  it('下一级完全没记录也照样给结论', () => {
    const sessions = [session(at(-1), [
      ...Array.from({ length: 6 }, () => climb('flash', 5, 1)),
      climb('flash', 4, 1),
      climb('flash', 3, 1),
    ])];
    const insight = ruleMainGrade(sessions);
    expect(insight!.body).toContain('V6');
    expect(insight!.body).toContain('还没碰过');
  });
});

// ===================== 磨线偏多 =====================

describe('磨线偏多', () => {
  it('每级记录太少 → null', () => {
    const sessions = [session(at(-1), [
      climb('send', 5, 2), climb('send', 6, 12), climb('send', 6, 12),
    ])];
    expect(ruleGrind(sessions)).toBeNull();
  });

  it('某级平均尝试是相邻级的 1.5 倍以上 → watch', () => {
    const sessions = [session(at(-1), [
      ...Array.from({ length: 4 }, () => climb('send', 5, 2)),
      ...Array.from({ length: 4 }, () => climb('send', 6, 7)),
    ])];
    const insight = ruleGrind(sessions);
    expect(insight).not.toBeNull();
    expect(insight!.kind).toBe('watch');
    expect(insight!.body).toContain('V6');
    expect(insight!.evidence.some((e) => e.value.includes('7.0'))).toBe(true);
  });

  it('差距不到 2 次也不算 → null', () => {
    const sessions = [session(at(-1), [
      ...Array.from({ length: 4 }, () => climb('send', 5, 2)),
      ...Array.from({ length: 4 }, () => climb('send', 6, 3)),
    ])];
    expect(ruleGrind(sessions)).toBeNull();
  });

  it('极端 attempts(100 次)不会算出 NaN 或 Infinity', () => {
    const sessions = [session(at(-1), [
      ...Array.from({ length: 4 }, () => climb('send', 5, 1)),
      ...Array.from({ length: 4 }, () => climb('send', 6, 100)),
    ])];
    const insight = ruleGrind(sessions);
    expect(insight).not.toBeNull();
    expect(insight!.body).not.toContain('NaN');
    expect(insight!.body).not.toContain('Infinity');
  });
});

// ===================== Flash 率变化 =====================

describe('Flash 率变化', () => {
  const window = (offset: number) =>
    Array.from({ length: 3 }, (_, d) => session(at(offset - d * 2), []));

  function withRates(recentFlashes: number, prevFlashes: number) {
    const sessions: Session[] = [];
    for (let d = 0; d < 3; d += 1) {
      const climbs = Array.from({ length: 4 }, (_, i) =>
        climb(i < recentFlashes ? 'flash' : 'send', 4, i < recentFlashes ? 1 : 3));
      sessions.push(session(at(-d * 2), climbs));
    }
    for (let d = 0; d < 3; d += 1) {
      const climbs = Array.from({ length: 4 }, (_, i) =>
        climb(i < prevFlashes ? 'flash' : 'send', 4, i < prevFlashes ? 1 : 3));
      sessions.push(session(at(-30 - d * 2), climbs));
    }
    return sessions;
  }

  it('窗口内条数不够 → null', () => {
    const sessions = [window(0)[0], session(at(-30), [climb('flash', 4, 1)])];
    expect(ruleFlashTrend(sessions, TODAY)).toBeNull();
  });

  it('Flash 率明显上升 → good', () => {
    const insight = ruleFlashTrend(withRates(4, 0), TODAY);
    expect(insight).not.toBeNull();
    expect(insight!.kind).toBe('good');
    expect(insight!.evidence.some((e) => e.label.includes('变化'))).toBe(true);
  });

  it('Flash 率明显下降 → watch', () => {
    const insight = ruleFlashTrend(withRates(0, 4), TODAY);
    expect(insight!.kind).toBe('watch');
  });

  it('变化不到 5 个百分点 → null', () => {
    expect(ruleFlashTrend(withRates(2, 2), TODAY)).toBeNull();
  });
});

// ===================== 出勤规律 =====================

describe('出勤规律', () => {
  it('不足 6 天 → null', () => {
    const sessions = Array.from({ length: 5 }, (_, i) => session(at(-7 * i), [climb('flash', 4, 1)]));
    expect(ruleAttendance(sessions)).toBeNull();
  });

  it('集中在同一个星期几 → 给出固定日子', () => {
    // 2025-06-04 是周三,每 7 天一次仍是周三
    const sessions = Array.from({ length: 6 }, (_, i) => session(at(-7 * i), [climb('flash', 4, 1)]));
    const insight = ruleAttendance(sessions);
    expect(insight!.title).toBe('你的固定日子');
    expect(insight!.body).toContain('周');
  });

  it('日子分散 → 说「挺随机」,也算一条信息', () => {
    const days = [-1, -2, -3, -4, -5, -6].map((o) => at(o));
    const sessions = days.map((d) => session(d, [climb('flash', 4, 1)]));
    const insight = ruleAttendance(sessions);
    expect(insight!.title).toBe('出勤挺随机');
  });
});

describe('断档', () => {
  it('不足 6 天 → null', () => {
    const sessions = Array.from({ length: 5 }, (_, i) => session(at(-7 * i - 20), [climb('flash', 4, 1)]));
    expect(ruleBreak(sessions, TODAY)).toBeNull();
  });

  it('距上次明显超过自己的节奏 → watch', () => {
    const sessions = Array.from({ length: 8 }, (_, i) => session(at(-7 * i - 20), [climb('flash', 4, 1)]));
    const insight = ruleBreak(sessions, TODAY);
    expect(insight).not.toBeNull();
    expect(insight!.kind).toBe('watch');
    expect(insight!.evidence.some((e) => e.value.includes('20 天'))).toBe(true);
  });

  it('节奏正常 → null', () => {
    const sessions = Array.from({ length: 8 }, (_, i) => session(at(-7 * i - 1), [climb('flash', 4, 1)]));
    expect(ruleBreak(sessions, TODAY)).toBeNull();
  });
});

// ===================== 本月 vs 上月 =====================

describe('本月 vs 上月', () => {
  it('上月天数不足 → null', () => {
    const sessions = [
      session('2025-06-01', [climb('flash', 4, 1)]),
      session('2025-06-03', [climb('flash', 4, 1)]),
      session('2025-06-05', [climb('flash', 4, 1)]),
      session('2025-05-02', [climb('flash', 4, 1)]),
    ];
    expect(ruleMonthCompare(sessions, TODAY)).toBeNull();
  });

  it('两个月都有数据 → 给出对比', () => {
    const sessions = [
      session('2025-06-01', [climb('flash', 4, 1), climb('send', 4, 2)]),
      session('2025-06-03', [climb('flash', 5, 1)]),
      session('2025-06-05', [climb('send', 5, 3)]),
      session('2025-05-02', [climb('project', 5, 4)]),
      session('2025-05-04', [climb('project', 5, 4)]),
      session('2025-05-06', [climb('project', 5, 4)]),
    ];
    const insight = ruleMonthCompare(sessions, TODAY);
    expect(insight).not.toBeNull();
    expect(insight!.kind).toBe('good'); // 完攀率明显上升
    expect(insight!.evidence).toHaveLength(3);
  });

  it('同一批数据,月初不下判断、月末下判断,文案必须不同', () => {
    const sessions = [
      session('2025-06-01', [climb('send', 4, 2)]),
      session('2025-06-03', [climb('send', 4, 2)]),
      session('2025-06-05', [climb('send', 5, 3)]),
      session('2025-05-02', [climb('project', 4, 3)]),
      session('2025-05-04', [climb('project', 4, 3)]),
      session('2025-05-06', [climb('project', 5, 3)]),
      session('2025-05-08', [climb('project', 5, 3)]),
      session('2025-05-10', [climb('project', 5, 3)]),
    ];
    const early = ruleMonthCompare(sessions, '2025-06-05')!;
    const late = ruleMonthCompare(sessions, '2025-06-28')!;

    // 月初:只摆事实,固定 info,不下结论
    expect(early.kind).toBe('info');
    expect(early.body).toContain('先别急着比');
    expect(early.body).toContain('才过了 5 天');
    for (const verdict of ['差不多', '手感在回来', '吃力']) expect(early.body).not.toContain(verdict);

    // 月末:完攀率 0% → 100%,该下判断了
    expect(late.kind).toBe('good');
    expect(late.body).not.toContain('先别急着比');
    expect(late.body).not.toBe(early.body);
  });

  it('次数差 ≥2 倍时,不许说「差不多」', () => {
    const sessions = [
      ...['01', '03', '05', '07', '09', '11'].map((d) => session(`2025-06-${d}`, [climb('flash', 4, 1)])),
      ...['02', '04', '06'].map((d) => session(`2025-05-${d}`, [climb('flash', 4, 1)])),
    ];
    const insight = ruleMonthCompare(sessions, '2025-06-20')!; // 本月已过 20 天,允许判断
    expect(insight).not.toBeNull();
    expect(insight.body).not.toContain('差不多');
    expect(insight.body).toContain('倍');
  });

  it('次数差 ≥2 倍时,最高完攀掉了也不下「掉了」的判断(爬得少本来就碰不到更高的线)', () => {
    const sessions = [
      ...['02', '04', '06'].map((d) => session(`2025-06-${d}`, [climb('flash', 3, 1)])),
      ...['01', '03', '05', '07', '09', '11'].map((d, i) =>
        session(`2025-05-${d}`, [climb('flash', i === 0 ? 6 : 3, 1)])),
    ];
    const insight = ruleMonthCompare(sessions, '2025-06-20')!;
    expect(insight).not.toBeNull();
    expect(insight.body).not.toContain('掉到');
  });

  it('次数接近时,最高完攀掉了照常提示', () => {
    const sessions = [
      ...['02', '04', '06'].map((d) => session(`2025-06-${d}`, [climb('flash', 3, 1)])),
      ...['01', '03', '05'].map((d, i) => session(`2025-05-${d}`, [climb('flash', i === 0 ? 6 : 3, 1)])),
    ];
    const insight = ruleMonthCompare(sessions, '2025-06-20')!;
    expect(insight.body).toContain('掉到');
  });

  it('次数接近、完攀率也接近 → 才可以说「差不多」', () => {
    const sessions = [
      ...['01', '03', '05'].map((d) => session(`2025-06-${d}`, [climb('flash', 4, 1)])),
      ...['02', '04', '06'].map((d) => session(`2025-05-${d}`, [climb('flash', 4, 1)])),
    ];
    const insight = ruleMonthCompare(sessions, '2025-06-20')!;
    expect(insight.body).toContain('差不多');
    expect(insight.kind).toBe('info');
  });

  it('跨年:1 月对比去年 12 月', () => {
    const sessions = [
      session('2025-01-05', [climb('flash', 4, 1)]),
      session('2025-01-07', [climb('flash', 4, 1)]),
      session('2025-01-09', [climb('flash', 4, 1)]),
      session('2024-12-05', [climb('flash', 4, 1)]),
      session('2024-12-07', [climb('flash', 4, 1)]),
      session('2024-12-09', [climb('flash', 4, 1)]),
    ];
    const insight = ruleMonthCompare(sessions, '2025-01-20');
    expect(insight).not.toBeNull();
    expect(insight!.evidence[0].value).toContain('3 天');
    expect(insight!.evidence[1].value).toContain('3 天');
  });
});

// ===================== 汇总与极端情况 =====================

describe('汇总', () => {
  it('空数据:tooThin、无 insight、评分 null', () => {
    const report = buildReport([]);
    expect(report.tooThin).toBe(true);
    expect(report.rating).toBeNull();
    expect(report.confidence).toBe('none');
    expect(report.insights).toEqual([]);
    expect(report.series.every((p) => p.rating === null)).toBe(true);
  });

  it('只有 1 次:tooThin,不硬编建议', () => {
    const report = buildReport([session(at(-1), [climb('flash', 4, 1)])]);
    expect(report.tooThin).toBe(true);
    expect(report.insights).toEqual([]);
  });

  it('全部记录都是 project:不崩,且不给「主战场/磨线」这类结论', () => {
    const sessions = Array.from({ length: 8 }, (_, i) =>
      session(at(-7 * i), [climb('project', 5, 3), climb('project', 6, 4)]));
    const report = buildReport(sessions);
    expect(report.insights.some((x) => x.id === 'main-grade')).toBe(false);
    expect(report.insights.some((x) => x.id === 'grind-grade')).toBe(false);
  });

  it('脏数据(NaN 难度、缺 climbs)不会让整页挂掉', () => {
    const dirty = [
      { id: 'a', date: '2025-06-01', startedAt: 0, climbs: [{ id: 'x', sessionId: 'a', grade: Number.NaN, attempts: 1, result: 'flash', createdAt: 0 }] },
      { id: 'b', date: '2025-06-02', startedAt: 0 },
    ] as unknown as Session[];
    expect(() => buildReport(dirty)).not.toThrow();
  });

  it('规则按优先级排序,watch 类排在最前', () => {
    const sessions: Session[] = [session(at(-140), [climb('send', 5, 2)])];
    sessions.push(session(at(-56), [climb('send', 6, 3)]));
    for (let i = 1; i <= 8; i += 1) sessions.push(session(at(-7 * i), [climb('send', 4, 2)]));
    const insights = collectInsights(sessions);
    expect(insights.length).toBeGreaterThan(0);
    for (let i = 1; i < insights.length; i += 1) {
      expect(insights[i - 1].priority).toBeGreaterThanOrEqual(insights[i].priority);
    }
  });

  it('每条 insight 都有 title / body / evidence / minData,且 evidence 不为空', () => {
    const sessions: Session[] = [session(at(-140), [climb('send', 5, 2)])];
    sessions.push(session(at(-56), [climb('send', 6, 3)]));
    for (let i = 1; i <= 8; i += 1) sessions.push(session(at(-7 * i), [climb('send', 4, 2)]));
    for (const insight of collectInsights(sessions)) {
      expect(insight.title.length).toBeGreaterThan(0);
      expect(insight.body.length).toBeGreaterThan(0);
      expect(insight.evidence.length).toBeGreaterThan(0);
      expect(insight.minData.length).toBeGreaterThan(0);
      for (const e of insight.evidence) {
        expect(e.label.length).toBeGreaterThan(0);
        expect(e.value.length).toBeGreaterThan(0);
      }
    }
  });

  it('全量文本里没有任何「需要看视频才能下」的说法', () => {
    const sessions: Session[] = [session(at(-140), [climb('send', 5, 2)])];
    sessions.push(session(at(-56), [climb('send', 6, 3)]));
    for (let i = 1; i <= 8; i += 1) sessions.push(session(at(-7 * i), [climb('send', 4, 2)]));
    const text = JSON.stringify(collectInsights(sessions));
    for (const word of ['脚法', '重心', '发力', '发力点', '技术动作', '录像', '视频']) {
      expect(text).not.toContain(word);
    }
  });

  it('门槛常量都写进 INSIGHT_CONFIG,不是散落的魔法数字', () => {
    expect(INSIGHT_CONFIG.plateauWeeks).toBeGreaterThan(0);
    expect(INSIGHT_CONFIG.flashMinDeltaPp).toBeLessThan(1);
    expect(Object.isFrozen(INSIGHT_CONFIG)).toBe(true);
  });

  it('真实今天为基准也正常(默认参数路径)', () => {
    const today = toDateStr();
    const sessions = [session(addDays(today, -1), [climb('flash', 4, 1)])];
    expect(() => buildReport(sessions)).not.toThrow();
    expect(buildReport(sessions).tooThin).toBe(true);
  });
});

// ===================== T5:岩馆体感汇总 =====================

describe('岩馆体感汇总', () => {
  /** 契约未落地,feel 是额外字段,用断言绕开类型 */
  const withFeel = (c: Climb, feel: unknown): Climb => ({ ...c, feel } as Climb);
  const gymSession = (gym: string | undefined, feels: unknown[], date = '2025-06-01'): Session => {
    const s = session(date, feels.map((f) => withFeel(climb('send', 5, 2), f)));
    return { ...s, gym };
  };

  it('空数据 → 空数组', () => {
    expect(gymFeelStats([])).toEqual([]);
  });

  it('完全没有体感:全部进 unlabeled,不下结论', () => {
    const stats = gymFeelStats([gymSession('岩时', [undefined, undefined, undefined])]);
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({ gym: '岩时', labeled: 0, unlabeled: 3, conclusive: false });
    expect(stats[0].need).toBe(INSIGHT_CONFIG.feelMinSample);
  });

  it('9 条 → 不下结论、还差 1 条;10 条 → 下结论', () => {
    const nine = Array.from({ length: 9 }, () => 'soft');
    const ten = Array.from({ length: 10 }, () => 'soft');
    expect(gymFeelStats([gymSession('A', nine)])[0]).toMatchObject({ labeled: 9, conclusive: false, need: 1 });
    expect(gymFeelStats([gymSession('A', ten)])[0]).toMatchObject({ labeled: 10, conclusive: true, need: 0 });
  });

  it('同馆多次攀岩合并计数,三档分开', () => {
    const a = gymSession('蜂巢', ['soft', 'soft', 'fair'], '2025-06-01');
    const b = gymSession('蜂巢', ['hard', 'fair', 'soft'], '2025-06-05');
    const [stat] = gymFeelStats([a, b]);
    expect(stat).toMatchObject({ gym: '蜂巢', soft: 3, fair: 2, hard: 1, labeled: 6, unlabeled: 0 });
  });

  it('没填岩馆的归到「未命名岩馆」,空白字符串也算没填', () => {
    const stats = gymFeelStats([gymSession(undefined, ['fair']), { ...gymSession('   ', ['hard']), id: 'other' }]);
    expect(stats).toHaveLength(1);
    expect(stats[0].gym).toBe(UNNAMED_GYM);
    expect(stats[0]).toMatchObject({ fair: 1, hard: 1 });
  });

  it('非法体感值一律当「没标」:大小写、拼错、数字、null、对象', () => {
    const bad = ['Soft', 'medium', 'FAIR', 1, null, {}, '', ' soft'];
    const [stat] = gymFeelStats([gymSession('X', bad)]);
    expect(stat).toMatchObject({ soft: 0, fair: 0, hard: 0, labeled: 0, unlabeled: bad.length });
  });

  it('分母只算标了的条数:10 标 + 50 没标,照样下结论', () => {
    const feels = [...Array.from({ length: 10 }, () => 'hard'), ...Array.from({ length: 50 }, () => undefined)];
    const [stat] = gymFeelStats([gymSession('Y', feels)]);
    expect(stat).toMatchObject({ labeled: 10, unlabeled: 50, conclusive: true, hard: 10 });
  });

  it('够下结论的岩馆排前面,其次按标注条数', () => {
    const stats = gymFeelStats([
      gymSession('少', ['soft']),
      gymSession('多', Array.from({ length: 12 }, () => 'fair'), '2025-06-02'),
      gymSession('中', Array.from({ length: 5 }, () => 'hard'), '2025-06-03'),
    ]);
    expect(stats.map((x) => x.gym)).toEqual(['多', '中', '少']);
    expect(stats[0].conclusive).toBe(true);
  });

  it('脏数据(缺 climbs、climbs 非数组)不抛错', () => {
    const dirty = [{ id: 'a', date: '2025-06-01', startedAt: 0, gym: 'Z' }] as unknown as Session[];
    expect(() => gymFeelStats(dirty)).not.toThrow();
  });
});
