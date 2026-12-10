import type { Grade } from '@/types';
import type { BananaMascotKind } from '@/lib/bananaRank';

// 海报数据模型:月度战报与单次 Session 共用一套模板,只是喂进来的数据不同。

export type PosterTemplateId = 'banana' | 'chalk' | 'midnight';

export interface PosterTemplateMeta {
  id: PosterTemplateId;
  name: string;
  en: string;
  /** 导出时的画布兜底底色（无透明度，保证 PNG 边缘纯净） */
  swatch: string;
}

export const POSTER_TEMPLATES: PosterTemplateMeta[] = [
  { id: 'banana', name: '大香蕉经典金', en: 'BIG BANANA GOLD', swatch: '#FFD200' },
  { id: 'chalk', name: '阳光岩粉白', en: 'CHALK GALLERY', swatch: '#F6F4EC' },
  { id: 'midnight', name: '午夜黑金', en: 'MIDNIGHT GOLD', swatch: '#131317' },
];

export interface PosterRankInfo {
  level: number;
  title: string;
  enTitle: string;
  mascot: BananaMascotKind;
  accent: string;
  softBg: string;
}

export interface PosterData {
  kind: 'month' | 'session';
  /** 右上角编号,如 '2025 / 03' */
  stamp: string;
  /** 大标题,如 'MARCH WRAPPED' */
  headline: string;
  /** 中文副标题 */
  subline: string;
  sessions: number;
  climbs: number;
  flashes: number;
  /** 0–1 */
  sendRate: number;
  hardestSend: Grade | null;
  gradeDist: { grade: Grade; total: number }[];
  title: { name: string; en: string };
  /** 用户当前香蕉成长等级称号 */
  bananaRank: PosterRankInfo;
  /** 环比变化摘要（月报展示较上月变化，首月/单次展示对应提示） */
  momText: string;
  momPositive: boolean | null;
  /** 附加条目(模板可选择性展示) */
  highlights: { label: string; value: string }[];
  /** 导出文件名(不含扩展名) */
  slug: string;
}

export const POSTER_W = 1080;
export const POSTER_H = 1920;
