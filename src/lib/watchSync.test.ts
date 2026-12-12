import { describe, expect, it } from 'vitest';
import type { Climb, Session, VideoClip } from '@/types';
import { parseHeartRateMeasurement } from './watchBle';
import {
  computeWatchFingerprint,
  dedupeIncomingClimbs,
  downsampleHrTimeline,
  findAutoVideoLinks,
  findWatchSyncConflict,
  matchVideoTimestampToSession,
  mergeWatchMetrics,
} from './watchSync';

describe('watchBle parseHeartRateMeasurement', () => {
  it('parses UINT8 heart rate and sensor contact flags', () => {
    const buf = new ArrayBuffer(2);
    const view = new DataView(buf);
    view.setUint8(0, 0b0000_0110); // UINT8 + contact supported + contact detected
    view.setUint8(1, 148);
    expect(parseHeartRateMeasurement(view)).toEqual({ bpm: 148, sensorContact: true });
  });

  it('parses UINT16 heart rate', () => {
    const buf = new ArrayBuffer(3);
    const view = new DataView(buf);
    view.setUint8(0, 0b0000_0001); // UINT16
    view.setUint16(1, 172, true);
    expect(parseHeartRateMeasurement(view)).toEqual({ bpm: 172, sensorContact: undefined });
  });

  it('rejects out-of-range or truncated buffers', () => {
    const small = new DataView(new ArrayBuffer(1));
    expect(parseHeartRateMeasurement(small)).toBeNull();
    const weird = new DataView(new ArrayBuffer(2));
    weird.setUint8(0, 0);
    weird.setUint8(1, 12);
    expect(parseHeartRateMeasurement(weird)).toBeNull();
  });
});

describe('watchSync deduplication & merging', () => {
  const baseStart = Date.parse('2026-12-12T10:00:00.000Z');
  const baseEnd = baseStart + 5400_000;

  const mkSession = (overrides?: Partial<Session>): Session => ({
    id: 's1',
    date: '2026-12-12',
    startedAt: baseStart,
    endedAt: baseEnd,
    gym: '香蕉攀岩 后海汇店',
    climbs: [],
    watch: {
      source: 'garmin',
      avgHr: 138,
      maxHr: 170,
      calories: 420,
      durationSec: 5400,
      syncFingerprint: computeWatchFingerprint({
        source: 'garmin',
        startedAt: baseStart,
        endedAt: baseEnd,
        gym: '香蕉攀岩 后海汇店',
      }),
    },
    ...overrides,
  });

  it('detects exact duplicate via fingerprint', () => {
    const existing = [mkSession()];
    const conflict = findWatchSyncConflict(existing, {
      date: '2026-12-12',
      startedAt: baseStart + 45_000,
      endedAt: baseEnd + 45_000,
      gym: '香蕉攀岩 后海汇店',
      watch: { source: 'garmin', avgHr: 138, durationSec: 5400 },
    });
    expect(conflict?.kind).toBe('duplicate');
    expect(conflict?.session.id).toBe('s1');
  });

  it('detects overlapping phone session without watch data for smart merge', () => {
    const manual = mkSession({ watch: undefined });
    const conflict = findWatchSyncConflict([manual], {
      date: '2026-12-12',
      startedAt: baseStart + 10 * 60_000,
      endedAt: baseEnd + 5 * 60_000,
      gym: '香蕉攀岩 后海汇店',
      watch: { source: 'apple', avgHr: 135, durationSec: 5100 },
    });
    expect(conflict?.kind).toBe('overlap');
    expect(conflict?.session.id).toBe('s1');
  });

  it('does not merge overlapping sessions from two explicitly different gyms', () => {
    const s1 = mkSession({ watch: undefined, gym: '后海汇店' });
    const conflict = findWatchSyncConflict([s1], {
      date: '2026-12-12',
      startedAt: baseStart + 10 * 60_000,
      endedAt: baseEnd,
      gym: '望京店',
      watch: { source: 'apple', avgHr: 135, durationSec: 5100 },
    });
    expect(conflict).toBeNull();
  });

  it('dedupes incoming climbs by watchClimbId and 90s time window', () => {
    const existing: Climb[] = [
      {
        id: 'c1',
        sessionId: 's1',
        grade: 4,
        attempts: 1,
        result: 'flash',
        watchClimbId: 'wc-1',
        createdAt: baseStart + 600_000,
      },
      {
        id: 'c2',
        sessionId: 's1',
        grade: 5,
        attempts: 3,
        result: 'send',
        createdAt: baseStart + 1200_000,
      },
    ];

    const res = dedupeIncomingClimbs(existing, [
      { grade: 4, attempts: 1, result: 'flash', watchClimbId: 'wc-1', createdAt: baseStart + 600_000 },
      { grade: 5, attempts: 3, result: 'send', createdAt: baseStart + 1230_000 }, // 30s delta -> dup
      { grade: 6, attempts: 2, result: 'project', watchClimbId: 'wc-3', createdAt: baseStart + 1800_000 },
    ]);

    expect(res.skipped).toBe(2);
    expect(res.unique).toHaveLength(1);
    expect(res.unique[0].grade).toBe(6);
  });

  it('downsamples HR timeline to maxPoints', () => {
    const pts = Array.from({ length: 120 }, (_, i) => ({ offsetSec: i * 30, bpm: 110 + (i % 50) }));
    const out = downsampleHrTimeline(pts, 48);
    expect(out).toHaveLength(48);
    expect(out[0].offsetSec).toBe(0);
    expect(out[47].offsetSec).toBe(119 * 30);
  });

  it('merges WatchMetrics keeping richest values', () => {
    const merged = mergeWatchMetrics(
      { source: 'apple', avgHr: 130, maxHr: 162, calories: 380 },
      { source: 'apple', maxHr: 170, elevationGainM: 52, durationSec: 5400 },
    );
    expect(merged.avgHr).toBe(130);
    expect(merged.maxHr).toBe(170);
    expect(merged.calories).toBe(380);
    expect(merged.elevationGainM).toBe(52);
  });
});

describe('watchSync video auto-association', () => {
  const start = Date.parse('2026-12-12T10:00:00.000Z');
  const session: Session = {
    id: 's-vid',
    date: '2026-12-12',
    startedAt: start,
    endedAt: start + 5400_000,
    gym: '香蕉攀岩 后海汇店',
    climbs: [
      { id: 'c-a', sessionId: 's-vid', grade: 3, attempts: 1, result: 'flash', createdAt: start + 10 * 60_000 },
      { id: 'c-b', sessionId: 's-vid', grade: 5, attempts: 3, result: 'send', createdAt: start + 35 * 60_000 },
    ],
  };

  it('matches video timestamp to nearest climb within 8 minutes', () => {
    const match = matchVideoTimestampToSession([session], start + 36 * 60_000);
    expect(match?.sessionId).toBe('s-vid');
    expect(match?.climbId).toBe('c-b');
  });

  it('auto-links unlinked session videos to nearest climbs', () => {
    const videos: VideoClip[] = [
      { id: 'v1', sessionId: 's-vid', createdAt: start + 11 * 60_000, sizeBytes: 1000, mime: 'video/mp4' },
      { id: 'v2', sessionId: 's-vid', climbId: 'c-a', createdAt: start + 12 * 60_000, sizeBytes: 1000, mime: 'video/mp4' },
      { id: 'v3', sessionId: 's-vid', createdAt: start + 80 * 60_000, sizeBytes: 1000, mime: 'video/mp4' },
    ];
    const links = findAutoVideoLinks(session, videos);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ videoId: 'v1', climbId: 'c-a' });
  });
});
