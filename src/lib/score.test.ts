import { describe, it, expect } from 'vitest';
import type { Climb, ClimbResult, Session } from '@/types';
import { addDays, toDateStr, weekStart } from '@/lib/date';
import {
  SCORE_CONFIG, scoreClimb, scoreClimbs, scoreSession, scoreDay, sendCoef, projectEffortMul,
  climbKey, dailyScores, ratingAt, ratingSample, ratingSeries, currentRating, isTooThin,
  ratingConfidence, normalizeGrade, normalizeAttempts,
} from './score';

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

const today = toDateStr();
const daysAgo = (n: number) => addDays(today, -n);

// ===================== 单条:难度单调性 =====================

describe('难度单调性', () => {
  it('同一结果下,难度越高分越高(V0…V12 逐级)', () => {
    for (const result of ['flash', 'send', 'project'] as const) {
      for (let g = 1; g <= SCORE_CONFIG.gradeMax; g += 1) {
        expect(scoreClimb(climb(result, g, 2))).toBeGreaterThan(scoreClimb(climb(result, g - 1, 2)));
      }
    }
  });

  it('级差随难度拉开,不是线性', () => {
    const gaps: number[] = [];
    for (let g = 1; g <= SCORE_CONFIG.gradeMax; g += 1) {
      gaps.push(scoreClimb(climb('flash', g, 1)) - scoreClimb(climb('flash', g - 1, 1)));
    }
    // 每一级的差距都不比上一级小(低段持平也允许)
    for (let i = 1; i < gaps.length; i += 1) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1]);
    // V0→V1 的差距必须明显小于 V11→V12
    expect(gaps[gaps.length - 1]).toBeGreaterThan(gaps[0] * 10);
  });

  it('V8 至少是 V0 的 8 倍', () => {
    expect(scoreClimb(climb('flash', 8, 1))).toBeGreaterThanOrEqual(scoreClimb(climb('flash', 0, 1)) * 8);
  });

  it('Flash 分数严格随难度递增', () => {
    for (let g = 1; g <= SCORE_CONFIG.gradeMax; g += 1) {
      expect(scoreClimb(climb('flash', g, 1))).toBeGreaterThan(scoreClimb(climb('flash', g - 1, 1)));
    }
  });
});

// ===================== 硬性质 P(主控定为硬约束) =====================

describe('硬性质 P:难一级的线磨到底,也不低于低一级的两把完攀', () => {
  it('g = 0..11:send(V(g+1), 999 次) ≥ send(V(g), 2 次)', () => {
    for (let g = 0; g < SCORE_CONFIG.gradeMax; g += 1) {
      const harder = scoreClimb(climb('send', g + 1, 999));
      const easier = scoreClimb(climb('send', g, 2));
      expect(harder, `V${g + 1} 磨到底(${harder})应 ≥ V${g} 两次(${easier})`).toBeGreaterThanOrEqual(easier);
    }
  });

  it('Flash 不低于同难度任意次数的完攀', () => {
    for (let g = 0; g <= SCORE_CONFIG.gradeMax; g += 1) {
      const flash = scoreClimb(climb('flash', g, 1));
      for (const attempts of [2, 3, 5, 8, 20, 100, 999]) {
        expect(flash).toBeGreaterThanOrEqual(scoreClimb(climb('send', g, attempts)));
      }
    }
  });

  it('floor 的下界由基础分表决定:coef(2) ÷ 最紧级比 ≈ 0.64,当前 0.65 刚好过线', () => {
    const base = SCORE_CONFIG.gradeBase;
    const coef2 = SCORE_CONFIG.sendCoefMax - SCORE_CONFIG.sendCoefDecay * Math.log2(2); // 0.83
    let tightest = 0; // base[g] / base[g+1] 的最大值即最紧的一级
    for (let g = 0; g < SCORE_CONFIG.gradeMax; g += 1) tightest = Math.max(tightest, base[g] / base[g + 1]);
    const required = coef2 * tightest; // ≈ 0.641

    expect(SCORE_CONFIG.sendCoefFloor).toBeGreaterThanOrEqual(required);
    // 说明 0.65 不是随手拍的:再低一点 P 就破,再高一点磨线惩罚就更轻
    expect(required).toBeGreaterThan(0.64);
    expect(required).toBeLessThanOrEqual(SCORE_CONFIG.sendCoefFloor);
  });
});

// ===================== 单条:结果序 =====================

