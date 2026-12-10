// W2 内部公共出口(记录流 + 历史 + 详情用)。
// 通用原语已改用 @/ui;这里只保留 W2 领域组件与纯逻辑。

export { default as ClimbComposer } from './ClimbComposer';
export { default as ClimbRow } from './ClimbRow';
export { default as ClimbEditor } from './ClimbEditor';
export { default as EndSummary } from './EndSummary';
export { default as Feedback, type FeedbackState } from './Feedback';
export { useDemoPreview } from './useDemoPreview';

export {
  APPLE_SHEET_CLASS,
  ArrowLeftIcon,
  BoltIcon,
  ChevronRightIcon,
  DotsIcon,
  GradeChips,
  HoldColorPicker,
  PencilIcon,
  PlayIcon,
  ResultSticker,
  ShareIcon,
  StatGrid,
  TrashIcon,
  UndoToast,
  VideoIcon,
  formatClock,
  holdColorCls,
  holdColorLabel,
  holdColorStyle,
  type StatItem,
} from './ui';

export {
  ATTEMPTS_MAX,
  RESULT_LABEL,
  badgesUnlockedBySession,
  newlyUnlockedBadges,
  bumpAttempts,
  canSubmit,
  chooseGrade,
  chooseResult,
  clampGrade,
  createDraft,
  createSyncLock,
  draftFromClimb,
  normalizeAttempts,
  sessionDuration,
  sessionQuip,
  sessionStats,
  toNewClimb,
  type ClimbDraft,
  type SessionStats,
} from './logic';
