import { describe, it, expect } from 'vitest';
import {
  cleanupOrphans,
  cleanupOrphansWhenReady,
  deleteVideo,
  estimateUsage,
  getVideoBlob,
  listStoredIds,
  putVideo,
  requestPersistence,
  saveVideo,
  wrapStorageError,
  VideoStoreError,
  type StorageUsage,
  type VideoBackend,
} from './videoStore';

function namedError(name: string, message = name): Error {
  const err = new Error(message);
  err.name = name;
  return err;
}

/** 内存假实现:记录调用顺序,便于断言写入顺序与回滚 */
function memBackend(init: Record<string, Blob> = {}) {
  const map = new Map<string, Blob>(Object.entries(init));
  const calls: string[] = [];
  const backend: VideoBackend = {
    async put(id, blob) {
      calls.push(`put:${id}`);
      map.set(id, blob);
    },
    async get(id) {
      calls.push(`get:${id}`);
      return map.get(id) ?? null;
    },
    async remove(id) {
      calls.push(`remove:${id}`);
      map.delete(id);
    },
    async keys() {
      return [...map.keys()];
    },
    async usage(): Promise<StorageUsage | null> {
      return null;
    },
  };
  return { backend, map, calls };
}

describe('videoStore 基本读写', () => {
  it('put / get / list / delete 往返', async () => {
    const { backend, calls } = memBackend();
    const blob = new Blob(['climb'], { type: 'video/mp4' });
    await putVideo('v1', blob, backend);
    expect(await getVideoBlob('v1', backend)).toBe(blob);
    expect(await listStoredIds(backend)).toEqual(['v1']);
    await deleteVideo('v1', backend);
    expect(await getVideoBlob('v1', backend)).toBeNull();
    expect(calls).toEqual(['put:v1', 'get:v1', 'remove:v1', 'get:v1']);
  });
});

describe('saveVideo 写入顺序与回滚', () => {
  it('先写文件,再写元数据', async () => {
    const { backend, calls, map } = memBackend();
    await saveVideo('v2', new Blob(['x']), () => {
      calls.push('meta:v2');
    }, backend);
    expect(calls).toEqual(['put:v2', 'meta:v2']);
    expect(map.has('v2')).toBe(true);
  });

  it('元数据写失败 → 回滚删除文件并抛出', async () => {
    const { backend, calls, map } = memBackend();
    await expect(
      saveVideo('v3', new Blob(['x']), () => {
        throw new Error('store 写失败');
      }, backend),
    ).rejects.toBeInstanceOf(VideoStoreError);
    expect(calls).toEqual(['put:v3', 'remove:v3']);
    expect(map.has('v3')).toBe(false);
  });

  it('元数据写失败时保留配额错误码', async () => {
    const { backend, map } = memBackend();
    const err = await saveVideo('v4', new Blob(['x']), () => {
      throw namedError('QuotaExceededError');
    }, backend).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(VideoStoreError);
    expect((err as VideoStoreError).code).toBe('quota');
    expect(map.has('v4')).toBe(false);
  });

  it('文件写入失败时不会写元数据', async () => {
    const { calls } = memBackend();
    const broken: VideoBackend = {
      async put() {
        throw namedError('QuotaExceededError');
      },
      async get() {
        return null;
      },
      async remove() {},
      async keys() {
        return [];
      },
      async usage() {
        return null;
      },
    };
    await expect(
      saveVideo('v5', new Blob(['x']), () => {
        calls.push('meta:v5');
      }, broken),
    ).rejects.toMatchObject({
      code: 'quota',
    });
    expect(calls).toEqual([]);
  });
});

describe('cleanupOrphans', () => {
  it('只删没有元数据的文件,返回被删 id', async () => {
    const { backend, map, calls } = memBackend({
      keep1: new Blob(['a']),
      orphan1: new Blob(['b']),
      keep2: new Blob(['c']),
      orphan2: new Blob(['d']),
    });
    const removed = await cleanupOrphans(new Set(['keep1', 'keep2']), backend);
    expect(removed.sort()).toEqual(['orphan1', 'orphan2']);
    expect([...map.keys()].sort()).toEqual(['keep1', 'keep2']);
    expect(calls).toEqual(['remove:orphan1', 'remove:orphan2']);
  });

  it('全部有效时什么都不删', async () => {
    const { backend, map } = memBackend({ a: new Blob(['a']) });
    expect(await cleanupOrphans(new Set(['a']), backend)).toEqual([]);
    expect(map.size).toBe(1);
  });
});

describe('cleanupOrphansWhenReady(元数据读回前绝不清)', () => {
  it('videosReady=false 时一个都不删,也不读存储', async () => {
    const { backend, map, calls } = memBackend({
      v1: new Blob(['a']),
      v2: new Blob(['b']),
    });
    // 读回前 store.videos 还是空的 —— 这就是会删光全部文件的危险输入
    expect(await cleanupOrphansWhenReady(false, new Set<string>(), backend)).toEqual([]);
    expect(calls).toEqual([]);
    expect(map.size).toBe(2);
  });

  it('videosReady=true 但有效集合为空(读回失败 / 真的没有视频)时也不删', async () => {
    const { backend, map, calls } = memBackend({ v1: new Blob(['a']), v2: new Blob(['b']) });
    expect(await cleanupOrphansWhenReady(true, [], backend)).toEqual([]);
    expect(calls).toEqual([]);
    expect(map.size).toBe(2);
  });

  it('videosReady=true 时才真正清理', async () => {
    const { backend, map } = memBackend({ keep: new Blob(['a']), orphan: new Blob(['b']) });
    expect(await cleanupOrphansWhenReady(true, ['keep'], backend)).toEqual(['orphan']);
    expect([...map.keys()]).toEqual(['keep']);
  });
});

describe('错误归一', () => {
  it('QuotaExceededError → quota', () => {
    expect(wrapStorageError(namedError('QuotaExceededError')).code).toBe('quota');
  });
  it('SecurityError / InvalidStateError → blocked', () => {
    expect(wrapStorageError(namedError('SecurityError')).code).toBe('blocked');
    expect(wrapStorageError(namedError('InvalidStateError')).code).toBe('blocked');
  });
  it('其他 → io,且已是 VideoStoreError 时原样返回', () => {
    expect(wrapStorageError(new Error('boom')).code).toBe('io');
    const original = new VideoStoreError('unsupported', 'x');
    expect(wrapStorageError(original)).toBe(original);
  });
});

describe('不支持的环境(node 没有 indexedDB / storage)', () => {
  it('默认后端在无 indexedDB 时抛 unsupported', async () => {
    const err = await putVideo('v6', new Blob(['x'])).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(VideoStoreError);
    expect((err as VideoStoreError).code).toBe('unsupported');
  });

  it('estimateUsage 返回 null', async () => {
    expect(await estimateUsage()).toBeNull();
  });

  it('requestPersistence 返回 false', async () => {
    expect(await requestPersistence()).toBe(false);
  });
});
