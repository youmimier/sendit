import type { ClimbResult, Grade, HoldColor, Session } from '@/types';
import { MAX_GRADE } from '@/types';

export const SHARE_HASH_PREFIX = '#share=';
export const MAX_SHARE_TOKEN_LEN = 8192;
const MAX_CLIMBS_ENCODED = 80;

export interface SharedClimb {
  grade: Grade;
  result: ClimbResult;
  attempts: number;
  holdColor?: HoldColor;
  name?: string;
  starred?: boolean;
}

export interface SharedSession {
  version: 1;
  date: string;
  gym?: string;
  note?: string;
  durationMin?: number;
  climbs: SharedClimb[];
  /** 若场次超过上限被截断，记录原始总条数 */
  totalClimbs?: number;
}

const RESULT_TO_CODE: Record<ClimbResult, number> = { flash: 0, send: 1, project: 2 };
const CODE_TO_RESULT: readonly ClimbResult[] = ['flash', 'send', 'project'];

const COLOR_TO_CODE: Record<HoldColor, string> = {
  green: 'g',
  orange: 'o',
  blue: 'u',
  black: 'k',
  white: 'w',
  pink: 'i',
  yellow: 'y',
  purple: 'p',
  red: 'r',
};

const CODE_TO_COLOR: Record<string, HoldColor> = Object.fromEntries(
  Object.entries(COLOR_TO_CODE).map(([k, v]) => [v, k as HoldColor]),
) as Record<string, HoldColor>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(token: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const padLen = (4 - (token.length % 4)) % 4;
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  try {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

type CompactClimb =
  | [number, number, number]
  | [number, number, number, string]
  | [number, number, number, string, string]
  | [number, number, number, string, string, 1];

interface CompactPayload {
  v: 1;
  d: string;
  g?: string;
  n?: string;
  m?: number;
  t?: number;
  c: CompactClimb[];
}

/** 将一次攀岩场次编码为纯前端、免后端的紧凑 base64url 片段（不经由任何服务器）。 */
export function encodeSharedSession(session: Session): string {
  const durationMs =
    session.endedAt && session.endedAt > session.startedAt
      ? session.endedAt - session.startedAt
      : 0;
  const durationMin = Math.round(durationMs / 60_000);

  const climbs = session.climbs.slice(0, MAX_CLIMBS_ENCODED).map<CompactClimb>((c) => {
    const grade = Math.max(0, Math.min(MAX_GRADE, Math.floor(c.grade || 0)));
    const rc = RESULT_TO_CODE[c.result] ?? 1;
    const attempts = Math.max(1, Math.min(99, Math.floor(c.attempts || 1)));
    const cc = c.holdColor ? (COLOR_TO_CODE[c.holdColor] ?? '') : '';
    const name = c.name?.trim().slice(0, 24) ?? '';
    const star = c.starred ? 1 : 0;

    if (star) return [grade, rc, attempts, cc, name, 1];
    if (name) return [grade, rc, attempts, cc, name];
    if (cc) return [grade, rc, attempts, cc];
    return [grade, rc, attempts];
  });

  const payload: CompactPayload = {
    v: 1,
    d: DATE_RE.test(session.date) ? session.date : '2026-01-01',
    c: climbs,
  };
  const gym = session.gym?.trim().slice(0, 32);
  if (gym) payload.g = gym;
  const note = session.note?.trim().slice(0, 80);
  if (note) payload.n = note;
  if (durationMin > 0 && durationMin <= 1440) payload.m = durationMin;
  if (session.climbs.length > MAX_CLIMBS_ENCODED) payload.t = session.climbs.length;

  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return bytesToBase64Url(bytes);
}

/** 解码并严格校验只读分享片段；非法/损坏数据返回 null，永不抛错。 */
export function decodeSharedSession(token: string): SharedSession | null {
  if (!token || token.length > MAX_SHARE_TOKEN_LEN) return null;
  const bytes = base64UrlToBytes(token.trim());
  if (!bytes) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.v !== 1) return null;
  if (typeof obj.d !== 'string' || !DATE_RE.test(obj.d)) return null;
  if (!Array.isArray(obj.c) || obj.c.length > MAX_CLIMBS_ENCODED) return null;

  const climbs: SharedClimb[] = [];
  for (const item of obj.c) {
    if (!Array.isArray(item) || item.length < 3) return null;
    const [g, rc, att, cc, name, star] = item;
    if (typeof g !== 'number' || !Number.isInteger(g) || g < 0 || g > MAX_GRADE) return null;
    if (typeof rc !== 'number' || !Number.isInteger(rc) || rc < 0 || rc >= CODE_TO_RESULT.length) return null;
    if (typeof att !== 'number' || !Number.isInteger(att) || att < 1 || att > 999) return null;
    const result = CODE_TO_RESULT[rc];
    const climb: SharedClimb = {
      grade: g,
      result,
      attempts: result === 'flash' ? 1 : att,
    };
    if (typeof cc === 'string' && cc && CODE_TO_COLOR[cc]) {
      climb.holdColor = CODE_TO_COLOR[cc];
    }
    if (typeof name === 'string' && name.trim()) {
      climb.name = name.trim().slice(0, 24);
    }
    if (star === 1) {
      climb.starred = true;
    }
    climbs.push(climb);
  }

  const out: SharedSession = {
    version: 1,
    date: obj.d,
    climbs,
  };
  if (typeof obj.g === 'string' && obj.g.trim()) out.gym = obj.g.trim().slice(0, 32);
  if (typeof obj.n === 'string' && obj.n.trim()) out.note = obj.n.trim().slice(0, 80);
  if (typeof obj.m === 'number' && Number.isFinite(obj.m) && obj.m > 0 && obj.m <= 1440) {
    out.durationMin = Math.round(obj.m);
  }
  if (typeof obj.t === 'number' && Number.isInteger(obj.t) && obj.t > climbs.length) {
    out.totalClimbs = obj.t;
  }
  return out;
}

/** 构建完整可分享 URL（放在 #share= 片段中，不经服务器且不触发子路径 404）。 */
export function buildShareUrl(session: Session, origin?: string, basePath?: string): string {
  const token = encodeSharedSession(session);
  const resolvedOrigin = origin ?? (typeof window !== 'undefined' ? window.location.origin : 'https://youmimier.github.io');
  const resolvedBase = basePath ?? (typeof import.meta !== 'undefined' ? import.meta.env.BASE_URL : '/sendit/');
  const cleanOrigin = resolvedOrigin.replace(/\/+$/, '');
  const cleanBase = resolvedBase.startsWith('/') ? resolvedBase : `/${resolvedBase}`;
  const normalizedBase = cleanBase.endsWith('/') ? cleanBase : `${cleanBase}/`;
  return `${cleanOrigin}${normalizedBase}${SHARE_HASH_PREFIX}${token}`;
}

/** 从 window.location.hash 提取分享 token。 */
export function extractShareTokenFromHash(hash: string): string | null {
  if (!hash) return null;
  if (hash.startsWith(SHARE_HASH_PREFIX)) {
    const token = hash.slice(SHARE_HASH_PREFIX.length).trim();
    return token || null;
  }
  if (hash.startsWith('share=')) {
    const token = hash.slice('share='.length).trim();
    return token || null;
  }
  return null;
}
