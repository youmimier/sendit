import { describe, expect, it } from 'vitest';
import {
  buildWatchShortcutUrl,
  createWatchSample,
  parseWatchCSV,
  parseWatchFile,
  parseWatchGPX,
  parseWatchShortcutParams,
  parseWatchTCX,
} from './watchImport';

const SAMPLE_TCX = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase>
  <Activities>
    <Activity Sport="Bouldering">
      <Id>2026-12-12T10:30:00Z</Id>
      <Lap StartTime="2026-12-12T10:30:00Z">
        <TotalTimeSeconds>5400</TotalTimeSeconds>
        <Calories>465</Calories>
        <AverageHeartRateBpm><Value>139</Value></AverageHeartRateBpm>
        <MaximumHeartRateBpm><Value>174</Value></MaximumHeartRateBpm>
        <Track>
          <Trackpoint><AltitudeMeters>10.0</AltitudeMeters></Trackpoint>
          <Trackpoint><AltitudeMeters>14.2</AltitudeMeters></Trackpoint>
          <Trackpoint><AltitudeMeters>10.1</AltitudeMeters></Trackpoint>
          <Trackpoint><AltitudeMeters>14.5</AltitudeMeters></Trackpoint>
          <Trackpoint><AltitudeMeters>10.0</AltitudeMeters></Trackpoint>
        </Track>
      </Lap>
      <Creator><Name>Garmin fenix 7 Pro</Name></Creator>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;

const SAMPLE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Apple Watch HealthFit">
  <trk>
    <name>室内抱石训练</name>
    <trkseg>
      <trkpt lat="22.5" lon="113.9"><ele>12.0</ele><time>2026-12-12T11:00:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>128</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
      <trkpt lat="22.5" lon="113.9"><ele>16.0</ele><time>2026-12-12T11:45:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>164</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
      <trkpt lat="22.5" lon="113.9"><ele>12.0</ele><time>2026-12-12T12:20:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>140</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
    </trkseg>
  </trk>
</gpx>`;

const SAMPLE_CSV = `日期,运动类型,时长(分钟),平均心率,最高心率,卡路里,岩馆,设备
2026-12-11,室内抱石,95,135,168,420,GOAT Climbing 徐汇店,Huawei Watch GT 4`;

describe('watchImport — 运动手表多格式解析与快捷指令深链', () => {
  it('准确解析 Garmin TCX 文件的时长、心率、卡路里、爬升与估算趟数', () => {
    const parsed = parseWatchTCX(SAMPLE_TCX);
    expect(parsed).not.toBeNull();
    expect(parsed!.watch.source).toBe('garmin');
    expect(parsed!.watch.durationSec).toBe(5400);
    expect(parsed!.watch.calories).toBe(465);
    expect(parsed!.watch.avgHr).toBe(139);
    expect(parsed!.watch.maxHr).toBe(174);
    expect(parsed!.watch.elevationGainM).toBe(9);
    expect(parsed!.estimatedClimbs).toBe(2);
  });

  it('准确解析 Apple Watch GPX 轨迹的心率、时长与海拔爬升', () => {
    const parsed = parseWatchGPX(SAMPLE_GPX);
    expect(parsed).not.toBeNull();
    expect(parsed!.watch.source).toBe('apple');
    expect(parsed!.watch.durationSec).toBe(4800);
    expect(parsed!.watch.avgHr).toBe(144);
    expect(parsed!.watch.maxHr).toBe(164);
    expect(parsed!.watch.elevationGainM).toBe(4);
    expect(parsed!.estimatedClimbs).toBe(1);
  });

  it('准确解析中文表头 CSV 导出并识别华为手表与岩馆名', () => {
    const parsed = parseWatchCSV(SAMPLE_CSV);
    expect(parsed).not.toBeNull();
    expect(parsed!.date).toBe('2026-12-11');
    expect(parsed!.gym).toBe('GOAT Climbing 徐汇店');
    expect(parsed!.watch.source).toBe('huawei');
    expect(parsed!.watch.durationSec).toBe(95 * 60);
    expect(parsed!.watch.avgHr).toBe(135);
    expect(parsed!.watch.maxHr).toBe(168);
    expect(parsed!.watch.calories).toBe(420);
  });

  it('parseWatchFile 自动按扩展名与内容分发且对损坏内容安全返回 null', () => {
    expect(parseWatchFile('climb.tcx', SAMPLE_TCX)?.watch.source).toBe('garmin');
    expect(parseWatchFile('workout.gpx', SAMPLE_GPX)?.watch.source).toBe('apple');
    expect(parseWatchFile('health.csv', SAMPLE_CSV)?.watch.source).toBe('huawei');
    expect(parseWatchFile('bad.txt', 'not a workout')).toBeNull();
    expect(parseWatchFile('empty.tcx', '')).toBeNull();
  });

  it('快捷指令深链生成与解析往返一致', () => {
    const url = buildWatchShortcutUrl({
      source: 'apple',
      gym: '香蕉攀岩 后海汇店',
      durationMin: 90,
      origin: 'https://youmimier.github.io',
      basePath: '/sendit/',
    });
    expect(url).toContain('https://youmimier.github.io/sendit/log?');
    const sp = new URL(url).searchParams;
    sp.set('avgHr', '137');
    sp.set('maxHr', '170');
    sp.set('kcal', '430');
    const parsed = parseWatchShortcutParams(sp);
    expect(parsed).not.toBeNull();
    expect(parsed!.gym).toBe('香蕉攀岩 后海汇店');
    expect(parsed!.watch.source).toBe('apple');
    expect(parsed!.watch.durationSec).toBe(5400);
    expect(parsed!.watch.avgHr).toBe(137);
    expect(parsed!.watch.maxHr).toBe(170);
    expect(parsed!.watch.calories).toBe(430);
  });

  it('内置三品牌样本均可生成有效手表体能对象', () => {
    expect(createWatchSample('apple').watch.source).toBe('apple');
    expect(createWatchSample('garmin').watch.source).toBe('garmin');
    expect(createWatchSample('huawei').watch.source).toBe('huawei');
  });
});
