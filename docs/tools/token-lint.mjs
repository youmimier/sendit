#!/usr/bin/env node
/**
 * V5 CSS Token Lint（docs/briefs/V5-redesign.md §4.2 #6）
 *
 * 用法：
 *   node docs/tools/token-lint.mjs <dir-or-file> [more-dirs-or-files...]
 *
 * 扫描指定目录下的 .css 文件（自动跳过 tokens.css 与 fonts.css），检查：
 *   1. no-raw-color      禁止手写 hex（#rgb/#rrggbb/#rgba/#rrggbbaa）及 rgb()/rgba()
 *   2. no-legacy-token   禁止直接引用原始色板 --c-*（V5 起页面和组件只许引用语义层）
 *   3. no-zcool-bold     禁止 ZCOOL / --f-cn-display 搭配非 400 的 font-weight
 *
 * 退出码：0 = 通过；1 = 发现违规或参数错误。
 */

import fs from 'node:fs';
import path from 'node:path';

const SKIP_BASENAMES = new Set(['tokens.css', 'fonts.css']);

function collectCssFiles(targetPath, out) {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    if (targetPath.endsWith('.css') && !SKIP_BASENAMES.has(path.basename(targetPath))) {
      out.push(targetPath);
    }
    return;
  }
  if (!stat.isDirectory()) return;

  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(targetPath, entry.name);
    if (entry.isDirectory()) {
      collectCssFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith('.css') && !SKIP_BASENAMES.has(entry.name)) {
      out.push(full);
    }
  }
}

/** 去除 CSS 注释与 url(...)，同时保持字符偏移和换行数不变，确保行号精确 */
function maskCommentsAndUrls(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    // /* ... */ 注释
    if (src[i] === '/' && src[i + 1] === '*') {
      out += '  ';
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      if (i < n) {
        out += '  ';
        i += 2;
      }
      continue;
    }
    // url(...) 跳过 data URI 中的 # / rgb 等
    if (
      (src[i] === 'u' || src[i] === 'U') &&
      src.slice(i, i + 4).toLowerCase() === 'url('
    ) {
      out += 'url(';
      i += 4;
      let quote = '';
      while (i < n) {
        const ch = src[i];
        if (!quote && (ch === '"' || ch === "'")) {
          quote = ch;
          out += ' ';
          i += 1;
          continue;
        }
        if (quote) {
          if (ch === '\\' && i + 1 < n) {
            out += src[i + 1] === '\n' ? ' \n' : '  ';
            i += 2;
            continue;
          }
          if (ch === quote) quote = '';
          out += ch === '\n' ? '\n' : ' ';
          i += 1;
          continue;
        }
        if (ch === ')') {
          out += ')';
          i += 1;
          break;
        }
        out += ch === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }
    out += src[i];
    i += 1;
  }
  return out;
}

function offsetToLine(src, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < src.length; i += 1) {
    if (src[i] === '\n') line += 1;
  }
  return line;
}

/** 找出所有不包含子块的最内层规则体 { ... }，供规则级检查使用 */
function extractRuleBlocks(masked) {
  const blocks = [];
  const stack = [];
  for (let i = 0; i < masked.length; i += 1) {
    if (masked[i] === '{') {
      stack.push({ start: i, hasChild: false });
      if (stack.length > 1) {
        stack[stack.length - 2].hasChild = true;
      }
    } else if (masked[i] === '}' && stack.length > 0) {
      const top = stack.pop();
      if (!top.hasChild) {
        blocks.push({ start: top.start + 1, end: i, body: masked.slice(top.start + 1, i) });
      }
    }
  }
  return blocks;
}

function isNon400Weight(rawValue) {
  const val = rawValue.trim().replace(/!important\s*$/i, '').trim().toLowerCase();
  if (!val) return false;
  if (val === '400' || val === 'normal' || val === 'inherit' || val === 'initial' || val === 'unset') {
    return false;
  }
  return true;
}

