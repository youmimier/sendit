import { describe, expect, it } from 'vitest';
import {
  BANANA_CITIES,
  BANANA_STORES,
  findBananaStore,
  getBananaStoresByCity,
  searchBananaStores,
} from './bananaStores';

describe('bananaStores 官方门店目录', () => {
  it('包含 36 家活跃场馆且剔除了总部归集记录', () => {
    expect(BANANA_STORES).toHaveLength(36);
    expect(BANANA_STORES.some((s) => s.name.includes('总部'))).toBe(false);
    expect(BANANA_CITIES).toHaveLength(9);
    expect(BANANA_CITIES.reduce((sum, c) => sum + c.count, 0)).toBe(36);
  });

  it('按城市筛选支持 code 与中文名', () => {
    const sz = getBananaStoresByCity('shenzhen');
    const szCn = getBananaStoresByCity('深圳');
    expect(sz).toHaveLength(9);
    expect(szCn).toHaveLength(9);
    expect(getBananaStoresByCity('all')).toHaveLength(36);
  });

  it('关键词搜索支持店名、城市、标签与短码', () => {
    expect(searchBananaStores('后海汇').map((s) => s.name)).toContain('香蕉攀岩 后海汇店');
    expect(searchBananaStores('Cosmo').map((s) => s.name)).toContain('BANANA+ COSMO店');
    expect(searchBananaStores('K板', 'shenzhen').length).toBeGreaterThanOrEqual(2);
    expect(searchBananaStores('不存在的岩馆XYZ')).toHaveLength(0);
  });

  it('findBananaStore 精确匹配官方店且不误匹配其他岩馆', () => {
    expect(findBananaStore('香蕉攀岩 后海汇店')?.city).toBe('shenzhen');
    expect(findBananaStore('BANANA+ 嘉乐道店')?.area).toBe(1200);
    expect(findBananaStore('嘉乐道店')?.name).toBe('BANANA+ 嘉乐道店');
    expect(findBananaStore('后海汇店')?.name).toBe('香蕉攀岩 后海汇店');
    expect(findBananaStore('岩时攀岩馆')).toBeNull();
    expect(findBananaStore('')).toBeNull();
    expect(findBananaStore(undefined)).toBeNull();
  });
});
