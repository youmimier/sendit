// 备份提醒:数据只在本机,iOS 长期不开的站点存储可能被清。
// 判定逻辑是纯函数(可测),读写 localStorage 的部分单独放在下面。

export interface BackupMeta {
  /** 上次导出时间戳 */
  lastExportAt?: number;
  /** 上次导出时的线路总数 */
  lastExportClimbs?: number;
  /** 上次点"之后再说"的时间戳 */
  dismissedAt?: number;
}

export const REMIND_MIN_CLIMBS = 20;
export const REMIND_NEW_CLIMBS = 20;
export const REMIND_AFTER_DAYS = 30;
export const SNOOZE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

export function shouldRemindBackup(
  input: { climbs: number; isDemo: boolean; now: number },
  meta: BackupMeta,
): boolean {
  const { climbs, isDemo, now } = input;
  if (isDemo || climbs < REMIND_MIN_CLIMBS) return false;
  if (meta.dismissedAt && now - meta.dismissedAt < SNOOZE_DAYS * DAY) return false;
  if (!meta.lastExportAt) return true;
  const added = climbs - (meta.lastExportClimbs ?? 0);
  return added >= REMIND_NEW_CLIMBS || now - meta.lastExportAt >= REMIND_AFTER_DAYS * DAY;
}

/** 「上次备份」的人话描述 */
export function describeLastBackup(meta: BackupMeta, now = Date.now()): string | null {
  if (!meta.lastExportAt) return null;
  const days = Math.floor((now - meta.lastExportAt) / DAY);
  if (days <= 0) return '今天';
  return `${days} 天前`;
}

const KEY = 'sendit.backup.v1';

export function readBackupMeta(): BackupMeta {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? (v as BackupMeta) : {};
  } catch {
    return {};
  }
}

export function writeBackupMeta(patch: BackupMeta): BackupMeta {
  const next = { ...readBackupMeta(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 无痕模式等:忽略,最坏就是多提醒几次 */
  }
  return next;
}

/** 触发浏览器下载 JSON,并记下"刚备份过" */
export function downloadBackup(json: string, fileName: string, climbs: number): BackupMeta {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return writeBackupMeta({ lastExportAt: Date.now(), lastExportClimbs: climbs, dismissedAt: undefined });
}
