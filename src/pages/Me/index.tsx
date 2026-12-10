import { useMemo } from 'react';
import { useStore } from '@/store';
import { evaluate } from '@/lib/achievements';
import { totals } from '@/lib/stats';
import { describeBackupStatus, readBackupMeta } from '@/lib/backup';
import { Card, ListRow, PageHeader, SectionHeader, StatTile } from '@/ui';
import s from './Me.module.css';

/** V5 我的：顶部唯一焦点卡（总次数 / 最高完攀 / 徽章 + 一行备份状态）+ 清晰列表 + 合并一行即将上线。 */
export default function MePage() {
  const sessions = useStore((st) => st.sessions);
  const videos = useStore((st) => st.videos);

  const all = useMemo(() => totals(sessions), [sessions]);
  const badges = useMemo(() => evaluate(sessions), [sessions]);
  const unlocked = badges.filter((b) => b.unlocked).length;
  const backupMeta = useMemo(() => readBackupMeta(), [sessions]);

  const hardestLabel = all.hardestSend === null ? '—' : `V${all.hardestSend}`;
  const backupLine =
    all.climbs > 0
      ? describeBackupStatus(backupMeta, all.climbs)
      : '仅本机保存 · 还没有记录';

  return (
    <div className={s.page}>
      <PageHeader
        kicker="PROFILE"
        title="我的"
        subtitle="本机数据 · 未开启云同步"
      />

      {/* ---------- 顶部焦点卡（本页唯一 paper 卡） ---------- */}
      <Card variant="paper" pad="md" aria-label="个人总览">
        <div className={s.statsGrid}>
          <StatTile
            value={all.sessions}
            label="总次数"
            surface="plain"
            onPaper
            size="lg"
          />
          <StatTile
            value={hardestLabel}
            label="最高完攀"
            tone={all.hardestSend === null ? 'default' : 'flash'}
            surface="plain"
            onPaper
            size="lg"
          />
          <StatTile
            value={`${unlocked}/${badges.length}`}
            label="徽章"
            surface="plain"
            onPaper
            size="lg"
          />
        </div>
        <div className={s.backupLine}>
          <span
            className={backupMeta.lastExportAt ? s.dotOk : s.dotWarn}
            aria-hidden="true"
          />
          <span className={s.backupText}>{backupLine}</span>
        </div>
      </Card>

      {/* ---------- 记录与内容 ---------- */}
      <section className={s.group} aria-label="我的记录">
        <SectionHeader title="记录" />
        <div className={s.list}>
          <ListRow
            title="徽章"
            subtitle="成就与里程碑"
            value={`${unlocked}/${badges.length}`}
            to="/badges"
          />
          <ListRow
            title="视频相册"
            subtitle="仅存本机 · 不含在备份里"
            value={`${videos.length} 段`}
            to="/videos"
          />
          <ListRow
            title="分析报告"
            subtitle="基于记录统计，非 AI 看动作"
            to="/insights"
          />
        </div>
      </section>

      {/* ---------- 数据（设置唯一入口） ---------- */}
      <section className={s.group} aria-label="数据">
        <SectionHeader title="数据" />
        <div className={s.list}>
          <ListRow
            title="备份与恢复"
            subtitle="导出 JSON 或从备份导入"
            to="/settings#backup"
          />
          <ListRow
            title="设置"
            subtitle="数据管理、演示数据与关于"
            to="/settings"
          />
        </div>
      </section>

      {/* ---------- 即将上线（合并为一行） ---------- */}
      <section className={s.group} aria-label="即将上线">
        <ListRow
          title="搭子 · 社区 · 岩馆 · 云同步"
          value="即将上线"
          disabled
          chevron={false}
          className={s.soonRow}
        />
      </section>
    </div>
  );
}
