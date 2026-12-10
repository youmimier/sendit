import { BANANA_STORES, type BananaStore } from './bananaStores';
import { normalizeGymName } from './gym';

export interface GymDirectoryItem {
  id: string;
  name: string;
  brand: string;
  city: string;
  cityName: string;
  hours?: string;
  area?: number;
  address: string;
  labels: string[];
  /** 是否为官方实时快照门店 */
  verified?: boolean;
}

export interface GymCitySummary {
  city: string;
  cityName: string;
  count: number;
}

export interface GymBrandSummary {
  brand: string;
  count: number;
}

/** 全国各城市知名攀岩 / 抱石馆精选目录（除香蕉攀岩 36 店外） */
const FAMOUS_GYMS: readonly GymDirectoryItem[] = [
  // ---------- 北京 ----------
  {
    id: 'bj-rocktime-wj',
    name: '岩时攀岩 望京店',
    brand: '岩时攀岩',
    city: 'beijing',
    cityName: '北京',
    address: '北京市朝阳区望京商圈',
    labels: ['有抱石', '定线口碑', '潮流空间'],
  },
  {
    id: 'bj-rocktime-xty',
    name: '岩时攀岩 西铁营店',
    brand: '岩时攀岩',
    city: 'beijing',
    cityName: '北京',
    address: '北京市丰台区西铁营万达广场',
    labels: ['有抱石', '商圈便利', '社群活跃'],
  },
  {
    id: 'bj-firstclimb',
    name: '首攀攀岩馆',
    brand: '首攀',
    city: 'beijing',
    cityName: '北京',
    address: '北京市朝阳区',
    labels: ['老牌名馆', '有抱石', '专业教学'],
  },
  {
    id: 'bj-oclimb',
    name: '奥攀 O-Climb',
    brand: '奥攀',
    city: 'beijing',
    cityName: '北京',
    address: '北京市朝阳区 / 海淀区',
    labels: ['有抱石', '有高墙', '体能训练'],
  },
  {
    id: 'bj-qingshan',
    name: '青山攀石',
    brand: '特色名馆',
    city: 'beijing',
    cityName: '北京',
    address: '北京市朝阳区',
    labels: ['纯抱石', '硬核定线', '高颜值'],
  },
  {
    id: 'bj-bloc1',
    name: 'Bloc 1 抱石馆',
    brand: '特色名馆',
    city: 'beijing',
    cityName: '北京',
    address: '北京市朝阳区',
    labels: ['纯抱石', '潮流社群', '定期换线'],
  },

  // ---------- 上海 ----------
  {
    id: 'sh-rw-mb',
    name: '岩舞空间 梅赛德斯奔驰文化中心馆',
    brand: '岩舞空间',
    city: 'shanghai',
    cityName: '上海',
    address: '上海市浦东新区世博大道1200号梅赛德斯奔驰文化中心',
    labels: ['地标大馆', '有高墙', '有抱石', '赛事级'],
  },
  {
    id: 'sh-rw-hp',
    name: '岩舞空间 黄浦滨江馆',
    brand: '岩舞空间',
    city: 'shanghai',
    cityName: '上海',
    address: '上海市黄浦区龙华东路滨江绿地',
    labels: ['地标大馆', '有高墙', '有抱石', '难度/速度墙'],
  },
  {
    id: 'sh-goat-xh',
    name: 'GOAT Climbing 徐汇店',
    brand: 'GOAT',
    city: 'shanghai',
    cityName: '上海',
    address: '上海市徐汇区',
    labels: ['纯抱石', '潮流标杆', '赛事常驻'],
  },
  {
    id: 'sh-beta',
    name: '难点攀岩 Beta Boulders',
    brand: '特色名馆',
    city: 'shanghai',
    cityName: '上海',
    address: '上海市核心城区',
    labels: ['纯抱石', '风格硬朗', '磕线圣地'],
  },
  {
    id: 'sh-dayan-cf',
    name: '大岩悦动 长风大悦城店',
    brand: '特色名馆',
    city: 'shanghai',
    cityName: '上海',
    address: '上海市普陀区大渡河路196号长风大悦城',
    labels: ['商圈便利', '有抱石', '新手友好'],
  },

  // ---------- 深圳 ----------
  {
    id: 'sz-cube',
    name: 'Cube Climbing',
    brand: '特色名馆',
    city: 'shenzhen',
    cityName: '深圳',
    address: '深圳市南山区 / 福田区',
    labels: ['纯抱石', '现代设计', '高人气'],
  },
  {
    id: 'sz-bluesky',
    name: '蓝天攀岩 深圳馆',
    brand: '蓝天攀岩',
    city: 'shenzhen',
    cityName: '深圳',
    address: '深圳市核心城区',
    labels: ['华南老牌', '有抱石', '专业教学'],
  },
  {
    id: 'sz-yuepan',
    name: '悦攀攀岩馆',
    brand: '特色名馆',
    city: 'shenzhen',
    cityName: '深圳',
    address: '深圳市商业综合体',
    labels: ['商圈便利', '有抱石', '新手友好'],
  },

  // ---------- 广州 ----------
  {
    id: 'gz-bluesky',
    name: '蓝天攀岩 广州大本营',
    brand: '蓝天攀岩',
    city: 'guangzhou',
    cityName: '广州',
    address: '广州市天河区 / 海珠区',
    labels: ['华南老牌', '有高墙', '有抱石', '户外培训'],
  },
  {
    id: 'gz-queye',
    name: '趣野攀岩 Queye',
    brand: '趣野攀岩',
    city: 'guangzhou',
    cityName: '广州',
    address: '广州市核心城区',
    labels: ['宽敞抱石', '定线口碑', '社群活跃'],
  },

  // ---------- 杭州 ----------
  {
    id: 'hz-wanpan-xh',
    name: '顽攀攀岩馆 西湖文体中心馆',
    brand: '顽攀',
    city: 'hangzhou',
    cityName: '杭州',
    address: '杭州市西湖区晴川街217号西湖文体中心',
    labels: ['地标大馆', '有高墙', '有抱石', '新手友好'],
  },
  {
    id: 'hz-wanpan-bj',
    name: '顽攀攀岩馆 滨江店',
    brand: '顽攀',
    city: 'hangzhou',
    cityName: '杭州',
    address: '杭州市滨江区',
    labels: ['有抱石', '有高墙', '定期换线'],
  },
  {
    id: 'hz-zheti',
    name: '浙体·杭攀攀岩馆',
    brand: '特色名馆',
    city: 'hangzhou',
    cityName: '杭州',
    address: '杭州市核心城区',
    labels: ['专业场馆', '有高墙', '有抱石'],
  },
  {
    id: 'hz-huandao',
    name: '环岛攀岩 利星名品广场店',
    brand: '特色名馆',
    city: 'hangzhou',
    cityName: '杭州',
    address: '杭州市上城区平海路124号利星名品广场',
    labels: ['商圈便利', '有抱石', '高颜值'],
  },
  {
    id: 'hz-cliffs',
    name: 'CLIFFS 颗粒攀岩',
    brand: '特色名馆',
    city: 'hangzhou',
    cityName: '杭州',
    address: '杭州市核心商圈',
    labels: ['纯抱石', '潮流空间', '下班打卡'],
  },

  // ---------- 成都 ----------
  {
    id: 'cd-pinecone',
    name: '大松果攀岩馆 锦江店',
    brand: '大松果',
    city: 'chengdu',
    cityName: '成都',
    address: '成都市锦江区金石路文轩体育内',
    labels: ['成都老牌', '有抱石', '系统训练'],
  },
  {
    id: 'cd-chill',
    name: '丘山攀岩 Chill Mountain',
    brand: '丘山攀岩',
    city: 'chengdu',
    cityName: '成都',
    address: '成都市武侯区科园南二路',
    labels: ['人气抱石', '自然采光', '新手友好'],
  },
  {
    id: 'cd-quantum',
    name: '量子攀岩 招商大魔方店',
    brand: '特色名馆',
    city: 'chengdu',
    cityName: '成都',
    address: '成都市高新区天府大道北段招商大魔方',
    labels: ['纯抱石', '现代场馆', '社群活跃'],
  },

  // ---------- 武汉 ----------
  {
    id: 'wh-peak606',
    name: '顶峰攀岩馆 武钢云谷·606',
    brand: '特色名馆',
    city: 'wuhan',
    cityName: '武汉',
    area: 4000,
    address: '武汉市青山区武钢云谷·606产业园',
    labels: ['4000㎡巨无霸', '15.5米高墙', 'K板', '环形抱石岛'],
  },
  {
    id: 'wh-rw-1818',
    name: '中庭岩舞空间 凯德1818店',
    brand: '岩舞空间',
    city: 'wuhan',
    cityName: '武汉',
    address: '武汉市武昌区中北路凯德1818',
    labels: ['商圈便利', '有抱石', '新手友好'],
  },

  // ---------- 南京 ----------
  {
    id: 'nj-whale-jqm',
    name: '蓝鲸攀岩 集庆门新门西店',
    brand: '蓝鲸攀岩',
    city: 'nanjing',
    cityName: '南京',
    address: '南京市秦淮区集庆门新门西',
    labels: ['南京代表馆', '有抱石', '有高墙', '换线勤'],
  },
  {
    id: 'nj-whale-tyc',
    name: '蓝鲸攀岩 太阳城旗舰店',
    brand: '蓝鲸攀岩',
    city: 'nanjing',
    cityName: '南京',
    address: '南京市江宁区景枫/太阳城商圈',
    labels: ['旗舰大馆', '有抱石', '有高墙'],
  },
  {
    id: 'nj-mojo',
    name: 'MOJO 攀岩馆 国创园店',
    brand: '特色名馆',
    city: 'nanjing',
    cityName: '南京',
    address: '南京市秦淮区国家领军人才创业园',
    labels: ['工业风', '有抱石', '有先锋'],
  },
  {
    id: 'nj-xinjing',
    name: '新境攀岩 招商花园城店',
    brand: '特色名馆',
    city: 'nanjing',
    cityName: '南京',
    address: '南京市栖霞区中山门大街招商花园城',
    labels: ['旋转岩壁', '商圈便利', '新手友好'],
  },

  // ---------- 苏州 ----------
  {
    id: 'sz-lcz-dsh',
    name: '刘常忠攀岩馆 独墅湖店',
    brand: '特色名馆',
    city: 'suzhou',
    cityName: '苏州',
    address: '苏州市工业园区独墅湖体育馆西侧',
    labels: ['苏州老牌', '专业场馆', '有高墙'],
  },
  {
    id: 'sz-panyue',
    name: '攀月攀岩 园区星湖天街店',
    brand: '特色名馆',
    city: 'suzhou',
    cityName: '苏州',
    address: '苏州市工业园区龙湖星湖天街',
    labels: ['商圈便利', '有抱石', '新手友好'],
  },
  {
    id: 'sz-dayangshan',
    name: '大阳山森野公园抱石馆',
    brand: '特色名馆',
    city: 'suzhou',
    cityName: '苏州',
    address: '苏州市虎丘区大阳山国家森林公园',
    labels: ['半开放抱石', '户外氛围', '特色打卡'],
  },

  // ---------- 重庆 ----------
  {
    id: 'cq-shanshi',
    name: '山石攀岩馆 石桥STYLE店',
    brand: '特色名馆',
    city: 'chongqing',
    cityName: '重庆',
    address: '重庆市九龙坡区石桥STYLE广场',
    labels: ['重庆人气大馆', '有抱石', '联赛常驻'],
  },
  {
    id: 'cq-jidao',
    name: '极道攀岩运动馆 东原1891店',
    brand: '特色名馆',
    city: 'chongqing',
    cityName: '重庆',
    address: '重庆市南岸区南滨路东原1891时光道',
    labels: ['江景商圈', '有抱石', '顶绳体验'],
  },

  // ---------- 西安 ----------
  {
    id: 'xa-zebra',
    name: '斑马攀岩',
    brand: '特色名馆',
    city: 'xian',
    cityName: '西安',
    address: '西安市核心城区',
    labels: ['品质抱石', '顶级定线', '硬核口碑'],
  },
  {
    id: 'xa-dream',
    name: '攀岩梦工厂 建西街店',
    brand: '特色名馆',
    city: 'xian',
    cityName: '西安',
    address: '西安市碑林区建西街',
    labels: ['西安老牌', '地铁直达', '系统训练'],
  },
  {
    id: 'xa-redpoint',
    name: '红点攀岩 大唐西市店',
    brand: '特色名馆',
    city: 'xian',
    cityName: '西安',
    address: '西安市莲湖区劳动南路大唐西市',
    labels: ['商圈抱石', '新手友好', '现代环境'],
  },
];

