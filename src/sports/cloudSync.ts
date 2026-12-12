import { useStore } from '@/store';
import { BACKUP_MAX_VERSION, downloadBackup } from '@/lib/backup';
import { toDateStr } from '@/lib/date';
import { useSportStore } from './store';
import type { SportActivity } from './types';

export interface UnifiedBackupBundleV4 {
  app: 'sendit';
  version: number;
  platformVersion: 'multisport-v4';
  exportedAt: number;
  deviceId: string;
  /** 攀岩核心备份 JSON（兼容现有 v3 契约） */
  climbing: unknown;
  /** 多运动记录与删除墓碑 */
  multisport: {
    activities: SportActivity[];
    tombstones: Record<string, number>;
  };
}

export interface CloudSyncConfig {
  /** 自定义 WebDAV / REST JSON 同步地址（如自建 Nextcloud / Alist / Cloudflare Worker KV） */
  endpoint: string;
  /** 可选 Bearer Token 或 Basic Auth 凭据 */
  authHeader?: string;
  lastSyncedAt?: number;
  lastStatus?: string;
}

const DEVICE_ID_KEY = 'sendit.deviceId';
const CLOUD_CFG_KEY = 'sendit.cloudSync.v1';

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const next = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_ID_KEY, next);
    return next;
  } catch {
    return 'dev_local';
  }
}

export function loadCloudSyncConfig(): CloudSyncConfig {
  try {
    const raw = localStorage.getItem(CLOUD_CFG_KEY);
    if (!raw) return { endpoint: '' };
    const obj = JSON.parse(raw) as Partial<CloudSyncConfig>;
    return {
      endpoint: typeof obj.endpoint === 'string' ? obj.endpoint : '',
      authHeader: typeof obj.authHeader === 'string' ? obj.authHeader : undefined,
      lastSyncedAt: typeof obj.lastSyncedAt === 'number' ? obj.lastSyncedAt : undefined,
      lastStatus: typeof obj.lastStatus === 'string' ? obj.lastStatus : undefined,
    };
  } catch {
    return { endpoint: '' };
  }
}

export function saveCloudSyncConfig(cfg: CloudSyncConfig): void {
  try {
    localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
}

/** 生成包含攀岩 + 全部 5 项扩展运动的统一 v4 备份包（向前兼容旧 v3 攀岩字段） */
export function buildUnifiedBackupJSON(): string {
  const climbingRaw = JSON.parse(useStore.getState().exportJSON()) as Record<string, unknown>;
  const ms = useSportStore.getState();

  // 保留顶层 v3 字段（sessions/routeSets/routes/tombstones）以便老导入器无痛兼容，同时附加 multisport 块
  const bundle = {
    ...climbingRaw,
    version: BACKUP_MAX_VERSION,
    platformVersion: 'multisport-v4' as const,
    exportedAt: Date.now(),
    deviceId: getDeviceId(),
    multisport: {
      activities: ms.activities,
      tombstones: ms.tombstones,
    },
  };
  return JSON.stringify(bundle, null, 2);
}

/** 导出统一多运动全量备份文件 */
export function exportUnifiedBackupFile(): { ok: boolean; json: string } {
  const json = buildUnifiedBackupJSON();
  const totalClimbs = useStore.getState().sessions.reduce((n, s) => n + s.climbs.length, 0);
  const totalActs = useSportStore.getState().activities.length;
  try {
    downloadBackup(json, `sendit-multisport-${toDateStr()}.json`, totalClimbs + totalActs);
    return { ok: true, json };
  } catch {
    return { ok: false, json };
  }
}

/** 导入并合并统一备份包（攀岩走现有 LWW 合并 + 多运动走 tombstones LWW 合并，互不丢数据） */
export function importUnifiedBackupJSON(
  json: string,
  mode: 'merge' | 'replace' = 'merge',
): {
  ok: boolean;
  error?: string;
  climbingSessions: number;
  sportAdded: number;
  sportUpdated: number;
  sportDeleted: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: '不是合法的 JSON 备份文件', climbingSessions: 0, sportAdded: 0, sportUpdated: 0, sportDeleted: 0 };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '备份内容结构无效', climbingSessions: 0, sportAdded: 0, sportUpdated: 0, sportDeleted: 0 };
  }
  const obj = parsed as Record<string, unknown>;

  let climbingSessions = 0;
  if (Array.isArray(obj.sessions)) {
    const res = useStore.getState().importJSON(json, { mode });
    if (!res.ok) {
      return {
        ok: false,
        error: res.error ?? '攀岩记录合并失败',
        climbingSessions: 0,
        sportAdded: 0,
        sportUpdated: 0,
        sportDeleted: 0,
      };
    }
    climbingSessions = res.summary?.backupSessions ?? 0;
  }

  let sportAdded = 0;
  let sportUpdated = 0;
  let sportDeleted = 0;

  const msBlock = obj.multisport as { activities?: unknown; tombstones?: unknown } | undefined;
  if (msBlock && Array.isArray(msBlock.activities)) {
    const valid = msBlock.activities.filter(
      (a): a is SportActivity =>
        Boolean(a)
        && typeof a === 'object'
        && typeof (a as SportActivity).id === 'string'
        && typeof (a as SportActivity).sport === 'string'
        && typeof (a as SportActivity).date === 'string',
    );
    const tombs =
      msBlock.tombstones && typeof msBlock.tombstones === 'object'
        ? (msBlock.tombstones as Record<string, number>)
        : {};
    if (mode === 'replace') {
      useSportStore.getState().clearAll();
    }
    const r = useSportStore.getState().mergeRemote(valid, tombs);
    sportAdded = r.added;
    sportUpdated = r.updated;
    sportDeleted = r.deleted;
  }

  return { ok: true, climbingSessions, sportAdded, sportUpdated, sportDeleted };
}

