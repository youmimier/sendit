import { useRef, useState } from 'react';
import { copyText } from '@/lib/backup';
import { Button, Sheet, haptic, useToast } from '@/ui';
import {
  buildUnifiedBackupJSON,
  exportUnifiedBackupFile,
  getDeviceId,
  importUnifiedBackupJSON,
  loadCloudSyncConfig,
  saveCloudSyncConfig,
  syncWithCloudEndpoint,
} from '@/sports/cloudSync';
import s from './Sports.module.css';

export interface CloudSyncSheetProps {
  open: boolean;
  onClose: () => void;
}

export function CloudSyncSheet({ open, onClose }: CloudSyncSheetProps) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [cfg, setCfg] = useState(() => loadCloudSyncConfig());
  const [syncing, setSyncing] = useState(false);
  const [pasteBox, setPasteBox] = useState('');
  const deviceId = getDeviceId();

  const onExportAll = () => {
    haptic('light');
    const res = exportUnifiedBackupFile();
    toast(
      res.ok
        ? '统一多运动备份（含攀岩 + 5 项扩展运动）已导出！'
        : '浏览器拦截了下载，可点下方「复制多设备同步包」手动保存',
      { tone: res.ok ? 'flash' : 'neutral' },
    );
  };

  const onCopySyncBundle = async () => {
    haptic('light');
    const ok = await copyText(buildUnifiedBackupJSON());
    toast(ok ? '已复制多设备全量同步 JSON，在另一台设备粘贴即可无冲突合并' : '复制受限，请直接导出文件', {
      tone: ok ? 'paper' : 'neutral',
    });
  };

  const onImportFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = importUnifiedBackupJSON(text, 'merge');
      if (res.ok) {
        haptic('success');
        toast(
          `无冲突合并完成：攀岩 ${res.climbingSessions} 场 · 多运动新增 ${res.sportAdded} / 更新 ${res.sportUpdated}`,
          { tone: 'flash' },
        );
      } else {
        toast(res.error ?? '导入失败', { tone: 'danger' });
      }
    } catch {
      toast('读取备份文件失败', { tone: 'danger' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onImportPaste = () => {
    if (!pasteBox.trim()) return;
    const res = importUnifiedBackupJSON(pasteBox, 'merge');
    if (res.ok) {
      haptic('success');
      setPasteBox('');
      toast(`已合并另一台设备数据（多运动 +${res.sportAdded} / 更新 ${res.sportUpdated}）`, { tone: 'flash' });
    } else {
      toast(res.error ?? '同步包格式无效', { tone: 'danger' });
    }
  };

  const onCloudSync = async () => {
    haptic('medium');
    saveCloudSyncConfig(cfg);
    setSyncing(true);
    const res = await syncWithCloudEndpoint(cfg);
    setSyncing(false);
    setCfg(loadCloudSyncConfig());
    toast(res.message, { tone: res.ok ? 'flash' : 'danger', duration: 4000 });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title="离线备份与多设备云同步"
      subtitle={`设备标识 ${deviceId} · 墓碑 LWW 合并，断网可用、换机不丢`}
    >
      <div className={s.sheetForm}>
        {/* 1. 本地全量备份 & 多设备无冲突合并 */}
        <div className={s.syncCard}>
          <strong className={s.syncTitle}>统一全量备份（攀岩 + 全 5 项新运动）</strong>
          <p className={s.syncSub}>
            导出单份 JSON 备份文件或复制同步包到另一台设备导入，按时间戳自动合并、删除墓碑防复活。
          </p>
          <div className={s.syncBtnRow}>
            <Button variant="primary" size="sm" onClick={onExportAll}>
              导出全量备份
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void onCopySyncBundle()}>
              复制同步包
            </Button>
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
              导入并合并
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className={s.hiddenInput}
            onChange={(e) => void onImportFile(e.target.files?.[0] ?? null)}
          />
        </div>

        {/* 2. 粘贴另一台设备的同步包 */}
        <div className={s.syncCard}>
          <label htmlFor="ms-paste-sync" className={s.syncTitle}>
            跨设备粘贴合并（iPhone ↔ iPad ↔ 电脑）
          </label>
          <textarea
            id="ms-paste-sync"
            rows={2}
            className={s.textarea}
            value={pasteBox}
            placeholder="粘贴另一台设备导出的同步 JSON 内容…"
            onChange={(e) => setPasteBox(e.target.value)}
          />
          <Button variant="secondary" size="sm" disabled={!pasteBox.trim()} onClick={onImportPaste}>
            执行无冲突合并
          </Button>
        </div>

        {/* 3. 自定义云端同步（WebDAV / REST JSON 端点） */}
        <div className={s.syncCard}>
          <strong className={s.syncTitle}>云端自动双向同步（WebDAV / 自建接口）</strong>
          <p className={s.syncSub}>
            支持任意支持 GET / PUT JSON 的云存储端点（如 Cloudflare Worker、Alist、Nextcloud），数据只存在你自己掌控的云端。
          </p>
          <label className={s.field}>
            <span className={s.fieldLbl}>云端 JSON 地址（HTTPS）</span>
            <input
              type="url"
              className={s.input}
              value={cfg.endpoint}
              placeholder="https://your-cloud.example.com/sendit-sync.json"
              onChange={(e) => setCfg((prev) => ({ ...prev, endpoint: e.target.value }))}
            />
          </label>
          <label className={s.field}>
            <span className={s.fieldLbl}>Authorization 凭据（选填，如 Bearer xxx）</span>
            <input
              type="password"
              className={s.input}
              value={cfg.authHeader ?? ''}
              placeholder="可选鉴权头，仅保存在本机"
              onChange={(e) => setCfg((prev) => ({ ...prev, authHeader: e.target.value }))}
            />
          </label>
          {cfg.lastStatus && (
            <p className={s.syncStatus}>{cfg.lastStatus}</p>
          )}
          <Button
            variant="primary"
            full
            disabled={syncing || !cfg.endpoint.trim()}
            onClick={() => void onCloudSync()}
          >
            {syncing ? '正在拉取并合并推送…' : '立即双向云同步'}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
