// 数据模型契约 —— 见 docs/CONTRACTS.md §3。冻结:需要改动请先告知主控。

/** 0..12 对应 V0..V12;展示用 gradeLabel(g) => 'V3' */
export type Grade = number;

/** flash=首次尝试即完攀;send=多次尝试后完攀;project=未完成(还在磨) */
export type ClimbResult = 'flash' | 'send' | 'project';

export type HoldColor =
  | 'green' | 'orange' | 'blue' | 'black' | 'white'
  | 'pink' | 'yellow' | 'purple' | 'red';

export interface Climb {
  id: string;
  sessionId: string;
  grade: Grade;
  /** ≥1 */
  attempts: number;
  result: ClimbResult;
  /** 线路名/编号,可选 */
  name?: string;
  holdColor?: HoldColor;
  note?: string;
  /** ms 时间戳,用于排序 */
  createdAt: number;
}

export interface Session {
  id: string;
  /** 'YYYY-MM-DD' 本地日期 */
  date: string;
  startedAt: number;
  /** 未设置 = 进行中 */
  endedAt?: number;
  gym?: string;
  note?: string;
  /** 内嵌,按 createdAt 升序 */
  climbs: Climb[];
}

export const MAX_GRADE = 12;
