#!/usr/bin/env node
/**
 * 合成评分样本 —— 没有真实备份时,用三档虚构数据验证评分公式的排序与区分度。
 *
 * 用法:
 *   node docs/tools/score-synth.mjs                 # 写到 /tmp/synth-{beginner,intermediate,advanced}.json
 *   node docs/tools/score-synth.mjs ./out           # 写到指定目录
 *
 * 配合:
 *   node docs/tools/score-calibrate.mjs /tmp/synth-advanced.json
 *   node docs/tools/score-calibrate.mjs /tmp/synth-advanced.json --gradeBase=100,120,144,...
 *
 * 注意:这是**合成数据**,只能证明「排序对不对、档位间距合不合理」,
 * 不能用来校准绝对分。真实校准要用户从 App 导出的 sendit-*.json。
 *
 * 三档画像:
 *   beginner     V0–V3,完攀率 55%,闪攀 15%
 *   intermediate V2–V5,完攀率 65%,闪攀 25%
 *   advanced     V4–V7,完攀率 70%,闪攀 35%
 * 每档 8 周、每周 2–3 场、每场 8–12 条,固定种子,可复现。
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const outDir = resolve(process.argv[2] ?? '/tmp');
mkdirSync(outDir, { recursive: true });

/** 线性同余,固定种子 —— 不引依赖,结果可复现 */
function rng(seed) {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

function make(profile, seed) {
  const r = rng(seed);
  const sessions = [];
  let sid = 0;
  let cid = 0;
  const start = new Date('2026-10-15T18:00:00');

  for (let w = 0; w < 8; w++) {
    const perWeek = 2 + (r() < 0.5 ? 1 : 0);
    for (let k = 0; k < perWeek; k++) {
      const d = new Date(start.getTime() + (w * 7 + k * 2 + Math.floor(r() * 2)) * 86400000);
      const date = d.toISOString().slice(0, 10);
      const climbs = [];
      const n = 8 + Math.floor(r() * 5);

      for (let i = 0; i < n; i++) {
        const grade = profile.min + Math.floor(r() * (profile.max - profile.min + 1));
        const roll = r();
        const result = roll < profile.flash ? 'flash' : roll < profile.flash + profile.send ? 'send' : 'project';
        const attempts = result === 'flash' ? 1 : result === 'send' ? 2 + Math.floor(r() * 3) : 3 + Math.floor(r() * 5);
        climbs.push({
          id: `c${cid++}`,
          sessionId: `s${sid}`,
          grade,
          attempts,
          result,
          createdAt: d.getTime() + i * 60000,
        });
      }

      sessions.push({
        id: `s${sid++}`,
        date,
        startedAt: d.getTime(),
        endedAt: d.getTime() + 5400000,
        gym: profile.gym,
        climbs,
      });
    }
  }

  return { app: 'sendit', version: 2, exportedAt: Date.now(), sessions };
}

const PROFILES = {
  beginner: { min: 0, max: 3, send: 0.55, flash: 0.15, gym: '新手馆' },
  intermediate: { min: 2, max: 5, send: 0.65, flash: 0.25, gym: '中间馆' },
  advanced: { min: 4, max: 7, send: 0.7, flash: 0.35, gym: '高手馆' },
};

for (const [name, profile] of Object.entries(PROFILES)) {
  const file = join(outDir, `synth-${name}.json`);
  writeFileSync(file, JSON.stringify(make(profile, name.length * 7919), null, 2));
  console.log(`wrote ${file}`);
}
