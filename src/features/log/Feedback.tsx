import { useEffect } from 'react';
import type { ClimbResult } from '@/types';
import { BoltIcon } from './ui';
import s from './Feedback.module.css';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export interface FeedbackState {
  kind: ClimbResult;
  nonce: number;
}

/** 完攀/FALSH/未完成的即时反馈。900ms 自动结束,不阻塞录入。 */
export default function Feedback({ fx, onDone }: { fx: FeedbackState | null; onDone: () => void }) {
  const nonce = fx?.nonce ?? 0;

  useEffect(() => {
    if (!fx) return;
    const t = window.setTimeout(onDone, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  if (!fx) return null;

  return (
    <div className={cx(s.fx, s[`fx_${fx.kind}`])} key={fx.nonce} aria-live="polite" aria-atomic="true">
      {fx.kind === 'send' ? <span className={s.slam}>STICK IT!</span> : null}
      {fx.kind === 'flash' ? (
        <div className={s.burst}>
          <BoltIcon size={76} className={s.bolt} />
          <span className={s.flashText}>FLASH!</span>
        </div>
      ) : null}
      {fx.kind === 'project' ? <span className={s.miss}>又没上去?明天继续磨</span> : null}
    </div>
  );
}
