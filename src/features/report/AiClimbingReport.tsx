import { useMemo, useState } from 'react';
import type { Session, VideoClip } from '@/types';
import { formatAiReportText, generateAiClimbingReport } from '@/lib/aiCoach';
import { copyText } from '@/lib/backup';
import { haptic, useToast } from '@/ui';
import s from './AiClimbingReport.module.css';

export interface AiClimbingReportProps {
  session: Session;
  allSessions: Session[];
  videos: VideoClip[];
  defaultOpen?: boolean;
}

/** 本地智能攀岩 AI 报告卡：整理阶段、心率区间、动作与发力分析、四维成长评估、下次训练处方 */
export default function AiClimbingReport({
  session,
  allSessions,
  videos,
  defaultOpen = true,
}: AiClimbingReportProps) {
  const toast = useToast();
  const [open, setOpen] = useState(defaultOpen);

  const report = useMemo(
    () => generateAiClimbingReport(session, allSessions, videos),
    [session, allSessions, videos],
  );

  const hrSparkPath = useMemo(() => {
    const pts = session.watch?.hrTimeline;
    if (!pts || pts.length < 2) return '';
    const min = Math.min(...pts.map((p) => p.bpm), 95);
    const max = Math.max(...pts.map((p) => p.bpm), 165);
    const span = Math.max(12, max - min);
    return pts
      .map((p, i) => {
        const x = (i / (pts.length - 1)) * 280;
        const y = 46 - ((p.bpm - min) / span) * 38;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [session.watch?.hrTimeline]);

  const handleCopy = async () => {
    haptic('light');
    const ok = await copyText(formatAiReportText(report, session));
    toast(ok ? '完整 AI 攀岩战报已复制，发给搭子或留存笔记吧' : '复制受限，请稍后再试', { tone: 'paper' });
  };

  return (
    <section className={s.card} aria-label="AI 智能攀岩报告">
      <button
        type="button"
        className={s.headerBtn}
        aria-expanded={open}
        onClick={() => {
          haptic('light');
          setOpen((v) => !v);
        }}
      >
        <div className={s.headerLeft}>
          <span className={s.aiIcon} aria-hidden="true">AI</span>
          <div className={s.titleBlock}>
            <div className={s.titleRow}>
              <span className={s.title}>AI 攀岩教练报告</span>
              <span className={s.badgePill}>{report.badgeTitle}</span>
            </div>
            <span className={s.sub}>动作分析 · 体能区间 · 四维成长评估</span>
          </div>
        </div>
        <div className={s.scoreWrap}>
          <div className={s.scoreRing} aria-label={`综合评分 ${report.overallScore} 分`}>
            <strong>{report.overallScore}</strong>
            <span>综合分</span>
          </div>
          <span className={s.chevron} data-open={open} aria-hidden="true">▼</span>
        </div>
      </button>

      {open ? (
        <div className={s.body}>
          <p className={s.headline}>{report.headline}</p>

          {/* 阶段智能整理 */}
          {report.synthesis.phases.length > 1 ? (
            <div className={s.section}>
              <div className={s.secHead}>
                <h3 className={s.secTitle}>训练阶段节奏整理</h3>
                <span className={s.secMeta}>
                  {report.synthesis.durationMin >= 10
                    ? `${report.synthesis.climbsPerHour} 条/小时`
                    : `${report.synthesis.climbsCount} 条 · ${report.synthesis.durationMin} 分钟`}
                </span>
              </div>
              <div className={s.phaseGrid}>
                {report.synthesis.phases.map((p) => (
                  <div key={p.label} className={s.phaseTile}>
                    <span className={s.phaseLbl}>{p.label}</span>
                    <strong className={s.phaseVal}>{p.sends}/{p.climbs} 完攀</strong>
                    <span className={s.phaseSub}>
                      {p.avgGrade !== null ? `均难 V${p.avgGrade}` : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* 手表心率波形 & 强度区间 */}
          {report.synthesis.hrZones.length > 0 ? (
            <div className={s.section}>
              <div className={s.secHead}>
                <h3 className={s.secTitle}>心率波形与负荷区间</h3>
                <span className={s.secMeta}>
                  均心 {session.watch?.avgHr ?? '—'} · 峰值 {session.watch?.maxHr ?? '—'} bpm
                </span>
              </div>

              {hrSparkPath ? (
                <div className={s.sparkBox}>
                  <div className={s.sparkHead}>
                    <span>开场热身</span>
                    <span>攀爬心率走势</span>
                    <span>散场恢复</span>
                  </div>
                  <svg viewBox="0 0 280 54" className={s.sparkSvg} role="img" aria-label="本场心率走势曲线">
                    <path d={hrSparkPath} fill="none" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              ) : null}

              <div className={s.zoneBar} role="img" aria-label="心率区间分布">
                {report.synthesis.hrZones.map((z) =>
                  z.pct > 0 ? (
                    <span
                      key={z.zone}
                      className={s.zoneSeg}
                      style={{ flexGrow: z.pct, background: z.color }}
                    />
                  ) : null,
                )}
              </div>
              <div className={s.zoneLegend}>
                {report.synthesis.hrZones.map((z) => (
                  <span key={z.zone} className={s.zoneItem}>
                    <span className={s.zoneDot} style={{ background: z.color }} />
                    {z.zone} {z.label} {z.pct}%
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {/* 四维成长评估 */}
          <div className={s.section}>
            <div className={s.secHead}>
              <h3 className={s.secTitle}>四维成长评估</h3>
              <span className={s.secMeta}>
                {report.growth.baselineCount > 0 ? `对比近 ${report.growth.baselineCount} 场` : '基线建档'}
              </span>
            </div>
            <p className={s.growthSummary}>{report.growth.summary}</p>
            <div className={s.axisList}>
              {report.growth.axes.map((a) => (
                <div key={a.key} className={s.axisRow}>
                  <div className={s.axisTop}>
                    <span className={s.axisName}>{a.label}</span>
                    <span className={s.axisRight}>
                      <span className={s.axisDelta}>{a.deltaLabel}</span>
                      <span className={s.axisScore}>{a.score}</span>
                    </span>
                  </div>
                  <div className={s.axisTrack}>
                    <div className={s.axisFill} style={{ width: `${a.score}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AI 动作与发力诊断 */}
          <div className={s.section}>
            <div className={s.secHead}>
              <h3 className={s.secTitle}>动作与发力诊断</h3>
              <span className={s.secMeta}>{report.movementAnalysis.length} 项洞察</span>
            </div>
            <div className={s.diagList}>
              {report.movementAnalysis.map((m) => (
                <article key={m.id} className={s.diagCard}>
                  <div className={s.diagTop}>
                    <span className={s.diagLeft}>
                      <span className={s.diagTag} data-tag={m.tag}>{m.tag}</span>
                      <span className={s.diagCat}>{m.category}</span>
                    </span>
                    {m.metric ? <span className={s.diagMetric}>{m.metric}</span> : null}
                  </div>
                  <strong className={s.diagTitle}>{m.title}</strong>
                  <p className={s.diagDetail}>{m.detail}</p>
                </article>
              ))}
            </div>
          </div>

          {/* 下次训练处方 */}
          <div className={s.section}>
            <h3 className={s.secTitle}>下次上墙训练处方</h3>
            <ol className={s.rxList}>
              {report.prescriptions.map((rx, i) => (
                <li key={i}>{rx}</li>
              ))}
            </ol>
          </div>

          <div className={s.copyRow}>
            <button type="button" className={s.copyBtn} onClick={() => void handleCopy()}>
              复制完整 AI 攀岩战报文本
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
