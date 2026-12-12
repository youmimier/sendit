import type { Grade, Session, VideoClip } from '@/types';
import { formatDuration } from './date';
import { gradeLabel } from './grades';
import { WATCH_BRANDS } from './watchImport';

export interface SessionPhaseSummary {
  label: string;
  climbs: number;
  sends: number;
  avgGrade: number | null;
}

export interface HrZoneItem {
  zone: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';
  label: string;
  pct: number;
  color: string;
}

export interface MovementDiagnostic {
  id: string;
  category: string;
  title: string;
  detail: string;
  tag: '优势' | '注意' | '突破';
  metric?: string;
}

export interface GrowthAxis {
  key: 'peak' | 'flash' | 'endurance' | 'grit';
  label: string;
  score: number;
  deltaLabel: string;
}

export interface AiClimbingReport {
  overallScore: number;
  badgeTitle: string;
  headline: string;
  synthesis: {
    durationMin: number;
    climbsCount: number;
    sendsCount: number;
    flashesCount: number;
    projectsCount: number;
    totalAttempts: number;
    sendRatePct: number;
    flashRatePct: number;
    attemptsPerSend: number | null;
    climbsPerHour: number;
    hardestSend: Grade | null;
    avgSendGrade: number | null;
    avgRestSec: number | null;
    phases: SessionPhaseSummary[];
    hrZones: HrZoneItem[];
  };
  movementAnalysis: MovementDiagnostic[];
  growth: {
    baselineCount: number;
    summary: string;
    axes: GrowthAxis[];
  };
  prescriptions: string[];
  videoSummary: {
    total: number;
    linked: number;
    unlinked: number;
    avgDurationSec: number | null;
  };
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

function sessionBasicStats(s: Session) {
  let sends = 0;
  let flashes = 0;
  let projects = 0;
  let attempts = 0;
  let hardestSend: Grade | null = null;
  let gradeSum = 0;
  for (const c of s.climbs) {
    attempts += Math.max(1, c.attempts);
    if (c.result === 'flash') {
      sends += 1;
      flashes += 1;
      gradeSum += c.grade;
      if (hardestSend === null || c.grade > hardestSend) hardestSend = c.grade;
    } else if (c.result === 'send') {
      sends += 1;
      gradeSum += c.grade;
      if (hardestSend === null || c.grade > hardestSend) hardestSend = c.grade;
    } else {
      projects += 1;
    }
  }
  const count = s.climbs.length;
  return {
    count,
    sends,
    flashes,
    projects,
    attempts,
    hardestSend,
    avgSendGrade: sends > 0 ? gradeSum / sends : null,
    sendRate: count > 0 ? sends / count : 0,
    flashRate: count > 0 ? flashes / count : 0,
    attemptsPerSend: sends > 0 ? attempts / sends : null,
  };
}

function buildHrZones(session: Session): HrZoneItem[] {
  const w = session.watch;
  if (!w) return [];
  const estMax = Math.max(185, (w.maxHr ?? 172) + 6);
  const defs: Array<{ zone: HrZoneItem['zone']; label: string; minRatio: number; color: string }> = [
    { zone: 'Z1', label: '恢复热身', minRatio: 0, color: '#38bdf8' },
    { zone: 'Z2', label: '有氧耐力', minRatio: 0.6, color: '#22c55e' },
    { zone: 'Z3', label: '节奏发力', minRatio: 0.7, color: '#eab308' },
    { zone: 'Z4', label: '高强阈值', minRatio: 0.8, color: '#f97316' },
    { zone: 'Z5', label: '无氧冲刺', minRatio: 0.9, color: '#ef4444' },
  ];

  const counts = [0, 0, 0, 0, 0];
  if (w.hrTimeline && w.hrTimeline.length >= 3) {
    for (const pt of w.hrTimeline) {
      const r = pt.bpm / estMax;
      let idx = 0;
      for (let i = defs.length - 1; i >= 0; i--) {
        if (r >= defs[i].minRatio) {
          idx = i;
          break;
        }
      }
      counts[idx] += 1;
    }
    const total = w.hrTimeline.length;
    return defs.map((d, i) => ({
      zone: d.zone,
      label: d.label,
      pct: Math.round((counts[i] / total) * 100),
      color: d.color,
    }));
  }

  // 无逐点曲线但有平均/峰值心率时，基于心率均值位置给出科学区间分布估算
  if (w.avgHr) {
    const r = w.avgHr / estMax;
    const weights =
      r >= 0.8
        ? [8, 16, 26, 34, 16]
        : r >= 0.72
          ? [12, 24, 34, 22, 8]
          : r >= 0.64
            ? [18, 36, 28, 14, 4]
            : [32, 40, 20, 6, 2];
    return defs.map((d, i) => ({
      zone: d.zone,
      label: d.label,
      pct: weights[i],
      color: d.color,
    }));
  }
  return [];
}

function buildPhases(session: Session): SessionPhaseSummary[] {
  const list = [...session.climbs].sort((a, b) => a.createdAt - b.createdAt);
  if (list.length < 3) {
    const s = sessionBasicStats(session);
    return [
      {
        label: '全场表现',
        climbs: list.length,
        sends: s.sends,
        avgGrade: s.avgSendGrade !== null ? Number(s.avgSendGrade.toFixed(1)) : null,
      },
    ];
  }
  const cut1 = Math.max(1, Math.floor(list.length * 0.28));
  const cut2 = Math.max(cut1 + 1, Math.floor(list.length * 0.75));
  const slices = [
    { label: '热身激活', items: list.slice(0, cut1) },
    { label: '巅峰攻坚', items: list.slice(cut1, cut2) },
    { label: '耐力收尾', items: list.slice(cut2) },
  ];
  return slices.map(({ label, items }) => {
    const sends = items.filter((c) => c.result === 'send' || c.result === 'flash');
    const avg =
      items.length > 0
        ? Number((items.reduce((sum, c) => sum + c.grade, 0) / items.length).toFixed(1))
        : null;
    return { label, climbs: items.length, sends: sends.length, avgGrade: avg };
  });
}

function computeAvgRestSec(session: Session): number | null {
  const explicit = session.climbs
    .map((c) => c.restSec)
    .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 10 && n <= 1800);
  if (explicit.length > 0) {
    return Math.round(explicit.reduce((a, b) => a + b, 0) / explicit.length);
  }
  const sorted = [...session.climbs].sort((a, b) => a.createdAt - b.createdAt);
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const sec = Math.round((sorted[i].createdAt - sorted[i - 1].createdAt) / 1000);
    if (sec >= 25 && sec <= 1500) gaps.push(sec);
  }
  if (gaps.length === 0) return null;
  return Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length);
}

