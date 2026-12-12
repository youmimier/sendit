import { useState } from 'react';
import type { Climb, ClimbFeel } from '@/types';
import { cx } from '@/ui/cx';
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import SegmentedResult from '@/ui/SegmentedResult';
import Sheet from '@/ui/Sheet';
import Stepper from '@/ui/Stepper';
import { haptic } from '@/ui/haptic';
import {
  attemptsBounds,
  changeEditorGrade,
  chooseResult,
  createClimbEditorState,
  normalizeAttempts,
  toClimbEditPatch,
  toggleEditorFeel,
  type ClimbDraft,
} from './logic';
import { APPLE_SHEET_CLASS, GradeChips, HoldColorPicker, formatClock } from './ui';
import s from './ClimbEditor.module.css';

export interface ClimbEditorProps {
  climb: Climb;
  onClose: () => void;
  onSave: (patch: Partial<Climb>) => void;
  onDelete: () => void;
}

/** T5：体感三档。比标的级软 / 相当 / 硬 —— 只记录，不改 grade，不进评分 */
const FEEL_OPTIONS: { value: ClimbFeel; cn: string; hint: string }[] = [
  { value: 'soft', cn: '偏软', hint: '比标的级软' },
  { value: 'fair', cn: '相当', hint: '和标的级差不多' },
  { value: 'hard', cn: '偏硬', hint: '比标的级硬' },
];

/** 编辑已有线路：完整保留 fix/feel-stale（改难度清体感 + 提示）与 logic 不变量校验。 */
export default function ClimbEditor({ climb, onClose, onSave, onDelete }: ClimbEditorProps) {
  const [editor, setEditor] = useState(() => createClimbEditorState(climb));
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { draft, feel, feelClearedByGrade } = editor;
  const setDraft = (updater: (d: ClimbDraft) => ClimbDraft) =>
    setEditor((prev) => ({ ...prev, draft: updater(prev.draft) }));

  const attempts = normalizeAttempts(draft.result, draft.attempts);
  const bounds = attemptsBounds(draft.result);
  const locked = draft.result === 'flash';

  const save = () => {
    const patch = toClimbEditPatch(editor);
    if (!patch) return;
    onSave(patch);
  };

  const quickBumpAttempt = () => {
    haptic('light');
    const nextAttempts = normalizeAttempts('project', climb.attempts + 1);
    const patch = toClimbEditPatch({
      ...editor,
      draft: { ...editor.draft, result: 'project', attempts: nextAttempts },
    });
    if (patch) onSave(patch);
  };

  const quickSendNow = () => {
    haptic('success');
    const nextAttempts = normalizeAttempts('send', Math.max(2, climb.attempts + 1));
    const patch = toClimbEditPatch({
      ...editor,
      draft: { ...editor.draft, result: 'send', attempts: nextAttempts },
    });
    if (patch) onSave(patch);
  };

  return (
    <>
      <Sheet
        open
        surface="paper"
        className={APPLE_SHEET_CLASS}
        title="编辑这条线"
        subtitle={`记录于 ${formatClock(climb.createdAt)}`}
        onClose={onClose}
        footer={
          <>
            <Button variant="danger" onClick={() => setDeleteOpen(true)} className={s.footBtn}>
              删除
            </Button>
            <Button variant="primary" onClick={save} className={s.footBtn} aria-disabled={!draft.result}>
              保存
            </Button>
          </>
        }
      >
        {climb.result === 'project' && (
          <div className={s.quickBar} role="group" aria-label="在磨线路快捷操作">
            <button type="button" className={s.quickBtn} onClick={quickBumpAttempt}>
              再试 +1 次（第 {Math.min(99, climb.attempts + 1)} 把）
            </button>
            <button type="button" className={`${s.quickBtn} ${s.quickBtnSend}`} onClick={quickSendNow}>
              第 {Math.min(99, Math.max(2, climb.attempts + 1))} 把送掉了 ✓
            </button>
          </div>
        )}

        <div className={s.group}>
          <span className={s.groupLabel}>难度</span>
          <GradeChips
            value={draft.grade}
            onChange={(g) => setEditor((prev) => changeEditorGrade(prev, g))}
          />
        </div>

        <div className={s.group}>
          <span className={s.groupLabel}>结果与尝试次数</span>
          <div className={s.sectionCard}>
            <SegmentedResult value={draft.result} onChange={(r) => setDraft((d) => chooseResult(d, r))} />
            <div className={s.divider} />
            <Stepper
              value={attempts}
              onChange={(next) => {
                haptic('light');
                setDraft((d) => ({ ...d, attempts: normalizeAttempts(d.result, next) }));
              }}
              min={bounds.min}
              max={bounds.max}
              label={locked ? 'FLASH 锁 1 次' : '尝试次数'}
              unit="次"
              disabled={locked}
              className={s.stepper}
            />
          </div>
        </div>

        <div className={s.group}>
          <span className={s.groupLabel}>体感（可选）</span>
          <div className={s.feelRow} role="group" aria-label="体感难度">
            {FEEL_OPTIONS.map((o) => {
              const on = feel === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  className={cx(s.feelOpt, on && s.feelOn)}
                  aria-pressed={on}
                  aria-label={on ? `${o.cn},再点一次取消` : `${o.cn},${o.hint}`}
                  onClick={() => {
                    haptic('light');
                    setEditor((prev) => toggleEditorFeel(prev, o.value));
                  }}
                >
                  <span className={s.feelCn}>{o.cn}</span>
                  <span className={s.feelHint}>{o.hint}</span>
                </button>
              );
            })}
          </div>
          {feelClearedByGrade && (
            <p className={s.feelClearedNote} role="status">
              难度改了，原有体感已清空，如需保留请重新选择。
            </p>
          )}
          <p className={s.feelNote}>
            体感不改难度：选「偏硬」，这条线还是 V{draft.grade}，评分也按 V{draft.grade} 算。
          </p>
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
        message={`V${climb.grade} · ${climb.attempts} 次尝试，删除后不能恢复。`}
        confirmText="删除"
        cancelText="留着"
        onConfirm={onDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </>
  );
}
