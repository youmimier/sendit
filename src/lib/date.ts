// 日期小工具:一律使用本地时区,'YYYY-MM-DD' / 'YYYY-MM'。冻结。

const p2 = (n: number) => String(n).padStart(2, '0');

/** Date -> 'YYYY-MM-DD'(本地) */
export function toDateStr(d: Date = new Date()): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

/** 'YYYY-MM-DD' -> Date(本地 0 点) */
export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** 'YYYY-MM-DD' | Date -> 'YYYY-MM' */
export function toYM(x: string | Date): string {
  return typeof x === 'string' ? x.slice(0, 7) : `${x.getFullYear()}-${p2(x.getMonth() + 1)}`;
}

export function currentYM(): string {
  return toYM(new Date());
}

/** 'YYYY-MM' 加减月份 */
export function addMonths(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return toYM(d);
}

/** 'YYYY-MM' -> { year, month(1-12) } */
export function splitYM(ym: string): { year: number; month: number } {
  const [y, m] = ym.split('-').map(Number);
  return { year: y, month: m };
}

export const MONTH_EN = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

export function monthEn(ym: string): string {
  return MONTH_EN[splitYM(ym).month - 1];
}

export function monthCn(ym: string): string {
  return `${splitYM(ym).month}月`;
}

const WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];
export function weekdayCn(dateStr: string): string {
  return `周${WEEK_CN[parseDate(dateStr).getDay()]}`;
}

/** 周一为一周起点,返回该周周一的 'YYYY-MM-DD' */
export function weekStart(dateStr: string): string {
  const d = parseDate(dateStr);
  const dow = (d.getDay() + 6) % 7; // 周一=0
  d.setDate(d.getDate() - dow);
  return toDateStr(d);
}

export function addDays(dateStr: string, n: number): string {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function daysInMonth(ym: string): number {
  const { year, month } = splitYM(ym);
  return new Date(year, month, 0).getDate();
}

/** mm:ss 或 h:mm:ss */
export function formatDuration(ms: number): string {
  // 脏数据兜底:导入的备份里 endedAt 可能是字符串或缺失,算出来是 NaN,
  // 不挡的话详情页会显示「NaN:NaN」。负数仍然按 0 处理(时钟回拨)。
  if (!Number.isFinite(ms)) return '--:--';
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${p2(m)}:${p2(sec)}` : `${p2(m)}:${p2(sec)}`;
}
