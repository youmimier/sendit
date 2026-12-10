import { normalizeGymName } from './gym';

/** 香蕉攀岩官方公开门店条目（来源：docs/data/banana/stores.json，2026-12-10 快照，已剔除总部归集记录） */
export interface BananaStore {
  id: string;
  code: string;
  name: string;
  city: string;
  cityName: string;
  hours: string;
  area?: number;
  address: string;
  labels: string[];
}

export interface BananaCitySummary {
  city: string;
  cityName: string;
  count: number;
}

export const BANANA_STORES: readonly BananaStore[] = [
  {
    "id": "7b235266-16a5-4045-a109-ffad4a480b65",
    "code": "KA",
    "name": "BANANA+ 嘉乐道店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "周一到周日 8:00-23:00",
    "area": 1200,
    "address": "深圳市南山区文心六路保利文化广场KALEDO嘉乐道商场四层BANANA+",
    "labels": [
      "七天内换线",
      "有抱石",
      "停车方便",
      "攀岩鞋试穿购买",
      "K板",
      "洗脚池"
    ]
  },
  {
    "id": "e661ce73-1ae3-40c6-a808-bc5881542b79",
    "code": "City",
    "name": "香蕉攀岩 iN城市广场店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "周一至周日10:00 - 23:00",
    "area": 1200,
    "address": "深圳市福田区深南大道1095号iN城市广场L5层01/02号",
    "labels": [
      "七天内换线",
      "23点闭馆",
      "有高墙",
      "有抱石",
      "K板",
      "停车方便"
    ]
  },
  {
    "id": "86559aec-a93d-405c-9ada-cfebf577e4ae",
    "code": "HQC",
    "name": "香蕉攀岩 华侨城欢乐时光店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "10:00-23:00",
    "area": 1100,
    "address": "深圳市南山区华侨城欢乐时光L1-19/20/21/22及b1层中庭攀岩场地",
    "labels": [
      "有抱石",
      "停车方便",
      "洗脚池",
      "23点闭馆",
      "有高墙"
    ]
  },
  {
    "id": "23b9298b-5dbe-426f-94d2-5905bb41558f",
    "code": "D",
    "name": "香蕉攀岩 后海汇店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "抱石区10:00-23:00，室外高墙:工作日 17:00-22:00，周末及节假日 13:00-22:00（雨天不开放）",
    "area": 1000,
    "address": "深圳市南山区后海滨路后海汇B2-01 及下沉广场",
    "labels": [
      "七天内换线",
      "23点闭馆",
      "有抱石",
      "有高墙",
      "停车方便",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "1ff8756e-cc41-499d-b5af-4c5265d5540f",
    "code": "J",
    "name": "香蕉攀岩 宝安中心店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "10:00-22:00(每周三、周五营业至24:00)",
    "area": 400,
    "address": "深圳市宝安区新安街道创业一路1006号丽晶国际B栋3层304",
    "labels": [
      "有抱石",
      "停车方便",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "d7726b54-0624-4b81-bf51-43458e0d25a3",
    "code": "YFH",
    "name": "香蕉攀岩 前海壹方汇店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "10:00-22:00",
    "area": 400,
    "address": "广东省深圳市南山区听海大道5059号前海壹方汇L1-001",
    "labels": [
      "有抱石",
      "洗脚池",
      "T板",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "ce28cc15-30ac-40e8-b4f1-e2e1bb82b137",
    "code": "ZYH",
    "name": "香蕉攀岩 卓悦汇店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "10:00 - 23:00",
    "area": 400,
    "address": "广东省深圳市福田区上梅林卓悦汇2F（海底捞正对面）",
    "labels": [
      "有抱石",
      "攀岩鞋试穿购买",
      "洗脚池",
      "停车方便",
      "23点闭馆"
    ]
  },
  {
    "id": "6004a9dd-b774-48a6-8a0e-995a128d8224",
    "code": "F",
    "name": "香蕉攀岩 领展中心城店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "室外攀岩墙: 周末及节假日13:00-22:00（雨天不开放） 室内攀石区: 10:00-22:00",
    "area": 300,
    "address": "深圳市福田区福田街道领展中心城1层1017号(近南大门)及东广场高墙",
    "labels": [
      "有抱石",
      "有高墙",
      "停车方便",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "f819ec08-f297-410e-9c32-db5603cbf36c",
    "code": "K",
    "name": "香蕉攀岩 金蝶店",
    "city": "shenzhen",
    "cityName": "深圳",
    "hours": "工作日周一14:00-22:00周二至周五11:00-22:00，周末及节假日10:00-22:00",
    "area": 200,
    "address": "深圳市南山区粤海街道高新区社区科技南十二路2号金蝶云大厦5层",
    "labels": [
      "有高墙",
      "停车方便"
    ]
  },
  {
    "id": "68a93665-eb2e-4ea7-b198-4db859daaa8f",
    "code": "",
    "name": "BANANA+ 杭州中心店",
    "city": "hangzhou",
    "cityName": "杭州",
    "hours": "10:00-22:00",
    "area": 850,
    "address": "浙江省杭州市拱墅区天水街道展览东路150号杭州中心L321B",
    "labels": []
  },
  {
    "id": "09912f30-4d46-451e-a03b-489b4a10ad8a",
    "code": "",
    "name": "香蕉攀岩 杭州大厦店",
    "city": "hangzhou",
    "cityName": "杭州",
    "hours": "",
    "area": 2800,
    "address": "浙江省杭州市拱墅区展览西路",
    "labels": [
      "有抱石",
      "停车方便",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "3c76bc49-2a57-47d0-9434-f62be115c5a6",
    "code": "AT",
    "name": "香蕉攀岩 奥体印象城店",
    "city": "hangzhou",
    "cityName": "杭州",
    "hours": "10:00-22:00",
    "area": 1200,
    "address": "浙江省杭州市萧山区盈丰街道汇德隆印象城L6-01a",
    "labels": [
      "有抱石",
      "停车方便",
      "洗脚池",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "fff3d615-66b4-410a-9eb9-c7c228631d99",
    "code": "",
    "name": "香蕉攀岩 滨江天街",
    "city": "hangzhou",
    "cityName": "杭州",
    "hours": "10:00-22:00",
    "area": 1200,
    "address": "浙江省杭州市滨江区江汉路1515号滨江龙湖天街7楼",
    "labels": []
  },
  {
    "id": "9522bffb-6c8b-4689-b24d-210183cdbb3f",
    "code": "XX",
    "name": "香蕉攀岩 西溪天街店",
    "city": "hangzhou",
    "cityName": "杭州",
    "hours": "10:00-22:00",
    "area": 800,
    "address": "杭州市西湖区余杭塘路杭州龙湖西溪天街4层46、47号",
    "labels": [
      "杭州首店",
      "K板",
      "有抱石",
      "停车方便",
      "攀岩鞋试穿购买",
      "洗脚池"
    ]
  },
  {
    "id": "605d8a48-1198-4bd7-a923-93d099115081",
    "code": "LFS",
    "name": "香蕉攀岩 来福士店",
    "city": "hangzhou",
    "cityName": "杭州",
    "hours": "10:00-22:00",
    "area": 700,
    "address": "浙江省杭州市上城区新业路228号来福士广场 4F-01/38/39",
    "labels": []
  },
  {
    "id": "59d94c16-8b3a-49b1-b221-d8a222a0a533",
    "code": "I",
    "name": "BANANA+ 嘉里合集店",
    "city": "shanghai",
    "cityName": "上海",
    "hours": "周一至周日 09:00-23:00",
    "area": 2500,
    "address": "上海市 静安区 天目西路218号嘉里合集B1层B103-104",
    "labels": [
      "攀岩鞋试穿购买",
      "停车方便",
      "23点闭馆",
      "有抱石",
      "洗脚池",
      "停车免费"
    ]
  },
  {
    "id": "3ab60d23-815f-47f3-8b8f-20d0e9d56370",
    "code": "YA",
    "name": "香蕉攀岩 延安西路店",
    "city": "shanghai",
    "cityName": "上海",
    "hours": "07:00-23:00",
    "area": 1000,
    "address": "上海市长宁区华阳路街道海粟文化广场",
    "labels": [
      "K板",
      "攀岩鞋试穿购买",
      "有抱石",
      "洗脚池",
      "23点闭馆",
      "停车方便"
    ]
  },
  {
    "id": "247f9d8b-4146-4c0c-84a0-7fd820429ebc",
    "code": "PRSCO",
    "name": "香蕉攀岩 淮海龙凤PRSCO店",
    "city": "shanghai",
    "cityName": "上海",
    "hours": "07:00-23:00",
    "area": 875,
    "address": "上海市黄浦区瑞金二路街道淮海中路728号龙凤PRSCO 4楼01-03室",
    "labels": [
      "23点闭馆",
      "洗脚池",
      "Spraywall",
      "有抱石",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "995f1bff-8878-4836-b603-22774b707ea5",
    "code": "ZS",
    "name": "香蕉攀岩 长宁来福士店",
    "city": "shanghai",
    "cityName": "上海",
    "hours": "",
    "area": 707,
    "address": "上海市长宁区长宁路1139号",
    "labels": []
  },
  {
    "id": "80989d5a-dc96-4054-a0b9-31b9f35a728b",
    "code": "JQ",
    "name": "香蕉攀岩 金虹桥店",
    "city": "shanghai",
    "cityName": "上海",
    "hours": "7:00-23:00",
    "area": 660,
    "address": "上海市长宁区茅台路179号金虹桥国际中心商场L2 楼香蕉攀岩",
    "labels": [
      "上海三店",
      "有抱石",
      "洗脚池",
      "23点闭馆",
      "停车方便",
      "停车免费"
    ]
  },
  {
    "id": "129f6d85-af9e-4333-b05e-e1a2730e9140",
    "code": "Cosmo",
    "name": "BANANA+ COSMO店",
    "city": "chengdu",
    "cityName": "成都",
    "hours": "10:00-22:00",
    "area": 1000,
    "address": "四川省成都市锦江区大业路6号 COSMO商场 5F",
    "labels": [
      "有抱石",
      "停车方便",
      "攀岩鞋试穿购买",
      "洗脚池",
      "T板"
    ]
  },
  {
    "id": "755a58f5-5a96-42ff-ab54-45f734797d96",
    "code": "CD",
    "name": "香蕉攀岩 凯德天府店",
    "city": "chengdu",
    "cityName": "成都",
    "hours": "10:00-22:00",
    "area": 1500,
    "address": "成都市武侯区天仁路388号凯德天府L5-15铺",
    "labels": [
      "有抱石",
      "有高墙",
      "停车方便",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "64ae4fc8-22c6-4ca1-be45-c3520ccc450b",
    "code": "",
    "name": "香蕉攀岩 悠方店",
    "city": "chengdu",
    "cityName": "成都",
    "hours": "10:00-22:00",
    "area": 1500,
    "address": "四川省成都市武侯区交子大道悠方购物中心L3",
    "labels": [
      "有抱石",
      "有高墙",
      "停车方便",
      "攀岩鞋试穿购买",
      "洗脚池"
    ]
  },
  {
    "id": "eb28021f-4c61-4c1e-9ae7-8b29c35eb4d9",
    "code": "ICD",
    "name": "香蕉攀岩 环贸ICD店",
    "city": "chengdu",
    "cityName": "成都",
    "hours": "10:00-22:00",
    "area": 1096,
    "address": "成都市锦江区环贸ICD二层L201 香蕉攀岩",
    "labels": [
      "有抱石",
      "停车方便",
      "K板",
      "洗脚池",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "2a412a08-3ead-4e1d-993e-5c410e016f9d",
    "code": "HF",
    "name": "BANANA+ 华发中城商都店",
    "city": "wuhan",
    "cityName": "武汉",
    "hours": "10:00-22:00",
    "area": 650,
    "address": "武汉市江汉区中央商务区青年路299号华发中城商都B1栋1F层B1-L1-1号",
    "labels": [
      "有抱石",
      "停车方便",
      "洗脚池",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "2335dc8a-111e-492f-a3ce-7bf2bdf78302",
    "code": "光谷K11",
    "name": "香蕉攀岩 光谷K11店",
    "city": "wuhan",
    "cityName": "武汉",
    "hours": "10:00-22:00",
    "area": 1919,
    "address": "武汉市东湖新技术开发区关山大道355号武汉光谷K11购物艺术中心香蕉攀岩",
    "labels": [
      "有高墙",
      "有抱石",
      "洗脚池",
      "T板",
      "攀岩鞋试穿购买",
      "停车方便"
    ]
  },
  {
    "id": "858b7f66-0123-4836-b7db-03c23ede1a9f",
    "code": "W",
    "name": "香蕉攀岩 亲橙万象汇店",
    "city": "wuhan",
    "cityName": "武汉",
    "hours": "周一至周日 10:00-22:00",
    "area": 1350,
    "address": "武汉市武昌区徐东大街66号武汉亲橙万象汇5层L501",
    "labels": [
      "有高墙",
      "有抱石",
      "停车免费",
      "洗脚池",
      "攀岩鞋试穿购买",
      "停车方便"
    ]
  },
  {
    "id": "36f14997-074d-4df6-98b4-bdb4ba041927",
    "code": "HL",
    "name": "香蕉攀岩 恒隆广场店",
    "city": "wuhan",
    "cityName": "武汉",
    "hours": "周一至周日 10:00-22:00",
    "area": 865,
    "address": "武汉市硚口区京汉大道668号恒隆广场（西区）5楼L501B",
    "labels": [
      "有高墙",
      "有抱石",
      "停车方便",
      "K板",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "b3dcb06c-a40a-4ffb-a66b-5b5857fa663f",
    "code": "XYH",
    "name": "香蕉攀岩 小月河店",
    "city": "beijing",
    "cityName": "北京",
    "hours": "10:00-22:00",
    "area": 1080,
    "address": "中关村东升科技园三期东畔科创中心(北沙滩桥西南)",
    "labels": [
      "有抱石",
      "停车方便",
      "攀岩鞋试穿购买",
      "T板"
    ]
  },
  {
    "id": "e6b6c6cb-88f2-4a44-8516-d78d5a8e9921",
    "code": "B",
    "name": "香蕉攀岩 上地店",
    "city": "beijing",
    "cityName": "北京",
    "hours": "周一至周日 10:00-23:00",
    "area": 600,
    "address": "北京市海淀区东北旺西路58号尚科办公社区西门1号",
    "labels": [
      "有抱石",
      "停车方便",
      "攀岩鞋试穿购买",
      "K板",
      "23点闭馆"
    ]
  },
  {
    "id": "6f65d811-e225-467f-9748-efdccb3710e5",
    "code": "JC",
    "name": "香蕉攀岩 君超店",
    "city": "guangzhou",
    "cityName": "广州",
    "hours": "10:00-22:00",
    "area": 1400,
    "address": "广东省广州市天河区黄埔大道中652号(地铁科韵路站B出口旁)",
    "labels": [
      "有抱石",
      "有高墙",
      "停车方便",
      "攀岩鞋试穿购买",
      "洗脚池",
      "T板"
    ]
  },
  {
    "id": "159d4daf-b72a-40d6-b5cf-8b3f1d0f8fa4",
    "code": "",
    "name": "香蕉攀岩 南丰汇店",
    "city": "guangzhou",
    "cityName": "广州",
    "hours": "",
    "address": "海珠区新港东南丰汇(新港东路南)",
    "labels": []
  },
  {
    "id": "f6f417cf-e835-4447-9ef1-00a8e779f530",
    "code": "G",
    "name": "香蕉攀岩 珠江星环店",
    "city": "changsha",
    "cityName": "长沙",
    "hours": "周一至周四&周日 10:00-22:00 周五&周六 10:00-23:00",
    "area": 1150,
    "address": "长沙市开福区福元西路109号珠江星环购物中心L3层25A",
    "labels": [
      "有高墙",
      "有抱石",
      "停车方便",
      "K板",
      "攀岩鞋试穿购买"
    ]
  },
  {
    "id": "231f090d-350c-44ca-8914-d0f10ab85206",
    "code": "YF",
    "name": "香蕉攀岩 悦方ID MALL店",
    "city": "changsha",
    "cityName": "长沙",
    "hours": "10:00-22:00",
    "area": 900,
    "address": "湖南省长沙市天心区坡子街216号悦方购物中心L4层L455香蕉攀岩",
    "labels": [
      "有高墙",
      "有抱石",
      "洗脚池",
      "攀岩鞋试穿购买",
      "七天内换线",
      "停车方便"
    ]
  },
  {
    "id": "90160993-acdd-4087-b404-3b61d6e014aa",
    "code": "",
    "name": "香蕉攀岩 香洲旺角荟店",
    "city": "zhuhai",
    "cityName": "珠海",
    "hours": "10:00-23:00",
    "area": 1000,
    "address": "广东省珠海市香洲区敬业路88号旺角荟A202",
    "labels": []
  },
  {
    "id": "e15aa6e3-0e70-4fb9-a587-46bf62c9efa4",
    "code": "LS",
    "name": "香蕉攀岩 乐士店",
    "city": "zhuhai",
    "cityName": "珠海",
    "hours": "周一-周五:14:00-22:00 周末&节假日:10:00-22:00",
    "area": 220,
    "address": "珠海市香洲区前山街道乐士文化区",
    "labels": []
  }
];

const CITY_MAP = new Map<string, BananaCitySummary>();
for (const store of BANANA_STORES) {
  const prev = CITY_MAP.get(store.city);
  if (prev) prev.count += 1;
  else CITY_MAP.set(store.city, { city: store.city, cityName: store.cityName, count: 1 });
}

export const BANANA_CITIES: readonly BananaCitySummary[] = [...CITY_MAP.values()];

/** 按城市筛选门店；传 'all' 或空返回全部 36 店 */
export function getBananaStoresByCity(city?: string): readonly BananaStore[] {
  if (!city || city === 'all') return BANANA_STORES;
  return BANANA_STORES.filter((s) => s.city === city || s.cityName === city);
}

/** 按关键词（店名 / 城市 / 地址 / 标签 / 短码）搜索门店 */
export function searchBananaStores(query: string, city?: string): readonly BananaStore[] {
  const pool = getBananaStoresByCity(city);
  const q = query.trim().toLowerCase();
  if (!q) return pool;
  return pool.filter((s) =>
    s.name.toLowerCase().includes(q)
    || s.cityName.toLowerCase().includes(q)
    || s.city.toLowerCase().includes(q)
    || s.code.toLowerCase().includes(q)
    || s.address.toLowerCase().includes(q)
    || s.labels.some((l) => l.toLowerCase().includes(q)),
  );
}

const BY_NORM_NAME = new Map<string, BananaStore>();
for (const store of BANANA_STORES) {
  const key = normalizeGymName(store.name);
  if (key && !BY_NORM_NAME.has(key)) BY_NORM_NAME.set(key, store);
  // 同时索引去掉「香蕉攀岩 / BANANA+」品牌前缀后的短店名（如「后海汇店」「嘉乐道店」）
  const shortName = store.name.replace(/^(BANANA\+|香蕉攀岩)\s*/i, '').trim();
  const shortKey = normalizeGymName(shortName);
  if (shortKey && shortKey.length >= 2 && !BY_NORM_NAME.has(shortKey)) {
    BY_NORM_NAME.set(shortKey, store);
  }
}

/** 按岩馆名精确匹配官方门店（支持全称与常见简写，保守不误匹配其他品牌馆） */
export function findBananaStore(gymName?: string): BananaStore | null {
  if (!gymName) return null;
  const key = normalizeGymName(gymName);
  if (!key) return null;
  return BY_NORM_NAME.get(key) ?? null;
}
