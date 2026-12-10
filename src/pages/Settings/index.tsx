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

type ConfirmKind = 'demo' | 'clear' | 'import' | null;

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

/** V5 设置：去掉旧装饰，只留清晰的「数据」与「关于」两块。 */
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
  const [pendingImport, setPendingImport] = useState<{ json: string; summary: ImportSummary } | null>(null);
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

  const runImport = (json: string) => {
    const snapshot = takeImportSnapshot(useStore.getState());
    const res = importJSON(json);
    if (res.ok) {
      const sum = res.summary;
      const detail = sum
        ? `已导入 ${sum.backupSessions} 次攀岩、${sum.backupClimbs} 条线路${sum.droppedSessions > 0 ? ` · 丢弃 ${sum.droppedSessions} 次旧记录` : ''}${sum.droppedRouteSets > 0 ? ` · 清空 ${sum.droppedRouteSets} 个换线` : ''}`
        : '数据已导入';
      setUndo({ snapshot, left: 10, message: detail });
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

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const state = useStore.getState();
      const preview = previewImport(text, {
        sessions: state.sessions,
        videos: state.videos,
        routeSets: state.routeSets,
        routes: state.routes,
      });
      if (!preview.ok) {
        toast(preview.error, { tone: 'danger', duration: 4200 });
        return;
      }
      if (hasData) {
        setPendingImport({ json: text, summary: preview.summary });
        setConfirm('import');
      } else {
        runImport(text);
      }
    } catch {
      toast('文件读不出来，换个文件试试', { tone: 'danger' });
    }
  };

  const onConfirm = () => {
    const kind = confirm;
    setConfirm(null);
    if (kind === 'demo') {
      loadDemo();
      toast('演示数据已载入', { tone: 'flash' });
    } else if (kind === 'clear') {
      clearAll();
      toast('已清空 · 重新开始', { tone: 'flash' });
    } else if (kind === 'import' && pendingImport) {
      runImport(pendingImport.json);
    }
  };

  const importMessage =
    pendingImport && hasImportDiff(pendingImport.summary) ? (
      <div className={s.importDiff}>
        {importDiffLines(pendingImport.summary).map((line) => (
          <p key={line.text} className={line.danger ? s.importDanger : s.importLine}>
            {line.text}
          </p>
        ))}
      </div>
    ) : (
      '这份文件里的记录会替换掉现在的战绩本。'
    );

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
      title: '导入会覆盖当前数据',
      message: importMessage,
      confirmText: '覆盖导入',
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
            subtitle="从备份恢复 · 会覆盖当前数据 · 不含视频文件"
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
              建议每个月、或每新增 20 条线路导出一次。视频文件不在备份里。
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
