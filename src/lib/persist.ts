// 浏览器持久存储(navigator.storage.persist)安全封装。
// 纯函数/浏览器环境安全:在 Node、SSR 或不支持 StorageManager 的浏览器里绝不抛错。

export type PersistStatus = 'granted' | 'denied' | 'unsupported' | 'unknown';

export interface StorageManagerLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}

export interface PersistStatusDescription {
  label: string;
  hint: string;
  suggestAddToHome: boolean;
}

function resolveStorage(storage?: StorageManagerLike | null): StorageManagerLike | null {
  if (storage !== undefined) return storage;
  if (typeof navigator === 'undefined') return null;
  const s = (navigator as { storage?: StorageManagerLike }).storage;
  return s ?? null;
}

/** 查询当前站点是否已获得持久存储权限(Node 或无 navigator.storage 时返回 'unsupported') */
export async function getStoragePersistStatus(storage?: StorageManagerLike | null): Promise<PersistStatus> {
  const sm = resolveStorage(storage);
  if (!sm || typeof sm.persisted !== 'function') return 'unsupported';
  try {
    const ok = await sm.persisted();
    return ok ? 'granted' : 'denied';
  } catch {
    return 'unknown';
  }
}

/** 向浏览器申请持久存储权限(Node 或无 navigator.storage 时返回 'unsupported') */
export async function requestPersistentStorage(storage?: StorageManagerLike | null): Promise<PersistStatus> {
  const sm = resolveStorage(storage);
  if (!sm || typeof sm.persist !== 'function') return 'unsupported';
  try {
    const ok = await sm.persist();
    return ok ? 'granted' : 'denied';
  } catch {
    return 'unknown';
  }
}

/** 面向用户的人话状态说明;denied / unsupported 时引导「添加到主屏幕」并定期导出备份 */
export function describePersistStatus(status: PersistStatus): PersistStatusDescription {
  switch (status) {
    case 'granted':
      return {
        label: '已开启持久存储',
        hint: '浏览器已承诺不会轻易清理本站数据,但换手机或手动清缓存仍可能丢失,建议定期导出备份。',
        suggestAddToHome: false,
      };
    case 'denied':
      return {
        label: '未获持久存储权限',
        hint: '浏览器可能在空间不足或长期未打开时自动清理数据。建议「添加到主屏幕」以提升留存稳定性,并定期导出备份。',
        suggestAddToHome: true,
      };
    case 'unsupported':
      return {
        label: '当前浏览器不支持持久存储',
        hint: '系统可能会在长期未访问时自动清理网页数据。建议「添加到主屏幕」并定期导出备份。',
        suggestAddToHome: true,
      };
    case 'unknown':
      return {
        label: '存储保护状态未知',
        hint: '暂时无法确认持久存储状态,建议定期导出备份以免数据丢失。',
        suggestAddToHome: false,
      };
  }
}
