import type { ClimbFeel, ClimbResult, Session } from '@/types';
import { isClimbFeel } from '@/types';
import { addDays, addMonths, parseDate, toDateStr, toYM } from '@/lib/date';
import { normalizeGymName } from '@/lib/gym';
import { ratingSample, ratingSeries, type RatingConfidence } from '@/lib/score';

/**
 * 规则分析引擎。纯函数,本地跑,零成本,每条结论都能指到具体数字。
 *
 * 三条红线(任务书):
 * 1. 只看得到记录,看不到动作 —— 任何「脚法/重心/发力」结论都不许出现,也不许暗示看过视频。
 * 2. 叫「表现评分」,不叫「技术评分」。
 * 3. 数据不够时说「还不够判断」,不硬编建议。每条规则都有最小数据门槛。
 *
 * 另外(主控要求):规则只用**相对变化**,不依赖评分绝对值 ——
 * 评分公式还没定稿,把结论绑在绝对分上,公式一改规则就得重写。
 */

export type InsightKind = 'good' | 'watch' | 'info';

export interface Evidence {
  label: string;
  value: string;
}

export interface Insight {
  id: string;
  kind: InsightKind;
  /** 便签标题,短 */
  title: string;
  /** 一句话结论。人话,克制:用「看起来」「可能」,不用「你就是」 */
  body: string;
  /** 用到的具体数字,UI 的「依据」折叠区展示 */
  evidence: Evidence[];
  /** 门槛说明:为什么现在能说这句 */
  minData: string;
  /** 排序用,越大越靠前 */
  priority: number;
}

export const INSIGHT_CONFIG = Object.freeze({
  /** 难度停滞:最高完攀多少周没涨 */
  plateauWeeks: 6,
  /** 且这期间确实在爬(天数),否则是「没去」而不是「停了」 */
  plateauMinDays: 8,
  /** 至少要有多少周的历史才谈得上「停滞」 */
  plateauMinHistoryWeeks: 10,

  /** 主战场:该级完攀条数下限 */
  mainGradeMinSends: 5,
  /** 至少涉及几个难度 */
  mainGradeMinGrades: 3,

  /** 磨线偏多:平均尝试次数是相邻级别的多少倍 */
  grindRatio: 1.5,
  /** 且至少多几次,避免 1.2 次 vs 1.8 次也叫「明显偏高」 */
  grindMinGap: 2,
  /** 每个难度至少多少条才参与比较 */
  grindMinClimbsPerGrade: 4,

  /** Flash 率:对比窗口(周) */
  flashWindowWeeks: 4,
  flashMinDays: 3,
  flashMinClimbs: 10,
  /** 变化小于这个百分点就不说 */
  flashMinDeltaPp: 0.05,

  /** 出勤:至少多少个攀岩日才谈得上规律 */
  attendanceMinDays: 6,
  /** 断档:间隔超过自己中位间隔的这个倍数 */
  gapFactor: 1.5,
  /** 且至少这么多天 */
  gapMinDays: 10,

  /** 本月 vs 上月:两边各至少多少个攀岩日 */
  monthMinDays: 3,
  /** 完攀率变化超过这个百分点才评价好坏 */
  monthRateDeltaPp: 0.1,
  /** T5 体感:一家岩馆至少要有这么多条**标的**样本才谈得上倾向 */
  feelMinSample: 10,
  /**
   * 本月至少要过这么多天才允许下判断。
   * 月初拿 3 天比人家整月,完攀率样本太小,「别硬顶」这种话说错了比不说更糟。
   */
  monthJudgeMinDays: 15,
  /** 两月次数差到多少倍时,不许说「差不多」 */
  monthVolumeRatio: 2,
} as const);

// ===================== 数据整理 =====================

interface DatedClimb {
  date: string;
  grade: number;
  attempts: number;
  result: ClimbResult;
}

