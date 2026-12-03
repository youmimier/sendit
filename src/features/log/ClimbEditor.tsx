import { useState } from 'react';
import type { Climb } from '@/types';
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import SegmentedResult from '@/ui/SegmentedResult';
import Sheet from '@/ui/Sheet';
import Stepper from '@/ui/Stepper';
import {
  attemptsBounds,
  chooseGrade,
  chooseResult,
  draftFromClimb,
  normalizeAttempts,
} from './logic';
import { GradeChips, HoldColorPicker, formatClock } from './ui';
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
  const [deleteOpen, setDeleteOpen] = useState(false);

  const attempts = normalizeAttempts(draft.result, draft.attempts);
  const bounds = attemptsBounds(draft.result);
  const locked = draft.result === 'flash';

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
    <>
      <Sheet
        open
        title="编辑这条线"
        subtitle={`记录于 ${formatClock(climb.createdAt)}`}
        onClose={onClose}
        footer={
          <>
            <Button variant="orange" onClick={() => setDeleteOpen(true)} className={s.footBtn}>
              删除
            </Button>
            <Button variant="neon" onClick={save} className={s.footBtn} aria-disabled={!draft.result}>
              保存
            </Button>
          </>
        }
      >
        <div className={s.group}>
          <span className={s.groupLabel}>难度</span>
          <GradeChips value={draft.grade} onChange={(g) => setDraft((d) => chooseGrade(d, g))} />
        </div>

        <div className={s.group}>
          <span className={s.groupLabel}>结果与尝试次数</span>
          <div className={s.darkPanel}>
            <SegmentedResult value={draft.result} onChange={(r) => setDraft((d) => chooseResult(d, r))} />
            <div className={s.darkDivider} />
            <Stepper
              value={attempts}
              onChange={(next) => setDraft((d) => ({ ...d, attempts: normalizeAttempts(d.result, next) }))}
              min={bounds.min}
              max={bounds.max}
              label={locked ? 'FLASH 锁 1 次' : '尝试次数'}
              unit="次"
              disabled={locked}
            />
          </div>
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

      <ConfirmDialog
        open={deleteOpen}
        danger
        title="删除这条线路?"
        message={`V${climb.grade} · ${climb.attempts} 次尝试,删除后不能恢复。`}
        confirmText="删除"
        cancelText="留着"
        onConfirm={onDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </>
  );
}
