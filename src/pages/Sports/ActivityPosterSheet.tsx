import { useRef, useState } from 'react';
import { copyText } from '@/lib/backup';
import { shareOrDownload } from '@/features/poster/exportImage';
import { getSportPlugin } from '@/sports/registry';
import {
  DATA_SOURCE_LABELS,
  formatDurationShort,
  type SportActivity,
} from '@/sports/types';
import { Button, Sheet, SportMascot, haptic, useToast } from '@/ui';
import s from './Sports.module.css';

export interface ActivityPosterSheetProps {
  activity: SportActivity | null;
  onClose: () => void;
}

type PosterStyle = 'dark' | 'light';

export function ActivityPosterSheet({ activity, onClose }: ActivityPosterSheetProps) {
  const toast = useToast();
  const posterRef = useRef<HTMLDivElement>(null);
  const [styleMode, setStyleMode] = useState<PosterStyle>('dark');
  const [exporting, setExporting] = useState(false);

  if (!activity) return null;

  const plugin = getSportPlugin(activity.sport);
  const kpis = plugin.primaryKPIs(activity as never).slice(0, 4);
  const durationSec = Math.max(60, Math.round((activity.endedAt - activity.startedAt) / 1000));
  const subtitle = `${formatDurationShort(durationSec)}${activity.watch?.avgHr ? ` · 均心 ${activity.watch.avgHr} bpm` : ''}`;
  const shareText = plugin.formatShareText(activity as never);
  const sourceLabel = activity.sourceDetail || DATA_SOURCE_LABELS[activity.source];

  const handleExportPng = async () => {
    const node = posterRef.current;
    if (!node || exporting) return;
    haptic('medium');
    setExporting(true);
    try {
      const { toPng } = await import('html-to-image');
      const bg = styleMode === 'dark' ? '#141417' : '#FFFDF5';
      const opts = { pixelRatio: 3, cacheBust: true, backgroundColor: bg };
      await toPng(node, opts); // 预热首帧确保 SVG 渲染到位
      const dataUrl = await toPng(node, opts);
      const res = await shareOrDownload(
        dataUrl,
        `migo-${activity.sport}-${activity.date}.png`,
        shareText,
      );
      if (res === 'shared') toast('已调起系统分享', { tone: 'flash' });
      else if (res === 'downloaded') toast('高光战报图已保存到相册/下载目录', { tone: 'flash' });
      else if (res === 'failed') toast('导出受限，可截图保存或复制文案', { tone: 'neutral' });
    } catch {
      toast('导出失败，可尝试直接截图或复制文案', { tone: 'neutral' });
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async () => {
    haptic('light');
    const ok = await copyText(shareText);
    toast(ok ? '战绩文案已复制' : '复制受限，请稍后重试', { tone: ok ? 'paper' : 'neutral' });
  };

  return (
    <Sheet
      open={Boolean(activity)}
      onClose={onClose}
      surface="paper"
      title={`MiGo · ${plugin.name}高光卡`}
      subtitle="记录完成 · 一键保存高清海报或分享给好友"
      footer={
        <div className={s.sheetFootRow}>
          <Button variant="secondary" onClick={() => void handleCopy()}>
            复制文案
          </Button>
          <Button
            variant="primary"
            className={s.sheetFootMain}
            disabled={exporting}
            onClick={() => void handleExportPng()}
          >
            {exporting ? '正在生成高清图…' : '保存 / 分享高光海报'}
          </Button>
        </div>
      }
    >
      <div className={s.sheetForm}>
        {/* 风格切换：质感黑金 vs 阳光浅色 */}
        <div className={s.modeRow} role="tablist" aria-label="选择海报风格">
          <button
            type="button"
            role="tab"
            aria-selected={styleMode === 'dark'}
            className={`${s.modePill} ${styleMode === 'dark' ? s.modePillOn : ''}`}
            onClick={() => {
              haptic('light');
              setStyleMode('dark');
            }}
          >
            质感曜石黑
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={styleMode === 'light'}
            className={`${s.modePill} ${styleMode === 'light' ? s.modePillOn : ''}`}
            onClick={() => {
              haptic('light');
              setStyleMode('light');
            }}
          >
            阳光香蕉金
          </button>
        </div>

        {/* 真实可导出 PNG 的高光海报卡片 */}
        <div
          ref={posterRef}
          className={`${s.posterFrame} ${styleMode === 'dark' ? s.posterDark : s.posterLight}`}
        >
          <div className={s.posterHeader}>
            <span className={s.posterBrand}>
              <strong>MiGo</strong>
              <em>香蕉派</em>
            </span>
            <span className={s.posterDate}>{activity.date}</span>
          </div>

          <div className={s.posterHero}>
            <div className={s.posterHeroCopy}>
              <span
                className={s.posterSportTag}
                style={{
                  background: styleMode === 'dark' ? `${plugin.accent}33` : plugin.softBg,
                  color: styleMode === 'dark' ? '#FFE159' : plugin.accent,
                }}
              >
                {activity.sport.toUpperCase()} · {plugin.name}
              </span>
              <h3 className={s.posterTitle}>
                {activity.location?.trim() || `${plugin.name}训练`}
              </h3>
              <p className={s.posterSub}>{subtitle}</p>
            </div>
            <div className={s.posterMascot}>
              <SportMascot sport={activity.sport} size={96} />
            </div>
          </div>

          <div className={s.posterKpiGrid}>
            {kpis.map((k) => (
              <div key={k.label} className={s.posterKpiTile}>
                <strong>
                  {k.value}
                  {k.unit ? <small>{k.unit}</small> : null}
                </strong>
                <span>{k.label}</span>
              </div>
            ))}
          </div>

          {activity.note?.trim() && (
            <p className={s.posterNote}>“{activity.note.trim()}”</p>
          )}

          <div className={s.posterFooter}>
            <span>
              {sourceLabel}
              {activity.watch?.avgHr ? ` · ${activity.watch.avgHr} bpm` : ''}
              {activity.watch?.calories ? ` · ${activity.watch.calories} kcal` : ''}
            </span>
            <span>MIGO ARCHIVE</span>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
