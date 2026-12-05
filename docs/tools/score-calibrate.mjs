#!/usr/bin/env node
/**
 * 评分调参工具 —— 读设置页「导出 JSON」得到的 sendit-*.json,打印每场分数与周评分。
 *
 * 用法:
 *   node docs/tools/score-calibrate.mjs                       # 自动找 ./sendit-*.json 与 ~/Downloads/sendit-*.json
 *   node docs/tools/score-calibrate.mjs ~/Downloads/sendit-2025-03-01.json
 *   node docs/tools/score-calibrate.mjs data.json --dailyClimbLimit=3 --ratingTopDays=8
 *
 * 为什么是 .mjs 而不是 .ts/.py:
 *   仓库里没有 tsx / ts-node,而用 Python 重写一遍公式迟早和 src/lib/score.ts 对不上。
 *   这里用 vite 的 ssrLoadModule 直接加载**真的** score.ts —— 公式只有一份,改一处两边都变。
 *   代价:跑得慢一点(要起一次 vite),但不需要装任何依赖。
 */

import { createServer } from 'vite';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, basename, join } from 'node:path';

// ===================== 参数 =====================

const args = process.argv.slice(2);
const overrides = args.filter((a) => a.startsWith('--'));
const files = args.filter((a) => !a.startsWith('--'));

// ===================== 找文件 =====================

function findDefaultFiles() {
  const dirs = [process.cwd(), join(homedir(), 'Downloads'), join(homedir(), 'Desktop')];
  const found = [];
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (/^sendit-.*\.json$/i.test(name)) found.push(join(dir, name));
    }
  }
  return [...new Set(found)];
}

function loadSessions(path) {
  const raw = readFileSync(path, 'utf8');
  const data = JSON.parse(raw);
  const sessions = Array.isArray(data) ? data : data?.sessions;
  if (!Array.isArray(sessions)) throw new Error(`${basename(path)}: 找不到 sessions 数组`);
  const valid = sessions.filter((s) => s && typeof s.date === 'string' && Array.isArray(s.climbs));
  return { sessions: valid, meta: Array.isArray(data) ? {} : { version: data.version, exportedAt: data.exportedAt } };
}

// ===================== 输出小工具(中文按 2 格宽对齐) =====================

const width = (s) => [...String(s)].reduce((w, ch) => w + (/[一-龥　-〿＀-￯]/.test(ch) ? 2 : 1), 0);
const padR = (s, n) => String(s) + ' '.repeat(Math.max(0, n - width(s)));
const padL = (s, n) => ' '.repeat(Math.max(0, n - width(s))) + String(s);
const line = (n = 64) => '─'.repeat(n);

function gradeLabel(g) {
  return `V${g}`;
}

function fmtDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ===================== 主流程 =====================