/**
 * 纯本地智能攀岩 AI 分析引擎：
 * 结合手表体能（心率/热量/爬升/曲线）、线路完攀效率、历史成长基线与视频特征，
 * 输出完整攀岩整理、动作发力诊断、四维成长评估与下次训练处方。
 */
export function generateAiClimbingReport(
  session: Session,
  allSessions: Session[],
  videos: VideoClip[] = [],
): AiClimbingReport {
  const st = sessionBasicStats(session);
  const durMs = Math.max(
    60_000,
    session.watch?.durationSec
      ? session.watch.durationSec * 1000
      : (session.endedAt ?? Date.now()) - session.startedAt,
  );
  const durationMin = Math.max(1, Math.round(durMs / 60_000));
  const climbsPerHour = Number(((st.count / durationMin) * 60).toFixed(1));
  const sendRatePct = Math.round(st.sendRate * 100);
  const flashRatePct = Math.round(st.flashRate * 100);
  const avgRestSec = computeAvgRestSec(session);
  const phases = buildPhases(session);
  const hrZones = buildHrZones(session);

  // 历史基线（排除本场，优先近 30 天，不足则回退全部历史）
  const others = allSessions.filter((x) => x.id !== session.id && x.climbs.length > 0);
  const cutoff30 = session.startedAt - 30 * 86_400_000;
  const recent30 = others.filter((x) => x.startedAt >= cutoff30 && x.startedAt <= session.startedAt);
  const baseline = recent30.length >= 2 ? recent30 : others;
  const baseStats = baseline.map(sessionBasicStats);

  const histMaxGrade = baseStats.reduce<Grade | null>(
    (mx, b) => (b.hardestSend !== null && (mx === null || b.hardestSend > mx) ? b.hardestSend : mx),
    null,
  );
  const histAvgHardest =
    baseStats.filter((b) => b.hardestSend !== null).length > 0
      ? baseStats.reduce((sum, b) => sum + (b.hardestSend ?? 0), 0) /
        baseStats.filter((b) => b.hardestSend !== null).length
      : null;
  const histAvgFlashRate =
    baseStats.length > 0 ? baseStats.reduce((sum, b) => sum + b.flashRate, 0) / baseStats.length : null;
  const histAvgVolume =
    baseStats.length > 0 ? baseStats.reduce((sum, b) => sum + b.sends, 0) / baseStats.length : null;
  const histWatchSessions = baseline.filter((x) => typeof x.watch?.avgHr === 'number');
  const histAvgHr =
    histWatchSessions.length > 0
      ? histWatchSessions.reduce((sum, x) => sum + (x.watch?.avgHr ?? 0), 0) / histWatchSessions.length
      : null;

  // 视频统计
  const sessionVideos = videos.filter((v) => v.sessionId === session.id);
  const linkedVideos = sessionVideos.filter((v) => Boolean(v.climbId));
  const videoDurs = sessionVideos
    .map((v) => v.durationSec)
    .filter((d): d is number => typeof d === 'number' && d > 0);
  const avgVideoDur =
    videoDurs.length > 0 ? Math.round(videoDurs.reduce((a, b) => a + b, 0) / videoDurs.length) : null;

  // 动作与发力诊断卡片
  const movementAnalysis: MovementDiagnostic[] = [];

  // 1) 读线与一次通过分析
  if (st.count > 0) {
    if (flashRatePct >= 45) {
      movementAnalysis.push({
        id: 'beta-reading',
        category: '读线与脚法',
        title: '地面读线精准，重心控制稳健',
        detail: `本场一击 FLASH 率高达 ${flashRatePct}%（${st.flashes}/${st.count} 条），说明起攀前对支点序列与重心转移判断非常清晰，动作一次到位率领先常规水平。`,
        tag: '优势',
        metric: `FLASH ${flashRatePct}%`,
      });
    } else if (st.attemptsPerSend !== null && st.attemptsPerSend >= 3.2) {
      movementAnalysis.push({
        id: 'beta-reading',
        category: '难点发力与 Beta',
        title: '高难难点尝试偏密，建议先拆解脚点序列',
        detail: `平均每条完攀消耗 ${st.attemptsPerSend.toFixed(1)} 次尝试，集中在难点动作反复试错。下墙先复盘脚位与髋部贴墙角度，比连续硬拉更能省指力。`,
        tag: '注意',
        metric: `${st.attemptsPerSend.toFixed(1)} 次/完攀`,
      });
    } else {
      movementAnalysis.push({
        id: 'beta-reading',
        category: '节奏与效率',
        title: '试错与完攀转化均衡',
        detail: `完攀率 ${sendRatePct}%，平均 ${st.attemptsPerSend ? st.attemptsPerSend.toFixed(1) : '—'} 次尝试拿下 1 条线，既有热身积累也有适度挑战。`,
        tag: '优势',
        metric: `完攀率 ${sendRatePct}%`,
      });
    }
  }

  // 2) 手表体能 & 动作省力分析
  if (session.watch?.avgHr) {
    const avgHr = session.watch.avgHr;
    const maxHr = session.watch.maxHr;
    const brandName = WATCH_BRANDS[session.watch.source].shortName;
    if (avgHr >= 148) {
      movementAnalysis.push({
        id: 'cardiac-economy',
        category: '体能与发力经济性',
        title: '无氧负荷较高，存在「拉扯过紧」与泵臂风险',
        detail: `${brandName}采集平均心率 ${avgHr} bpm${maxHr ? `（峰值 ${maxHr} bpm）` : ''}。在高心率下指力恢复变慢，建议攀爬中刻意直臂悬垂、用脚蹬送替代屈臂硬锁。`,
        tag: '注意',
        metric: `均心 ${avgHr} bpm`,
      });
    } else if (histAvgHr !== null && avgHr <= histAvgHr - 4 && st.hardestSend !== null && (histAvgHardest === null || st.hardestSend >= histAvgHardest)) {
      movementAnalysis.push({
        id: 'cardiac-economy',
        category: '体能与发力经济性',
        title: '动作更省力！同级难度下心率效率提升',
        detail: `本场平均心率 ${avgHr} bpm，较历史均值（${Math.round(histAvgHr)} bpm）更低且保持了高水准完攀，说明呼吸与核心张力控制明显更从容。`,
        tag: '突破',
        metric: `-${Math.round(histAvgHr - avgHr)} bpm`,
      });
    } else {
      movementAnalysis.push({
        id: 'cardiac-economy',
        category: '体能与发力经济性',
        title: '心肺输出平稳，有氧/无氧切换合理',
        detail: `${brandName}监测平均心率 ${avgHr} bpm${session.watch.calories ? ` · 消耗 ${session.watch.calories} kcal` : ''}${session.watch.elevationGainM ? ` · 累计爬升 ${session.watch.elevationGainM}m` : ''}，整体体能储备充沛。`,
        tag: '优势',
        metric: `${avgHr} bpm`,
      });
    }
  }

  // 3) 间歇恢复节律分析
  if (avgRestSec !== null) {
    if (avgRestSec < 85 && st.projects > 0) {
      movementAnalysis.push({
        id: 'rest-rhythm',
        category: '休息节律',
        title: '线间休息偏短，前臂来不及回血',
        detail: `线路平均间隔约 ${Math.round(avgRestSec)} 秒。冲刺上限难度时，磷酸原系统恢复需要 2~3 分钟；拉长休息能明显提高单次尝试质量。`,
        tag: '注意',
        metric: `间隔 ${Math.round(avgRestSec)}s`,
      });
    } else if (avgRestSec >= 110 && avgRestSec <= 300) {
      movementAnalysis.push({
        id: 'rest-rhythm',
        category: '休息节律',
        title: '科学间歇窗口，单次上墙质量高',
        detail: `平均每条线间隔约 ${(avgRestSec / 60).toFixed(1)} 分钟，既避免了冷身，又给了前臂和指屈肌充分恢复时间。`,
        tag: '优势',
        metric: `休 ${(avgRestSec / 60).toFixed(1)}m`,
      });
    }
  }

  // 4) 体感校准与视频动作节奏
  const hardCount = session.climbs.filter((c) => c.feel === 'hard').length;
  const softCount = session.climbs.filter((c) => c.feel === 'soft').length;
  if (hardCount >= 2 || softCount >= 2) {
    movementAnalysis.push({
      id: 'feel-calibration',
      category: '风格与体感',
      title: hardCount > softCount ? '本场线路偏硬，偏向力量/小点考验' : '本场体感顺手，技术风格高度匹配',
      detail:
        hardCount > softCount
          ? `本场标出 ${hardCount} 条「偏硬」线路，大概率涉及反手/小边/大仰角难点，可优先挑出 1 条留作下场攻坚项目线。`
          : `有 ${softCount} 条线路体感「偏软」，说明当前级别基础已扎实，下场可以果断往上探 +1 级。`,
      tag: hardCount > softCount ? '注意' : '突破',
    });
  } else if (sessionVideos.length > 0) {
    movementAnalysis.push({
      id: 'video-cadence',
      category: '视频动作复盘',
      title: `已关联 ${linkedVideos.length}/${sessionVideos.length} 段攀爬视频`,
      detail:
        avgVideoDur !== null
          ? `平均单段视频约 ${avgVideoDur} 秒${avgVideoDur >= 32 ? '，偏向长线耐力与平衡控制，复盘时重点关注换脚与直臂省力点。' : '，节奏偏短平快，复盘时重点看起跳瞬间的发力方向与精准落点。'}`
          : '建议在详情页点「自动关联视频」，把拍摄片段按时间轴绑定到每条线，形成可回溯动作档案。',
      tag: '优势',
      metric: `${sessionVideos.length} 段视频`,
    });
  }

  if (movementAnalysis.length === 0) {
    movementAnalysis.push({
      id: 'starter-log',
      category: '数据整理',
      title: '体能出勤已建档，补录线路解锁深度动作分析',
      detail: '目前已有手表出勤与体能基础数据，补录几条本场爬过的 V 级线路即可解锁发力效率与成长曲线评估。',
      tag: '注意',
    });
  }

  // 四维成长评估雷达 (0-100)
  const isNewPeak =
    st.hardestSend !== null && histMaxGrade !== null && st.hardestSend > histMaxGrade;
  const peakScore =
    st.hardestSend === null
      ? 35
      : clamp(
          Math.round(
            52 +
              st.hardestSend * 6 +
              (isNewPeak ? 16 : histAvgHardest !== null ? (st.hardestSend - histAvgHardest) * 10 : 0),
          ),
          35,
          100,
        );
  const peakDelta =
    st.hardestSend === null
      ? '待完攀'
      : isNewPeak
        ? `创个人新高 ${gradeLabel(st.hardestSend)}`
        : histAvgHardest !== null
          ? `${st.hardestSend >= histAvgHardest ? '+' : ''}${(st.hardestSend - histAvgHardest).toFixed(1)} 级 vs 均值`
          : `最高 ${gradeLabel(st.hardestSend)}`;

  const flashScore =
    st.count === 0 ? 40 : clamp(Math.round(45 + st.flashRate * 55), 35, 100);
  const flashDelta =
    histAvgFlashRate !== null && st.count > 0
      ? `${st.flashRate >= histAvgFlashRate ? '+' : ''}${Math.round((st.flashRate - histAvgFlashRate) * 100)}% vs 均值`
      : `本场 ${flashRatePct}%`;

  const enduranceBase =
    st.sends * 5 + (session.watch?.calories ? Math.min(24, session.watch.calories / 22) : durationMin / 4);
  const enduranceScore = clamp(Math.round(35 + enduranceBase), 35, 100);
  const enduranceDelta =
    histAvgVolume !== null
      ? `${st.sends >= histAvgVolume ? '+' : ''}${(st.sends - histAvgVolume).toFixed(1)} 条完攀 vs 均值`
      : `${durationMin} 分钟 · ${st.sends} 完攀`;

  const multiTrySends = session.climbs.filter((c) => c.result === 'send' && c.attempts >= 2).length;
  const gritScore = clamp(
    Math.round(48 + multiTrySends * 11 + Math.min(18, st.projects * 6) + (st.sendRate >= 0.7 ? 10 : 0)),
    35,
    100,
  );
  const gritDelta =
    multiTrySends > 0
      ? `攻坚拿下 ${multiTrySends} 条`
      : st.projects > 0
        ? `在磨 ${st.projects} 条项目线`
        : '流畅通关';

  const axes: GrowthAxis[] = [
    { key: 'peak', label: '上限突破', score: peakScore, deltaLabel: peakDelta },
    { key: 'flash', label: '一击读线', score: flashScore, deltaLabel: flashDelta },
    { key: 'endurance', label: '续航耐力', score: enduranceScore, deltaLabel: enduranceDelta },
    { key: 'grit', label: '攻坚韧性', score: gritScore, deltaLabel: gritDelta },
  ];

  const overallScore = Math.round(
    peakScore * 0.3 + flashScore * 0.25 + enduranceScore * 0.25 + gritScore * 0.2,
  );

  let badgeTitle = '稳健拉练场';
  if (isNewPeak) badgeTitle = '巅峰突破场';
  else if (st.count >= 5 && flashRatePct >= 55) badgeTitle = '读线大师场';
  else if (st.sends >= 10 || (session.watch?.calories ?? 0) >= 480) badgeTitle = '高燃耐力场';
  else if (multiTrySends >= 3 || st.projects >= 3) badgeTitle = '硬核攻坚场';
  else if (st.count <= 3) badgeTitle = '轻量热身场';

  const gymPart = session.gym ? `在 ${session.gym} ` : '';
  const watchPart = session.watch?.avgHr
    ? `，手表记录均心 ${session.watch.avgHr} bpm${session.watch.calories ? ` / ${session.watch.calories} kcal` : ''}`
    : '';
  const headline =
    st.count > 0
      ? `${gymPart}历时 ${formatDuration(durMs)}，完成 ${st.sends}/${st.count} 条线路（FLASH ${st.flashes} 条${st.hardestSend !== null ? `，最高 ${gradeLabel(st.hardestSend)}` : ''}）${watchPart}。`
      : `${gymPart}已完成 ${formatDuration(durMs)} 攀岩训练${watchPart}，随时补录线路即可生成更细粒度动作复盘。`;

  const growthSummary =
    baseline.length === 0
      ? '这是你的首批 AI 评估基线场次，继续积累 2~3 场后将自动开启跨场次成长趋势对比。'
      : isNewPeak
        ? `对比近 ${baseline.length} 场基线，你成功刷新了最高完攀纪录（${gradeLabel(st.hardestSend!)}），整体技术与体能处于上升窗口。`
        : overallScore >= 78
          ? `对比近 ${baseline.length} 场基线，本场综合效率高于平均水准，节奏控制与完攀转化都很稳。`
          : `对比近 ${baseline.length} 场基线，本场更偏蓄力与试错积累，建议保持规律休息让指力超量恢复。`;

  // 下次训练处方（2~3 条精准建议）
  const prescriptions: string[] = [];
  if (st.hardestSend !== null) {
    const warmGrade = Math.max(0, st.hardestSend - 2);
    prescriptions.push(
      `热身建议：前 15 分钟用 ${gradeLabel(warmGrade)} 及以下线路做「静脚无声踩点」，重点唤醒脚感与核心张力。`,
    );
  } else {
    prescriptions.push('热身建议：先完成 4~5 条简单线充分活动肩袖与指关节，再逐步抬高难度。');
  }

  if (avgRestSec !== null && avgRestSec < 95) {
    prescriptions.push('节律处方：挑战上限级别时，严格开启手表 2.5~3 分钟休息倒计时，减少泵臂无效掉线。');
  } else if (st.projects > 0) {
    prescriptions.push(
      `攻坚处方：下场趁体能最满的前 40 分钟，优先攻克今天留下的 ${st.projects} 条在磨项目线，重点拆解核心难点动作。`,
    );
  } else if (st.hardestSend !== null && flashRatePct >= 50) {
    prescriptions.push(
      `进阶处方：当前级别控制力很稳，下场可刻意尝试 2~3 条 ${gradeLabel(Math.min(12, st.hardestSend + 1))} 线路拓展动作库。`,
    );
  } else {
    prescriptions.push('动作处方：每条新线起攀前花 20 秒完整读线，默演脚点顺序与双手切换再离地。');
  }

  if (session.watch?.avgHr && session.watch.avgHr >= 145) {
    prescriptions.push('恢复处方：本场心肺与前臂负荷较大，赛后做好前臂伸肌拉伸与至少 48 小时指力恢复。');
  } else if (sessionVideos.length === 0 && st.count >= 3) {
    prescriptions.push('复盘处方：下场对最难的 1~2 条线架手机录个短视频，同步后按时间轴自动挂靠线路更易发现重心偏差。');
  }

  return {
    overallScore,
    badgeTitle,
    headline,
    synthesis: {
      durationMin,
      climbsCount: st.count,
      sendsCount: st.sends,
      flashesCount: st.flashes,
      projectsCount: st.projects,
      totalAttempts: st.attempts,
      sendRatePct,
      flashRatePct,
      attemptsPerSend: st.attemptsPerSend !== null ? Number(st.attemptsPerSend.toFixed(1)) : null,
      climbsPerHour,
      hardestSend: st.hardestSend,
      avgSendGrade: st.avgSendGrade !== null ? Number(st.avgSendGrade.toFixed(1)) : null,
      avgRestSec,
      phases,
      hrZones,
    },
    movementAnalysis,
    growth: {
      baselineCount: baseline.length,
      summary: growthSummary,
      axes,
    },
    prescriptions,
    videoSummary: {
      total: sessionVideos.length,
      linked: linkedVideos.length,
      unlinked: Math.max(0, sessionVideos.length - linkedVideos.length),
      avgDurationSec: avgVideoDur,
    },
  };
}

/** 生成可一键复制分享的完整 AI 攀岩战报文本 */
export function formatAiReportText(report: AiClimbingReport, session: Session): string {
  const lines: string[] = [
    `【蕉跃 · SEND IT. AI 攀岩战报】`,
    `${session.date} · ${session.gym || '室内抱石'} · ${report.badgeTitle}（${report.overallScore}分）`,
    report.headline,
    '',
    '▎四维成长评估',
    ...report.growth.axes.map((a) => `- ${a.label}：${a.score}分（${a.deltaLabel}）`),
    '',
    '▎AI 动作与体能诊断',
    ...report.movementAnalysis.map((m) => `- [${m.tag}] ${m.title}：${m.detail}`),
    '',
    '▎下次训练处方',
    ...report.prescriptions.map((p, i) => `${i + 1}. ${p}`),
  ];
  return lines.join('\n');
}
