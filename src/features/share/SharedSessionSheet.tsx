import { useMemo } from 'react';
import type { SharedSession } from '@/lib/shareLink';
import { weekdayCn } from '@/lib/date';
import { findGymInDirectory } from '@/lib/gymDirectory';
import { gradeColor, gradeLabel } from '@/lib/grades';
import { holdColorStyle } from '@/features/log';
import { ClimberBanana } from '@/ui/BananaMascots';
import Button from '@/ui/Button';
import GradeBadge from '@/ui/GradeBadge';
import Sheet from '@/ui/Sheet';
import s from './SharedSessionSheet.module.css';

const RESULT_TEXT: Record<'flash' | 'send' | 'project', string> = {
  flash: 'FLASH',
  send: '完攀',
  project: '在磨',
};

export interface SharedSessionSheetProps {
  session: SharedSession | null;
  onClose: () => void;
}

/** 免后端只读战绩分享卡：打开 #share= 链接即看，不改写浏览者本地数据。 */
export default function SharedSessionSheet({ session, onClose }: SharedSessionSheetProps) {
  const stats = useMemo(() => {
    if (!session) return null;
    let sends = 0;
    let flashes = 0;
    let attempts = 0;
    let hardestSend: number | null = null;
    const byGrade = new Map<number, number>();

    for (const c of session.climbs) {
      attempts += c.attempts;
      byGrade.set(c.grade, (byGrade.get(c.grade) ?? 0) + 1);
      if (c.result === 'send' || c.result === 'flash') {
        sends += 1;
        if (c.result === 'flash') flashes += 1;
        if (hardestSend === null || c.grade > hardestSend) hardestSend = c.grade;
      }
    }

    const gradeCounts = [...byGrade.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([grade, total]) => ({ grade, total }));

    const sendRate = session.climbs.length > 0 ? Math.round((sends / session.climbs.length) * 100) : 0;
    return { sends, flashes, attempts, hardestSend, gradeCounts, sendRate };
  }, [session]);

  const officialStore = useMemo(
    () => (session?.gym ? findGymInDirectory(session.gym) : null),
    [session?.gym],
  );

  if (!session || !stats) return null;

  const dateParts = session.date.split('-');
  const monthDay = dateParts.length === 3 ? `${dateParts[1]}.${dateParts[2]}` : session.date;
  const durationLabel = session.durationMin
    ? session.durationMin >= 60
      ? `${Math.floor(session.durationMin / 60)}h ${session.durationMin % 60}m`
      : `${session.durationMin} 分钟`
    : null;

  return (
    <Sheet
      open={Boolean(session)}
      surface="paper"
      className={s.sheet}
      title="搭子发来的攀岩战绩"
      subtitle="只读分享卡 · 不影响你自己的 MiGo 香蕉派数据"
      onClose={onClose}
      footer={
        <Button variant="primary" full onClick={onClose}>
          进入我的 MiGo 香蕉派
        </Button>
      }
    >
      <div className={s.hero}>
        <div className={s.heroTop}>
          <span className={s.brandPill}>
            <span className={s.brandCn}>MiGo 香蕉派</span>
            <span className={s.brandEn}>SHARED CARD</span>
          </span>
          <span className={s.datePill}>
            {dateParts[0]} · {weekdayCn(session.date)}
          </span>
        </div>

        <div className={s.heroMain}>
          <div className={s.heroInfo}>
            <div className={s.bigDate}>{monthDay}</div>
            <h3 className={s.gym}>{session.gym || '抱石攀岩场次'}</h3>
            {officialStore ? (
              <p className={s.storeMeta}>
                {officialStore.cityName}
                {officialStore.brand !== '特色名馆' ? ` · ${officialStore.brand}` : '热门岩馆'}
                {officialStore.area ? ` · ${officialStore.area}㎡` : ''}
                {durationLabel ? ` · ${durationLabel}` : ''}
              </p>
            ) : durationLabel ? (
              <p className={s.storeMeta}>攀爬时长 {durationLabel}</p>
            ) : null}
            {session.note ? <p className={s.note}>「{session.note}」</p> : null}
          </div>
          <span className={s.mascotBox} aria-hidden="true">
            <ClimberBanana size={70} />
          </span>
        </div>

        <div className={s.metrics}>
          <div className={s.metric}>
            <strong className={s.metricVal}>{session.totalClimbs ?? session.climbs.length}</strong>
            <span className={s.metricLbl}>总条数</span>
          </div>
          <div className={s.metric}>
            <strong className={s.metricVal}>{stats.sends}</strong>
            <span className={s.metricLbl}>完攀</span>
          </div>
          <div className={s.metric}>
            <strong className={s.metricVal}>{stats.flashes}</strong>
            <span className={s.metricLbl}>FLASH</span>
          </div>
          <div className={s.metric}>
            <strong className={s.metricVal}>
              {stats.hardestSend === null ? '—' : gradeLabel(stats.hardestSend)}
            </strong>
            <span className={s.metricLbl}>最高完攀</span>
          </div>
        </div>
      </div>

      {stats.gradeCounts.length > 0 ? (
        <div className={s.barCard}>
          <div className={s.barHead}>
            <span>难度分布 · 完攀率 {stats.sendRate}%</span>
            <span className={s.barSum}>
              {stats.gradeCounts.map((x) => `${gradeLabel(x.grade)}×${x.total}`).join(' · ')}
            </span>
          </div>
          <div className={s.bar} role="img" aria-label="难度分布">
            {stats.gradeCounts.map(({ grade, total }) => (
              <span
                key={grade}
                className={s.barSeg}
                style={{ flexGrow: total, background: gradeColor(grade) }}
              />
            ))}
          </div>
        </div>
      ) : null}

      <div className={s.listSection}>
        <div className={s.listHead}>
          <span>线路明细</span>
          <span>
            {session.totalClimbs
              ? `展示前 ${session.climbs.length} / ${session.totalClimbs} 条`
              : `共 ${session.climbs.length} 条 · ${stats.attempts} 把`}
          </span>
        </div>

        {session.climbs.length === 0 ? (
          <p className={s.empty}>这场还没有记录具体线路。</p>
        ) : (
          <ul className={s.list}>
            {session.climbs.map((c, idx) => (
              <li key={`${c.grade}-${c.result}-${idx}`} className={s.row}>
                <GradeBadge grade={c.grade} size="sm" />
                <div className={s.rowMain}>
                  <span className={s.rowTitle}>
                    {c.holdColor ? (
                      <span
                        className={s.holdDot}
                        style={holdColorStyle(c.holdColor)}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className={s.rowName}>{c.name || `${gradeLabel(c.grade)} 抱石线`}</span>
                    {c.starred ? <span className={s.starTag}>★ 在磨</span> : null}
                  </span>
                </div>
                <span className={`${s.resTag} ${s[`res_${c.result}`]}`}>
                  {RESULT_TEXT[c.result]}
                  {c.result !== 'flash' ? ` · ${c.attempts}把` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
