import { useState } from 'react';
import type { Climb } from '@/types';
import {
  bumpAttempts,
  chooseGrade,
  chooseResult,
  draftFromClimb,
  normalizeAttempts,
} from './logic';
import { AttemptsStepper, GradeChips, HoldColorPicker, SegmentedResult, Sheet, formatClock } from './ui';
import s from './ClimbEditor.module.css';

export interface ClimbEditorProps {
  climb: Climb;
  onClose: () => void;
  onSave: (patch: Partial<Climb>) => void;
  onDelete: () => void;
}

/** 编辑已有线路。保存前同样走 logic 的不变量修正,不可能写出 flash+多次尝试。 */
export default function ClimbEditor({ climb, onClose, onSave, onDelete }: ClimbEditorProps) {
  const [draft, setDraft] = useState(() => draftFromClimb(climb));
  const [confirming, setConfirming] = useState(false);

  const save = () => {
    if (!draft.result) return;
    onSave({
      grade: draft.grade,
      result: draft.result,
      attempts: normalizeAttempts(draft.result, draft.attempts),
      name: draft.name.trim() || undefined,
      note: draft.note.trim() || undefined,
      holdColor: draft.holdColor ?? undefined,
    });
  };

  return (
    <Sheet
      open
      title="编辑这条线"
      subtitle={`记录于 ${formatClock(climb.createdAt)}`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className={s.deleteBtn}
            onClick={() => {
              if (confirming) onDelete();
              else setConfirming(true);
            }}
          >
            {confirming ? '再点一次删除' : '删除这条'}
          </button>
          <button type="button" className={s.saveBtn} onClick={save} aria-disabled={!draft.result}>
            保存
          </button>
        </>
      }
    >
      <div className={s.group}>
        <span className={s.groupLabel}>难度</span>
        <GradeChips value={draft.grade} onChange={(g) => setDraft((d) => chooseGrade(d, g))} />
      </div>

      <div className={s.group}>
        <span className={s.groupLabel}>结果</span>
        <SegmentedResult value={draft.result} onChange={(r) => setDraft((d) => chooseResult(d, r))} />
      </div>

      <div className={s.group}>
        <span className={s.groupLabel}>尝试次数</span>
        <AttemptsStepper
          result={draft.result}
          attempts={normalizeAttempts(draft.result, draft.attempts)}
          onStep={(delta) => setDraft((d) => bumpAttempts(d, delta))}
        />
      </div>

      <div className={s.fields}>
        <label className={s.field}>
          <span className={s.fieldLabel}>线路名 / 编号</span>
          <input
            className={s.input}
            value={draft.name}
            maxLength={24}
            placeholder="可选"
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          />
        </label>
        <HoldColorPicker value={draft.holdColor} onChange={(c) => setDraft((d) => ({ ...d, holdColor: c }))} />
        <label className={s.field}>
          <span className={s.fieldLabel}>备注</span>
          <input
            className={s.input}
            value={draft.note}
            maxLength={80}
            placeholder="可选"
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
          />
        </label>
      </div>
    </Sheet>
  );
}
