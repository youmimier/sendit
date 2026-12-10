// 换线日历窗口的对外出口。页面只用这里的函数与组件;store / types 一律不改。
export {
  RESULT_LABEL,
  RESULT_RANK,
  activeMonths,
  availableRoutes,
  checkRouteSet,
  daysBetween,
  effectiveTeardown,
  isOnWall,
  isValidDateStr,
  monthGrid,
  monthMarks,
  overlapFix,
  progressOf,
  routeProgress,
  setProgress,
  suspectField,
  todayStr,
  wallKey,
  wallStatus,
} from './logic';
export type {
  BestResult, DayMark, EffectiveTeardown, OverlapFixItem,
  RouteProgress, RouteSetCheck, SetProgress, WallBatch, WallGroup,
} from './logic';

export { HOLD_COLORS, holdColorClass, holdColorLabel, holdColorStyle } from './colors';

export { errorCount, issueWhere, leftoverText, parseRouteText } from './parse';
export type { IssueKind, ParseIssue, ParseOptions, ParseResult, ParsedRoute } from './parse';

export { default as RoutePicker } from './RoutePicker';
export type { RoutePickerProps } from './RoutePicker';
