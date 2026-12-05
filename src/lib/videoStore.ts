// 攀岩视频的文件本体存储(IndexedDB)。
// 元数据(VideoClip)在 store 里,这里只负责 Blob,按 VideoClip.id 存取。
// 契约:docs/CONTRACTS.md §10;写入顺序 = newVideoId → putVideo 成功 → store.addVideo(见 saveVideo)。

export type VideoErrorCode = 'unsupported' | 'quota' | 'blocked' | 'io';

/** 所有失败都抛这个,UI 按 code 给人话提示 */
export class VideoStoreError extends Error {
  readonly code: VideoErrorCode;
  readonly cause?: unknown;

  constructor(code: VideoErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'VideoStoreError';
    this.code = code;
    this.cause = cause;
  }
}

export interface StorageUsage {
  usage: number;
  quota: number;
}

/** 存储后端(IndexedDB 实现 + 测试用内存实现共用这个接口) */
export interface VideoBackend {
  put(id: string, blob: Blob): Promise<void>;
  get(id: string): Promise<Blob | null>;
  remove(id: string): Promise<void>;
  keys(): Promise<string[]>;
  usage(): Promise<StorageUsage | null>;
}

export const VIDEO_DB_NAME = 'sendit-video';
const STORE_NAME = 'blobs';
const DB_VERSION = 1;

/** 把浏览器原生错误归一成可识别的种类 */
export function wrapStorageError(err: unknown): VideoStoreError {
  if (err instanceof VideoStoreError) return err;
  const name = (err as { name?: string } | null)?.name ?? '';
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
    return new VideoStoreError('quota', '手机存储空间不够了', err);
  }
  if (name === 'SecurityError' || name === 'InvalidStateError' || name === 'NotAllowedError') {
    return new VideoStoreError('blocked', '浏览器不允许使用本地存储(可能是无痕模式)', err);
  }
  return new VideoStoreError('io', '读写本地视频存储失败', err);
}

