// 相册自动整理:月 → 日/岩馆。纯函数,便于单测。
// 视频自己不带 gym/date,靠 sessionId 去 sessions 里找(复用已有记录,不让用户手动建相册)。

import type { Session, VideoClip } from '@/types';
import { toDateStr } from '@/lib/date';

export interface VideoItem {
  clip: VideoClip;
  /** 'YYYY-MM-DD' */
  date: string;
  gym?: string;
  grade?: number;
  /** 线路名/编号(线路记录里填了才有) */
  climbName?: string;
}

export interface VideoDay {
  /** 'YYYY-MM-DD' */
  date: string;
  gym?: string;
  items: VideoItem[];
}

export interface VideoMonth {
  /** 'YYYY-MM' */
  ym: string;
  days: VideoDay[];
  count: number;
}

function dateOf(clip: VideoClip, session?: Session): string {
  if (session) return session.date;
  return toDateStr(new Date(clip.createdAt));
}

/**
 * 按月、日、岩馆归档。月与日都按时间倒序;每条视频的 createdAt 倒序。
 * 找不到 session 的视频(理论上不该有)用 createdAt 的日期兜底,不会被丢掉。
 */
export function groupVideos(videos: VideoClip[], sessions: Session[]): VideoMonth[] {
  const bySession = new Map(sessions.map((x) => [x.id, x]));
  const climbs = new Map(sessions.flatMap((x) => x.climbs).map((c) => [c.id, c]));

  const months = new Map<string, Map<string, VideoDay>>();
  for (const clip of videos) {
    const session = bySession.get(clip.sessionId);
    const date = dateOf(clip, session);
    const ym = date.slice(0, 7);
    const climb = clip.climbId ? climbs.get(clip.climbId) : undefined;

    let days = months.get(ym);
    if (!days) {
      days = new Map();
      months.set(ym, days);
    }
    // 同一天不同岩馆分开成组:一次攀岩只在同一个馆
    const dayKey = `${date}|${session?.gym ?? ''}`;
    let day = days.get(dayKey);
    if (!day) {
      day = { date, gym: session?.gym, items: [] };
      days.set(dayKey, day);
    }
    day.items.push({ clip, date, gym: session?.gym, grade: climb?.grade, climbName: climb?.name });
  }

  return [...months.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([ym, days]) => {
      const list = [...days.values()]
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .map((d) => ({ ...d, items: d.items.slice().sort((a, b) => b.clip.createdAt - a.clip.createdAt) }));
      return { ym, days: list, count: list.reduce((n, d) => n + d.items.length, 0) };
    });
}
