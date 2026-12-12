import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/store';
import { WATCH_BRANDS } from '@/lib/watchImport';
import { Button, SPORT_MASCOT_NAMES, Sheet, SportMascot, haptic, useToast } from '@/ui';
import { EXTENDED_SPORT_IDS, getSportMeta, getSportPlugin } from '@/sports/registry';
import {
  createMultiSportWatchSample,
  parseMultiSportShortcutParams,
  parseMultiSportWatchFile,
  type ParsedMultiSportWorkout,
} from '@/sports/watchParser';
import { useSportStore } from '@/sports/store';
import { formatDurationShort, type ExtendedSportType } from '@/sports/types';
import s from './Sports.module.css';

export interface MultiSportWatchSheetProps {
  open: boolean;
  shortcutSearch?: string | null;
  onClose: () => void;
  onSavedClimbing?: (sessionId: string) => void;
}

export function MultiSportWatchSheet({
  open,
  shortcutSearch,
  onClose,
  onSavedClimbing,
}: MultiSportWatchSheetProps) {
  const toast = useToast();
  const addActivity = useSportStore((st) => st.addActivity);
  const importWatchSession = useStore((st) => st.importWatchSession);
  const fileRef = useRef<HTMLInputElement>(null);

  const initialParsed = useMemo(
    () => (shortcutSearch ? parseMultiSportShortcutParams(new URLSearchParams(shortcutSearch)) : null),
    [shortcutSearch],
  );

  const [parsed, setParsed] = useState<ParsedMultiSportWorkout | null>(initialParsed);
  const [overrideSport, setOverrideSport] = useState<ExtendedSportType | 'climbing'>(
    initialParsed?.detectedSport ?? 'running',
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialParsed) {
      setParsed(initialParsed);
      setOverrideSport(initialParsed.detectedSport);
      setError(null);
    }
  }, [initialParsed]);

  const onFilePick = async (file: File | null) => {
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const res = parseMultiSportWatchFile(file.name, text);
      if (!res) {
        setError('未识别到有效手表运动文件，请确认格式为 .tcx / .gpx / .csv / .json。');
        return;
      }
      haptic('success');
      setParsed(res);
      setOverrideSport(res.detectedSport);
      toast(`自动识别为「${getSportMeta(res.detectedSport).name}」· 来源 ${WATCH_BRANDS[res.watch.source].name}`, {
        tone: 'paper',
      });
    } catch {
      setError('文件读取失败，请重试。');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const loadSample = (sport: ExtendedSportType) => {
    haptic('light');
    const brandMap: Record<ExtendedSportType, 'apple' | 'garmin' | 'huawei' | 'coros'> = {
      running: 'apple',
      fitness: 'apple',
      cycling: 'garmin',
      hiking: 'coros',
      swimming: 'huawei',
    };
    const sample = createMultiSportWatchSample(sport, brandMap[sport]);
    setParsed(sample);
    setOverrideSport(sample.detectedSport);
    setError(null);
  };

  const confirmImport = () => {
    if (!parsed) return;
    haptic('success');

    if (overrideSport === 'climbing') {
      const sid = importWatchSession({
        date: parsed.date,
        startedAt: parsed.startedAt,
        endedAt: parsed.endedAt,
        gym: parsed.location,
        note: parsed.note,
        watch: parsed.watch,
      });
      toast('已自动分流并存入「攀岩」战绩！', { tone: 'flash' });
      setParsed(null);
      onClose();
      onSavedClimbing?.(sid);
      return;
    }

    const targetSport = overrideSport;
    const metrics = targetSport === parsed.sport
      ? parsed.metrics
      : getSportPlugin(targetSport).normalizeMetrics({
          durationSec: Math.max(60, Math.round((parsed.endedAt - parsed.startedAt) / 1000)),
          distanceKm: 0,
          distanceM: 0,
          elevationGainM: parsed.watch.elevationGainM ?? 0,
          poolLengthM: 25,
          laps: 0,
          stroke: 'freestyle',
          runType: 'easy',
          rideType: 'road',
          difficulty: 'moderate',
          focus: 'full',
          exercises: [],
          totalVolumeKg: 0,
          totalSets: 0,
          totalReps: 0,
        } as never);

    addActivity({
      sport: targetSport,
      date: parsed.date,
      startedAt: parsed.startedAt,
      endedAt: parsed.endedAt,
      location: parsed.location,
      note: parsed.note,
      source: parsed.source,
      sourceDetail: parsed.sourceDetail,
      watch: parsed.watch,
      metrics: metrics as never,
    });
    toast(`已同步这场${getSportMeta(targetSport).name}记录（来源可追溯）`, { tone: 'flash' });
    setParsed(null);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title="多运动手表自动同步"
      subtitle="支持 Apple Watch · 佳明 · 高驰 · 华为，自动识别 6 项运动并保留原始数据溯源"
      footer={
        parsed ? (
          <div className={s.sheetFootRow}>
            <Button variant="secondary" onClick={() => setParsed(null)}>
              重选文件
            </Button>
            <Button variant="primary" className={s.sheetFootMain} onClick={confirmImport}>
              确认导入到「{getSportMeta(overrideSport).name}」
            </Button>
          </div>
        ) : null
      }
    >
      <div className={s.sheetForm}>
        {!parsed ? (
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".tcx,.gpx,.csv,.json,.xml"
              className={s.hiddenInput}
              onChange={(e) => void onFilePick(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              className={s.dropZone}
              onClick={() => {
                haptic('light');
                fileRef.current?.click();
              }}
            >
              <strong>选择手表导出的运动文件</strong>
              <span>自动识别攀岩 / 跑步 / 健身 / 骑行 / 徒步 / 游泳，提取心率、里程、功率与爬升</span>
              <em className={s.formatTag}>.TCX · .GPX · .CSV · .JSON · 纯本地解析</em>
            </button>

            {error && <p className={s.errText} role="alert">{error}</p>}

            <div className={s.field}>
              <span className={s.fieldLbl}>快速体验各品牌真实格式样本：</span>
              <div className={s.chipWrap}>
                {EXTENDED_SPORT_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={s.chip}
                    onClick={() => loadSample(id)}
                  >
                    <SportMascot sport={id} size={22} />
                    <span>{getSportMeta(id).name}样本</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className={s.parsedHero}>
              <div className={s.parsedHeaderRow}>
                <div className={s.parsedHeaderCopy}>
                  <div className={s.parsedTop}>
                    <span className={s.detectBadge}>
                      自动识别：{getSportMeta(parsed.detectedSport).name}
                    </span>
                    <span className={s.sourceTrace}>{parsed.sourceDetail}</span>
                  </div>
                  <p className={s.parsedMeta}>
                    {SPORT_MASCOT_NAMES[overrideSport]} · {parsed.date} · {formatDurationShort(Math.round((parsed.endedAt - parsed.startedAt) / 1000))}
                    {parsed.location ? ` · ${parsed.location}` : ''}
                  </p>
                </div>
                <SportMascot sport={overrideSport} size={56} floating />
              </div>
              <div className={s.parsedMetrics}>
                <div>
                  <strong>{parsed.watch.avgHr ?? '—'}</strong>
                  <span>平均心率</span>
                </div>
                <div>
                  <strong>{parsed.watch.maxHr ?? '—'}</strong>
                  <span>峰值心率</span>
                </div>
                <div>
                  <strong>{parsed.watch.calories ?? '—'}</strong>
                  <span>消耗 kcal</span>
                </div>
                <div>
                  <strong>{parsed.watch.elevationGainM ? `${parsed.watch.elevationGainM}m` : '—'}</strong>
                  <span>爬升</span>
                </div>
              </div>
            </div>

            <div className={s.field}>
              <span className={s.fieldLbl}>确认归属运动类型（如自动识别有偏差可手动改）</span>
              <div className={s.chipWrap}>
                {(['climbing', ...EXTENDED_SPORT_IDS] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    aria-pressed={overrideSport === sp}
                    className={`${s.chip} ${overrideSport === sp ? s.chipOn : ''}`}
                    onClick={() => {
                      haptic('light');
                      setOverrideSport(sp);
                    }}
                  >
                    <SportMascot sport={sp} size={22} />
                    <span>{getSportMeta(sp).name}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