const server = await createServer({
  configFile: resolve(process.cwd(), 'vite.config.ts'),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const score = await server.ssrLoadModule('/src/lib/score.ts');
  const {
    SCORE_CONFIG, scoreClimb, scoreDay, ratingSample, ratingAt, ratingSeries,
    currentRating, isTooThin, dailyScores,
  } = score;

  // —— 应用 --key=value 覆盖(SCORE_CONFIG 在运行时是普通对象,可以改) ——
  const applied = [];
  for (const flag of overrides) {
    const m = flag.match(/^--([A-Za-z0-9_]+)=(.*)$/);
    if (!m) {
      console.error(`看不懂的参数:${flag}(格式 --key=value)`);
      process.exit(2);
    }
    const [, key, raw] = m;
    if (!(key in SCORE_CONFIG)) {
      console.error(`SCORE_CONFIG 里没有 ${key}。可调项:${Object.keys(SCORE_CONFIG).join(', ')}`);
      process.exit(2);
    }
    const value = raw.includes(',') ? raw.split(',').map(Number) : Number.isNaN(Number(raw)) ? raw : Number(raw);
    const before = SCORE_CONFIG[key];
    SCORE_CONFIG[key] = value;
    applied.push(`${key}: ${JSON.stringify(before)} → ${JSON.stringify(value)}`);
  }

  const targetFiles = files.length > 0 ? files : findDefaultFiles();
  if (targetFiles.length === 0) {
    console.error('没找到 sendit-*.json。用法:node docs/tools/score-calibrate.mjs <文件路径>');
    process.exit(1);
  }

  if (applied.length > 0) {
    console.log('参数覆盖:');
    for (const a of applied) console.log(`  ${a}`);
    console.log('');
  }

  for (const file of targetFiles) {
    const { sessions, meta } = loadSessions(file);

    console.log(line());
    console.log(`文件  ${basename(file)}`);
    console.log(`导出  ${fmtDate(meta.exportedAt)}(version ${meta.version ?? '?'})`);

    const climbs = sessions.flatMap((s) => s.climbs);
    const days = new Set(sessions.filter((s) => s.climbs.length > 0).map((s) => s.date));
    console.log(`记录  ${sessions.length} 场 / ${climbs.length} 条线路 / ${days.size} 个攀岩日`);

    const rating = currentRating(sessions);
    const sample = ratingSample(sessions);
    const thin = isTooThin(sessions);
    console.log('');
    const label = { none: 'none(天数不足,不给评分)', provisional: 'provisional(暂估)', official: 'official(正式)' };
    console.log(`当前表现评分  ${rating === null ? 'null' : rating}   样本 ${label[sample.confidence]}`);
    console.log(`  窗口        ${sample.windowStart} → ${sample.windowEnd}(近 ${SCORE_CONFIG.rollingWeeks} 周)`);
    console.log(`  有效攀岩日  ${sample.days} 天(取最好的 ${SCORE_CONFIG.ratingTopDays} 天平均)`);
    if (sample.confidence === 'none') {
      console.log(`  门槛        <${SCORE_CONFIG.ratingMinDays} 天不给评分,${SCORE_CONFIG.ratingMinDays}–${SCORE_CONFIG.ratingOfficialDays - 1} 天暂估,≥${SCORE_CONFIG.ratingOfficialDays} 天正式`);
      if (sample.value !== null) console.log(`  原始值      ${sample.value}(仅供参考,页面不会显示)`);
    }
    if (thin) console.log('  提示        页面会走「再爬几次就能看出趋势」');

    // —— 周评分 ——
    console.log('');
    console.log('周评分');
    const series = ratingSeries(sessions);
    for (const p of series) {
      console.log(`  ${p.weekStart}  ${p.rating === null ? padL('—', 6) : padL(p.rating, 6)}`);
    }

    // —— 每场分数(最近 15 场) ——
    const byDate = new Map();
    for (const s of sessions) {
      if (!byDate.has(s.date)) byDate.set(s.date, []);
      byDate.get(s.date).push(s);
    }
    const recent = [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 15);
    console.log('');
    console.log('最近的攀岩日(按日合并计分)');
    console.log(`  ${padR('日期', 12)}${padL('条数', 5)}${padL('日分', 8)}  最好的那条`);
    for (const [date, list] of recent) {
      const all = list.flatMap((s) => s.climbs);
      const best = all.map((c) => ({ c, s: scoreClimb(c) })).sort((a, b) => b.s - a.s)[0];
      const bestTxt = best
        ? `${gradeLabel(best.c.grade)} ${best.c.result}×${best.c.attempts} = ${best.s}`
        : '—';
      console.log(`  ${padR(date, 12)}${padL(all.length, 5)}${padL(scoreDay(list), 8)}  ${bestTxt}`);
    }

    // —— 难度分布 ——
    const hist = new Map();
    for (const c of climbs) hist.set(c.grade, (hist.get(c.grade) ?? 0) + 1);
    const grades = [...hist.keys()].sort((a, b) => a - b);
    console.log('');
    console.log('难度分布(条数 / 完攀 / 闪攀)');
    console.log('  ' + grades.map((g) => `${gradeLabel(g)}:${hist.get(g)}`).join('  '));

    // —— 单条得分表(改了参数时最有用) ——
    if (applied.length > 0) {
      console.log('');
      console.log('改动后的单条得分表');
      console.log(`  ${padR('难度', 6)}${padL('Flash', 8)}${padL('完攀2次', 9)}${padL('完攀8次', 9)}${padL('未完成', 9)}`);
      for (const g of [0, 2, 4, 6, 8, 10, 12]) {
        const mk = (result, attempts) => scoreClimb({ id: 'x', sessionId: 'x', grade: g, attempts, result, createdAt: 0 });
        console.log(
          `  ${padR(gradeLabel(g), 6)}${padL(mk('flash', 1), 8)}${padL(mk('send', 2), 9)}` +
          `${padL(mk('send', 8), 9)}${padL(mk('project', 2), 9)}`,
        );
      }
    }

    // —— 窗口内的日分分布:看评分有没有被单日异常主导 ——
    // 注意:这里没做「窗口内同 routeId 只计一次」的去重,所以实际评分可能略低于此处的推算值。
    const inWindow = dailyScores(sessions).filter((d) => d.date >= sample.windowStart && d.date <= sample.windowEnd);
    const ds = inWindow.map((d) => d.score).sort((a, b) => b - a);
    if (ds.length > 0) {
      const top = ds.slice(0, Math.min(SCORE_CONFIG.ratingTopDays, ds.length));
      const avg = Math.round(top.reduce((s, x) => s + x, 0) / top.length);
      console.log('');
      console.log(`窗口内日分最高的 ${top.length} 天:${top.join(' / ')}`);
      console.log(`  → 平均 ${avg}(未计窗口内线路去重,可能略高于实际评分 ${rating ?? 'null'})`);
      console.log(`  中位数 ${ds[Math.floor(ds.length / 2)]} / 最低 ${ds[ds.length - 1]}`);
    }

    console.log('');
  }
} catch (err) {
  console.error(`出错:${err?.message ?? err}`);
  process.exitCode = 1;
} finally {
  await server.close();
}
