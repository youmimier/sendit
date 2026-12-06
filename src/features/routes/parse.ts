// 批量粘贴录线路的解析器(纯函数,无 React / 无 store)。
//
// 接受的写法(大小写、全角、空格都不敏感):
//   V4 红 / V5 蓝 / V3 黄        ← 一行多段,用 / , ,、; 分隔
//   V4 红 12 号                   ← 难度 + 颜色 + 名称
//   #07 V6 黑                     ← 顺序无所谓
//   V4红色                        ← 连写也认
//   Ｖ４　红                       ← 全角也认(NFKC 归一化)
//
// 规矩:
// - **不悄悄丢东西**。解析不了的段一定进 issues(error),能解析但有小问题的进 issues(warning),
//   两者都告诉用户是第几行第几段、原文是什么。
// - 空行不算错,直接跳过。

import type { Grade, HoldColor } from '@/types';
import { MAX_GRADE } from '@/types';

const COLOR_WORDS: Record<string, HoldColor> = {
  绿: 'green',
  橙: 'orange',
  蓝: 'blue',
  黑: 'black',
  白: 'white',
  粉: 'pink',
  黄: 'yellow',
  紫: 'purple',
  红: 'red',
};

/** 一行里用来分段的符号。斜杠是任务书里给的写法,其余是常见的中英文标点 */
const SEGMENT_SEP = /[/,，、;；|]/;

export interface ParsedRoute {
  grade: Grade;
  holdColor?: HoldColor;
  /** 去掉难度和颜色之后剩下的名称;可能是空串(由界面补默认编号) */
  label: string;
}

export type IssueKind = 'error' | 'warning';

export interface ParseIssue {
  /** 原文第几行(1 起) */
  line: number;
  /** 同一行里的第几段(1 起);一行只有一段时不填 */
  seg?: number;
  /** 这一段的原文 */
  raw: string;
  kind: IssueKind;
  reason: string;
}

export interface ParseResult {
  routes: ParsedRoute[];
  issues: ParseIssue[];
  /** 输入里的非空段总数(= routes.length + error 数 + 被截掉的数量) */
  total: number;
  /** 超过行数上限没处理的段数 */
  truncated: number;
}

export interface ParseOptions {
  /** 最多处理多少段,默认 200(62 条的馆也够) */
  maxLines?: number;
  /** 名称最长多少字,默认 20,超出截断并给 warning */
  maxLabelLen?: number;
}

type SegResult =
  | { ok: true; route: ParsedRoute; warnings: string[] }
  | { ok: false; reason: string };

const GRADE_RE = /^[Vv]\s*(\d{1,2})(?=\D|$)/;
const BARE_GRADE_RE = /^\d{1,2}$/;

function parseSegment(seg: string, maxLabelLen: number): SegResult {
  const warnings: string[] = [];
  const tokens = seg.split(/\s+/).filter(Boolean);
  const rest: string[] = [];
  let grade: number | null = null;

  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (grade === null) {
      const m = GRADE_RE.exec(t);
      if (m) {
        grade = Number(m[1]);
        const tail = t.slice(m[0].length).trim();
        if (tail) rest.push(tail);
        continue;
      }
      // 「V 4」被空格拆成两个 token 的情况
      if ((t === 'V' || t === 'v') && tokens[i + 1] && BARE_GRADE_RE.test(tokens[i + 1])) {
        grade = Number(tokens[i + 1]);
        i += 1;
        continue;
      }
    }
    rest.push(t);
  }

  if (grade === null) return { ok: false, reason: '没找到难度 —— 要写成 V0 到 V12' };
  if (grade > MAX_GRADE) return { ok: false, reason: `难度 V${grade} 超出范围(V0–V${MAX_GRADE})` };

  let holdColor: HoldColor | undefined;
  const labelTokens: string[] = [];
  for (const t of rest) {
    const word = t.endsWith('色') ? t.slice(0, -1) : t;
    if (!holdColor && word.length === 1 && COLOR_WORDS[word]) {
      holdColor = COLOR_WORDS[word];
      continue;
    }
    // 「银色」「灰」这类:不认识,但不吃掉它
    if (!holdColor && t.endsWith('色') && word.length === 1) {
      warnings.push(`「${t}」不是已知颜色,已放进名称`);
    }
    labelTokens.push(t);
  }

  let label = labelTokens.join(' ').trim();
  if (label.length > maxLabelLen) {
    label = label.slice(0, maxLabelLen);
    warnings.push(`名称太长,已截到 ${maxLabelLen} 字`);
  }

  return { ok: true, route: { grade, holdColor, label }, warnings };
}

/**
 * 把粘贴的文本解析成线路列表。**不写任何数据**,只返回结果给预览用。
 */
export function parseRouteText(text: string, opts: ParseOptions = {}): ParseResult {
  const maxLines = opts.maxLines ?? 200;
  const maxLabelLen = opts.maxLabelLen ?? 20;
  const routes: ParsedRoute[] = [];
  const issues: ParseIssue[] = [];
  let total = 0;
  let processed = 0;
  let truncated = 0;

  const lines = text.split(/\r?\n/);
  lines.forEach((rawLine, lineIdx) => {
    const norm = rawLine.normalize('NFKC');
    const segs = norm.split(SEGMENT_SEP).map((x) => x.trim()).filter(Boolean);
    if (segs.length === 0) return; // 空行:不算错

    segs.forEach((seg, segIdx) => {
      total += 1;
      if (processed >= maxLines) {
        truncated += 1;
        return;
      }
      processed += 1;
      const line = lineIdx + 1;
      const at = { line, ...(segs.length > 1 ? { seg: segIdx + 1 } : {}), raw: seg };
      const out = parseSegment(seg, maxLabelLen);
      if (!out.ok) {
        issues.push({ ...at, kind: 'error', reason: out.reason });
        return;
      }
      routes.push(out.route);
      for (const w of out.warnings) issues.push({ ...at, kind: 'warning', reason: w });
    });
  });

  return { routes, issues, total, truncated };
}

/** 解析结果里的错误段数(预览里用来决定「能不能导入」) */
export function errorCount(r: ParseResult): number {
  return r.issues.filter((i) => i.kind === 'error').length;
}

/**
 * 写入之后文本框里该留下什么:只留解析失败的那些段(每段一行),让用户接着改。
 * 好的段已经写进去了,留着会重复写;坏的段如果也清掉,用户就没东西可改了。
 */
export function leftoverText(r: ParseResult): string {
  return r.issues.filter((i) => i.kind === 'error').map((i) => i.raw).join('\n');
}

/** 把问题拼成一句人话,给界面直接用 */
export function issueWhere(i: ParseIssue): string {
  return i.seg ? `第 ${i.line} 行第 ${i.seg} 段` : `第 ${i.line} 行`;
}
