// 视频元数据(VideoClip[])的持久化:放 IndexedDB,不放 localStorage。
// 原因:封面是 data URL,200 条约占 localStorage 一半额度,写满时战绩会一起写失败。
// 与 videoStore.ts(存文件本体)用不同的库,互不影响版本升级。
import type { VideoClip } from '@/types';

const DB_NAME = 'sendit-video-meta';
const STORE = 'meta';
const KEY = 'all';

function factory(): IDBFactory | null {
  return typeof indexedDB !== 'undefined' ? indexedDB : null;
}

export const videoMetaSupported = () => factory() !== null;

function open(): Promise<IDBDatabase> {
  const idb = factory();
  if (!idb) return Promise.reject(new Error('unsupported'));
  return new Promise((resolve, reject) => {
    const req = idb.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

/** 读取;不支持或失败返回 null(调用方当作「没有」处理,不崩) */
export async function loadVideoMeta(): Promise<VideoClip[] | null> {
  try {
    const db = await open();
    return await new Promise<VideoClip[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as VideoClip[]) : []);
      };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    });
  } catch {
    return null;
  }
}

/** 写入整份列表;失败抛出,由 store 转成用户可见提示 */
export async function saveVideoMeta(videos: VideoClip[]): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(videos, KEY);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
}
