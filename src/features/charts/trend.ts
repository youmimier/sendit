import type { MonthBucket } from '@/lib/stats';

export interface RatePoint {
  /** 在原始数据里的下标,用来算 x 坐标 */
  index: number;
  /** 0–1 */
  rate: number;
}

/**
 * 完攀率折线的连续段:没有攀岩的月份(sessions === 0)把线断开,
 * 不画 0%,避免"没去攀岩 = 一条没完攀"的误读。
 * 与成长曲线"空月断线"口径一致。
 */
export function rateRuns(data: MonthBucket[]): RatePoint[][] {
  const runs: RatePoint[][] = [];
  let run: RatePoint[] = [];
  data.forEach((d, index) => {
    if (d.sessions === 0) {
      if (run.length > 0) runs.push(run);
      run = [];
      return;
    }
    run.push({ index, rate: d.sendRate });
  });
  if (run.length > 0) runs.push(run);
  return runs;
}
