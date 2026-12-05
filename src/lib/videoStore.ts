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
  /** 文件写入时间(ms)。老数据 / 读不到返回 null */
  storedAt(id: string): Promise<number | null>;
  usage(): Promise<StorageUsage | null>;
}

export const VIDEO_DB_NAME = 'sendit-video';
const STORE_NAME = 'blobs';
/** v2:每条记录从裸 Blob 改成 { blob, at },at 用于孤儿清理的宽限期 */
const DB_VERSION = 2;
/** 孤儿清理宽限期:写入不到 5 分钟的文件不删,避免误删另一个标签页刚写、还没来及写元数据的文件 */
export const ORPHAN_GRACE_MS = 5 * 60_000;

interface StoredRecord {
  blob: Blob;
  at: number;
}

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
    req.onupgradeneeded = (event) => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
        return;
      }
      // v1 → v2:把裸 Blob 包成 { blob, at }。老文件的 at 记成升级时刻,
      // 这样它们会走一遍宽限期再成为可清理的孤儿(宁可晚清,不能误删)。
      if ((event as IDBVersionChangeEvent).oldVersion < 2 && req.transaction) {
        const store = req.transaction.objectStore(STORE_NAME);
        const cursor = store.openCursor();
        cursor.onsuccess = () => {
          const cur = cursor.result;
          if (!cur) return;
          if (cur.value instanceof Blob) cur.update({ blob: cur.value, at: Date.now() });
          cur.continue();
        };
      }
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
      const record: StoredRecord = { blob, at: Date.now() };
      await withStore('readwrite', (store) => store.put(record, id), factory);
    },
    async get(id) {
      if (!idbFactoryOrNull(factory)) throw new VideoStoreError('unsupported', '这个浏览器不支持 IndexedDB');
      const record = await withStore<StoredRecord | Blob | undefined>('readonly', (store) => store.get(id), factory);
      if (!record) return null;
      return record instanceof Blob ? record : record.blob;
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
    async storedAt(id) {
      if (!idbFactoryOrNull(factory)) throw new VideoStoreError('unsupported', '这个浏览器不支持 IndexedDB');
      const record = await withStore<StoredRecord | Blob | undefined>('readonly', (store) => store.get(id), factory);
      if (!record || record instanceof Blob) return null;
      return typeof record.at === 'number' ? record.at : null;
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

/** 某个文件写进 IndexedDB 的时间(ms)。读不到 / 老数据返回 null。 */
export async function getVideoStoredAt(id: string, backend?: VideoBackend): Promise<number | null> {
  return guard(() => backendOf(backend).storedAt(id));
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

export type VideoLoadState = 'pending' | 'ok' | 'failed';

export interface CleanupOptions {
  /** 判定时间,默认 Date.now();测试用 */
  now?: number;
  /** 宽限期,默认 ORPHAN_GRACE_MS */
  graceMs?: number;
  backend?: VideoBackend;
}

/**
 * 删掉 IndexedDB 里有文件、但 store 里已没有元数据的条目(删攀岩 / 导入备份后)。
 * 只删「写入超过宽限期」的文件:另一个标签页可能刚 putVideo、还没 addVideo,
 * 这段时间里它看起来就是孤儿,删了就是丢用户的视频。
 */
export async function cleanupOrphans(
  validIds: Set<string>,
  opts: CleanupOptions = {},
): Promise<string[]> {
  const b = backendOf(opts.backend);
  const now = opts.now ?? Date.now();
  const graceMs = opts.graceMs ?? ORPHAN_GRACE_MS;
  const stored = await guard(() => b.keys());
  const removed: string[] = [];
  for (const id of stored) {
    if (validIds.has(id)) continue;
    let at: number | null;
    try {
      at = await guard(() => b.storedAt(id));
    } catch {
      continue; // 读不到时间就不动它
    }
    if (at === null) continue; // 老数据 / 时间未知:宁可不删
    if (now - at < graceMs) continue; // 宽限期内:可能是别的标签页正在导入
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
 * 会「据 videos 删文件」的入口,必须走这里。
 * `videosLoad !== 'ok'`(还没读回 / 读回失败)时一个都不删:
 * 读回失败时 store 也可能 videosReady=true 且 videos 为空,直接清等于删光用户所有视频。
 * 读回成功但集合为空是可信的(用户真的删光了),此时允许清 —— 宽限期会保住刚写入的文件。
 */
export async function cleanupOrphansWhenReady(
  videosLoad: VideoLoadState,
  validIds: Iterable<string>,
  opts: CleanupOptions = {},
): Promise<string[]> {
  if (videosLoad !== 'ok') return [];
  return cleanupOrphans(new Set(validIds), opts);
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
