import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { computeMultiSportLiteSummary, useLiteMultiSportActivities } from '@/sports/summaryLite';
import { toDateStr } from '@/lib/date';
import {
  backupDestination,
  describeBackupStatus,
  detectBackupPlatform,
  downloadBackup,
  hasImportDiff,
  importDiffLines,
  previewImport,
  readBackupMeta,
  takeImportSnapshot,
  type BackupMeta,
  type ImportMode,
  type ImportSnapshot,
  type ImportSummary,
} from '@/lib/backup';
import { BananaClimbLogo, Button, Card, ConfirmDialog, SegmentedControl, haptic, useToast } from '@/ui';
import { useThemeMode, type ThemeMode } from '@/lib/theme';
import { playUiSound, useSoundEnabled, type UiSoundKind } from '@/lib/sound';
import BackupResultSheet from './BackupResultSheet';
import s from './Settings.module.css';

const VERSION = '0.1.0';

type ConfirmKind = 'demo' | 'clear' | 'import' | 'import-replace-confirm' | null;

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
  back: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <path
        d="M14.5 6 8.5 12l6 6"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  export: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M12 4v10m0 0 4-4m-4 4-4-4M5 16.5v2A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  import: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M12 14V4m0 0 4 4m-4-4-4 4M5 16.5v2A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  demo: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="m12 3 2.3 6.2L20.5 11.5l-6.2 2.3L12 20l-2.3-6.2-6.2-2.3 6.2-2.3L12 3Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M4.5 7h15M9.5 7V4.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7M6.5 7l1 12.5A1.5 1.5 0 0 0 9 21h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7M10 11v6M14 11v6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

function formatImportResult(sum: ImportSummary | undefined, mode: ImportMode): string {
  if (!sum) return mode === 'merge' ? '数据已合并导入' : '数据已覆盖导入';
  const parts = [
    mode === 'merge'
      ? `已合并 ${sum.backupSessions} 次攀岩、${sum.backupClimbs} 条线路`
      : `已覆盖导入 ${sum.backupSessions} 次攀岩、${sum.backupClimbs} 条线路`,
  ];
  if (sum.droppedSessions > 0) parts.push(`丢弃 ${sum.droppedSessions} 次旧记录`);
  if (sum.droppedRouteSets > 0) parts.push(`清空 ${sum.droppedRouteSets} 个换线`);
  if (sum.droppedVideos > 0) parts.push(`丢弃 ${sum.droppedVideos} 条视频元数据`);
  if (sum.backupVideosIgnored > 0) parts.push(`备份中 ${sum.backupVideosIgnored} 条视频未随文件恢复`);
  return parts.join(' · ');
}

