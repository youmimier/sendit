import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '@/store';
import { evaluate } from '@/lib/achievements';
import { totals } from '@/lib/stats';
import { describeBackupStatus, readBackupMeta } from '@/lib/backup';
import {
  describePersistStatus,
  getStoragePersistStatus,
  requestPersistentStorage,
  type PersistStatus,
} from '@/lib/persist';
import { BigBananaMark, Card, haptic, useToast } from '@/ui';
import s from './Me.module.css';

const PERSIST_BADGE: Record<PersistStatus, string> = {
  granted: '已开启',
  denied: '去申请',
  unsupported: '不支持',
  unknown: '去检查',
};

const Chevron = (
  <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
    <path
      d="M6 3.5L10.5 8L6 12.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ICONS = {
  badge: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M8 21h8m-4-4v4m-5-9a5 5 0 0 1-5-5V5h5m10 7a5 5 0 0 0 5-5V5h-5M7 4h10v7a5 5 0 0 1-10 0V4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  video: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="13" height="12" rx="3" stroke="currentColor" strokeWidth="2" />
      <path
        d="m16 10 5-2.5v9L16 14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  insights: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M5 19V13M12 19V5M19 19V9"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  ),
  shield: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M12 3 5 6v5.5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6l-7-3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="m9.2 12.2 2 2 3.8-4.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  backup: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M12 4v10m0 0 3.8-3.8M12 14l-3.8-3.8M5 16.5v2A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  spark: (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
      <path
        d="M12 3l2.2 6.2L20.5 11.5l-6.3 2.3L12 20l-2.2-6.2-6.3-2.3 6.3-2.3L12 3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

