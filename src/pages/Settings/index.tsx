import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { toDateStr } from '@/lib/date';
import {
  backupDestination, describeBackupStatus, detectBackupPlatform, downloadBackup,
  importDiffLines,
  hasImportDiff, previewImport, readBackupMeta, takeImportSnapshot,
  type BackupMeta, type ImportSnapshot, type ImportSummary,
} from '@/lib/backup';
import BackupResultSheet from './BackupResultSheet';
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import Sticker from '@/ui/Sticker';
import TornEdge from '@/ui/TornEdge';
import { useToast } from '@/ui/Toast';
import s from './Settings.module.css';

const VERSION = '0.1.0';

type ConfirmKind = 'demo' | 'clear' | 'import' | null;

const ICONS = {
  export: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 3v11m0 0 4.5-4.5M12 14 7.5 9.5M4 17v3h16v-3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  ),
  import: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 14V3m0 0 4.5 4.5M12 3 7.5 7.5M4 17v3h16v-3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  ),
  demo: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="m12 2 2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6Z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="miter" />
    </svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  ),
};

export default function SettingsPage() {
  const sessions = useStore((st) => st.sessions);
  const exportJSON = useStore((st) => st.exportJSON);
  const importJSON = useStore((st) => st.importJSON);
  const loadDemo = useStore((st) => st.loadDemo);
  const clearAll = useStore((st) => st.clearAll);

  const navigate = useNavigate();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState<ConfirmKind>(null);
  const [backupMeta, setBackupMeta] = useState<BackupMeta>(() => readBackupMeta());
  const [pendingImport, setPendingImport] = useState<{ json: string; summary: ImportSummary } | null>(null);
  const [undo, setUndo] = useState<{ snapshot: ImportSnapshot; left: number; message: string } | null>(null);
  const [exportResult, setExportResult] = useState<{ ok: boolean; json: string } | null>(null);
  const backupNoteRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.location.hash === '#backup') backupNoteRef.current?.scrollIntoView({ block: 'start' });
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
      // 成功也给出口:下载目录里的文件不算备份,复制 JSON 是另一条退路
      setExportResult({ ok: true, json });
    } catch {
      // 浏览器拦了下载(无痕/权限/不支持):JSON 还在,给复制与重试
      setExportResult({ ok: false, json });
    }
  };

  const runImport = (json: string) => {
    // 撤销快照:内存里留一份导入前的状态,10 秒内可恢复(刷新后失效)
    const snapshot = takeImportSnapshot(useStore.getState());
    const res = importJSON(json);
    if (res.ok) {
      const sum = res.summary;
      const detail = sum
        ? `已导入 ${sum.backupSessions} 次攀岩、${sum.backupClimbs} 条线路${sum.droppedSessions > 0 ? ` · 丢弃 ${sum.droppedSessions} 次旧记录` : ''}${sum.droppedRouteSets > 0 ? ` · 清空 ${sum.droppedRouteSets} 个换线` : ''}`
        : '数据已导入';
      // 成功提示不另发 toast:撤销条本身就是带操作的提示,两条会叠在一起把「撤销」盖住
      setUndo({ snapshot, left: 10, message: detail });
    } else {
      toast(res.error ?? '导入失败', { tone: 'orange', duration: 3600 });
    }
    setPendingImport(null);
  };

  const undoImport = () => {
    if (!undo) return;
    useStore.setState(undo.snapshot);
    setUndo(null);
    toast('已撤销导入,恢复到导入前的数据', { tone: 'paper' });
  };

  // 撤销条倒计时;到 0 自动消失(快照只在内存,刷新后本来也没了)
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
        toast(preview.error, { tone: 'orange', duration: 4200 });
        return;
      }
      if (hasData) {
        setPendingImport({ json: text, summary: preview.summary });
        setConfirm('import');
      } else {
        runImport(text);
      }
    } catch {
      toast('文件读不出来,换个文件试试', { tone: 'orange' });
    }
  };

  const onConfirm = () => {
    const kind = confirm;
    setConfirm(null);
    if (kind === 'demo') {
      loadDemo();
      toast('演示数据已载入', { tone: 'orange' });
    } else if (kind === 'clear') {
      clearAll();
      toast('已清空 · 重新开始', { tone: 'orange' });
    } else if (kind === 'import' && pendingImport) {
      runImport(pendingImport.json);
    }
  };

  const importMessage = pendingImport && hasImportDiff(pendingImport.summary)
    ? (
      <div className={s.importDiff}>
        {importDiffLines(pendingImport.summary).map((line) => (
          <p key={line.text} className={line.danger ? s.importDanger : s.importLine}>
            {line.text}
          </p>
        ))}
      </div>
    )
    : '这份文件里的记录会替换掉现在的战绩本。';

  const confirmCopy = {
    demo: {
      title: '载入演示数据?',
      message: '会用一份 16 周的示例战绩替换掉当前记录。想留着的话,先导出。',
      confirmText: '载入演示',
      danger: false,
    },
    clear: {
      title: '清空所有数据?',
      message: `当前 ${counts.sessions} 次攀岩、${counts.climbs} 条线路会从这台设备上消失,无法恢复。`,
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
      <header className={s.header}>
        <button type="button" className={s.back} onClick={() => navigate(-1)} aria-label="返回">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
          </svg>
        </button>
        <span className={s.kicker}>SETTINGS · 数据与设置</span>
        <h1 className={s.title}>设置</h1>
        <span className={s.stamp}>SEND IT. 岩记</span>
        <p className={s.lead}>数据只存在本机。换手机就导出带走;视频文件不在备份里。</p>
      </header>

      <TornEdge edge="top" color="var(--c-paper)" height={13} />
      <section className={s.panel} aria-labelledby="data-title">
        <div className={s.panelHead}>
          <h2 id="data-title" className={s.panelTitle}>数据</h2>
          <span className={s.count}>
            {counts.sessions} 次 · {counts.climbs} 条
          </span>
        </div>

        <div className={s.rows}>
          <button type="button" className={s.row} onClick={doExport} disabled={!hasData}>
            <span className={`${s.rowIcon} ${s.icNeon}`}>{ICONS.export}</span>
            <span className={s.rowText}>
              <span className={s.rowTitle}>导出 JSON</span>
              <span className={s.rowDesc}>{!hasData
                  ? '还没有数据可以导出'
                  : describeBackupStatus(backupMeta, counts.climbs)}</span>
            </span>
            <span className={s.chev} aria-hidden="true">→</span>
          </button>

          <button type="button" className={s.row} onClick={() => fileRef.current?.click()}>
            <span className={`${s.rowIcon} ${s.icBlue}`}>{ICONS.import}</span>
            <span className={s.rowText}>
              <span className={s.rowTitle}>导入 JSON</span>
              <span className={s.rowDesc}>从备份恢复 · 会覆盖当前数据 · 不含视频文件</span>
            </span>
            <span className={s.chev} aria-hidden="true">→</span>
          </button>

          <button type="button" className={s.row} onClick={() => setConfirm('demo')}>
            <span className={`${s.rowIcon} ${s.icOrange}`}>{ICONS.demo}</span>
            <span className={s.rowText}>
              <span className={s.rowTitle}>载入演示数据</span>
              <span className={s.rowDesc}>用 16 周示例战绩预览各个页面</span>
            </span>
            <span className={s.chev} aria-hidden="true">→</span>
          </button>

          <button type="button" className={`${s.row} ${s.dangerRow}`} onClick={() => setConfirm('clear')} disabled={!hasData}>
            <span className={`${s.rowIcon} ${s.icInk}`}>{ICONS.trash}</span>
            <span className={s.rowText}>
              <span className={s.rowTitle}>清空所有数据</span>
              <span className={s.rowDesc}>{hasData ? '删掉全部记录,无法撤销' : '已经是空的了'}</span>
            </span>
            <span className={s.chev} aria-hidden="true">→</span>
          </button>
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
      </section>

      <section className={s.backupNote} id="backup" ref={backupNoteRef} aria-labelledby="backup-note-title">
        <h2 id="backup-note-title" className={s.backupNoteTitle}>备份到哪了?</h2>
        <p className={s.backupNoteText}>
          {dest.title}。{dest.steps.join(';')}。
        </p>
        <p className={s.backupNoteWarn}>{dest.truth}</p>
        <p className={s.backupNoteText}>建议每个月、或每新增 20 条线路导出一次。视频文件不在备份里。</p>
      </section>

      <section className={s.about}>
        <div className={s.aboutCard}>
          <Sticker tone="neon" rotate={-5} size="sm" className={s.aboutSticker}>SEND IT.</Sticker>
          <h2 className={s.aboutTitle}>岩记</h2>
          <p className={s.aboutLine}>抱石战绩本 · 月度战报 · 成绩海报</p>
          <dl className={s.meta}>
            <div><dt>版本</dt><dd>v{VERSION}</dd></div>
            <div><dt>存储</dt><dd>本机 localStorage</dd></div>
            <div><dt>账号</dt><dd>不需要</dd></div>
            <div><dt>网络</dt><dd>离线可用</dd></div>
          </dl>
        </div>
        <p className={s.handNote}>爬到老,记到老。</p>
        <div className={s.aboutActions}>
          <Button variant="ghost" size="md" onClick={() => navigate('/')}>回到首页</Button>
        </div>
      </section>

      {undo && (
        <div className={s.undoBar} role="status" aria-live="polite">
          <span className={s.undoText}>
            {undo.message} · 撤销只剩 {undo.left} 秒(刷新后失效)
          </span>
          <button type="button" className={s.undoBtn} onClick={undoImport}>撤销</button>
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