describe('结果系数', () => {
  it('Flash ≥ 完攀 ≥ 未完成(全难度)', () => {
    for (let g = 0; g <= SCORE_CONFIG.gradeMax; g += 1) {
      const flash = scoreClimb(climb('flash', g, 1));
      const send = scoreClimb(climb('send', g, 2));
      const project = scoreClimb(climb('project', g, 2));
      expect(flash).toBeGreaterThanOrEqual(send);
      expect(send).toBeGreaterThan(project);
    }
  });

  it('尝试越多越低,触底后不再下降', () => {
    const at = (a: number) => scoreClimb(climb('send', 6, a));
    const floorScore = Math.round(SCORE_CONFIG.gradeBase[6] * SCORE_CONFIG.sendCoefFloor);
    expect(at(2)).toBeGreaterThan(at(4));
    expect(at(4)).toBeGreaterThan(at(5));
    expect(at(5)).toBeGreaterThan(at(6));
    expect(at(6)).toBe(floorScore);
    expect(at(8)).toBe(floorScore);
    expect(at(20)).toBe(floorScore);
    expect(at(999)).toBe(floorScore);
    expect(sendCoef(50)).toBeCloseTo(SCORE_CONFIG.sendCoefFloor, 6);
  });

  it('未完成只值很小一份,且不随难度暴涨', () => {
    const v12 = scoreClimb(climb('project', 12, 1));
    const v0flash = scoreClimb(climb('flash', 0, 1));
    expect(v12).toBeLessThan(v0flash); // 一条 V12 没上去 < 一条 V0 一把过
  });

  it('未完成的努力系数只有 3 档,再磨也不涨', () => {
    expect(projectEffortMul(1)).toBe(1);
    expect(projectEffortMul(3)).toBe(1.25);
    expect(projectEffortMul(5)).toBe(1.5);
    expect(projectEffortMul(100)).toBe(1.5);
    expect(scoreClimb(climb('project', 8, 100))).toBe(scoreClimb(climb('project', 8, 5)));
  });

  it('project 在任何输入下都不为负', () => {
    for (const attempts of [0, 1, 3, 5, 100, 999]) {
      for (let g = 0; g <= SCORE_CONFIG.gradeMax; g += 1) {
        expect(scoreClimb(climb('project', g, attempts))).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

// ===================== 边界与脏数据 =====================

describe('边界与脏数据', () => {
  it('V0 与 V12 是边界,超出被夹住', () => {
    expect(scoreClimb(climb('flash', 99, 1))).toBe(scoreClimb(climb('flash', 12, 1)));
    expect(scoreClimb(climb('flash', -3, 1))).toBe(scoreClimb(climb('flash', 0, 1)));
    expect(normalizeGrade(99)).toBe(12);
    expect(normalizeGrade(-3)).toBe(0);
  });

  it('attempts 极端值(1 / 100)不产生 NaN、Infinity 或负数', () => {
    for (const attempts of [1, 100]) {
      for (const result of ['flash', 'send', 'project'] as const) {
        const s = scoreClimb(climb(result, 12, attempts));
        expect(Number.isFinite(s)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(0);
      }
    }
    expect(normalizeAttempts(0)).toBe(1);
    expect(normalizeAttempts(100000)).toBe(SCORE_CONFIG.attemptsMax);
    expect(normalizeAttempts(Number.NaN)).toBe(1);
  });

  it('grade 非有限值时该条记 0', () => {
    expect(scoreClimb(climb('flash', Number.NaN, 1))).toBe(0);
    expect(scoreClimb(climb('flash', Infinity, 1))).toBe(0);
    expect(normalizeGrade(Number.NaN)).toBeNull();
  });

  it('空数组得 0,不抛错', () => {
    expect(scoreClimbs([])).toBe(0);
    expect(scoreDay([])).toBe(0);
  });
});

// ===================== 防刷分:前 N 条上限 =====================

describe('前 N 条上限', () => {
  it('一天只取最高的 5 条,多加 20 条低难度线总分不变', () => {
    const hard = Array.from({ length: 5 }, (_, i) => climb('flash', 6, 1, { routeId: `r-hard-${i}` }));
    const base = scoreDay([session(daysAgo(1), hard)]);
    const padded = scoreDay([session(daysAgo(1), [
      ...hard,
      ...Array.from({ length: 20 }, (_, i) => climb('flash', 1, 1, { routeId: `r-easy-${i}` })),
    ])]);
    expect(base).toBe(SCORE_CONFIG.gradeBase[6] * 5);
    expect(padded).toBe(base);
  });

  it('5 条 V3 击败 1 条 V6 + 4 条 V0(当前采用方案 A,换公式时要一起改这里)', () => {
    const fiveV3 = scoreDay([session(daysAgo(1), [0, 1, 2, 3, 4].map((i) => climb('flash', 3, 1, { routeId: `a${i}` })))]);
    const oneV6 = scoreDay([session(daysAgo(1), [
      climb('flash', 6, 1, { routeId: 'b0' }),
      ...[1, 2, 3, 4].map((i) => climb('flash', 0, 1, { routeId: `b${i}` })),
    ])]);
    expect(fiveV3).toBeGreaterThan(oneV6);
  });
});

// ===================== 防刷分:去重 =====================

describe('同一条线只算一次', () => {
  it('同一 routeId 记 5 次(1 flash + 4 send)只计 flash 那条', () => {
    const climbs = [
      climb('project', 6, 3, { routeId: 'r1' }),
      climb('send', 6, 5, { routeId: 'r1' }),
      climb('flash', 6, 1, { routeId: 'r1' }),
      climb('send', 6, 2, { routeId: 'r1' }),
      climb('send', 6, 9, { routeId: 'r1' }),
    ];
    expect(scoreDay([session(daysAgo(1), climbs)])).toBe(SCORE_CONFIG.gradeBase[6]);
  });

  it('没有 routeId 时用「难度 + 线路名」识别', () => {
    const climbs = [
      climb('send', 5, 4, { name: '蓝色大点' }),
      climb('flash', 5, 1, { name: '蓝色大点' }),
      climb('send', 5, 3, { name: '红色小点' }),
    ];
    expect(scoreDay([session(daysAgo(1), climbs)])).toBe(
      SCORE_CONFIG.gradeBase[5] + scoreClimb(climb('send', 5, 3)),
    );
  });

  it('难度和颜色/名字都不同 = 不同的线,不会被误合并', () => {
    const climbs = [
      climb('flash', 4, 1, { routeId: 'x' }),
      climb('flash', 5, 1, { routeId: 'y' }),
      climb('flash', 4, 1, { holdColor: 'red' }),
      climb('flash', 4, 1, { holdColor: 'blue' }),
    ];
    expect(scoreDay([session(daysAgo(1), climbs)])).toBe(
      SCORE_CONFIG.gradeBase[5] + SCORE_CONFIG.gradeBase[4] * 3,
    );
  });

  it('完全无线索的同难度条目原样保留(已知漏洞,不误伤真记录)', () => {
    expect(climbKey(climb('flash', 5, 1))).toBeNull();
    const climbs = [0, 1, 2].map(() => climb('flash', 5, 1));
    expect(scoreDay([session(daysAgo(1), climbs)])).toBe(SCORE_CONFIG.gradeBase[5] * 3);
  });
});

// ===================== 防刷分:按日计分 =====================

describe('按攀岩日计分', () => {
  it('同一天拆成 3 个 session,与合成 1 个结果相同', () => {
    const date = daysAgo(1);
    const a = [0, 1, 2].map((i) => climb('flash', 4, 1, { routeId: `p${i}` }));
    const b = [3, 4].map((i) => climb('flash', 4, 1, { routeId: `p${i}` }));
    const c = [5, 6, 7, 8].map((i) => climb('flash', 2, 1, { routeId: `q${i}` }));

    const split = ratingSample([session(date, a), session(date, b), session(date, c)], date).value;
    const merged = ratingSample([session(date, [...a, ...b, ...c])], date).value;
    expect(split).toBe(merged);
  });

  it('同一天开多场也只有 5 条名额', () => {
    const date = daysAgo(1);
    const sessions = [0, 1, 2, 3].map((k) =>
      session(date, Array.from({ length: 5 }, (_, i) => climb('flash', 3, 1, { routeId: `s${k}-${i}` }))),
    );
    expect(scoreDay(sessions)).toBe(SCORE_CONFIG.gradeBase[3] * 5);
    expect(ratingSample(sessions, date).value).toBe(SCORE_CONFIG.gradeBase[3] * 5);
  });
});

// ===================== 个人评分 =====================

describe('个人评分', () => {
  it('无数据返回 null,不是 0', () => {
    expect(currentRating([])).toBeNull();
    expect(ratingAt([], today)).toBeNull();
    expect(ratingSample([], today)).toMatchObject({ rating: null, days: 0 });
  });

  it('纯 project 的评分有天花板:5 条最难的未完成,仍低于一条 V6 flash', () => {
    const day = session(daysAgo(1), [0, 1, 2, 3, 4].map((i) => climb('project', 12, 5, { routeId: `pj${i}` })));
    const value = ratingSample([day], today).value;
    expect(value).toBe((SCORE_CONFIG.projectBase + SCORE_CONFIG.projectPerGrade * 12) * 1.5 * 5); // 360
    expect(value).toBeLessThan(SCORE_CONFIG.gradeBase[6]); // < 500
  });

  it('取窗口内最好的 6 天的平均,不是求和', () => {
    const grades = [0, 1, 2, 3, 4, 5, 6]; // 闪攀单条:100/130/170/220/290/380/500
    const sessions = grades.map((g, i) => session(daysAgo(i + 1), [climb('flash', g, 1, { routeId: `t${i}` })]));
    const expected = Math.round((500 + 380 + 290 + 220 + 170 + 130) / 6);
    expect(ratingAt(sessions, today)).toBe(expected);
  });

  it('样本少于 6 天时,按实际天数平均(不补 0)', () => {
    const sessions = [
      session(daysAgo(1), [climb('flash', 4, 1, { routeId: 'u1' })]),
      session(daysAgo(2), [climb('flash', 6, 1, { routeId: 'u2' })]),
    ];
    expect(ratingAt(sessions, today)).toBe(Math.round((290 + 500) / 2));
  });

  it('窗口外的老记录不参与评分', () => {
    const old = session(daysAgo(SCORE_CONFIG.rollingWeeks * 7), [climb('flash', 12, 1, { routeId: 'old' })]);
    expect(ratingSample([old], today)).toMatchObject({ rating: null, value: null, days: 0 });

    const inside = session(daysAgo(SCORE_CONFIG.rollingWeeks * 7 - 1), [climb('flash', 4, 1, { routeId: 'in' })]);
    expect(ratingSample([inside], today)).toMatchObject({ value: SCORE_CONFIG.gradeBase[4], days: 1 });
  });

  it('窗口内同一条线重复完攀只计一次,被去空的日期不计入天数', () => {
    const sessions = [1, 2, 3].map((d) => session(daysAgo(d), [climb('flash', 6, 1, { routeId: 'same' })]));
    const sample = ratingSample(sessions, today);
    expect(sample.days).toBe(1);
    expect(sample.value).toBe(SCORE_CONFIG.gradeBase[6]);
  });

  it('同一条线取分最高的那次(后一天 flash 优于前一天磨上去)', () => {
    const sessions = [
      session(daysAgo(3), [climb('send', 6, 9, { routeId: 'same' })]),
      session(daysAgo(1), [climb('flash', 6, 1, { routeId: 'same' })]),
    ];
    const kept = ratingSample(sessions, today);
    expect(kept.days).toBe(1);
    expect(kept.value).toBe(SCORE_CONFIG.gradeBase[6]);
  });

  it('不同线路在不同天正常累加', () => {
    const sessions = [1, 2, 3].map((d) => session(daysAgo(d), [climb('flash', 4, 1, { routeId: `d${d}` })]));
    expect(ratingSample(sessions, today).days).toBe(3);
  });
});

describe('评级时间线', () => {
  it('空数据也返回固定长度的点,值全是 null', () => {
    const series = ratingSeries([]);
    expect(series).toHaveLength(SCORE_CONFIG.rollingWeeks);
    expect(series.every((p) => p.rating === null)).toBe(true);
    expect(series[series.length - 1].weekStart).toBe(weekStart(today));
  });

  it('点数可配置,周起点对齐周一', () => {
    const series = ratingSeries([], 4);
    expect(series).toHaveLength(4);
    for (const p of series) expect(weekStart(p.weekStart)).toBe(p.weekStart);
    expect(series[3].weekStart).toBe(weekStart(today));
    expect(series[2].weekStart).toBe(addDays(weekStart(today), -7));
  });

  it('越早的点看到的记录越少:7 周前那一点是 null,本周有值', () => {
    const sessions = [1, 2, 3].map((d) => session(daysAgo(d), [climb('flash', 2, 1, { routeId: `h${d}` })]));
    const series = ratingSeries(sessions);
    expect(series[series.length - 1].rating).toBe(SCORE_CONFIG.gradeBase[2]);
    expect(series[0].rating).toBeNull();
  });
});

describe('样本门槛(只看窗口内的攀岩日数)', () => {
  /** 造 n 个不同日期的攀岩日 */
  const nDays = (n: number) =>
    Array.from({ length: n }, (_, i) => session(daysAgo(i + 1), [climb('flash', 3, 1, { routeId: `t${i}` })]));

  it('0 天 → none,没有评分', () => {
    expect(ratingSample([], today)).toMatchObject({ rating: null, value: null, days: 0, confidence: 'none' });
    expect(ratingConfidence([])).toBe('none');
    expect(isTooThin([])).toBe(true);
  });

  it('1 天 → none:不给评分,但原始值算得出来', () => {
    const sample = ratingSample(nDays(1), today);
    expect(sample.days).toBe(1);
    expect(sample.confidence).toBe('none');
    expect(sample.rating).toBeNull();
    expect(sample.value).toBe(SCORE_CONFIG.gradeBase[3]);
    expect(ratingAt(nDays(1), today)).toBeNull();
    expect(currentRating(nDays(1))).toBeNull();
    expect(isTooThin(nDays(1))).toBe(true);
  });

  it('2 天 → provisional:给暂估,不是 null', () => {
    const sample = ratingSample(nDays(2), today);
    expect(sample.days).toBe(2);
    expect(sample.confidence).toBe('provisional');
    expect(sample.rating).toBe(SCORE_CONFIG.gradeBase[3]);
    expect(sample.rating).toBe(sample.value);
    expect(ratingConfidence(nDays(2))).toBe('provisional');
    expect(isTooThin(nDays(2))).toBe(false);
  });

  it('3 天 → official', () => {
    const sample = ratingSample(nDays(3), today);
    expect(sample.days).toBe(3);
    expect(sample.confidence).toBe('official');
    expect(sample.rating).toBe(SCORE_CONFIG.gradeBase[3]);
    expect(ratingConfidence(nDays(3))).toBe('official');
    expect(isTooThin(nDays(3))).toBe(false);
  });

  it('一天开多场不算多天:3 场同一天 → 只有 1 天,仍然 none', () => {
    const date = daysAgo(1);
    const sessions = [0, 1, 2].map((k) => session(date, [climb('flash', 3, 1, { routeId: `same-day-${k}` })]));
    expect(ratingSample(sessions, today)).toMatchObject({ days: 1, confidence: 'none', rating: null });
  });

  it('窗口外的日子不计数:2 天在窗口内 + 5 天在窗口外 → 2 天', () => {
    const outside = Array.from({ length: 5 }, (_, i) =>
      session(daysAgo(SCORE_CONFIG.rollingWeeks * 7 + i), [climb('flash', 3, 1, { routeId: `out${i}` })]));
    const inside = [1, 2].map((d) => session(daysAgo(d), [climb('flash', 3, 1, { routeId: `in${d}` })]));
    expect(ratingSample([...outside, ...inside], today)).toMatchObject({ days: 2, confidence: 'provisional' });
  });
});

// ===================== 与文档的一致性 =====================

describe('数值与公式文档一致(防漂移)', () => {
  const table: [number, number, number, number, number][] = [
    // grade, flash, send2, send8, project(1–2 次)
    [0, 100, 83, 65, 12],
    [2, 170, 141, 111, 18],
    [4, 290, 241, 189, 24],
    [6, 500, 415, 325, 30],
    [8, 850, 706, 553, 36],
    [10, 1450, 1204, 943, 42],
  ];

  it.each(table)('V%i: flash %i / 完攀2次 %i / 完攀8次 %i / 未完成 %i', (grade, flash, send2, send8, project) => {
    expect(scoreClimb(climb('flash', grade, 1))).toBe(flash);
    expect(scoreClimb(climb('send', grade, 2))).toBe(send2);
    expect(scoreClimb(climb('send', grade, 8))).toBe(send8);
    expect(scoreClimb(climb('project', grade, 2))).toBe(project);
  });
});

// ===================== 其他对外函数 =====================

describe('辅助函数', () => {
  it('scoreSession 与同日 scoreDay 口径一致', () => {
    const climbs = [0, 1, 2].map((i) => climb('flash', 3, 1, { routeId: `z${i}` }));
    expect(scoreSession(session(today, climbs))).toBe(scoreDay([session(today, climbs)]));
  });

  it('dailyScores 按日期升序,空场次不出现', () => {
    const list = dailyScores([
      session(daysAgo(2), [climb('flash', 2, 1, { routeId: 'k1' })]),
      session(daysAgo(1), [climb('flash', 4, 1, { routeId: 'k2' })]),
      session(daysAgo(3), []),
    ]);
    expect(list.map((d) => d.score)).toEqual([SCORE_CONFIG.gradeBase[2], SCORE_CONFIG.gradeBase[4]]);
    expect(list[0].date < list[1].date).toBe(true);
  });
});
