import { useRef, useState } from 'react';
import type { YearStats } from '@/lib/yearStats';
import type { BananaMascotKind, BananaRankResult } from '@/lib/bananaRank';
import { gradeLabel } from '@/lib/grades';
import { POSTER_H, POSTER_W } from '@/features/poster/types';
import { renderPosterPng, shareOrDownload } from '@/features/poster/exportImage';
import {
  BabyBanana,
  BigBananaMark,
  Button,
  ClimberBanana,
  Sheet,
  WarriorBanana,
  haptic,
  useToast,
} from '@/ui';
import s from './YearReport.module.css';

interface YearPosterSheetProps {
  open: boolean;
  onClose: () => void;
  stat: YearStats;
  rank: BananaRankResult;
}

function PosterMascot({ kind, size }: { kind: BananaMascotKind; size: number }) {
  if (kind === 'baby') return <BabyBanana size={size} />;
  if (kind === 'warrior') return <WarriorBanana size={size} />;
  return <ClimberBanana size={size} />;
}

/** 1080×1920 香蕉攀岩年度报告海报导出弹层 */
export default function YearPosterSheet({ open, onClose, stat, rank }: YearPosterSheetProps) {
  const posterRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const onExport = async () => {
    if (!posterRef.current || busy) return;
    setBusy(true);
    haptic('medium');
    try {
      const dataUrl = await renderPosterPng(posterRef.current, '#FFDB15');
      const res = await shareOrDownload(
        dataUrl,
        `banana-climb-${stat.year}-wrapped.png`,
        `我的 ${stat.year} MiGo 香蕉派年报：出勤 ${stat.sessions} 次，完攀 ${stat.sends} 条，最高 ${stat.hardestSend !== null ? gradeLabel(stat.hardestSend) : '—'}！`,
      );
      if (res === 'shared') toast('年度海报已调起分享');
      else if (res === 'downloaded') toast('年度海报 PNG 已保存');
      else if (res === 'failed') toast('导出失败，请重试', { tone: 'orange' });
    } catch {
      toast('导出失败，请重试', { tone: 'orange' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title={`${stat.year} 年度海报`}
      subtitle="1080×1920 高清竖图 · 可直接发朋友圈/小红书"
      footer={
        <div className={s.posterFooter}>
          <Button variant="primary" size="lg" full disabled={busy} onClick={onExport}>
            {busy ? '正在生成高清海报…' : '保存 / 分享 1080×1920 海报'}
          </Button>
        </div>
      }
    >
      <div className={s.posterPreviewWrap}>
        <div className={s.posterViewport}>
          <div
            ref={posterRef}
            className={s.posterCanvas}
            style={{ width: POSTER_W, height: POSTER_H }}
          >
            <div className={s.posterTop}>
              <div className={s.posterBrand}>
                <BigBananaMark size={64} />
                <div>
                  <div className={s.posterBrandCn}>MiGo 香蕉派</div>
                  <div className={s.posterBrandEn}>SEND IT. · {stat.year} WRAPPED</div>
                </div>
              </div>
              <span className={s.posterYearBadge}>{stat.year}</span>
            </div>

            <div className={s.posterHero}>
              <div className={s.posterMascotGlow}>
                <PosterMascot kind={rank.tier.mascot} size={360} />
              </div>
              <div className={s.posterRankPill}>
                Lv.{rank.tier.level} {rank.tier.title} · {stat.personaTitle}
              </div>
              <h2 className={s.posterBigTitle}>{stat.year} 年度攀岩战报</h2>
              <p className={s.posterSub}>{stat.personaSubtitle}</p>
            </div>

            <div className={s.posterGrid}>
              <div className={s.posterCell}>
                <span className={s.posterCellVal}>{stat.sessions}</span>
                <span className={s.posterCellKey}>全年出勤(次)</span>
              </div>
              <div className={s.posterCell}>
                <span className={s.posterCellVal}>{stat.sends}</span>
                <span className={s.posterCellKey}>累计完攀(条)</span>
              </div>
              <div className={s.posterCell}>
                <span className={s.posterCellVal}>
                  {stat.hardestSend !== null ? gradeLabel(stat.hardestSend) : '—'}
                </span>
                <span className={s.posterCellKey}>年度最高完攀</span>
              </div>
              <div className={s.posterCell}>
                <span className={s.posterCellVal}>{Math.round(stat.flashRate * 100)}%</span>
                <span className={s.posterCellKey}>FLASH 一把过</span>
              </div>
            </div>

            <div className={s.posterHighlights}>
              <div className={s.posterRow}>
                <span>年度主场</span>
                <strong>{stat.topGym ? `${stat.topGym.name}（${stat.topGym.sessions} 次）` : '探索多座岩馆'}</strong>
              </div>
              <div className={s.posterRow}>
                <span>最长连击</span>
                <strong>连续 {stat.bestStreakWeeks} 周上墙 · 覆盖 {stat.activeMonths} 个月</strong>
              </div>
              {stat.grindiest && (
                <div className={s.posterRow}>
                  <span>最磨一线</span>
                  <strong>{gradeLabel(stat.grindiest.grade)} · 磨了 {stat.grindiest.attempts} 把终送</strong>
                </div>
              )}
            </div>

            <div className={s.posterFoot}>
              <span>MiGo 香蕉派 · 本地记录每一次突破</span>
              <span>{stat.climbs} CLIMBS</span>
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