/** 我的：顶部大香蕉档案英雄卡 + Apple 设置风格彩色 Squircle 图标列表 + V5.1 持久存储保护 + 即将上线。 */
export default function MePage() {
  const sessions = useStore((st) => st.sessions);
  const videos = useStore((st) => st.videos);
  const toast = useToast();

  const [persistStatus, setPersistStatus] = useState<PersistStatus | null>(null);

  useEffect(() => {
    let alive = true;
    void getStoragePersistStatus().then((st) => {
      if (alive) setPersistStatus(st);
    });
    return () => {
      alive = false;
    };
  }, []);

  const all = useMemo(() => totals(sessions), [sessions]);
  const badges = useMemo(() => evaluate(sessions), [sessions]);
  const unlocked = badges.filter((b) => b.unlocked).length;
  const backupMeta = useMemo(() => readBackupMeta(), [sessions]);

  const hardestLabel = all.hardestSend === null ? '—' : `V${all.hardestSend}`;
  const backupLine =
    all.climbs > 0
      ? describeBackupStatus(backupMeta, all.climbs)
      : '仅本机保存 · 还没有记录';

  const persistDesc = persistStatus ? describePersistStatus(persistStatus) : null;
  const persistSubtitle = persistDesc
    ? persistDesc.suggestAddToHome
      ? `${persistDesc.label} · 建议添加到主屏幕并定期备份`
      : persistDesc.label
    : '正在检查浏览器持久存储状态…';

  const onPersistClick = async () => {
    haptic('light');
    if (persistStatus === 'granted' || persistStatus === 'unsupported') {
      const desc = describePersistStatus(persistStatus);
      toast(desc.hint, { tone: 'neutral', duration: 4600 });
      return;
    }
    const next = await requestPersistentStorage();
    setPersistStatus(next);
    const desc = describePersistStatus(next);
    toast(desc.hint, { tone: next === 'granted' ? 'flash' : 'neutral', duration: 4600 });
  };

  return (
    <div className={s.page}>
      <header className={s.header}>
        <span className={s.kicker}>PROFILE</span>
        <h1 className={s.title}>我的</h1>
        <p className={s.subtitle}>本机数据 · 未开启云同步</p>
      </header>

      {/* ---------- 顶部大香蕉档案英雄卡 ---------- */}
      <Card variant="banana" pad="none" className={s.profileCard} aria-label="个人总览">
        <div className={s.profileGlow} aria-hidden="true" />

        <div className={s.profileTop}>
          <div className={s.profileIdentity}>
            <BigBananaMark size={30} />
            <span className={s.profileTag}>攀岩者档案</span>
          </div>
          {all.climbs > 0 && (
            <span className={s.profileClimbsBadge}>累计 {all.climbs} 条线</span>
          )}
        </div>

        <div className={s.statsGrid}>
          <div className={s.statCol}>
            <span className={s.statVal}>{all.sessions}</span>
            <span className={s.statLbl}>总次数</span>
          </div>
          <div className={s.statCol}>
            <span className={`${s.statVal} ${all.hardestSend !== null ? s.statValFlash : ''}`}>
              {hardestLabel}
            </span>
            <span className={s.statLbl}>最高完攀</span>
          </div>
          <div className={s.statCol}>
            <span className={s.statVal}>{unlocked}/{badges.length}</span>
            <span className={s.statLbl}>徽章</span>
          </div>
        </div>

        <div className={s.backupCapsule}>
          <span
            className={backupMeta.lastExportAt ? s.dotOk : s.dotWarn}
            aria-hidden="true"
          />
          <span className={s.backupText}>{backupLine}</span>
        </div>
      </Card>

      {/* ---------- 记录与内容（Apple Inset Grouped + Squircle） ---------- */}
      <section className={s.group} aria-label="我的记录">
        <h2 className={s.groupTitle}>记录与成就</h2>
        <Card variant="raised" pad="none" className={s.groupCard}>
          <Link
            to="/badges"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqBanana}`} aria-hidden="true">
              {ICONS.badge}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>徽章</span>
              <span className={s.rowSub}>成就与里程碑</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowVal}>{unlocked}/{badges.length}</span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to="/videos"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqCoral}`} aria-hidden="true">
              {ICONS.video}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>视频相册</span>
              <span className={s.rowSub}>仅存本机 · 不含在备份里</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowVal}>{videos.length} 段</span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to="/insights"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqBlue}`} aria-hidden="true">
              {ICONS.insights}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>分析报告</span>
              <span className={s.rowSub}>基于记录统计，非 AI 看动作</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>
        </Card>
      </section>

      {/* ---------- 数据与设置（含 V5.1 持久存储保护） ---------- */}
      <section className={s.group} aria-label="数据">
        <h2 className={s.groupTitle}>数据与设置</h2>
        <Card variant="raised" pad="none" className={s.groupCard}>
          <button
            type="button"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => void onPersistClick()}
          >
            <span className={`${s.squircle} ${s.sqGreen}`} aria-hidden="true">
              {ICONS.shield}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>本地存储保护</span>
              <span className={s.rowSub}>{persistSubtitle}</span>
            </span>
            <span className={s.rowRight}>
              <span
                className={`${s.rowVal} ${persistStatus === 'granted' ? s.rowValOk : ''}`}
              >
                {persistStatus ? PERSIST_BADGE[persistStatus] : '…'}
              </span>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </button>

          <Link
            to="/settings#backup"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqIndigo}`} aria-hidden="true">
              {ICONS.backup}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>备份与恢复</span>
              <span className={s.rowSub}>导出 JSON 或合并导入备份</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>

          <Link
            to="/settings"
            className={`${s.row} ${s.rowInteractive}`}
            onClick={() => haptic('light')}
          >
            <span className={`${s.squircle} ${s.sqSlate}`} aria-hidden="true">
              {ICONS.settings}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>设置</span>
              <span className={s.rowSub}>数据管理、演示数据与关于</span>
            </span>
            <span className={s.rowRight}>
              <span className={s.rowChev}>{Chevron}</span>
            </span>
          </Link>
        </Card>
      </section>

      {/* ---------- 即将上线（高对比度轻量卡片，不使用 opacity 降低对比度） ---------- */}
      <section className={s.group} aria-label="即将上线">
        <Card variant="raised" pad="none" className={s.soonCard}>
          <div className={s.row}>
            <span className={`${s.squircle} ${s.sqSoft}`} aria-hidden="true">
              {ICONS.spark}
            </span>
            <span className={s.rowBody}>
              <span className={s.soonTitle}>搭子 · 社区 · 岩馆 · 云同步</span>
            </span>
            <span className={s.soonPill}>即将上线</span>
          </div>
        </Card>
      </section>
    </div>
  );
}