function fromBananaStore(s: BananaStore): GymDirectoryItem {
  return {
    id: `banana-${s.id}`,
    name: s.name,
    brand: '香蕉攀岩',
    city: s.city,
    cityName: s.cityName,
    hours: s.hours,
    area: s.area,
    address: s.address,
    labels: s.labels,
    verified: true,
  };
}

/** 全国热门岩馆完整目录（知名连锁 + 各城地标名馆 + 香蕉攀岩 36 店） */
export const GYM_DIRECTORY: readonly GymDirectoryItem[] = [
  ...FAMOUS_GYMS,
  ...BANANA_STORES.map(fromBananaStore),
];

const CITY_COUNTS = new Map<string, GymCitySummary>();
for (const g of GYM_DIRECTORY) {
  const prev = CITY_COUNTS.get(g.city);
  if (prev) prev.count += 1;
  else CITY_COUNTS.set(g.city, { city: g.city, cityName: g.cityName, count: 1 });
}

export const GYM_CITIES: readonly GymCitySummary[] = [...CITY_COUNTS.values()].sort(
  (a, b) => b.count - a.count,
);

const BRAND_COUNTS = new Map<string, number>();
for (const g of GYM_DIRECTORY) {
  BRAND_COUNTS.set(g.brand, (BRAND_COUNTS.get(g.brand) ?? 0) + 1);
}

