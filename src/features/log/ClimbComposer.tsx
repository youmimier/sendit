import { useEffect, useRef, useState } from 'react';
import type { Climb } from '@/types';
import type { NewClimb } from '@/store';
import Button from '@/ui/Button';
import Sheet from '@/ui/Sheet';
import SegmentedResult from '@/ui/SegmentedResult';
import Stepper from '@/ui/Stepper';
import {
  attemptsBounds,
  chooseGrade,
  chooseResult,
  createDraft,
  normalizeAttempts,
  toNewClimb,
  type ClimbDraft,
} from './logic';
import { RoutePicker } from '@/features/routes';
import { useStore } from '@/store';
import { DotsIcon, GradeChips, HoldColorPicker } from './ui';
import s from './ClimbComposer.module.css';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export interface ClimbComposerProps {
  /** 上一条线路,供长按复制 */
  lastClimb?: Climb;
  /** 成功写入返回新线路;返回 null 表示失败(面板不重置) */
  onSubmit: (payload: NewClimb) => Climb | null;
  /** 长按「记上去」= 复制上一条 */
  onCopyLast: (climb: Climb) => void;
  initialGrade: number;
  /** 当前岩馆,用来只列这家馆墙上的线路 */
  gym?: string;
}

/**
 * 底部固定录入面板。主路径:难度(默认 lastGrade)→ 结果 → 记上去,最多 3 击。
 * 不变量由 logic.ts 保证:FLASH 恒 1 次,完攀恒 ≥2 次。
 */
export default function ClimbComposer({ lastClimb, onSubmit, onCopyLast, initialGrade, gym }: ClimbComposerProps) {
  const routes = useStore((st) => st.routes);
  const [draft, setDraft] = useState<ClimbDraft>(() => createDraft(initialGrade));
  const [moreOpen, setMoreOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<number | null>(null);
  const pressTimer = useRef<number | null>(null);
  const longFired = useRef(false);

  useEffect(() => () => {
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2200);
  };

  const submit = () => {
    const payload = toNewClimb(draft);
    if (!payload) {
      flashNotice('先选个结果:完攀 / FLASH / 未完成');
      return;
    }
    const created = onSubmit(payload);
    if (!created) return;
    // 清空为默认值,难度沿用刚记录的(lastGrade)
    setDraft(createDraft(payload.grade));
    setMoreOpen(false);
    setNotice(null);
  };

  /** 选线路:顺手带上难度 / 颜色 / 名字,少点几下;再点一次取消挂载 */
  const pickRoute = (routeId: string | null) => {
    if (!routeId) {
      setDraft((d) => ({ ...d, routeId: undefined }));
      return;
    }
    const r = routes.find((x) => x.id === routeId);
    if (!r) return;
    setRouteOpen(false);
    setDraft((d) => ({
      ...d,
      routeId,
      grade: r.grade,
      holdColor: r.holdColor ?? d.holdColor,
      name: r.label,
    }));
  };

  const clearPress = () => {
    if (pressTimer.current) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  const onPressStart = () => {
    longFired.current = false;
    clearPress();
    pressTimer.current = window.setTimeout(() => {
      longFired.current = true;
      if (lastClimb) onCopyLast(lastClimb);
      else flashNotice('还没有可复制的线路');
    }, 500);
  };

  const onClickSubmit = () => {
    if (longFired.current) {
      longFired.current = false;
      return;
    }
    submit();
  };

  const attempts = normalizeAttempts(draft.result, draft.attempts);
  const bounds = attemptsBounds(draft.result);
  const locked = draft.result === 'flash';
  const ready = draft.result !== null;
  const hint = notice ?? (locked ? 'FLASH 锁 1 次' : '长按记上去 = 复制上一条');

  return (
    <section className={s.panel} aria-label="记录一条线路">
      <div className={s.topRow}>
        <span className={s.panelLabel}>记一条</span>
        <span className={cx(s.panelHint, notice && s.notice)} aria-live="polite">
          {hint}
        </span>
      </div>

      <GradeChips value={draft.grade} onChange={(g) => setDraft((d) => chooseGrade(d, g))} />

      <SegmentedResult value={draft.result} onChange={(r) => setDraft((d) => chooseResult(d, r))} />

      <Stepper
        value={attempts}
        onChange={(next) => setDraft((d) => ({ ...d, attempts: normalizeAttempts(d.result, next) }))}
        min={bounds.min}
        max={bounds.max}
        label=""
        unit="次"
        disabled={locked}
        className={s.stepper}
      />

      {moreOpen ? (
        <div className={s.moreFields}>
          <label className={s.field}>
            <span className={s.fieldLabel}>线路名 / 编号(可选)</span>
            <input
              className={s.input}
              value={draft.name}
              maxLength={24}
              placeholder="比如 黄色 12 号"
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            />
          </label>
          <div className={s.field}>
            <span className={s.fieldLabel}>挂到哪条线(可选,来自「换线日历」)</span>
            <button type="button" className={s.routeBtn} onClick={() => setRouteOpen(true)}>
              <span className={s.routeBtnText}>
                {draft.routeId ? `已挂:${routes.find((x) => x.id === draft.routeId)?.label ?? '这条线'}` : '选一条线路 ›'}
              </span>
              {draft.routeId ? (
                <span
                  role="button"
                  tabIndex={0}
                  className={s.routeClear}
                  aria-label="取消挂线路"
                  onClick={(e) => { e.stopPropagation(); pickRoute(null); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pickRoute(null); } }}
                >
                  ×
                </span>
              ) : null}
            </button>
          </div>
          <HoldColorPicker value={draft.holdColor} onChange={(c) => setDraft((d) => ({ ...d, holdColor: c }))} />
          <label className={s.field}>
            <span className={s.fieldLabel}>备注(可选)</span>
            <input
              className={s.input}
              value={draft.note}
              maxLength={80}
              placeholder="一句话,比如 起步那步卡了半小时"
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            />
          </label>
        </div>
      ) : null}

      <div className={s.actionRow}>
        <Button
          variant={ready ? 'neon' : 'black'}
          size="lg"
          shadow={ready ? 'orange' : 'none'}
          className={s.submitBtn}
          aria-disabled={!ready}
          aria-label="记上去(长按复制上一条)"
          onPointerDown={onPressStart}
          onPointerUp={clearPress}
          onPointerLeave={clearPress}
          onPointerCancel={clearPress}
          onContextMenu={(e) => e.preventDefault()}
          onClick={onClickSubmit}
        >
          记上去
        </Button>
        <button
          type="button"
          className={cx(s.moreBtn, moreOpen && s.moreBtnOn)}
          aria-expanded={moreOpen}
          aria-label={moreOpen ? '收起更多选项' : '更多选项:线路名、岩点颜色、备注'}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <DotsIcon size={22} />
        </button>
      </div>
      <Sheet open={routeOpen} title="挂到哪条线" subtitle={gym ? `${gym} · 墙上现有的线` : '墙上现有的线'} onClose={() => setRouteOpen(false)}>
        <RoutePicker gym={gym} value={draft.routeId ?? null} onPick={pickRoute} />
      </Sheet>
    </section>
  );
}
