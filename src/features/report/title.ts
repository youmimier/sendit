import type { Session } from '@/types';
import type { MonthStats } from '@/lib/stats';

// 月度称号规则。纯函数、可单测(title.test.ts)。
// 文案语气:年轻 + 一点自嘲;规则顺序即优先级,先命中先返回。

export type TitleTone = 'neon' | 'orange' | 'blue' | 'paper';

export interface MonthTitle {
  id: string;
  /** 中文名 */
  name: string;
  /** 英文名(海报用) */
  en: string;
  desc: string;
  tone: TitleTone;
}

const TITLES: Record<string, MonthTitle> = {
  idle: {
    id: 'idle',
    name: '沉睡的岩点',
    en: 'OFF THE WALL',
    desc: '这个月墙把你忘了。下个月记得找回来。',
    tone: 'paper',
  },
  flashKing: {
    id: 'flash-king',
    name: 'FLASH 狂魔',
    en: 'FLASH FREAK',
    desc: '第一把就完事,岩点都来不及喊疼。',
    tone: 'neon',
  },
  gradeHunter: {
    id: 'grade-hunter',
    name: 'V 级攀登者',
    en: 'GRADE HUNTER',
    desc: '难度条被你往上拽了一格,别停。',
    tone: 'orange',
  },
  slowBurn: {
    id: 'slow-burn',
    name: '慢热玩家',
    en: 'SLOW BURN',
    desc: '别人走了你还在磨。钉子户最怕你。',
    tone: 'blue',
  },
  wallBee: {
    id: 'wall-bee',
    name: '勤劳岩蜂',
    en: 'WALL BEE',
    desc: '这个月你几乎住在墙上,岩馆老板都认识你了。',
    tone: 'neon',
  },
  reaper: {
    id: 'reaper',
    name: '线路收割机',
    en: 'SEND MACHINE',
    desc: '上手就是收,完攀率高得不讲道理。',
    tone: 'orange',
  },
  chill: {
    id: 'chill',
    name: '佛系玩家',
    en: 'CHILL CLIMBER',
    desc: '爬得不多,但每次都很开心。这就够了。',
    tone: 'paper',
  },
  steady: {
    id: 'steady',
    name: '稳定输出',
    en: 'STEADY',
    desc: '没有奇迹,只有一次次去。稳稳地涨。',
    tone: 'blue',
  },
};

export const ALL_TITLES = TITLES;

/**
 * 月度称号。判定顺序:
 * 无记录 → FLASH 狂魔 → V 级攀登者 → 慢热玩家 → 勤劳岩蜂 → 线路收割机 → 佛系玩家 → 稳定输出。
 */
export function monthTitle(s: MonthStats): MonthTitle {
  if (s.climbs === 0) return TITLES.idle;
  if (s.flashes >= 10 || (s.flashes >= 5 && s.flashRate >= 0.3)) return TITLES.flashKing;
  if ((s.hardestSend ?? -1) >= 7) return TITLES.gradeHunter;
  if ((s.grindiest?.attempts ?? 0) >= 10) return TITLES.slowBurn;
  if (s.sessions >= 12) return TITLES.wallBee;
  if (s.sendRate >= 0.75 && s.climbs >= 20) return TITLES.reaper;
  if (s.climbs <= 5) return TITLES.chill;
  return TITLES.steady;
}

/** 单次 Session 海报用的轻量称号(不依赖 MonthStats)。 */
export function sessionTitle(session: Session): MonthTitle {
  const climbs = session.climbs;
  const done = climbs.filter((c) => c.result !== 'project');
  const flashes = climbs.filter((c) => c.result === 'flash').length;
  const sends = climbs.filter((c) => c.result === 'send');
  const hardest = done.reduce((m, c) => Math.max(m, c.grade), -1);
  const sendRate = climbs.length ? done.length / climbs.length : 0;
  const maxAttempts = sends.reduce((m, c) => Math.max(m, c.attempts), 0);

  if (climbs.length === 0) return TITLES.idle;
  if (flashes >= 3 && flashes / climbs.length >= 0.3) return TITLES.flashKing;
  if (hardest >= 7) return TITLES.gradeHunter;
  if (maxAttempts >= 10) return TITLES.slowBurn;
  if (climbs.length >= 12) return TITLES.wallBee;
  if (sendRate >= 0.75 && climbs.length >= 6) return TITLES.reaper;
  if (climbs.length <= 2) return TITLES.chill;
  return TITLES.steady;
}