/** 按门店数排布的品牌快捷筛选（2 家及以上的连锁优先排前，其余归入「特色名馆」） */
export const GYM_BRANDS: readonly GymBrandSummary[] = [...BRAND_COUNTS.entries()]
  .map(([brand, count]) => ({ brand, count }))
  .sort((a, b) => {
    if (a.brand === '特色名馆') return 1;
    if (b.brand === '特色名馆') return -1;
    return b.count - a.count;
  });

/** 按关键词（馆名 / 品牌 / 城市 / 地址 / 标签）+ 城市 + 品牌筛选全国岩馆 */
export function searchGyms(query: string, city?: string, brand?: string): readonly GymDirectoryItem[] {
  let pool = GYM_DIRECTORY;
  if (city && city !== 'all') {
    pool = pool.filter((g) => g.city === city || g.cityName === city);
  }
  if (brand && brand !== 'all') {
    pool = pool.filter((g) => g.brand === brand);
  }
  const q = query.trim().toLowerCase();
  if (!q) return pool;
  return pool.filter(
    (g) =>
      g.name.toLowerCase().includes(q)
      || g.brand.toLowerCase().includes(q)
      || g.cityName.toLowerCase().includes(q)
      || g.city.toLowerCase().includes(q)
      || g.address.toLowerCase().includes(q)
      || g.labels.some((l) => l.toLowerCase().includes(q)),
  );
}

const BY_NORM = new Map<string, GymDirectoryItem>();
for (const gym of GYM_DIRECTORY) {
  const fullKey = normalizeGymName(gym.name);
  if (fullKey && !BY_NORM.has(fullKey)) BY_NORM.set(fullKey, gym);
  const shortName = gym.name.replace(/^(BANANA\+|香蕉攀岩)\s*/i, '').trim();
  const shortKey = normalizeGymName(shortName);
  if (shortKey && shortKey.length >= 2 && !BY_NORM.has(shortKey)) {
    BY_NORM.set(shortKey, gym);
  }
}

/** 按岩馆名精确匹配目录条目（供详情页、分享卡展示城市/面积/营业时间） */
export function findGymInDirectory(gymName?: string): GymDirectoryItem | null {
  if (!gymName) return null;
  const key = normalizeGymName(gymName);
  if (!key) return null;
  return BY_NORM.get(key) ?? null;
}
