import type { MonthBucket } from '@/lib/stats';

export interface RatePoint {
  /** 在原始数据里的下标,用来算 x 坐标 */
  index: number;
  /** 0–1 */
  rate: number;
}

/**
 * 完攀率折线的连续段:没有线路记录的月份把线断开,不画 0%,
 * 避免"没去攀岩 = 一条没完攀"的误读。
 * 与成长曲线"空月断线"口径一致。
 *
 * 判据是 **climbs === 0**,不是 sessions === 0:开了场次但一条线路都没记的月份,
 * 完攀率是 0/0 = 0,画出来就是一个"这个月一条都没完攀"的假点。
 */
export function rateRuns(data: MonthBucket[]): RatePoint[][] {
  const runs: RatePoint[][] = [];
  let run: RatePoint[] = [];
  data.forEach((d, index) => {
    if (d.climbs === 0) {
      if (run.length > 0) runs.push(run);
      run = [];
      return;
    }
    run.push({ index, rate: d.sendRate });
  });
  if (run.length > 0) runs.push(run);
  return runs;
}