/**
 * 双向云同步（兼容任意支持 GET / PUT JSON 的自建 WebDAV、Alist、Cloudflare Worker 或个人云端接口）：
 * 1. 先拉取远端 JSON（若 404 则视为首次上传）；
 * 2. 在本机执行无冲突 LWW 墓碑合并；
 * 3. 将合并后的最新全量数据推送回远端。
 */
export async function syncWithCloudEndpoint(
  cfg: CloudSyncConfig,
): Promise<{ ok: boolean; message: string; syncedAt?: number }> {
  const url = cfg.endpoint.trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, message: '请输入有效的 https:// 云端同步地址' };
  }

  const headers: Record<string, string> = {};
  if (cfg.authHeader?.trim()) {
    headers.Authorization = cfg.authHeader.trim();
  }

  try {
    // Step 1: Pull remote
    let pulledMsg = '首次初始化云端快照';
    const getRes = await fetch(url, { method: 'GET', headers });
    if (getRes.ok) {
      const remoteText = await getRes.text();
      if (remoteText.trim()) {
        const merged = importUnifiedBackupJSON(remoteText, 'merge');
        if (!merged.ok) {
          return { ok: false, message: `远端数据校验失败：${merged.error}` };
        }
        pulledMsg = `已合并远端（新增 ${merged.sportAdded} / 更新 ${merged.sportUpdated} 条多运动记录）`;
      }
    } else if (getRes.status !== 404) {
      return { ok: false, message: `拉取远端失败（HTTP ${getRes.status}），请检查权限或跨域设置` };
    }

    // Step 2: Push merged unified bundle
    const payload = buildUnifiedBackupJSON();
    const putRes = await fetch(url, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
      body: payload,
    });
    if (!putRes.ok) {
      return { ok: false, message: `推送到云端失败（HTTP ${putRes.status}）` };
    }

    const syncedAt = Date.now();
    const message = `双向同步成功 · ${pulledMsg}`;
    saveCloudSyncConfig({ ...cfg, lastSyncedAt: syncedAt, lastStatus: message });
    return { ok: true, message, syncedAt };
  } catch (err) {
    const detail = err instanceof Error ? err.message : '网络异常或跨域受限';
    return { ok: false, message: `云端连接失败：${detail}` };
  }
}
