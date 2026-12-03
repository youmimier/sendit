// W2 内部公共出口(记录流 + 历史 + 详情用)。不对外承诺稳定,合并时由主控决定哪些上收到 src/ui/。

export { default as ClimbComposer } from './ClimbComposer';
export { default as ClimbRow } from './ClimbRow';
export { default as ClimbEditor } from './ClimbEditor';
export { default as EndSummary } from './EndSummary';
export { default as Feedback, type FeedbackState } from './Feedback';
export { useDemoPreview } from './useDemoPreview';

export {
  ArrowLeftIcon,
  AttemptsStepper,
  BoltIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  CloseIcon,
  CrossIcon,
  DotsIcon,
  GradeBadge,
  GradeChips,
  HoldColorPicker,
  LockIcon,
  PencilIcon,
  ResultSticker,
  SegmentedResult,
  ShareIcon,
  Sheet,
  StatGrid,
  TrashIcon,
  UndoToast,
  formatClock,
  holdColorLabel,
} from './ui';

export {
  ATTEMPTS_MAX,
  RESULT_LABEL,
  badgesUnlockedBySession,
  bumpAttempts,
  canSubmit,
  chooseGrade,
  chooseResult,
  clampGrade,
  copyDraft,
  createDraft,
  draftFromClimb,
  normalizeAttempts,
  sessionDuration,
  sessionQuip,
  sessionStats,
  toNewClimb,
  type ClimbDraft,
  type SessionStats,
} from './logic';
