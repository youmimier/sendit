import { describe, it, expect, afterEach } from 'vitest';
import {
  describePersistStatus,
  getStoragePersistStatus,
  requestPersistentStorage,
  type PersistStatus,
} from './persist';

const origNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

afterEach(() => {
  if (origNavigatorDesc) {
    Object.defineProperty(globalThis, 'navigator', origNavigatorDesc);
  } else {
    delete (globalThis as Record<string, unknown>).navigator;
  }
});

describe('persist.ts — 持久存储状态查询与申请', () => {
  it('Node 或缺少 navigator.storage 时安全返回 unsupported，不抛错', async () => {
    Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
    expect(await getStoragePersistStatus()).toBe('unsupported');
    expect(await requestPersistentStorage()).toBe('unsupported');

    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
    expect(await getStoragePersistStatus()).toBe('unsupported');
    expect(await requestPersistentStorage()).toBe('unsupported');
  });

  it('4 种状态完整覆盖: granted / denied / unsupported / unknown', async () => {
    expect(await getStoragePersistStatus({ persisted: async () => true })).toBe('granted');
    expect(await getStoragePersistStatus({ persisted: async () => false })).toBe('denied');
    expect(await getStoragePersistStatus({})).toBe('unsupported');
    expect(await getStoragePersistStatus({ persisted: async () => { throw new Error('SecurityError'); } })).toBe('unknown');

    expect(await requestPersistentStorage({ persist: async () => true })).toBe('granted');
    expect(await requestPersistentStorage({ persist: async () => false })).toBe('denied');
    expect(await requestPersistentStorage({})).toBe('unsupported');
    expect(await requestPersistentStorage({ persist: async () => { throw new Error('blocked'); } })).toBe('unknown');
  });

  it('通过 globalThis.navigator.storage 默认调用也能正确解析', async () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        storage: {
          persisted: async () => true,
          persist: async () => false,
        },
      },
      configurable: true,
    });
    expect(await getStoragePersistStatus()).toBe('granted');
    expect(await requestPersistentStorage()).toBe('denied');
  });

  it('describePersistStatus: denied 与 unsupported 引导「添加到主屏幕」并定期备份', () => {
    const statuses: PersistStatus[] = ['granted', 'denied', 'unsupported', 'unknown'];
    for (const st of statuses) {
      const desc = describePersistStatus(st);
      expect(desc.label.length).toBeGreaterThan(0);
      expect(desc.hint).toContain('备份');
    }

    const granted = describePersistStatus('granted');
    expect(granted.suggestAddToHome).toBe(false);

    const denied = describePersistStatus('denied');
    expect(denied.suggestAddToHome).toBe(true);
    expect(denied.hint).toContain('添加到主屏幕');

    const unsupported = describePersistStatus('unsupported');
    expect(unsupported.suggestAddToHome).toBe(true);
    expect(unsupported.hint).toContain('添加到主屏幕');

    const unknown = describePersistStatus('unknown');
    expect(unknown.suggestAddToHome).toBe(false);
  });
});
