import { describe, expect, it } from 'vitest';
import {
  ALL_SPORTS,
  analyzeAllSports,
  buildUnifiedTimeline,
  computeMultiSportProfile,
  detectSportType,
  getSportPlugin,
} from './registry';
import {
  createMultiSportWatchSample,
  haversineMeters,
  parseMultiSportWatchFile,
  parseMultiSportShortcutParams,
} from './watchParser';
import { useSportStore } from './store';
import { buildUnifiedBackupJSON, importUnifiedBackupJSON } from './cloudSync';
import { formatPace, type SportActivity } from './types';
import type { Session } from '@/types';

const GPX_RUN = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Apple Watch HealthFit">
  <trk>
    <name>奥森 5K 晨跑</name>
    <type>running</type>
    <trkseg>
      <trkpt lat="40.0100" lon="116.3900"><ele>45</ele><time>2026-12-12T07:00:00Z</time><extensions><gpxtpx:hr>148</gpxtpx:hr></extensions></trkpt>
      <trkpt lat="40.0200" lon="116.3900"><ele>52</ele><time>2026-12-12T07:06:00Z</time><extensions><gpxtpx:hr>162</gpxtpx:hr></extensions></trkpt>
    </trkseg>
  </trk>
</gpx>`;

const TCX_CYCLE = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase>
  <Activities>
    <Activity Sport="Biking">
      <Id>2026-12-12T08:00:00Z</Id>
      <Lap StartTime="2026-12-12T08:00:00Z">
        <TotalTimeSeconds>3600</TotalTimeSeconds>
        <DistanceMeters>28500</DistanceMeters>
        <Calories>640</Calories>
        <AverageHeartRateBpm><Value>142</Value></AverageHeartRateBpm>
        <MaximumHeartRateBpm><Value>171</Value></MaximumHeartRateBpm>
        <Track>
          <Trackpoint><AltitudeMeters>20</AltitudeMeters><Extensions><ns3:TPX><ns3:Watts>185</ns3:Watts></ns3:TPX></Extensions></Trackpoint>
          <Trackpoint><AltitudeMeters>145</AltitudeMeters><Extensions><ns3:TPX><ns3:Watts>215</ns3:Watts></ns3:TPX></Extensions></Trackpoint>
        </Track>
      </Lap>
      <Creator><Name>Garmin Edge 540</Name></Creator>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;

const CSV_SWIM = `日期,运动类型,时长(分钟),距离(米),平均心率,卡路里,设备
2026-12-11,游泳自由泳,35,1500,138,390,Huawei Watch GT 4`;

describe('多运动插件架构与专属指标引擎', () => {
  it('注册了完整 6 项运动且自动识别关键词准确无误', () => {
    expect(ALL_SPORTS.map((s) => s.id)).toEqual([
      'climbing',
      'running',
      'fitness',
      'cycling',
      'hiking',
      'swimming',
    ]);
    expect(detectSportType('Indoor Bouldering')).toBe('climbing');
    expect(detectSportType('Trail Running 10K')).toBe('running');
    expect(detectSportType('Strength Training 力量训练')).toBe('fitness');
    expect(detectSportType('Road Cycling 公路骑行')).toBe('cycling');
    expect(detectSportType('香山徒步登山')).toBe('hiking');
    expect(detectSportType('Pool Swimming 自由泳')).toBe('swimming');
    expect(detectSportType('unknown_thing')).toBeNull();
  });

  it('跑步/健身/骑行/徒步/游泳各自计算独立专业指标（不套用攀岩 V 级）', () => {
    const runM = getSportPlugin('running').normalizeMetrics({
      distanceKm: 10,
      durationSec: 3000,
      cadenceSpm: 178,
      runType: 'tempo',
    });
    expect(runM.paceSecPerKm).toBe(300);
    expect(formatPace(runM.paceSecPerKm)).toBe(`5'00"`);

    const fitM = getSportPlugin('fitness').normalizeMetrics({
      durationSec: 3600,
      focus: 'push',
      exercises: [
        { id: '1', name: '卧推', sets: [{ weightKg: 60, reps: 8 }, { weightKg: 60, reps: 8 }] },
      ],
      totalVolumeKg: 0,
      totalSets: 0,
      totalReps: 0,
    });
    expect(fitM.totalVolumeKg).toBe(960);
    expect(fitM.totalSets).toBe(2);
    expect(fitM.totalReps).toBe(16);

    const cycM = getSportPlugin('cycling').normalizeMetrics({
      distanceKm: 30,
      durationSec: 3600,
      avgPowerW: 200,
      rideType: 'road',
    });
    expect(cycM.avgSpeedKmh).toBe(30);

    const swimM = getSportPlugin('swimming').normalizeMetrics({
      distanceM: 0,
      durationSec: 1800,
      poolLengthM: 50,
      laps: 20,
      stroke: 'freestyle',
      swolf: 39,
    });
    expect(swimM.distanceM).toBe(1000);
    expect(swimM.paceSecPer100m).toBe(180);
    expect(formatPace(swimM.paceSecPer100m)).toBe(`3'00"`);
  });

  it('手表多格式解析自动识别运动类型、Haversine 距离、功率、爬升与来源追溯', () => {
    expect(Math.round(haversineMeters(40.01, 116.39, 40.02, 116.39))).toBeGreaterThan(1050);

    const run = parseMultiSportWatchFile('morning.gpx', GPX_RUN);
    expect(run).not.toBeNull();
    expect(run!.detectedSport).toBe('running');
    expect(run!.source).toBe('watch_gpx');
    expect(run!.sourceDetail).toContain('Apple Watch HealthFit');
    expect((run!.metrics as { distanceKm: number }).distanceKm).toBeGreaterThan(1);

    const cyc = parseMultiSportWatchFile('ride.tcx', TCX_CYCLE);
    expect(cyc).not.toBeNull();
    expect(cyc!.detectedSport).toBe('cycling');
    expect((cyc!.metrics as { distanceKm: number; avgPowerW?: number }).distanceKm).toBe(28.5);
    expect((cyc!.metrics as { avgPowerW?: number }).avgPowerW).toBe(200);
    expect(cyc!.watch.calories).toBe(640);

    const swim = parseMultiSportWatchFile('pool.csv', CSV_SWIM);
    expect(swim).not.toBeNull();
    expect(swim!.detectedSport).toBe('swimming');
    expect((swim!.metrics as { distanceM: number }).distanceM).toBe(1500);

    const sc = parseMultiSportShortcutParams(
      new URLSearchParams('watch=apple&sport=running&distance=5.5&duration=30&avgHr=155&kcal=360'),
    );
    expect(sc).not.toBeNull();
    expect(sc!.sport).toBe('running');
    expect(sc!.source).toBe('watch_shortcut');
    expect((sc!.metrics as { distanceKm: number }).distanceKm).toBe(5.5);
  });

  it('统一综合档案、时间线、AI 跨运动分析与 LWW 多设备合并同步均准确无损', () => {
    useSportStore.getState().clearAll();
    const runSample = createMultiSportWatchSample('running', 'apple');
    const fitSample = createMultiSportWatchSample('fitness', 'apple');
    const act1 = useSportStore.getState().addActivity({
      sport: 'running',
      date: runSample.date,
      startedAt: runSample.startedAt,
      endedAt: runSample.endedAt,
      location: runSample.location,
      source: runSample.source,
      sourceDetail: runSample.sourceDetail,
      watch: runSample.watch,
      metrics: runSample.metrics as never,
    });
    const act2 = useSportStore.getState().addActivity({
      sport: 'fitness',
      date: fitSample.date,
      startedAt: fitSample.startedAt,
      endedAt: fitSample.endedAt,
      location: fitSample.location,
      source: fitSample.source,
      sourceDetail: fitSample.sourceDetail,
      watch: fitSample.watch,
      metrics: fitSample.metrics as never,
    });

    const climbSessions: Session[] = [
      {
        id: 'climb-1',
        date: runSample.date,
        startedAt: Date.now() - 10_000,
        endedAt: Date.now(),
        gym: '岩时攀岩',
        climbs: [{ id: 'c1', sessionId: 'climb-1', grade: 4, attempts: 1, result: 'flash', createdAt: 1 }],
      },
    ];

    const activities = useSportStore.getState().activities;
    const profile = computeMultiSportProfile(climbSessions, activities);
    expect(profile.totalActivities).toBe(3);
    expect(profile.activeSportCount).toBe(3);
    expect(profile.perSportCounts.climbing).toBe(1);
    expect(profile.perSportCounts.running).toBe(1);
    expect(profile.perSportCounts.fitness).toBe(1);

    const timeline = buildUnifiedTimeline(climbSessions, activities, 'all');
    expect(timeline).toHaveLength(3);
    expect(buildUnifiedTimeline(climbSessions, activities, 'running')).toHaveLength(1);

    const insights = analyzeAllSports(climbSessions, activities);
    expect(insights.length).toBeGreaterThanOrEqual(3);

    // 备份与墓碑合并验证
    const backup = buildUnifiedBackupJSON();
    useSportStore.getState().removeActivity(act2.id);
    expect(useSportStore.getState().activities).toHaveLength(1);

    // 导入旧备份时，已被本机删除的 act2 应被墓碑保护不复活
    const res = importUnifiedBackupJSON(backup, 'merge');
    expect(res.ok).toBe(true);
    expect(useSportStore.getState().activities.map((a: SportActivity) => a.id)).toEqual([act1.id]);
    useSportStore.getState().clearAll();
  });
});
