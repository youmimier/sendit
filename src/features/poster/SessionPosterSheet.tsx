import { useMemo } from 'react';
import type { Session } from '@/types';
import { computeBananaRank } from '@/lib/bananaRank';
import { useStore } from '@/store';
import { PosterSheet } from './PosterSheet';
import { posterDataFromSession } from './build';

export interface SessionPosterSheetProps {
  open: boolean;
  onClose: () => void;
  session: Session;
}

/** 单次 Session 海报的便捷入口(W2 详情页直接用这个)。 */
export function SessionPosterSheet({ open, onClose, session }: SessionPosterSheetProps) {
  const sessions = useStore((st) => st.sessions);
  const rank = useMemo(() => {
    const merged = sessions.some((x) => x.id === session.id) ? sessions : [...sessions, session];
    return computeBananaRank(merged);
  }, [sessions, session]);
  const data = useMemo(() => posterDataFromSession(session, rank), [session, rank]);
  return <PosterSheet open={open} onClose={onClose} data={data} heading="MiGo 香蕉派 · 单次海报" />;
}

export default SessionPosterSheet;
