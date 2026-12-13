import { describe, expect, it } from 'vitest';
import type { Session } from '@/types';
import {
  buildStravaOAuthStartUrl,
  convertStravaToClimbingImport,
  convertStravaToExtendedActivity,
  ingestStravaActivities,
  mapStravaSportType,
  type StravaSummaryActivity,
} from './strava';
import type { SportActivity } from './types';

function makeRaw(overrides: Partial<StravaSummaryActivity> = {}): StravaSummaryActivity {
  return {
    id: 10001,
    name: 'Morning Run',
    type: 'Run',
    sport_type: 'Run',
    start_date: '2026-12-13T07:30:00Z',
    start_date_local: '2026-12-13T15:30:00Z',
    moving_time: 1800,
    elapsed_time: 1860,
    distance: 5200,
    total_elevation_gain: 45,
    average_speed: 2.89,
    average_cadence: 88,
    average_heartrate: 152,
    max_heartrate: 174,
    calories: 390,
    device_name: 'Garmin Forerunner 265',
    ...overrides,
  };
}

describe('Strava 云端全自动同步引擎', () => {
  it('准确映射全部 6 项运动类型（攀岩/跑步/健身/骑行/徒步/游泳）', () => {
    expect(mapStravaSportType('RockClimbing', 'Workout')).toBe('climbing');
    expect(mapStravaSportType('Workout', 'Workout', '周末抱石打卡')).toBe('climbing');
    expect(mapStravaSportType('TrailRun', 'Run')).toBe('running');
    expect(mapStravaSportType('WeightTraining', 'Workout')).toBe('fitness');
    expect(mapStravaSportType('Ride', 'Ride')).toBe('cycling');
    expect(mapStravaSportType('MountainBikeRide', 'Ride')).toBe('cycling');
    expect(mapStravaSportType('Hike', 'Hike')).toBe('hiking');
    expect(mapStravaSportType('Swim', 'Swim')).toBe('swimming');
  });

  it('正确转换 Strava 跑步、骑行、游泳与攀岩专业指标与设备溯源', () => {
    const run = convertStravaToExtendedActivity(makeRaw(), 'running');
    expect(run.sport).toBe('running');
    expect(run.date).toBe('2026-12-13');
    expect(run.sourceDetail).toBe('Strava 云同步 (#10001)');
    expect(run.watch?.source).toBe('garmin');
    expect(run.watch?.syncFingerprint).toBe('strava:10001');
    expect((run.metrics as { distanceKm: number }).distanceKm).toBe(5.2);
    expect((run.metrics as { cadenceSpm?: number }).cadenceSpm).toBe(176);

    const swim = convertStravaToExtendedActivity(
      makeRaw({ id: 10002, sport_type: 'Swim', distance: 1000, moving_time: 1500, device_name: 'Apple Watch Ultra 2' }),
      'swimming',
    );
    expect(swim.watch?.source).toBe('apple');
    expect((swim.metrics as { distanceM: number }).distanceM).toBe(1000);
    expect((swim.metrics as { laps: number }).laps).toBe(40);

    const climb = convertStravaToClimbingImport(
      makeRaw({ id: 10003, name: '香蕉攀岩', sport_type: 'RockClimbing', elapsed_time: 5400 }),
    );
    expect(climb.gym).toBe('香蕉攀岩');
    expect(climb.watch.syncFingerprint).toBe('strava:10003');
  });

  it('按 6 项运动分流并基于 strava:<id> 幂等去重，重复拉取绝不重复入库', () => {
    const climbingAdded: ReturnType<typeof convertStravaToClimbingImport>[] = [];
    const extendedAdded: ReturnType<typeof convertStravaToExtendedActivity>[] = [];

    const existingClimbing: Session[] = [
      {
        id: 's-exist',
        date: '2026-12-10',
        startedAt: 1000,
        endedAt: 5000,
        climbs: [],
        watch: { source: 'apple', syncFingerprint: 'strava:999' },
      },
    ];
    const existingExtended: SportActivity[] = [];

    const rawList: StravaSummaryActivity[] = [
      makeRaw({ id: 999, sport_type: 'RockClimbing', name: '已同步过' }),
      makeRaw({ id: 1001, sport_type: 'RockClimbing', name: '新攀岩' }),
      makeRaw({ id: 1002, sport_type: 'Run', name: '新路跑' }),
      makeRaw({ id: 1002, sport_type: 'Run', name: '批次内重复路跑' }),
    ];

    const report = ingestStravaActivities({
      rawList,
      existingClimbing,
      existingExtended,
      importClimbing: (x) => {
        climbingAdded.push(x);
        return 'new-climb';
      },
      addExtended: (x) => {
        extendedAdded.push(x);
        return { ...x, id: 'new-ext', createdAt: 1, updatedAt: 1 } as SportActivity;
      },
    });

    expect(report.totalFetched).toBe(4);
    expect(report.addedClimbing).toBe(1);
    expect(report.addedExtended).toBe(1);
    expect(report.skippedDuplicate).toBe(2);
    expect(climbingAdded).toHaveLength(1);
    expect(extendedAdded).toHaveLength(1);
  });

  it('正确构造 Cloudflare Worker OAuth 跳转链接', () => {
    const url = buildStravaOAuthStartUrl(
      'https://migo-strava.example.workers.dev/',
      'https://youmimier.github.io/sendit/sports',
    );
    expect(url).toBe(
      'https://migo-strava.example.workers.dev/oauth/start?redirect=https%3A%2F%2Fyoumimier.github.io%2Fsendit%2Fsports',
    );
  });
});
