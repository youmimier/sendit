import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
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
import {
  Button,
  Card,
  ConfirmDialog,
  ListRow,
  PageHeader,
  SectionHeader,
  useToast,
} from '@/ui';
import BackupResultSheet from './BackupResultSheet';
import s from './Settings.module.css';

const VERSION = '0.1.0';

type ConfirmKind = 'demo' | 'clear' | 'import' | 'import-replace-confirm' | null;

const ICONS = {
  back: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" />
    </svg>
  ),
  export: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M12 3v11m0 0 4.5-4.5M12 14 7.5 9.5M4 17v3h16v-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  ),
  import: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M12 14V3m0 0 4.5 4.5M12 3 7.5 7.5M4 17v3h16v-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  ),
  demo: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="m12 2 2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="miter" />
    </svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" strokeLinejoin="miter" />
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

/** V5 设置：去掉旧装饰，只留清晰的「数据」与「关于」两块；支持 V5.1 默认合并导入与显式覆盖导入。 */
export default function SettingsPage() {
  const sessions = useStore((st) => st.sessions);
  const exportJSON = useStore((st) => st.exportJSON);
  const importJSON = useStore((st) => st.importJSON);
  const loadDemo = useStore((st) => st.loadDemo);
  const clearAll = useStore((st) => st.clearAll);

  const navigate = useNavigate();
  const toast = useToast();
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

  const counts = useMemo(() => {
    const climbs = sessions.reduce((n, x) => n + x.climbs.length, 0);
    return { sessions: sessions.length, climbs };
  }, [sessions]);
  const hasData = sessions.length > 0;

  const platform = detectBackupPlatform(
    typeof navigator === 'undefined' ? '' : navigator.userAgent,
    typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints,
  );
  const dest = backupDestination(platform);

  const doExport = () => {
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
      setUndo({ snapshot, left: 10, message: formatImportResult(res.summary, mode) });
    } else {
      toast(res.error ?? '导入失败', { tone: 'danger', duration: 3600 });
    }
    setPendingImport(null);
  };

  const undoImport = () => {
    if (!undo) return;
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
            className={s.modeBtn}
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
      message: `当前 ${counts.sessions} 次攀岩、${counts.climbs} 条线路会从这台设备上消失，无法恢复。`,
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
      <PageHeader
        leading={
          <button
            type="button"
            className={s.back}
            onClick={() => navigate(-1)}
            aria-label="返回"
          >
            {ICONS.back}
          </button>
        }
        kicker="SETTINGS"
        title="设置"
        subtitle="数据仅存本机，换机前请导出"
      />

      {/* ---------- 块 1：数据 ---------- */}
      <section className={s.section} aria-label="数据">
        <SectionHeader
          title="数据"
          meta={`${counts.sessions} 次 · ${counts.climbs} 条`}
        />

        <div className={s.rows}>
          <ListRow
            leading={<span className={s.rowIcon}>{ICONS.export}</span>}
            title="导出 JSON"
            subtitle={
              hasData
                ? describeBackupStatus(backupMeta, counts.climbs)
                : '还没有数据可以导出'
            }
            onClick={doExport}
            disabled={!hasData}
            className={s.rowWrap}
          />

          <ListRow
            leading={<span className={s.rowIcon}>{ICONS.import}</span>}
            title="导入 JSON"
            subtitle="默认合并保留本机独有记录 · 可切换覆盖 · 不含视频文件"
            onClick={() => fileRef.current?.click()}
            className={s.rowWrap}
          />

          <ListRow
            leading={<span className={s.rowIcon}>{ICONS.demo}</span>}
            title="载入演示数据"
            subtitle="用 16 周示例战绩预览各个页面"
            onClick={() => setConfirm('demo')}
            className={s.rowWrap}
          />

          <ListRow
            leading={<span className={`${s.rowIcon} ${s.rowIconDanger}`}>{ICONS.trash}</span>}
            title="清空所有数据"
            subtitle={hasData ? '删掉全部记录，无法撤销' : '已经是空的了'}
            onClick={() => setConfirm('clear')}
            disabled={!hasData}
            className={`${s.rowWrap} ${s.dangerRow}`}
          />
        </div>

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
            <h3 id="backup-note-title" className={s.backupNoteTitle}>备份到哪了？</h3>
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

      {/* ---------- 块 2：关于 ---------- */}
      <section className={s.section} aria-label="关于">
        <SectionHeader title="关于" />
        <Card variant="raised" pad="md" className={s.aboutCard}>
          <div className={s.aboutHead}>
            <span className={s.aboutBrand}>SEND IT. 岩记</span>
            <p className={s.aboutLine}>抱石战绩本 · 月度战报 · 成绩海报</p>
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
