import { useMemo } from 'react';
import type { Session } from '@/types';
import { PosterSheet } from './PosterSheet';
import { posterDataFromSession } from './build';

export interface SessionPosterSheetProps {
  open: boolean;
  onClose: () => void;
  session: Session;
}

/** 单次 Session 海报的便捷入口(W2 详情页直接用这个)。 */
export function SessionPosterSheet({ open, onClose, session }: SessionPosterSheetProps) {
  const data = useMemo(() => posterDataFromSession(session), [session]);
  return <PosterSheet open={open} onClose={onClose} data={data} heading="单次战绩海报" />;
}

export default SessionPosterSheet;