function idbFactoryOrNull(factory?: IDBFactory): IDBFactory | null {
  if (factory) return factory;
  return typeof indexedDB !== 'undefined' ? indexedDB : null;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(factory?: IDBFactory): Promise<IDBDatabase> {
  const idb = idbFactoryOrNull(factory);
  if (!idb) return Promise.reject(new VideoStoreError('unsupported', '这个浏览器不支持 IndexedDB'));
  return new Promise<IDBDatabase>((resolve, reject) => {
    let req: IDBOpenDBRequest;
    try {
      req = idb.open(VIDEO_DB_NAME, DB_VERSION);
    } catch (err) {
      reject(wrapStorageError(err));
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => {
      const db = req.result;
      // 别的标签页升级版本时主动让路,避免卡死
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(wrapStorageError(req.error));
    req.onblocked = () => reject(new VideoStoreError('blocked', '本地视频存储被其他标签页占用'));
  });
}

function cachedDb(factory?: IDBFactory): Promise<IDBDatabase> {
  // 只在默认 factory 下缓存连接;测试传自定义 factory 时每次新建
  if (factory) return openDb(factory);
  if (!dbPromise) {
    dbPromise = openDb().catch((err) => {
      dbPromise = null; // 失败不缓存,下次重试
      throw err;
    });
  }
  return dbPromise;
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
  factory?: IDBFactory,
): Promise<T> {
  const db = await cachedDb(factory);
  return new Promise<T>((resolve, reject) => {
    let request: IDBRequest;
    let tx: IDBTransaction;
    try {
      tx = db.transaction(STORE_NAME, mode);
      request = run(tx.objectStore(STORE_NAME));
    } catch (err) {
      reject(wrapStorageError(err));
      return;
    }
    let value: T;
    request.onsuccess = () => {
      value = request.result as T;
    };
    tx.oncomplete = () => resolve(value);
    tx.onerror = () => reject(wrapStorageError(tx.error ?? request.error));
    tx.onabort = () => reject(wrapStorageError(tx.error ?? request.error));
  });
}

/** 原生 IndexedDB 后端。factory 仅测试时传。 */
export function createIdbBackend(factory?: IDBFactory): VideoBackend {
  return {
    async put(id, blob) {
      if (!idbFactoryOrNull(factory)) throw new VideoStoreError('unsupported', '这个浏览器不支持 IndexedDB');
      await withStore('readwrite', (store) => store.put(blob, id), factory);
    },
    async get(id) {
      if (!idbFactoryOrNull(factory)) throw new VideoStoreError('unsupported', '这个浏览器不支持 IndexedDB');
      const blob = await withStore<Blob | undefined>('readonly', (store) => store.get(id), factory);
      return blob ?? null;
    },
    async remove(id) {
      if (!idbFactoryOrNull(factory)) throw new VideoStoreError('unsupported', '这个浏览器不支持 IndexedDB');
      await withStore('readwrite', (store) => store.delete(id), factory);
    },
    async keys() {
      if (!idbFactoryOrNull(factory)) throw new VideoStoreError('unsupported', '这个浏览器不支持 IndexedDB');
      const keys = await withStore<IDBValidKey[]>('readonly', (store) => store.getAllKeys(), factory);
      return keys.map(String);
    },
    usage() {
      return readUsage();
    },
  };
}

let defaultBackend: VideoBackend | null = null;

function backendOf(override?: VideoBackend): VideoBackend {
  if (override) return override;
  if (!defaultBackend) defaultBackend = createIdbBackend();
  return defaultBackend;
}

/* ---------------- 对外 API ---------------- */

/** 对外 API 统一把底层错误归一成 VideoStoreError */
async function guard<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    throw wrapStorageError(err);
  }
}

export async function putVideo(id: string, blob: Blob, backend?: VideoBackend): Promise<void> {
  await guard(() => backendOf(backend).put(id, blob));
}

export async function getVideoBlob(id: string, backend?: VideoBackend): Promise<Blob | null> {
  return guard(() => backendOf(backend).get(id));
}

export async function deleteVideo(id: string, backend?: VideoBackend): Promise<void> {
  await guard(() => backendOf(backend).remove(id));
}

export async function listStoredIds(backend?: VideoBackend): Promise<string[]> {
  return guard(() => backendOf(backend).keys());
}

/**
 * 写入顺序:先落文件,再写元数据。
 * 元数据写失败会回滚删除刚写的文件 —— 不留下"有文件没记录"的孤儿。
 */
export async function saveVideo(
  id: string,
  blob: Blob,
  writeMeta: () => void | Promise<void>,
  backend?: VideoBackend,
): Promise<void> {
  const b = backendOf(backend);
  await guard(() => b.put(id, blob));
  try {
    await writeMeta();
  } catch (err) {
    await b.remove(id).catch(() => undefined);
    throw wrapStorageError(err);
  }
}

/** 删掉 IndexedDB 里有文件、但 store 里已没有元数据的条目(删攀岩 / 导入备份后)。 */
export async function cleanupOrphans(validIds: Set<string>, backend?: VideoBackend): Promise<string[]> {
  const b = backendOf(backend);
  const stored = await guard(() => b.keys());
  const orphans = stored.filter((id) => !validIds.has(id));
  const removed: string[] = [];
  for (const id of orphans) {
    try {
      await b.remove(id);
      removed.push(id);
    } catch {
      // 单条失败不阻断其余清理
    }
  }
  return removed;
}

/**
 * 只有在视频元数据已经从 IndexedDB 读回(`videosReady`)之后才允许清理孤儿。
 * 两道保险,都是为了不在"有效集合其实是空的"时把用户视频删光:
 * ① 读回前 `validIds` 是空的;
 * ② 元数据读回**失败**(loadVideoMeta 返回 null)时 store 也会把 videosReady 置 true,
 *    此时 videos 同样是空的 —— 所以有效集合为空时一律不清。
 */
export async function cleanupOrphansWhenReady(
  videosReady: boolean,
  validIds: Iterable<string>,
  backend?: VideoBackend,
): Promise<string[]> {
  if (!videosReady) return [];
  const ids = [...validIds];
  if (ids.length === 0) return [];
  return cleanupOrphans(new Set(ids), backend);
}

async function readUsage(): Promise<StorageUsage | null> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage?.estimate) return null;
  try {
    const est = await storage.estimate();
    return { usage: est.usage ?? 0, quota: est.quota ?? 0 };
  } catch {
    return null;
  }
}

/** 已用空间。浏览器不支持时返回 null(不抛错)。 */
export async function estimateUsage(): Promise<StorageUsage | null> {
  return readUsage();
}

/** 申请持久化存储。不支持 / 被拒绝时返回 false(不抛错)。 */
export async function requestPersistence(): Promise<boolean> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage?.persist) return false;
  try {
    return await storage.persist();
  } catch {
    return false;
  }
}