/** 把 sessions 摊平成一串带日期的线路,按日期升序 */
function flatten(sessions: Session[]): DatedClimb[] {
  const out: DatedClimb[] = [];
  for (const s of sessions) {
    if (!s || typeof s.date !== 'string' || !Array.isArray(s.climbs)) continue;
    for (const c of s.climbs) {
      if (!c || typeof c.grade !== 'number' || !Number.isFinite(c.grade)) continue;
      out.push({
        date: s.date,
        grade: c.grade,
        attempts: Number.isFinite(c.attempts) ? Math.max(1, Math.round(c.attempts)) : 1,
        result: c.result,
      });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function daysOf(climbs: DatedClimb[]): Set<string> {
  return new Set(climbs.map((c) => c.date));
}

function weeksBetween(from: string, to: string): number {
  const ms = parseDate(to).getTime() - parseDate(from).getTime();
  return Math.floor(ms / (7 * 24 * 60 * 60 * 1000));
}

function daysBetween(from: string, to: string): number {
  const ms = parseDate(to).getTime() - parseDate(from).getTime();
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

const isSend = (c: DatedClimb) => c.result === 'send' || c.result === 'flash';
const gradeLabel = (g: number) => `V${g}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

// ===================== 规则 1:难度停滞 =====================

/**
 * 最高完攀 N 周没动。
 * 门槛:历史 ≥ 10 周、且这 N 周里确实在爬(≥8 天)—— 否则那是「最近没去」,不是「停在原地」。
 */
export function ruleGradePlateau(sessions: Session[], today: string = toDateStr()): Insight | null {
  const climbs = flatten(sessions).filter(isSend);
  if (climbs.length === 0) return null;

  const first = climbs[0].date;
  if (weeksBetween(first, today) < INSIGHT_CONFIG.plateauMinHistoryWeeks) return null;

  const hardest = Math.max(...climbs.map((c) => c.grade));
  const firstHardest = climbs.find((c) => c.grade === hardest)!.date;
  const flatWeeks = weeksBetween(firstHardest, today);
  if (flatWeeks < INSIGHT_CONFIG.plateauWeeks) return null;

  const since = addDays(today, -7 * INSIGHT_CONFIG.plateauWeeks);
  const recent = climbs.filter((c) => c.date >= since);
  const recentDays = daysOf(recent).size;
  if (recentDays < INSIGHT_CONFIG.plateauMinDays) return null;

  const recentHardest = Math.max(...recent.map((c) => c.grade));

  return {
    id: 'grade-plateau',
    kind: 'watch',
    title: '难度停在原地',
    body: `最高完攀是 ${gradeLabel(hardest)},已经 ${flatWeeks} 周没有往上走。这 ${INSIGHT_CONFIG.plateauWeeks} 周你爬了 ${recentDays} 天、${recent.length} 条成功线路,不是不上心——可能是这批线路不够难了。`,
    evidence: [
      { label: '最高完攀', value: gradeLabel(hardest) },
      { label: '首次达成', value: `${firstHardest}(${flatWeeks} 周前)` },
      { label: `近 ${INSIGHT_CONFIG.plateauWeeks} 周`, value: `${recentDays} 天 / ${recent.length} 条完攀` },
      { label: `近 ${INSIGHT_CONFIG.plateauWeeks} 周最高`, value: gradeLabel(recentHardest) },
    ],
    minData: `至少 ${INSIGHT_CONFIG.plateauMinHistoryWeeks} 周历史,且近 ${INSIGHT_CONFIG.plateauWeeks} 周至少爬 ${INSIGHT_CONFIG.plateauMinDays} 天`,
    priority: 90,
  };
}

// ===================== 规则 2:主战场 =====================

/**
 * 完攀最多的那一级 = 主战场;再看下一级的尝试/完攀比。
 * 门槛:该级完攀 ≥ 5 条,且至少涉及 3 个难度 —— 只爬过一个难度,谈不上「主战场」。
 */
export function ruleMainGrade(sessions: Session[]): Insight | null {
  const sends = flatten(sessions).filter(isSend);
  if (sends.length === 0) return null;

  const grades = new Set(sends.map((c) => c.grade));
  if (grades.size < INSIGHT_CONFIG.mainGradeMinGrades) return null;

  const byGrade = new Map<number, number>();
  for (const c of sends) byGrade.set(c.grade, (byGrade.get(c.grade) ?? 0) + 1);
  const [mainGrade, mainCount] = [...byGrade.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  if (mainCount < INSIGHT_CONFIG.mainGradeMinSends) return null;

  const all = flatten(sessions);
  const next = mainGrade + 1;
  const nextClimbs = all.filter((c) => c.grade === next);
  const nextSends = nextClimbs.filter(isSend);
  const nextAttempts = nextClimbs.reduce((s, c) => s + c.attempts, 0);

  const evidence: Evidence[] = [
    { label: '主战场', value: `${gradeLabel(mainGrade)}(${mainCount} 条完攀,占全部完攀 ${pct(mainCount / sends.length)})` },
  ];

  if (nextClimbs.length > 0) {
    evidence.push({ label: `${gradeLabel(next)} 尝试`, value: `${nextAttempts} 次 / ${nextClimbs.length} 条记录` });
    evidence.push({ label: `${gradeLabel(next)} 拿下`, value: `${nextSends.length} 条` });
  } else {
    evidence.push({ label: gradeLabel(next), value: '还没有记录' });
  }
  evidence.push({ label: '覆盖难度', value: `${grades.size} 个级别` });

  const nextRate = nextSends.length / Math.max(1, nextClimbs.length);

  // 「下一级」说得多重,取决于你在那一级已经走多远 —— 拿下过半就别再喊「摸到门口」了
  const body = nextClimbs.length === 0
    ? `你的主战场是 ${gradeLabel(mainGrade)},${mainCount} 条,占全部完攀的 ${pct(mainCount / sends.length)}。${gradeLabel(next)} 你还没碰过——看起来是时候上去试试了。`
    : nextSends.length === 0
      ? `你的主战场是 ${gradeLabel(mainGrade)},${mainCount} 条,占全部完攀的 ${pct(mainCount / sends.length)}。${gradeLabel(next)} 你试了 ${nextAttempts} 次还没拿下——看起来下一级就是你的门槛线。`
      : nextRate >= 0.5
        ? `你的主战场是 ${gradeLabel(mainGrade)},${mainCount} 条,占全部完攀的 ${pct(mainCount / sends.length)}。${gradeLabel(next)} 你也拿下过 ${nextSends.length} 条(这一级完攀率 ${pct(nextRate)})——看起来 ${gradeLabel(mainGrade)} 已经不是什么难关了。`
        : `你的主战场是 ${gradeLabel(mainGrade)},${mainCount} 条,占全部完攀的 ${pct(mainCount / sends.length)}。${gradeLabel(next)} 你试了 ${nextClimbs.length} 条、拿下 ${nextSends.length} 条,花了 ${nextAttempts} 次尝试——看起来已经摸到门口了。`;

  return {
    id: 'main-grade',
    kind: 'info',
    title: '你的主战场',
    body,
    evidence,
    minData: `该级至少 ${INSIGHT_CONFIG.mainGradeMinSends} 条完攀,且至少涉及 ${INSIGHT_CONFIG.mainGradeMinGrades} 个难度`,
    priority: 60,
  };
}

// ===================== 规则 3:磨线偏多 =====================

/**
 * 某一级的平均尝试次数明显高于相邻级别。
 * 只看原始 attempts,不看评分 —— 评分在 6 次以上是平的(硬性质 P 的代价),看不出磨线程度。
 * 「平均尝试次数」包含 flash(1 次),所以它就是「拿下一级平均要几次」。
 */
export function ruleGrind(sessions: Session[]): Insight | null {
  const sends = flatten(sessions).filter(isSend);
  if (sends.length === 0) return null;

  const byGrade = new Map<number, DatedClimb[]>();
  for (const c of sends) {
    const list = byGrade.get(c.grade);
    if (list) list.push(c);
    else byGrade.set(c.grade, [c]);
  }

  const avgOf = (list: DatedClimb[]) => list.reduce((s, c) => s + c.attempts, 0) / list.length;
  const enough = (g: number) => (byGrade.get(g)?.length ?? 0) >= INSIGHT_CONFIG.grindMinClimbsPerGrade;

  let worst: { grade: number; avg: number; neighborAvg: number; neighborGrade: number; count: number } | null = null;

  for (const [grade, list] of byGrade) {
    if (!enough(grade)) continue;
    const neighbors = [grade - 1, grade + 1].filter(enough);
    if (neighbors.length === 0) continue;

    const avg = avgOf(list);
    // 和最近的、数据够的相邻级别比,取更低的那个,避免「两边都高」时误判
    const neighborGrade = neighbors.sort((a, b) => avgOf(byGrade.get(a)!) - avgOf(byGrade.get(b)!))[0];
    const neighborAvg = avgOf(byGrade.get(neighborGrade)!);

    if (avg < neighborAvg * INSIGHT_CONFIG.grindRatio || avg - neighborAvg < INSIGHT_CONFIG.grindMinGap) continue;
    if (!worst || avg - neighborAvg > worst.avg - worst.neighborAvg) {
      worst = { grade, avg, neighborAvg, neighborGrade, count: list.length };
    }
  }

  if (!worst) return null;

  return {
    id: 'grind-grade',
    kind: 'watch',
    title: '这一级你磕得最多',
    body: `${gradeLabel(worst.grade)} 你平均要 ${worst.avg.toFixed(1)} 次才拿下,而 ${gradeLabel(worst.neighborGrade)} 只要 ${worst.neighborAvg.toFixed(1)} 次。看起来 ${gradeLabel(worst.grade)} 正好卡在你的门槛上——这种线通常也是涨得最快的。`,
    evidence: [
      { label: gradeLabel(worst.grade), value: `平均 ${worst.avg.toFixed(1)} 次(${worst.count} 条)` },
      { label: gradeLabel(worst.neighborGrade), value: `平均 ${worst.neighborAvg.toFixed(1)} 次(${byGrade.get(worst.neighborGrade)!.length} 条)` },
      { label: '判定', value: `高出 ${(worst.avg / worst.neighborAvg).toFixed(1)} 倍` },
    ],
    minData: `该级与相邻级各至少 ${INSIGHT_CONFIG.grindMinClimbsPerGrade} 条完攀`,
    priority: 75,
  };
}

// ===================== 规则 4:Flash 率变化 =====================

/**
 * 近 4 周 vs 前 4 周。只看变化,不看绝对值。
 * 门槛:两个窗口各 ≥ 3 天、≥ 10 条 —— 样本太小时 flash 率一天就能翻倍。
 */
export function ruleFlashTrend(sessions: Session[], today: string = toDateStr()): Insight | null {
  const climbs = flatten(sessions);
  if (climbs.length === 0) return null;

  const recentStart = addDays(today, -7 * INSIGHT_CONFIG.flashWindowWeeks);
  const prevStart = addDays(recentStart, -7 * INSIGHT_CONFIG.flashWindowWeeks);

  const recent = climbs.filter((c) => c.date >= recentStart);
  const prev = climbs.filter((c) => c.date >= prevStart && c.date < recentStart);

  if (daysOf(recent).size < INSIGHT_CONFIG.flashMinDays || recent.length < INSIGHT_CONFIG.flashMinClimbs) return null;
  if (daysOf(prev).size < INSIGHT_CONFIG.flashMinDays || prev.length < INSIGHT_CONFIG.flashMinClimbs) return null;

  const rate = (list: DatedClimb[]) => list.filter((c) => c.result === 'flash').length / list.length;
  const rRecent = rate(recent);
  const rPrev = rate(prev);
  const delta = rRecent - rPrev;
  if (Math.abs(delta) < INSIGHT_CONFIG.flashMinDeltaPp) return null;

  const up = delta > 0;
  return {
    id: 'flash-trend',
    kind: up ? 'good' : 'watch',
    title: up ? 'Flash 率在涨' : 'Flash 率在掉',
    body: up
      ? `近 ${INSIGHT_CONFIG.flashWindowWeeks} 周你的 Flash 率是 ${pct(rRecent)},前 ${INSIGHT_CONFIG.flashWindowWeeks} 周是 ${pct(rPrev)}。看起来读线的本事在进步——第一次上去就知道怎么爬了。`
      : `近 ${INSIGHT_CONFIG.flashWindowWeeks} 周你的 Flash 率是 ${pct(rRecent)},前 ${INSIGHT_CONFIG.flashWindowWeeks} 周是 ${pct(rPrev)}。看起来最近在试更难的线,或者就是状态一般,都有可能。`,
    evidence: [
      { label: `近 ${INSIGHT_CONFIG.flashWindowWeeks} 周`, value: `${pct(rRecent)}(${recent.filter((c) => c.result === 'flash').length}/${recent.length})` },
      { label: `前 ${INSIGHT_CONFIG.flashWindowWeeks} 周`, value: `${pct(rPrev)}(${prev.filter((c) => c.result === 'flash').length}/${prev.length})` },
      { label: '变化', value: `${delta > 0 ? '+' : ''}${Math.round(delta * 100)} 个百分点` },
    ],
    minData: `两个窗口各至少 ${INSIGHT_CONFIG.flashMinDays} 天、${INSIGHT_CONFIG.flashMinClimbs} 条线路`,
    priority: up ? 80 : 70,
  };
}

// ===================== 规则 5:出勤规律 =====================

const WEEK_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 最常去的星期几。门槛:至少 6 个攀岩日 */
export function ruleAttendance(sessions: Session[]): Insight | null {
  const climbs = flatten(sessions);
  const days = [...daysOf(climbs)].sort();
  if (days.length < INSIGHT_CONFIG.attendanceMinDays) return null;

  const counts = new Map<number, number>();
  for (const d of days) {
    const wd = parseDate(d).getDay();
    counts.set(wd, (counts.get(wd) ?? 0) + 1);
  }
  const [topWd, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  const share = topCount / days.length;

  // 规律性:只有明显集中在某一天才说,否则「每周随便哪天」也是规律
  if (share < 0.3) {
    return {
      id: 'attendance',
      kind: 'info',
      title: '出勤挺随机',
      body: `你一共爬了 ${days.length} 天,没有明显固定的日子——最常去的是${WEEK_CN[topWd]},也只有 ${topCount} 次。看起来你想去就去,这也没什么不好。`,
      evidence: [
        { label: '攀岩天数', value: `${days.length} 天` },
        { label: '最常去', value: `${WEEK_CN[topWd]} ${topCount} 次(${pct(share)})` },
      ],
      minData: `至少 ${INSIGHT_CONFIG.attendanceMinDays} 个攀岩日`,
      priority: 30,
    };
  }

  return {
    id: 'attendance',
    kind: 'info',
    title: '你的固定日子',
    body: `${days.length} 天里有 ${topCount} 天是${WEEK_CN[topWd]}(${pct(share)})。看起来${WEEK_CN[topWd]}就是你的攀岩日。`,
    evidence: [
      { label: '攀岩天数', value: `${days.length} 天` },
      { label: '最常去', value: `${WEEK_CN[topWd]} ${topCount} 次(${pct(share)})` },
    ],
    minData: `至少 ${INSIGHT_CONFIG.attendanceMinDays} 个攀岩日`,
    priority: 30,
  };
}

/** 断档:距上次攀岩的天数,明显超过自己的历史节奏 */
export function ruleBreak(sessions: Session[], today: string = toDateStr()): Insight | null {
  const days = [...daysOf(flatten(sessions))].sort();
  if (days.length < INSIGHT_CONFIG.attendanceMinDays) return null;

  const gaps: number[] = [];
  for (let i = 1; i < days.length; i += 1) gaps.push(daysBetween(days[i - 1], days[i]));
  const typical = median(gaps);
  if (typical <= 0) return null;

  const last = days[days.length - 1];
  const idle = daysBetween(last, today);

  if (idle < INSIGHT_CONFIG.gapMinDays || idle < typical * INSIGHT_CONFIG.gapFactor) return null;

  return {
    id: 'break',
    kind: 'watch',
    title: '好像停了一阵',
    body: `距上次攀岩已经 ${idle} 天了,而你平时大约 ${typical.toFixed(0)} 天去一次。看起来最近被什么事绊住了——回去第一条别挑最难的。`,
    evidence: [
      { label: '距上次', value: `${idle} 天` },
      { label: '平时间隔', value: `中位数 ${typical.toFixed(0)} 天` },
      { label: '上次攀岩', value: last },
    ],
    minData: `至少 ${INSIGHT_CONFIG.attendanceMinDays} 个攀岩日,且间隔超过平时的 ${INSIGHT_CONFIG.gapFactor} 倍、至少 ${INSIGHT_CONFIG.gapMinDays} 天`,
    priority: 85,
  };
}

// ===================== 规则 6:本月 vs 上月 =====================

/** 次数、完攀率、最高完攀。门槛:两个月各至少 3 个攀岩日 */
export function ruleMonthCompare(sessions: Session[], today: string = toDateStr()): Insight | null {
  const climbs = flatten(sessions);
  if (climbs.length === 0) return null;

  const thisYM = toYM(today);
  const lastYM = addMonths(thisYM, -1);
  const inMonth = (ym: string) => climbs.filter((c) => c.date.slice(0, 7) === ym);

  const cur = inMonth(thisYM);
  const prev = inMonth(lastYM);
  if (daysOf(cur).size < INSIGHT_CONFIG.monthMinDays || daysOf(prev).size < INSIGHT_CONFIG.monthMinDays) return null;

  const sendRate = (list: DatedClimb[]) => list.filter(isSend).length / list.length;
  const hardest = (list: DatedClimb[]) => {
    const sent = list.filter(isSend);
    return sent.length > 0 ? Math.max(...sent.map((c) => c.grade)) : null;
  };

  const curDays = daysOf(cur).size;
  const prevDays = daysOf(prev).size;
  const curRate = sendRate(cur);
  const prevRate = sendRate(prev);
  const curHardest = hardest(cur);
  const prevHardest = hardest(prev);
  const delta = curRate - prevRate;

  const evidence: Evidence[] = [
    { label: '本月', value: `${curDays} 次 / ${cur.length} 条 / 完攀率 ${pct(curRate)}` },
    { label: '上月', value: `${prevDays} 次 / ${prev.length} 条 / 完攀率 ${pct(prevRate)}` },
    { label: '最高完攀', value: `本月 ${curHardest === null ? '—' : gradeLabel(curHardest)} / 上月 ${prevHardest === null ? '—' : gradeLabel(prevHardest)}` },
  ];

  // —— 本月还没过完:只摆事实,不下判断 ——
  // 月初 3 天 vs 人家整月,完攀率的样本小到能一天翻一倍,
  // 这时候说「手感在回来」「最近有点吃力」都是拿噪音当信号。
  const elapsed = Number(today.slice(8, 10));
  if (elapsed < INSIGHT_CONFIG.monthJudgeMinDays) {
    return {
      id: 'month-compare',
      kind: 'info',
      title: '这个月 vs 上个月',
      body: `本月才过了 ${elapsed} 天,已经爬了 ${curDays} 次、${cur.length} 条,完攀率 ${pct(curRate)};上月整月是 ${prevDays} 次、完攀率 ${pct(prevRate)}。先别急着比——月份还没过完,月底再看才准。`,
      evidence,
      minData: `本月与上月各至少 ${INSIGHT_CONFIG.monthMinDays} 个攀岩日;本月满 ${INSIGHT_CONFIG.monthJudgeMinDays} 天才下判断`,
      priority: 40,
    };
  }

  const kind: InsightKind = delta >= INSIGHT_CONFIG.monthRateDeltaPp ? 'good'
    : delta <= -INSIGHT_CONFIG.monthRateDeltaPp ? 'watch'
      : 'info';

  // 次数差得太多时,「差不多」会盖掉真正重要的信息(量变了),
  // 「最高完攀掉了」也解释不了:爬得少本来就更难碰到更高的线
  const volumeMismatch = prevDays > 0
    && (curDays / prevDays >= INSIGHT_CONFIG.monthVolumeRatio || prevDays / curDays >= INSIGHT_CONFIG.monthVolumeRatio);

  const harderUp = curHardest !== null && prevHardest !== null && curHardest > prevHardest;
  const harderDown = !volumeMismatch && curHardest !== null && prevHardest !== null && curHardest < prevHardest;

  const trend = harderUp ? `最高完攀从 ${gradeLabel(prevHardest)} 爬到 ${gradeLabel(curHardest)}。`
    : harderDown ? `最高完攀从 ${gradeLabel(prevHardest)} 掉到 ${gradeLabel(curHardest)},可能是这批线路的问题。`
      : '';

  const rateFlat = Math.abs(delta) < INSIGHT_CONFIG.monthRateDeltaPp;

  const verdict = rateFlat
    ? volumeMismatch
      ? `完攀率两者接近,但次数差了 ${(Math.max(curDays, prevDays) / Math.min(curDays, prevDays)).toFixed(1)} 倍——先看量,再看质。`
      : '完攀率差不多,挺稳的。'
    : delta > 0 ? '看起来手感在回来。' : '看起来最近有点吃力,别硬顶。';

  return {
    id: 'month-compare',
    kind,
    title: '这个月 vs 上个月',
    body: `本月 ${curDays} 次、完攀率 ${pct(curRate)};上月 ${prevDays} 次、完攀率 ${pct(prevRate)}。${trend}${verdict}`,
    evidence,
    minData: `本月与上月各至少 ${INSIGHT_CONFIG.monthMinDays} 个攀岩日;本月满 ${INSIGHT_CONFIG.monthJudgeMinDays} 天才下判断`,
    priority: 40,
  };
}

// ===================== 汇总 =====================

export interface Report {
  /** 表现评分;样本不足时为 null */
  rating: number | null;
  /** 未按样本门槛屏蔽的计算值 */
  ratingValue: number | null;
  confidence: RatingConfidence;
  /** 窗口内有效攀岩日数(同一天多场算一天) */
  days: number;
  series: { weekStart: string; rating: number | null }[];
  insights: Insight[];
  /** 连暂估都给不了:页面只显示引导 */
  tooThin: boolean;
}

const RULES: ((sessions: Session[]) => Insight | null)[] = [
  ruleGradePlateau,
  ruleBreak,
  ruleFlashTrend,
  ruleGrind,
  ruleMainGrade,
  ruleMonthCompare,
  ruleAttendance,
];

/** 跑全部规则,按优先级排序。单条规则抛错不影响其他(宁可少一条,不要整页白) */
export function collectInsights(sessions: Session[]): Insight[] {
  const out: Insight[] = [];
  for (const rule of RULES) {
    try {
      const r = rule(sessions);
      if (r) out.push(r);
    } catch {
      /* 规则是纯函数,理论上不会抛;真抛了也不能让整页挂掉 */
    }
  }
  return out.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
}

export function buildReport(sessions: Session[]): Report {
  const sample = ratingSample(sessions);
  return {
    rating: sample.rating,
    ratingValue: sample.value,
    confidence: sample.confidence,
    days: sample.days,
    series: ratingSeries(sessions),
    insights: collectInsights(sessions),
    tooThin: sample.confidence === 'none',
  };
}

// ===================== T5:岩馆体感汇总(只统计,不影响评分) =====================

export interface GymFeelStat {
  /** 岩馆名;没填的归到「未命名岩馆」 */
  gym: string;
  soft: number;
  fair: number;
  hard: number;
  /** 标了体感的条数 —— **占比的分母** */
  labeled: number;
  /** 没标体感的条数,单独显示,不进分母 */
  unlabeled: number;
  /** labeled >= INSIGHT_CONFIG.feelMinSample 才有资格下结论 */
  conclusive: boolean;
  /** 还差几条才够下结论(已经够了就是 0) */
  need: number;
}

export const UNNAMED_GYM = '未命名岩馆';

/**
 * 防御式读取:契约还没落地、或者老备份里塞了脏值,都走这里。
 * 非法值一律当「没标」,不猜、不兜底 —— 兜底成 'fair' 会凭空造样本。
 */
function readFeel(c: unknown): ClimbFeel | null {
  if (!c || typeof c !== 'object') return null;
  const raw = (c as { feel?: unknown }).feel;
  return isClimbFeel(raw) ? raw : null;
}

/**
 * 按岩馆汇总「偏软 / 相当 / 偏硬」。
 * **只陈述事实**:给条数和占比,不做「这家馆偏软所以分数虚高」这类因果判断。
 * 排序:够下结论的在前,其次按标注数、再按总条数。
 */
export function gymFeelStats(sessions: Session[]): GymFeelStat[] {
  // 按**归一后的名字**分组,同时记下每种原始写法出现了几次 —— 显示名要用最多的那个。
  const byGym = new Map<string, { stat: GymFeelStat; raws: Map<string, number> }>();

  for (const s of sessions) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.climbs)) continue;
    const rawGym = typeof s.gym === 'string' ? s.gym.trim() : '';
    // 没填的单独一档,不参与归一 —— 否则「未命名岩馆」会被当成一个叫「未命名」的馆
    const raw = rawGym === '' ? UNNAMED_GYM : rawGym;
    const key = rawGym === '' ? UNNAMED_GYM : normalizeGymName(rawGym) || rawGym;

    let entry = byGym.get(key);
    if (!entry) {
      entry = {
        stat: { gym: raw, soft: 0, fair: 0, hard: 0, labeled: 0, unlabeled: 0, conclusive: false, need: 0 },
        raws: new Map(),
      };
      byGym.set(key, entry);
    }
    entry.raws.set(raw, (entry.raws.get(raw) ?? 0) + 1);

    for (const c of s.climbs) {
      const feel = readFeel(c);
      if (feel === null) {
        entry.stat.unlabeled += 1;
      } else {
        entry.stat[feel] += 1;
        entry.stat.labeled += 1;
      }
    }
  }

  return [...byGym.values()]
    .map(({ stat, raws }) => ({
      ...stat,
      // 显示名 = 组里出现次数最多的原始写法;并列取字典序最小
      gym: [...raws.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
      conclusive: stat.labeled >= INSIGHT_CONFIG.feelMinSample,
      need: Math.max(0, INSIGHT_CONFIG.feelMinSample - stat.labeled),
    }))
    .sort((a, b) => Number(b.conclusive) - Number(a.conclusive)
      || b.labeled - a.labeled
      || (b.labeled + b.unlabeled) - (a.labeled + a.unlabeled)
      || a.gym.localeCompare(b.gym));
}
