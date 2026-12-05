import { describe, it, expect } from 'vitest';
import {
  cleanupOrphans,
  cleanupOrphansWhenReady,
  deleteVideo,
  estimateUsage,
  getVideoBlob,
  listStoredIds,
  ORPHAN_GRACE_MS,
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

interface MemRecord {
  blob: Blob;
  at: number;
}

const AN_HOUR_AGO = 60 * 60_000;

/**
 * 内存假实现:记录调用顺序,便于断言写入顺序与回滚。
 * init 里的文件默认「一小时前写入」,即已经过了孤儿清理的宽限期。
 */
function memBackend(init: Record<string, Blob> = {}, storedAt = Date.now() - AN_HOUR_AGO) {
  const map = new Map<string, MemRecord>(
    Object.entries(init).map(([id, blob]) => [id, { blob, at: storedAt }]),
  );
  const calls: string[] = [];
  const backend: VideoBackend = {
    async put(id, blob) {
      calls.push(`put:${id}`);
      map.set(id, { blob, at: Date.now() });
    },
    async get(id) {
      calls.push(`get:${id}`);
      return map.get(id)?.blob ?? null;
    },
    async remove(id) {
      calls.push(`remove:${id}`);
      map.delete(id);
    },
    async keys() {
      return [...map.keys()];
    },
    async storedAt(id) {
      return map.get(id)?.at ?? null;
    },
    async usage(): Promise<StorageUsage | null> {
      return null;
    },
  };
  const setAt = (id: string, at: number) => {
    const rec = map.get(id);
    if (rec) rec.at = at;
  };
  return { backend, map, calls, setAt };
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
      async storedAt() {
        return null;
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

describe('cleanupOrphans:只删过期的孤儿', () => {
  it('只删没有元数据的文件,返回被删 id', async () => {
    const { backend, map, calls } = memBackend({
      keep1: new Blob(['a']),
      orphan1: new Blob(['b']),
      keep2: new Blob(['c']),
      orphan2: new Blob(['d']),
    });
    const removed = await cleanupOrphans(new Set(['keep1', 'keep2']), { backend });
    expect(removed.sort()).toEqual(['orphan1', 'orphan2']);
    expect([...map.keys()].sort()).toEqual(['keep1', 'keep2']);
    expect(calls).toEqual(['remove:orphan1', 'remove:orphan2']);
  });

  it('全部有效时什么都不删', async () => {
    const { backend, map } = memBackend({ a: new Blob(['a']) });
    expect(await cleanupOrphans(new Set(['a']), { backend })).toEqual([]);
    expect(map.size).toBe(1);
  });

  it('宽限期内写的新文件不删(另一个标签页可能正在导入)', async () => {
    const { backend, map } = memBackend();
    const now = Date.now();
    await backend.put('fresh', new Blob(['x']));
    expect(await cleanupOrphans(new Set<string>(), { backend, now })).toEqual([]);
    expect(map.has('fresh')).toBe(true);
  });

  it('宽限期边界:差 1ms 保留,刚好到期才删', async () => {
    const now = 1_000_000_000;
    const { backend, map, setAt } = memBackend({ young: new Blob(['a']), old: new Blob(['b']) }, now);
    setAt('young', now - ORPHAN_GRACE_MS + 1);
    setAt('old', now - ORPHAN_GRACE_MS);
    expect(await cleanupOrphans(new Set<string>(), { backend, now })).toEqual(['old']);
    expect(map.has('young')).toBe(true);
  });

  it('写入时间未知的老记录不删(宁可不删)', async () => {
    const broken: VideoBackend = {
      async put() {},
      async get() {
        return null;
      },
      async remove() {},
      async keys() {
        return ['unknown'];
      },
      async storedAt() {
        return null;
      },
      async usage() {
        return null;
      },
    };
    expect(await cleanupOrphans(new Set<string>(), { backend: broken })).toEqual([]);
  });
});

describe('cleanupOrphansWhenReady:读回失败绝不清', () => {
  it.each(['pending', 'failed'] as const)('videosLoad=%s 时一个都不删,也不读存储', async (state) => {
    const { backend, map, calls } = memBackend({
      v1: new Blob(['a']),
      v2: new Blob(['b']),
    });
    expect(await cleanupOrphansWhenReady(state, new Set<string>(), { backend })).toEqual([]);
    expect(calls).toEqual([]);
    expect(map.size).toBe(2);
  });

  it('videosLoad=ok 但有效集合为空(用户真的删光了)→ 清理过期孤儿,新建的留着', async () => {
    const { backend, map, calls } = memBackend({ old: new Blob(['a']), older: new Blob(['b']) });
    await backend.put('fresh', new Blob(['c']));
    calls.length = 0;
    expect((await cleanupOrphansWhenReady('ok', [], { backend })).sort()).toEqual(['old', 'older']);
    expect([...map.keys()]).toEqual(['fresh']);
    expect(calls).not.toContain('remove:fresh');
  });

  it('videosLoad=ok 时保留有效 id,只清过期孤儿', async () => {
    const { backend, map } = memBackend({ keep: new Blob(['a']), orphan: new Blob(['b']) });
    expect(await cleanupOrphansWhenReady('ok', ['keep'], { backend })).toEqual(['orphan']);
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
