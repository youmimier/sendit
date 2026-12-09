/**
 * 岩馆名归一 —— 同一家馆的不同写法要能认出来。
 *
 * **核心取舍:规则保守,宁可漏合并,不可错合并。**
 * 把两家不同的馆合成一家,比不合并更糟 —— 用户会看到「我明明没去过这家,怎么有记录」。
 * 所以这里**只做确定性的字符串规范化**,不做模糊匹配、拼音、编辑距离。
 *
 * 归一只是「读的时候认得出」,不改用户存下来的原始写法(见 docs/briefs/R4-gym-normalize.md §D)。
 */

/**
 * 常见后缀,长的在前 —— 否则 `climbing` 会先把 `climbing gym` 吃掉一半。
 * 只在**去掉后剩余长度 ≥2** 时才去,避免「攀岩馆」这种名字被清成空串。
 */
const SUFFIXES = ['climbing gym', 'bouldering', 'climbing', '攀岩馆', '岩馆', '攀岩'];

/** 首尾的分隔符:中点、连字符、空白 */
const EDGE_SEPARATORS = /^[·\-\s]+|[·\-\s]+$/g;

/** 全角 → 半角(字母、数字、括号等),全角空格单独处理 */
function toHalfWidth(s: string): string {
  return s
    .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ');
}

/**
 * 把岩馆名规范化成用于**分组**的键。
 *
 * 规则(按顺序):
 * 1. 全角转半角、连续空白压成一个空格、trim;
 * 2. 拉丁字母统一小写(中文不动);
 * 3. 去掉首尾的 `·` `-` 空格;
 * 4. 去掉常见后缀(仅当剩余长度 ≥2)。
 *
 * 例:`岩时攀岩馆` → `岩时`,`ＲＯＣＫ　ＧＹＭ` → `rock gym`。
 * 反例(故意不合并):`岩时 A 店` → `岩时 a 店`,`岩时 B 店` → `岩时 b 店`。
 *
 * 注意:返回的是**分组键**,不是显示名。显示名要用组里出现最多的原始写法。
 */
export function normalizeGymName(raw: string): string {
  if (typeof raw !== 'string') return '';

  let s = toHalfWidth(raw).replace(/\s+/g, ' ').trim();
  s = s.replace(/[A-Z]/g, (c) => c.toLowerCase());
  s = s.replace(EDGE_SEPARATORS, '');

  // 反复去后缀,直到去不动为止;每一步都要求剩余长度 ≥2
  let changed = true;
  while (changed) {
    changed = false;
    for (const suffix of SUFFIXES) {
      if (!s.endsWith(suffix)) continue;
      const rest = s.slice(0, s.length - suffix.length).replace(EDGE_SEPARATORS, '');
      if (rest.length >= 2) {
        s = rest;
        changed = true;
        break;
      }
    }
  }

  return s;
}

/**
 * 把一批原始写法按归一结果分组,每组给出**显示名**。
 *
 * 显示名 = 该组里出现次数最多的原始写法(并列取字典序最小)——
 * 用户看到的是自己最常用的那个写法,而不是被机器改过的名字。
 *
 * 返回顺序 = 分组键首次出现的顺序(调用方传进来的 sessions 通常已按时间倒序)。
 */
export function groupGymNames(raws: string[]): { key: string; display: string }[] {
  const groups = new Map<string, Map<string, number>>();

  for (const raw of raws) {
    const name = typeof raw === 'string' ? raw.trim() : '';
    if (!name) continue;
    const key = normalizeGymName(name) || name;
    const counts = groups.get(key) ?? new Map<string, number>();
    counts.set(name, (counts.get(name) ?? 0) + 1);
    groups.set(key, counts);
  }

  return [...groups.entries()].map(([key, counts]) => ({
    key,
    display: [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
  }));
}