function lintCssFile(filePath, cwd) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const masked = maskCommentsAndUrls(raw);
  const rel = path.relative(cwd, filePath) || filePath;
  const issues = [];

  const blocks = extractRuleBlocks(masked);
  for (const block of blocks) {
    // 拆分块内的声明
    const decls = [];
    let cursor = 0;
    for (const part of block.body.split(';')) {
      const colonIdx = part.indexOf(':');
      if (colonIdx !== -1) {
        const prop = part.slice(0, colonIdx).trim().toLowerCase();
        const val = part.slice(colonIdx + 1);
        const valOffset = block.start + cursor + colonIdx + 1;
        decls.push({ prop, val, offset: block.start + cursor, valOffset });
      }
      cursor += part.length + 1;
    }

    let usesZcool = false;
    const non400Weights = [];

    for (const d of decls) {
      // 1. 禁止手写 hex / rgb() / rgba()
      const hexRe = /#[0-9a-fA-F]{3,8}\b/g;
      for (const m of d.val.matchAll(hexRe)) {
        issues.push({
          file: rel,
          line: offsetToLine(raw, d.valOffset + m.index),
          rule: 'no-raw-color',
          message: `禁止手写十六进制色值 "${m[0]}"，请改用语义 token`,
        });
      }

      const rgbRe = /\brgba?\s*\(/gi;
      for (const m of d.val.matchAll(rgbRe)) {
        issues.push({
          file: rel,
          line: offsetToLine(raw, d.valOffset + m.index),
          rule: 'no-raw-color',
          message: `禁止手写 "${m[0].trim()}...)"，请改用语义 token`,
        });
      }

      // 2. 禁止直接引用旧 --c-* token
      const legacyRe = /var\(\s*(--c-[a-zA-Z0-9-]+)\b/g;
      for (const m of d.val.matchAll(legacyRe)) {
        issues.push({
          file: rel,
          line: offsetToLine(raw, d.valOffset + m.index),
          rule: 'no-legacy-token',
          message: `禁止直接引用原始色板 "${m[1]}"，V5 页面与组件只许引用语义层 token`,
        });
      }

      // 3. 记录 ZCOOL / --f-cn-display 与 font-weight
      if (d.prop === 'font-family' && (/--f-cn-display\b/i.test(d.val) || /\bzcool\b/i.test(d.val))) {
        usesZcool = true;
      }
      if (d.prop === 'font-weight' && isNon400Weight(d.val)) {
        non400Weights.push({ value: d.val.trim(), line: offsetToLine(raw, d.valOffset) });
      }
      if (d.prop === 'font' && (/--f-cn-display\b/i.test(d.val) || /\bzcool\b/i.test(d.val))) {
        if (/\b(bold|bolder|500|600|700|800|900)\b/i.test(d.val)) {
          issues.push({
            file: rel,
            line: offsetToLine(raw, d.valOffset),
            rule: 'no-zcool-bold',
            message: `ZCOOL / --f-cn-display 只能使用 font-weight: 400（发现 "${d.val.trim()}"）`,
          });
        }
      }
    }

    if (usesZcool && non400Weights.length > 0) {
      for (const w of non400Weights) {
        issues.push({
          file: rel,
          line: w.line,
          rule: 'no-zcool-bold',
          message: `ZCOOL / --f-cn-display 只能使用 font-weight: 400（禁止 font-weight: ${w.value}）`,
        });
      }
    }
  }

  return issues;
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('用法: node docs/tools/token-lint.mjs <目录或文件> [...]');
    process.exitCode = 1;
    return;
  }

  const cwd = process.cwd();
  const files = [];
  for (const arg of args) {
    const resolved = path.resolve(cwd, arg);
    if (!fs.existsSync(resolved)) {
      console.error(`错误: 路径不存在 -> ${arg}`);
      process.exit(1);
    }
    collectCssFiles(resolved, files);
  }

  files.sort();
  const allIssues = [];
  for (const file of files) {
    allIssues.push(...lintCssFile(file, cwd));
  }

  if (allIssues.length > 0) {
    for (const it of allIssues) {
      console.error(`${it.file}:${it.line}: [${it.rule}] ${it.message}`);
    }
    console.error(`\ntoken-lint FAIL: 扫描 ${files.length} 个 CSS 文件，发现 ${allIssues.length} 处违规。`);
    process.exit(1);
  }

  console.log(`token-lint PASS: 扫描 ${files.length} 个 CSS 文件，0 处违规。`);
  process.exitCode = 0;
}

main();
