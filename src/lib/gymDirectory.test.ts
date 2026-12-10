import { describe, expect, it } from 'vitest';
import {
  findGymInDirectory,
  GYM_BRANDS,
  GYM_CITIES,
  GYM_DIRECTORY,
  searchGyms,
} from './gymDirectory';

describe('gymDirectory 全国热门岩馆目录', () => {
  it('覆盖 13 座以上城市、70+ 家知名攀岩/抱石馆（含香蕉攀岩与其余主流品牌）', () => {
    expect(GYM_CITIES.length).toBeGreaterThanOrEqual(13);
    expect(GYM_DIRECTORY.length).toBeGreaterThanOrEqual(70);
    const brands = GYM_BRANDS.map((b) => b.brand);
    expect(brands).toContain('香蕉攀岩');
    expect(brands).toContain('岩时攀岩');
    expect(brands).toContain('岩舞空间');
    expect(brands).toContain('蓝天攀岩');
    expect(brands).toContain('顽攀');
    expect(brands).toContain('蓝鲸攀岩');
  });

  it('支持按城市、品牌与关键词联合检索', () => {
    expect(searchGyms('GOAT').map((g) => g.name)).toContain('GOAT Climbing 徐汇店');
    expect(searchGyms('岩舞空间', 'shanghai').length).toBeGreaterThanOrEqual(2);
    expect(searchGyms('大松果', 'chengdu')).toHaveLength(1);
    expect(searchGyms('斑马', 'xian')).toHaveLength(1);
    expect(searchGyms('', 'nanjing', '蓝鲸攀岩')).toHaveLength(2);
    expect(searchGyms('4000㎡', 'wuhan').map((g) => g.name)).toContain('顶峰攀岩馆 武钢云谷·606');
  });

  it('findGymInDirectory 支持主流知名岩馆与香蕉攀岩官方店精确匹配', () => {
    expect(findGymInDirectory('GOAT Climbing 徐汇店')?.cityName).toBe('上海');
    expect(findGymInDirectory('顶峰攀岩馆 武钢云谷·606')?.area).toBe(4000);
    expect(findGymInDirectory('BANANA+ 嘉乐道店')?.area).toBe(1200);
    expect(findGymInDirectory('后海汇店')?.brand).toBe('香蕉攀岩');
    expect(findGymInDirectory('我家楼下未收录岩馆')).toBeNull();
  });
});
