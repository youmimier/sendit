import { describe, expect, it } from 'vitest';
import type { Session, VideoClip } from '@/types';
import { formatAiReportText, generateAiClimbingReport } from './aiCoach';

describe('aiCoach generateAiClimbingReport', () => {
  const baseStart = Date.parse('2026-12-12T10:00:00.000Z');

  const priorSession: Session = {
    id: 's-prev',
    date: '2026-12-08',
    startedAt: baseStart - 4 * 86_400_000,
    endedAt: baseStart - 4 * 86_400_000 + 4800_000,
    gym: '香蕉攀岩 后海汇店',
    watch: { source: 'apple', avgHr: 144, maxHr: 174, calories: 410, durationSec: 4800 },
    climbs: [
      { id: 'p1', sessionId: 's-prev', grade: 2, attempts: 1, result: 'flash', createdAt: baseStart - 4 * 86_400_000 + 600_000 },
      { id: 'p2', sessionId: 's-prev', grade: 3, attempts: 2, result: 'send', createdAt: baseStart - 4 * 86_400_000 + 1400_000 },
      { id: 'p3', sessionId: 's-prev', grade: 4, attempts: 3, result: 'send', createdAt: baseStart - 4 * 86_400_000 + 2200_000 },
    ],
  };

  const currentSession: Session = {
    id: 's-now',
    date: '2026-12-12',
    startedAt: baseStart,
    endedAt: baseStart + 5400_000,
    gym: '香蕉攀岩 后海汇店',
    watch: {
      source: 'garmin',
      avgHr: 136,
      maxHr: 171,
      calories: 465,
      elevationGainM: 54,
      durationSec: 5400,
      hrTimeline: [
        { offsetSec: 0, bpm: 108 },
        { offsetSec: 900, bpm: 132 },
        { offsetSec: 1800, bpm: 158 },
        { offsetSec: 2700, bpm: 171 },
        { offsetSec: 3600, bpm: 145 },
        { offsetSec: 4500, bpm: 126 },
      ],
    },
    climbs: [
      { id: 'c1', sessionId: 's-now', grade: 2, attempts: 1, result: 'flash', restSec: 120, createdAt: baseStart + 5 * 60_000 },
      { id: 'c2', sessionId: 's-now', grade: 3, attempts: 1, result: 'flash', restSec: 140, createdAt: baseStart + 12 * 60_000 },
      { id: 'c3', sessionId: 's-now', grade: 4, attempts: 1, result: 'flash', restSec: 160, createdAt: baseStart + 25 * 60_000 },
      { id: 'c4', sessionId: 's-now', grade: 5, attempts: 3, result: 'send', restSec: 180, createdAt: baseStart + 42 * 60_000 },
      { id: 'c5', sessionId: 's-now', grade: 6, attempts: 4, result: 'project', restSec: 190, createdAt: baseStart + 65 * 60_000 },
    ],
  };

  it('computes peak breakthrough, HR zones, 4 growth axes, and shareable text', () => {
    const videos: VideoClip[] = [
      { id: 'v1', sessionId: 's-now', climbId: 'c4', createdAt: baseStart + 42 * 60_000, sizeBytes: 5000, mime: 'video/mp4', durationSec: 28 },
    ];
    const report = generateAiClimbingReport(currentSession, [currentSession, priorSession], videos);

    expect(report.badgeTitle).toBe('巅峰突破场');
    expect(report.overallScore).toBeGreaterThanOrEqual(70);
    expect(report.synthesis.hardestSend).toBe(5);
    expect(report.synthesis.flashesCount).toBe(3);
    expect(report.synthesis.phases).toHaveLength(3);
    expect(report.synthesis.hrZones).toHaveLength(5);
    expect(report.synthesis.hrZones.reduce((s, z) => s + z.pct, 0)).toBeGreaterThanOrEqual(98);
    expect(report.growth.axes).toHaveLength(4);
    expect(report.growth.axes[0].deltaLabel).toContain('V5');
    expect(report.movementAnalysis.some((m) => m.id === 'cardiac-economy' && m.tag === '突破')).toBe(true);
    expect(report.prescriptions.length).toBeGreaterThanOrEqual(2);
    expect(report.videoSummary).toEqual({ total: 1, linked: 1, unlinked: 0, avgDurationSec: 28 });

    const text = formatAiReportText(report, currentSession);
    expect(text).toContain('AI 攀岩战报');
    expect(text).toContain('巅峰突破场');
  });

  it('handles watch-only session with zero climbs gracefully', () => {
    const empty: Session = {
      id: 's-empty',
      date: '2026-12-12',
      startedAt: baseStart,
      endedAt: baseStart + 3600_000,
      watch: { source: 'huawei', avgHr: 130, calories: 320, durationSec: 3600 },
      climbs: [],
    };
    const report = generateAiClimbingReport(empty, [empty], []);
    expect(report.synthesis.climbsCount).toBe(0);
    expect(report.movementAnalysis.length).toBeGreaterThan(0);
    expect(report.prescriptions.length).toBeGreaterThanOrEqual(2);
  });
});
