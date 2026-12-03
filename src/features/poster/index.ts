// 海报模块对外入口(W2 / 主控从这里 import)
export { Poster, type PosterProps } from './Poster';
export { PosterSheet, type PosterSheetProps } from './PosterSheet';
export { SessionPosterSheet, type SessionPosterSheetProps } from './SessionPosterSheet';
export { posterDataFromMonth, posterDataFromSession } from './build';
export { renderPosterPng, shareOrDownload, downloadDataUrl } from './exportImage';
export { POSTER_TEMPLATES, POSTER_W, POSTER_H } from './types';
export type { PosterData, PosterTemplateId, PosterTemplateMeta } from './types';
