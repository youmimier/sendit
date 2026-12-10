import { describe, expect, it } from 'vitest';
import type { Session } from '@/types';
import {
  buildShareUrl,
  decodeSharedSession,
  encodeSharedSession,
  extractShareTokenFromHash,
} from './shareLink';

function makeSession(climbCount = 5): Session {
  const climbs = Array.from({ length: climbCount }, (_, i) => ({
    id: `c_${i}`,
    sessionId: 's_1',
    grade: (i % 7) as number,
    result: (i % 3 === 0 ? 'flash' : i % 3 === 1 ? 'send' : 'project') as 'flash' | 'send' | 'project',
    attempts: i % 3 === 0 ? 1 : (i % 4) + 2,
    holdColor: i % 2 === 0 ? ('yellow' as const) : ('blue' as const),
    name: i === 0 ? '香蕉顶棚黄线' : undefined,
    starred: i === 2 ? true : undefined,
    createdAt: 1_700_000_000_000 + i * 1000,
  }));
  return {
    id: 's_1',
    date: '2026-12-10',
    startedAt: 1_700_000_000_000,
    endedAt: 1_700_000_000_000 + 95 * 60_000,
    gym: '香蕉攀岩·深圳南山万象天地店',
    note: '今天手感在线，终于磨开黄 V5！',
    climbs,
  };
}

describe('shareLink — 免后端只读战绩分享链接', () => {
  it('往返编码/解码中文岩馆、备注、线路颜色、名称与标星完整保真', () => {
    const s = makeSession(6);
    const token = encodeSharedSession(s);
    const decoded = decodeSharedSession(token);
    expect(decoded).not.toBeNull();
    expect(decoded!.version).toBe(1);
    expect(decoded!.date).toBe('2026-12-10');
    expect(decoded!.gym).toBe('香蕉攀岩·深圳南山万象天地店');
    expect(decoded!.note).toBe('今天手感在线，终于磨开黄 V5！');
    expect(decoded!.durationMin).toBe(95);
    expect(decoded!.climbs).toHaveLength(6);
    expect(decoded!.climbs[0]).toEqual({
      grade: 0,
      result: 'flash',
      attempts: 1,
      holdColor: 'yellow',
      name: '香蕉顶棚黄线',
    });
    expect(decoded!.climbs[2].starred).toBe(true);
    expect(decoded!.climbs[2].result).toBe('project');
  });

  it('实测 30 条线路场次的分享 URL 长度远低于 2000 字符（兼容微信与 iOS Safari）', () => {
    const url = buildShareUrl(makeSession(30), 'https://youmimier.github.io', '/sendit/');
    expect(url.startsWith('https://youmimier.github.io/sendit/#share=')).toBe(true);
    expect(url.length).toBeLessThan(1200);
    const token = extractShareTokenFromHash(url.slice(url.indexOf('#')));
    expect(token).not.toBeNull();
    const decoded = decodeSharedSession(token!);
    expect(decoded?.climbs).toHaveLength(30);
  });

  it('超过 80 条线路时优雅截断并保留 totalClimbs 计数', () => {
    const s = makeSession(95);
    const decoded = decodeSharedSession(encodeSharedSession(s));
    expect(decoded).not.toBeNull();
    expect(decoded!.climbs).toHaveLength(80);
    expect(decoded!.totalClimbs).toBe(95);
  });

  it('对损坏、空串、越界难度、未知版本的 token 严格返回 null 且不抛错', () => {
    expect(decodeSharedSession('')).toBeNull();
    expect(decodeSharedSession('!!!not-base64!!!')).toBeNull();
    expect(decodeSharedSession('e30')).toBeNull(); // "{}"
    expect(decodeSharedSession('a'.repeat(9000))).toBeNull();
    // 越界 grade = 99
    const badGrade = btoa(JSON.stringify({ v: 1, d: '2026-12-10', c: [[99, 0, 1]] }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(decodeSharedSession(badGrade)).toBeNull();
    // 未知版本 v = 2
    const badVer = btoa(JSON.stringify({ v: 2, d: '2026-12-10', c: [] }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(decodeSharedSession(badVer)).toBeNull();
  });

  it('extractShareTokenFromHash 正确识别 #share= 片段并忽略其它 hash', () => {
    expect(extractShareTokenFromHash('#share=abc_123-XYZ')).toBe('abc_123-XYZ');
    expect(extractShareTokenFromHash('#share=')).toBeNull();
    expect(extractShareTokenFromHash('#section-2')).toBeNull();
    expect(extractShareTokenFromHash('')).toBeNull();
  });
});
