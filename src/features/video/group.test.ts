import { describe, it, expect } from 'vitest';
import type { Climb, Session, VideoClip } from '@/types';
import { groupVideos } from './group';

const session = (over: Partial<Session> & Pick<Session, 'id' | 'date'>): Session => ({
  startedAt: Date.parse(`${over.date}T10:00:00`),
  climbs: [],
  ...over,
});

const clip = (over: Partial<VideoClip> & Pick<VideoClip, 'id' | 'sessionId'>): VideoClip => ({
  createdAt: 0,
  sizeBytes: 1024,
  mime: 'video/mp4',
  ...over,
});

describe('groupVideos', () => {
  it('没有视频时返回空数组', () => {
    expect(groupVideos([], [])).toEqual([]);
  });

  it('按月分组,月按倒序,同月不同日分开,日内按 createdAt 倒序', () => {
    const sessions = [
      session({ id: 's1', date: '2026-12-03', gym: '岩时' }),
      session({ id: 's2', date: '2026-12-11', gym: '岩时' }),
      session({ id: 's3', date: '2026-11-30', gym: '奥莱' }),
    ];
    const videos = [
      clip({ id: 'a', sessionId: 's1', createdAt: 100 }),
      clip({ id: 'b', sessionId: 's1', createdAt: 200 }),
      clip({ id: 'c', sessionId: 's2', createdAt: 300 }),
      clip({ id: 'd', sessionId: 's3', createdAt: 400 }),
    ];
    const months = groupVideos(videos, sessions);
    expect(months.map((m) => m.ym)).toEqual(['2026-12', '2026-11']);
    expect(months[0].count).toBe(3);
    expect(months[0].days.map((d) => d.date)).toEqual(['2026-12-11', '2026-12-03']);
    expect(months[0].days[1].items.map((i) => i.clip.id)).toEqual(['b', 'a']);
    expect(months[0].days[0].gym).toBe('岩时');
  });

  it('同一天不同岩馆分成两组,各自带 gym', () => {
    const sessions = [
      session({ id: 's1', date: '2026-12-03', gym: '岩时' }),
      session({ id: 's2', date: '2026-12-03', gym: '奥莱' }),
    ];
    const videos = [clip({ id: 'a', sessionId: 's1' }), clip({ id: 'b', sessionId: 's2' })];
    const days = groupVideos(videos, sessions)[0].days;
    expect(days).toHaveLength(2);
    expect(days.map((d) => d.gym)).toEqual(['岩时', '奥莱']);
    expect(days.map((d) => d.items[0].clip.id)).toEqual(['a', 'b']);
  });

  it('找不到 session 时用 createdAt 兜底,不丢视频', () => {
    const months = groupVideos([clip({ id: 'x', sessionId: 'gone', createdAt: Date.parse('2026-10-09T08:00:00') })], []);
    expect(months).toHaveLength(1);
    expect(months[0].ym).toBe('2026-10');
    expect(months[0].days[0].gym).toBeUndefined();
  });

  it('线路成功后带出 grade;climbId 指向不存在的线路时 grade 为空', () => {
    const climbs: Climb[] = [
      { id: 'c1', sessionId: 's1', grade: 5, attempts: 1, result: 'send', createdAt: 1 },
    ];
    const sessions = [session({ id: 's1', date: '2026-12-03', gym: '岩时', climbs })];
    const videos = [
      clip({ id: 'a', sessionId: 's1', climbId: 'c1' }),
      clip({ id: 'b', sessionId: 's1', climbId: 'gone' }),
    ];
    const items = groupVideos(videos, sessions)[0].days[0].items;
    expect(items.map((i) => i.grade)).toEqual([5, undefined]);
  });
});
