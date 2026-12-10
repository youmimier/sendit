import { useEffect } from 'react';
import type { ClimbResult } from '@/types';
import { useStore } from '@/store';
import { BabyBanana, BigBananaSpark, ClimberBanana, haptic } from '@/ui';
import { BoltIcon } from './ui';
import s from './Feedback.module.css';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export interface FeedbackState {
  kind: ClimbResult;
  nonce: number;
  grade?: number;
}

const FLASH_SPARKS = [
  { id: 0, cls: s.sp0, size: 18 },
  { id: 1, cls: s.sp1, size: 14 },
  { id: 2, cls: s.sp2, size: 16 },
  { id: 3, cls: s.sp3, size: 15 },
  { id: 4, cls: s.sp4, size: 18 },
  { id: 5, cls: s.sp5, size: 13 },
];

const SEND_DOTS = [
  { id: 0, cls: s.sd0, tone: s.dotGold },
  { id: 1, cls: s.sd1, tone: s.dotGreen },
  { id: 2, cls: s.sd2, tone: s.dotGold },
  { id: 3, cls: s.sd3, tone: s.dotGreen },
  { id: 4, cls: s.sd4, tone: s.dotGold },
  { id: 5, cls: s.sd5, tone: s.dotGreen },
];

/** 完攀 / FLASH / 未完成的香蕉攀岩灵动胶囊即时反馈。900ms 自动结束，纯 GPU 合成属性，不阻塞录入。 */
export default function Feedback({ fx, onDone }: { fx: FeedbackState | null; onDone: () => void }) {
  const lastGrade = useStore((st) => st.lastGrade);
  const nonce = fx?.nonce ?? 0;
  const kind = fx?.kind;

  useEffect(() => {
    if (!kind) return;
    haptic(kind === 'project' ? 'light' : 'success');
    const t = window.setTimeout(onDone, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  if (!fx) return null;

  const gradeText = `V${fx.grade ?? lastGrade}`;

  return (
    <div className={s.fx} key={fx.nonce} aria-live="polite" aria-atomic="true">
      {fx.kind === 'flash' ? (
        <>
          <div className={s.pulseFlash} aria-hidden="true" />
          <div className={s.sparks} aria-hidden="true">
            {FLASH_SPARKS.map((sp) => (
              <span key={sp.id} className={cx(s.spark, sp.cls)}>
                <BigBananaSpark size={sp.size} />
              </span>
            ))}
          </div>
          <div className={s.burst}>
            <span className={s.flashEmblem} aria-hidden="true">
              <ClimberBanana size={30} className={s.bananaMini} />
              <span className={s.boltBadge}>
                <BoltIcon size={12} />
              </span>
            </span>
            <div className={s.copy}>
              <span className={s.flashTitle}>FLASH · {gradeText}</span>
              <span className={s.flashSub}>一把过 · SEND IT.</span>
            </div>
          </div>
        </>
      ) : null}

      {fx.kind === 'send' ? (
        <>
          <div className={s.pulseSend} aria-hidden="true" />
          <div className={s.sparks} aria-hidden="true">
            {SEND_DOTS.map((d) => (
              <span key={d.id} className={cx(s.dot, d.tone, d.cls)} />
            ))}
          </div>
          <div className={s.slam}>
            <span className={s.checkBadge} aria-hidden="true">
              <span className={s.checkDraw}>
                <span className={s.checkShort} />
                <span className={s.checkLong} />
              </span>
            </span>
            <div className={s.copy}>
              <span className={s.sendTitle}>SEND · {gradeText}</span>
              <span className={s.sendSub}>完攀收下</span>
            </div>
          </div>
        </>
      ) : null}

      {fx.kind === 'project' ? (
        <div className={s.miss}>
          <span className={s.projBadge} aria-hidden="true">
            <BabyBanana size={24} className={s.bananaMini} />
          </span>
          <span className={s.missText}>继续打磨 · {gradeText}</span>
        </div>
      ) : null}
    </div>
  );
}