/** 设置：Apple iOS 18 分组卡片美学；完整保留 V5.1 默认合并导入、覆盖二次确认、导入前回滚自动导出、丢弃视频数明示、10 秒悬浮撤销与 BackupResultSheet。 */
export default function SettingsPage() {
  const sessions = useStore((st) => st.sessions);
  const routeSets = useStore((st) => st.routeSets);
  const routes = useStore((st) => st.routes);
  const videos = useStore((st) => st.videos);
  const exportJSON = useStore((st) => st.exportJSON);
  const importJSON = useStore((st) => st.importJSON);
  const loadDemo = useStore((st) => st.loadDemo);
  const clearAll = useStore((st) => st.clearAll);

  const navigate = useNavigate();
  const toast = useToast();
  const { mode: themeMode, setMode: setThemeMode } = useThemeMode();
  const { enabled: soundEnabled, setEnabled: setSoundEnabled } = useSoundEnabled();
  const fileRef = useRef<HTMLInputElement>(null);
  const backupNoteRef = useRef<HTMLDivElement>(null);

  const [confirm, setConfirm] = useState<ConfirmKind>(null);
  const [backupMeta, setBackupMeta] = useState<BackupMeta>(() => readBackupMeta());
  const [pendingImport, setPendingImport] = useState<{
    json: string;
    mode: ImportMode;
    summary: ImportSummary;
  } | null>(null);
  const [undo, setUndo] = useState<{ snapshot: ImportSnapshot; left: number; message: string } | null>(null);
  const [exportResult, setExportResult] = useState<{ ok: boolean; json: string } | null>(null);

  useEffect(() => {
    if (window.location.hash === '#backup') {
      backupNoteRef.current?.scrollIntoView({ block: 'start' });
    }
  }, []);

  const extraActivities = useLiteMultiSportActivities();
  const multiSummary = useMemo(
    () => computeMultiSportLiteSummary(sessions, extraActivities),
    [sessions, extraActivities],
  );
  const counts = useMemo(() => {
    const climbs = sessions.reduce((n, x) => n + x.climbs.length, 0);
    return { sessions: sessions.length, climbs, routeSets: routeSets.length, videos: videos.length };
  }, [sessions, routeSets.length, videos.length]);
  const hasData = sessions.length > 0 || routeSets.length > 0 || routes.length > 0 || videos.length > 0;

  const platform = detectBackupPlatform(
    typeof navigator === 'undefined' ? '' : navigator.userAgent,
    typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints,
  );
  const dest = backupDestination(platform);

  const doExport = () => {
    haptic('light');
    const json = exportJSON();
    try {
      const meta = downloadBackup(json, `sendit-${toDateStr()}.json`, counts.climbs);
      setBackupMeta(meta);
      setExportResult({ ok: true, json });
    } catch {
      setExportResult({ ok: false, json });
    }
  };

  const runImport = (json: string, mode: ImportMode) => {
    const snapshot = takeImportSnapshot(useStore.getState());
    if (hasData) {
      try {
        const meta = downloadBackup(
          exportJSON(),
          `sendit-before-import-${toDateStr()}.json`,
          counts.climbs,
        );
        setBackupMeta(meta);
      } catch {
        // 浏览器阻止自动下载时仍保留内存撤销快照，不阻断本次导入
      }
    }
    const res = importJSON(json, { mode });
    if (res.ok) {
      haptic('success');
      setUndo({ snapshot, left: 10, message: formatImportResult(res.summary, mode) });
    } else {
      haptic('heavy');
      toast(res.error ?? '导入失败', { tone: 'danger', duration: 3600 });
    }
    setPendingImport(null);
  };

  const undoImport = () => {
    if (!undo) return;
    haptic('medium');
    useStore.setState(undo.snapshot);
    setUndo(null);
    toast('已撤销导入，恢复到导入前的数据', { tone: 'neutral' });
  };

  useEffect(() => {
    if (!undo) return;
    const t = window.setInterval(() => {
      setUndo((u) => (u && u.left > 1 ? { ...u, left: u.left - 1 } : null));
    }, 1000);
    return () => window.clearInterval(t);
  }, [undo !== null]);

  const buildPreview = (text: string, mode: ImportMode) => {
    const state = useStore.getState();
    return previewImport(
      text,
      {
        sessions: state.sessions,
        videos: state.videos,
        routeSets: state.routeSets,
        routes: state.routes,
        tombstones: state.tombstones,
      },
      { mode },
    );
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const preview = buildPreview(text, 'merge');
      if (!preview.ok) {
        toast(preview.error, { tone: 'danger', duration: 4200 });
        return;
      }
      if (hasData || preview.summary.droppedVideos > 0 || preview.summary.backupVideosIgnored > 0) {
        setPendingImport({ json: text, mode: 'merge', summary: preview.summary });
        setConfirm('import');
      } else {
        runImport(text, 'merge');
      }
    } catch {
      toast('文件读不出来，换个文件试试', { tone: 'danger' });
    }
  };

  const switchImportMode = (nextMode: ImportMode) => {
    if (!pendingImport || pendingImport.mode === nextMode) return;
    haptic('light');
    const preview = buildPreview(pendingImport.json, nextMode);
    if (!preview.ok) {
      toast(preview.error, { tone: 'danger', duration: 4200 });
      return;
    }
    setPendingImport({ json: pendingImport.json, mode: nextMode, summary: preview.summary });
  };

  const onConfirm = () => {
    const kind = confirm;
    if (kind === 'demo') {
      setConfirm(null);
      loadDemo();
      toast('演示数据已载入', { tone: 'flash' });
    } else if (kind === 'clear') {
      setConfirm(null);
      clearAll();
      toast('已清空 · 重新开始', { tone: 'flash' });
    } else if (kind === 'import' && pendingImport) {
      if (pendingImport.mode === 'replace' && hasData) {
        setConfirm('import-replace-confirm');
      } else {
        setConfirm(null);
        runImport(pendingImport.json, pendingImport.mode);
      }
    } else if (kind === 'import-replace-confirm' && pendingImport) {
      setConfirm(null);
      runImport(pendingImport.json, 'replace');
    } else {
      setConfirm(null);
    }
  };

  const importMessage = pendingImport ? (
    <div className={s.importDiff}>
      {hasData && (
        <div className={s.modeSwitch} role="group" aria-label="导入方式">
          <button
            type="button"
            className={s.modeBtn}
            aria-pressed={pendingImport.mode === 'merge'}
            onClick={() => switchImportMode('merge')}
          >
            合并导入（默认）
          </button>
          <button
            type="button"
            className={`${s.modeBtn} ${s.modeBtnDanger}`}
            aria-pressed={pendingImport.mode === 'replace'}
            onClick={() => switchImportMode('replace')}
          >
            覆盖导入
          </button>
        </div>
      )}
      {hasImportDiff(pendingImport.summary) ? (
        importDiffLines(pendingImport.summary).map((line) => (
          <p key={line.text} className={line.danger ? s.importDanger : s.importLine}>
            {line.text}
          </p>
        ))
      ) : (
        <p className={s.importLine}>备份内容与当前本机数据一致，确认后不会产生新变动。</p>
      )}
      {hasData && (
        <p className={s.importHint}>导入前会自动导出一份当前数据作为回滚点。</p>
      )}
    </div>
  ) : null;

  const replaceConfirmMessage = pendingImport ? (
    <div className={s.importDiff}>
      <p className={s.importDanger}>
        覆盖导入会清空本机不在备份里的记录，且需要手动从回滚备份恢复：
      </p>
      {importDiffLines(pendingImport.summary)
        .filter((l) => l.danger)
        .map((line) => (
          <p key={line.text} className={s.importDanger}>
            {line.text}
          </p>
        ))}
      {pendingImport.summary.droppedSessions === 0 &&
        pendingImport.summary.droppedRouteSets === 0 &&
        pendingImport.summary.droppedVideos === 0 && (
          <p className={s.importLine}>
            将以备份中的 {pendingImport.summary.backupSessions} 次攀岩、{pendingImport.summary.backupClimbs} 条线路完全替换当前数据。
          </p>
        )}
      <p className={s.importHint}>点击确认后会先自动导出一份当前数据，再执行覆盖。</p>
    </div>
  ) : null;

  const confirmCopy = {
    demo: {
      title: '载入演示数据？',
      message: '会用一份 16 周的示例战绩替换掉当前记录。想留着的话，先导出。',
      confirmText: '载入演示',
      danger: false,
    },
    clear: {
      title: '清空所有数据？',
      message: `当前 ${counts.sessions} 次攀岩、${counts.climbs} 条线路${counts.routeSets > 0 ? `、${counts.routeSets} 批换线` : ''}${counts.videos > 0 ? `、${counts.videos} 段视频记录` : ''}会从这台设备上消失，无法恢复。`,
      confirmText: '全部清空',
      danger: true,
    },
    import: {
      title: pendingImport?.mode === 'replace' ? '覆盖导入备份？' : '合并导入备份？',
      message: importMessage,
      confirmText: pendingImport?.mode === 'replace' ? '下一步：确认覆盖' : '合并导入',
      danger: pendingImport?.mode === 'replace',
    },
    'import-replace-confirm': {
      title: '再次确认：覆盖导入？',
      message: replaceConfirmMessage,
      confirmText: '确认覆盖',
      danger: true,
    },
  } as const;

  return (
    <div className={s.page}>
      <header className={s.header}>
        <div className={s.topBar}>
          <button
            type="button"
            className={s.back}
            onClick={() => {
              haptic('light');
              if (window.history.length > 1) navigate(-1);
              else navigate('/');
            }}
            aria-label="返回"
          >
            {ICONS.back}
          </button>
          <span className={s.kicker}>SETTINGS</span>
        </div>
        <div className={s.headerText}>
          <h1 className={s.title}>设置</h1>
          <p className={s.subtitle}>数据全存在本机浏览器里，不需要账号</p>
        </div>
      </header>

      {/* ---------- 块 1：数据（Apple Inset Grouped + Squircle） ---------- */}
      <section className={s.section} aria-label="数据">
        <div className={s.secBar}>
          <h2 className={s.secTitle}>数据管理</h2>
          <span className={s.secMeta}>
            {multiSummary.extraCount > 0
              ? `${multiSummary.totalCount} 场运动 · ${counts.climbs} 条攀岩`
              : `${counts.sessions} 次 · ${counts.climbs} 条`}
          </span>
        </div>

        <Card variant="raised" pad="none" className={s.groupCard}>
          <button
            type="button"
            className={s.row}
            onClick={doExport}
            disabled={!hasData}
          >
            <span className={`${s.squircle} ${s.sqBlue}`} aria-hidden="true">
              {ICONS.export}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>导出 JSON</span>
              <span className={s.rowSub}>
                {hasData
                  ? describeBackupStatus(backupMeta, counts.climbs)
                  : '还没有数据可以导出'}
              </span>
            </span>
            {hasData && <span className={s.rowChev}>{Chevron}</span>}
          </button>

          <button
            type="button"
            className={s.row}
            onClick={() => {
              haptic('light');
              fileRef.current?.click();
            }}
          >
            <span className={`${s.squircle} ${s.sqGreen}`} aria-hidden="true">
              {ICONS.import}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>导入 JSON</span>
              <span className={s.rowSub}>默认合并保留本机独有记录 · 可切换覆盖 · 不含视频文件</span>
            </span>
            <span className={s.rowChev}>{Chevron}</span>
          </button>

          <button
            type="button"
            className={s.row}
            onClick={() => {
              haptic('light');
              setConfirm('demo');
            }}
          >
            <span className={`${s.squircle} ${s.sqBanana}`} aria-hidden="true">
              {ICONS.demo}
            </span>
            <span className={s.rowBody}>
              <span className={s.rowTitle}>载入演示数据</span>
              <span className={s.rowSub}>用 16 周示例战绩预览各个页面</span>
            </span>
            <span className={s.rowChev}>{Chevron}</span>
          </button>

          <button
            type="button"
            className={s.row}
            onClick={() => {
              haptic('heavy');
              setConfirm('clear');
            }}
            disabled={!hasData}
          >
            <span className={`${s.squircle} ${s.sqRed}`} aria-hidden="true">
              {ICONS.trash}
            </span>
            <span className={s.rowBody}>
              <span className={`${s.rowTitle} ${hasData ? s.rowTitleDanger : ''}`}>
                清空所有数据
              </span>
              <span className={s.rowSub}>
                {hasData ? '删掉全部记录，无法撤销' : '已经是空的了'}
              </span>
            </span>
            {hasData && <span className={s.rowChev}>{Chevron}</span>}
          </button>
        </Card>

        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className={s.file}
          aria-label="选择 JSON 备份文件"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div id="backup" ref={backupNoteRef} className={s.backupAnchor}>
          <Card variant="raised" pad="md" className={s.backupNote} aria-labelledby="backup-note-title">
            <div className={s.backupNoteHead}>
              <span className={s.backupBadge}>备份贴士</span>
              <h3 id="backup-note-title" className={s.backupNoteTitle}>备份到哪了？</h3>
            </div>
            <p className={s.backupNoteText}>
              {dest.title}。{dest.steps.join('；')}。
            </p>
            <p className={s.backupNoteWarn}>{dest.truth}</p>
            <p className={s.backupNoteMuted}>
              建议每个月、或每新增 20 条线路导出一次。导入默认采用合并模式，旧备份不会误删本机新记录；视频文件不在备份里。
            </p>
          </Card>
        </div>
      </section>

      {/* ---------- 块 1.5：外观与夜练主题 ---------- */}
      <section className={s.section} aria-label="外观主题">
        <div className={s.secBar}>
          <h2 className={s.secTitle}>外观主题</h2>
          <span className={s.secMeta}>
            {themeMode === 'dark' ? '深色夜练' : themeMode === 'light' ? '日光浅色' : '跟随系统'}
          </span>
        </div>

        <Card variant="raised" pad="md" className={s.themeCard}>
          <p className={s.themeDesc}>
            晚间在岩馆、夜跑或健身房训练时，可切换到暖曜石深色模式保护视力。
          </p>
          <SegmentedControl<ThemeMode>
            label="选择外观主题"
            value={themeMode}
            onChange={(next) => {
              haptic('light');
              setThemeMode(next);
            }}
            options={[
              { value: 'system', label: '跟随系统' },
              { value: 'light', label: '浅色' },
              { value: 'dark', label: '深色夜练' },
            ]}
          />
        </Card>
      </section>

      {/* ---------- 块 1.6：Apple 风格按键音效与触感 ---------- */}
      <section className={s.section} aria-label="按键音效与触感">
        <div className={s.secBar}>
          <h2 className={s.secTitle}>按键音效与触感</h2>
          <span className={s.secMeta}>{soundEnabled ? '已开启' : '已静音'}</span>
        </div>

        <Card variant="raised" pad="md" className={s.themeCard}>
          <p className={s.themeDesc}>
            对标 Apple iOS 的清脆微交互点击音效与触感反馈（零外链音频、即时响应），点击下方可试听。
          </p>
          <SegmentedControl<'on' | 'off'>
            label="按键点击音效开关"
            value={soundEnabled ? 'on' : 'off'}
            onChange={(next) => {
              const on = next === 'on';
              setSoundEnabled(on);
              if (on) playUiSound('medium', true);
            }}
            options={[
              { value: 'on', label: '开启音效' },
              { value: 'off', label: '静音' },
            ]}
          />
          <div className={s.soundPreviewGrid} role="group" aria-label="试听 Apple 风格点击音效">
            {(
              [
                { kind: 'light', label: '轻点 Tock' },
                { kind: 'tick', label: '滚轮 Tick' },
                { kind: 'medium', label: '确认 Pop' },
                { kind: 'success', label: '成功清铃' },
              ] as const satisfies ReadonlyArray<{ kind: UiSoundKind; label: string }>
            ).map((item) => (
              <button
                key={item.kind}
                type="button"
                className={s.soundPill}
                onClick={() => {
                  playUiSound(item.kind, true);
                  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                    navigator.vibrate(item.kind === 'success' ? [10, 36, 18] : 8);
                  }
                }}
              >
                <span className={s.soundDot} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </Card>
      </section>

      {/* ---------- 块 2：关于 ---------- */}
      <section className={s.section} aria-label="关于">
        <div className={s.secBar}>
          <h2 className={s.secTitle}>关于</h2>
        </div>

        <Card variant="raised" pad="md" className={s.aboutCard}>
          <div className={s.aboutHead}>
            <BananaClimbLogo size="md" kicker="BANANA SPORT CLUB" />
            <p className={s.aboutLine}>记录汗水与进阶 · MiGo 香蕉派全能运动档案</p>
          </div>
          <dl className={s.meta}>
            <div>
              <dt>版本</dt>
              <dd>v{VERSION}</dd>
            </div>
            <div>
              <dt>存储</dt>
              <dd>本机 localStorage</dd>
            </div>
            <div>
              <dt>账号</dt>
              <dd>不需要</dd>
            </div>
            <div>
              <dt>网络</dt>
              <dd>离线可用</dd>
            </div>
          </dl>
        </Card>

        <div className={s.aboutActions}>
          <Button
            variant="primary"
            size="md"
            full
            onClick={() => {
              haptic('medium');
              void (async () => {
                try {
                  if ('serviceWorker' in navigator) {
                    const regs = await navigator.serviceWorker.getRegistrations();
                    await Promise.all(regs.map((r) => r.unregister()));
                  }
                  if ('caches' in window) {
                    const keys = await window.caches.keys();
                    await Promise.all(keys.map((k) => window.caches.delete(k)));
                  }
                } catch {
                  // ignore
                }
                const base = window.location.pathname;
                window.location.replace(`${base}?_r=${Date.now()}`);
              })();
            }}
          >
            强制拉取最新版本（保留本地数据）
          </Button>
          <Button variant="secondary" size="md" full onClick={() => navigate('/')}>
            回到首页
          </Button>
        </div>
      </section>

      {undo && (
        <div className={s.undoBar} role="status" aria-live="polite">
          <span className={s.undoText}>
            {undo.message} · 撤销只剩 {undo.left} 秒（刷新后失效）
          </span>
          <button type="button" className={s.undoBtn} onClick={undoImport}>
            撤销
          </button>
        </div>
      )}

      <BackupResultSheet
        open={exportResult !== null}
        ok={exportResult?.ok ?? true}
        json={exportResult?.json ?? ''}
        onClose={() => setExportResult(null)}
        onRetry={doExport}
      />

      <ConfirmDialog
        open={confirm !== null}
        title={confirm ? confirmCopy[confirm].title : ''}
        message={confirm ? confirmCopy[confirm].message : ''}
        confirmText={confirm ? confirmCopy[confirm].confirmText : '确定'}
        danger={confirm ? confirmCopy[confirm].danger : false}
        onCancel={() => {
          setConfirm(null);
          setPendingImport(null);
        }}
        onConfirm={onConfirm}
      />
    </div>
  );
}
