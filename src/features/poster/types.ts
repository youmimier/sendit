import type { Grade } from '@/types';

// 海报数据模型:月度战报与单次 Session 共用一套模板,只是喂进来的数据不同。

export type PosterTemplateId = 'sticker' | 'catalog' | 'ticket';

export interface PosterTemplateMeta {
  id: PosterTemplateId;
  name: string;
  en: string;
  /** 缩略图上的代表色 */
  swatch: string;
}

export const POSTER_TEMPLATES: PosterTemplateMeta[] = [
  { id: 'sticker', name: '街头贴纸', en: 'STREET STICKER', swatch: '#111111' },
  { id: 'catalog', name: '复古目录', en: 'RETRO CATALOG', swatch: '#F1EFDF' },
  { id: 'ticket', name: '战绩票根', en: 'SCORE TICKET', swatch: '#FF5A1F' },
];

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
  /** 0–1 */
  sendRate: number;
  hardestSend: Grade | null;
  gradeDist: { grade: Grade; total: number }[];
  title: { name: string; en: string };
  /** 附加条目(模板可选择性展示) */
  highlights: { label: string; value: string }[];
  /** 导出文件名(不含扩展名) */
  slug: string;
}

export const POSTER_W = 1080;
export const POSTER_H = 1920;
