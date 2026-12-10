import { useEffect, useMemo, useRef, useState } from 'react';
import type { Climb } from '@/types';
import type { NewClimb } from '@/store';
import { activeProjectsForGym, deriveProjects, type ProjectLine } from '@/lib/projects';
import { gradeLabel } from '@/lib/grades';
import Button from '@/ui/Button';
import Sheet from '@/ui/Sheet';
import SegmentedResult from '@/ui/SegmentedResult';
import Stepper from '@/ui/Stepper';
import { haptic } from '@/ui/haptic';
import {
  attemptsBounds,
  chooseGrade,
  chooseResult,
  createDraft,
  createSyncLock,
  normalizeAttempts,
  toNewClimb,
  type ClimbDraft,
} from './logic';
import { RoutePicker } from '@/features/routes';
import { useStore } from '@/store';
import { APPLE_SHEET_CLASS, DotsIcon, GradeChips, HoldColorPicker } from './ui';
import s from './ClimbComposer.module.css';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export interface ClimbComposerProps {
  /** 成功写入返回新线路;返回 null 表示失败(面板不重置) */
  onSubmit: (payload: NewClimb) => Climb | null;
  initialGrade: number;
  /** 当前岩馆,用来只列这家馆墙上的线路 */
  gym?: string;
}

/**
 * 底部毛玻璃录入面板（Apple iOS 18 紧凑三行）：
 * 行 1 难度药丸横滑 → 行 2 结果三选一 → 行 3 次数步进器 + 记上去 + 更多。
 * 主路径最多 3 击；不变量由 logic.ts 保证：FLASH 恒 1 次，完攀恒 ≥2 次。
 */
export default function ClimbComposer({ onSubmit, initialGrade, gym }: ClimbComposerProps) {
  const routes = useStore((st) => st.routes);
  const sessions = useStore((st) => st.sessions);
  const routeSets = useStore((st) => st.routeSets);
  const [draft, setDraft] = useState<ClimbDraft>(() => createDraft(initialGrade));
  const [moreOpen, setMoreOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitLock] = useState(() => createSyncLock());
  const noticeTimer = useRef<number | null>(null);
  const submitPulse = useRef<number | null>(null);

  const gymProjects = useMemo(() => {
    const { active } = deriveProjects(sessions, routeSets);
    return activeProjectsForGym(active, gym);
  }, [sessions, routeSets, gym]);

  const pickProject = (project: ProjectLine) => {
    haptic('light');
    setDraft((d) => {
      if (d.projectKey === project.key) {
        return { ...d, projectKey: undefined, starred: undefined };
      }
      return {
        ...d,
        grade: project.grade,
        holdColor: project.holdColor ?? d.holdColor,
        name: project.title,
        routeId: project.routeId ?? d.routeId,
        projectKey: project.key,
        starred: true,
      };
    });
  };

  useEffect(() => {
    return () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      if (submitPulse.current) window.clearTimeout(submitPulse.current);
    };
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2200);
  };

  const submit = () => {
    if (!submitLock.enter()) return;
    const payload = toNewClimb(draft);
    if (!payload) {
      submitLock.release();
      flashNotice('先选个结果：完攀 / FLASH / 未完成');
      return;
    }
    let created: Climb | null = null;
    try {
      created = onSubmit(payload);
    } finally {
      if (!created) submitLock.release();
      else submitLock.releaseAfterTask();
    }
    if (!created) return;
    setDraft(createDraft(payload.grade));
    setMoreOpen(false);
    setProjectsOpen(false);
    setNotice(null);
    setSubmitted(true);
    if (submitPulse.current) window.clearTimeout(submitPulse.current);
    submitPulse.current = window.setTimeout(() => setSubmitted(false), 320);
  };

  /** 选线路：顺手带上难度 / 颜色 / 名字；再点一次取消挂载 */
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

  const attempts = normalizeAttempts(draft.result, draft.attempts);
  const bounds = attemptsBounds(draft.result);
  const locked = draft.result === 'flash';
  const ready = draft.result !== null;
  const hint = notice ?? (locked ? 'FLASH 锁 1 次' : '难度 → 结果 → 记上去');

  return (
    <section className={s.panel} aria-label="记录一条线路">
      <div className={s.topRow}>
        <span className={s.panelLabel}>
          <span className={s.panelDot} aria-hidden="true" />
          记一条
        </span>
        <span className={cx(s.panelHint, notice && s.notice)} aria-live="polite">
          {draft.projectKey ? `关联项目：${draft.name || gradeLabel(draft.grade)}` : hint}
        </span>
      </div>

      {/* 可选在磨项目线入口：默认收起，不占常规记录流点击数 */}
      {gymProjects.length > 0 && (
        <div className={s.projectWrap}>
          <button
            type="button"
            className={cx(s.projectToggle, (projectsOpen || draft.projectKey) && s.projectToggleOn)}
            aria-expanded={projectsOpen}
            onClick={() => {
              haptic('light');
              setProjectsOpen((v) => !v);
            }}
          >
            <span>★ 在磨的线（{gymProjects.length}）</span>
            <span>{projectsOpen ? '收起' : '点此关联'}</span>
          </button>
          {projectsOpen && (
            <div className={s.projectChips} role="group" aria-label="选择正在磨的项目线">
              {gymProjects.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={cx(s.projectChip, draft.projectKey === p.key && s.projectChipOn)}
                  aria-pressed={draft.projectKey === p.key}
                  onClick={() => pickProject(p)}
                >
                  <span>{gradeLabel(p.grade)}</span>
                  <span>{p.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 行 1：难度药丸横滑 */}
      <GradeChips value={draft.grade} onChange={(g) => setDraft((d) => chooseGrade(d, g))} />

      {/* 行 2：结果三选一（保留 [role=group][aria-label="结果"]） */}
      <SegmentedResult
        value={draft.result}
        onChange={(r) => setDraft((d) => chooseResult(d, r))}
        className={s.resultRow}
      />

      {moreOpen ? (
        <div className={s.moreFields}>
          <label className={s.field}>
            <span className={s.fieldLabel}>线路名 / 编号（可选）</span>
            <input
              className={s.input}
              value={draft.name}
              maxLength={24}
              placeholder="比如 黄色 12 号"
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            />
          </label>
          <div className={s.field}>
            <span className={s.fieldLabel}>挂到哪条线（可选，来自「换线日历」）</span>
            <button
              type="button"
              className={s.routeBtn}
              onClick={() => {
                haptic('light');
                setRouteOpen(true);
              }}
            >
              <span className={s.routeBtnText}>
                {draft.routeId ? `已挂：${routes.find((x) => x.id === draft.routeId)?.label ?? '这条线'}` : '选一条线路 ›'}
              </span>
              {draft.routeId ? (
                <span
                  role="button"
                  tabIndex={0}
                  className={s.routeClear}
                  aria-label="取消挂线路"
                  onClick={(e) => {
                    e.stopPropagation();
                    haptic('light');
                    pickRoute(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      pickRoute(null);
                    }
                  }}
                >
                  ×
                </span>
              ) : null}
            </button>
          </div>
          <HoldColorPicker value={draft.holdColor} onChange={(c) => setDraft((d) => ({ ...d, holdColor: c }))} />
          <label className={s.field}>
            <span className={s.fieldLabel}>备注（可选）</span>
            <input
              className={s.input}
              value={draft.note}
              maxLength={80}
              placeholder="一句话，比如 起步那步卡了半小时"
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            />
          </label>
        </div>
      ) : null}

      {/* 行 3：紧凑步进器 + 大香蕉金「记上去」+ 圆润「更多」 */}
      <div className={s.actionRow}>
        <Stepper
          value={attempts}
          onChange={(next) => {
            haptic('light');
            setDraft((d) => ({ ...d, attempts: normalizeAttempts(d.result, next) }));
          }}
          min={bounds.min}
          max={bounds.max}
          label=""
          unit="次"
          disabled={locked}
          className={s.stepper}
        />
        <Button
          variant={ready ? 'primary' : 'secondary'}
          size="lg"
          className={cx(s.submitBtn, ready && s.submitReady, submitted && s.submitPulse)}
          aria-disabled={!ready}
          aria-label="记上去"
          onClick={submit}
        >
          {submitted ? '记上了 ✓' : '记上去'}
        </Button>
        <button
          type="button"
          className={cx(s.moreBtn, moreOpen && s.moreBtnOn)}
          aria-expanded={moreOpen}
          aria-label={moreOpen ? '收起更多选项' : '更多选项:线路名、岩点颜色、备注'}
          onClick={() => {
            haptic('light');
            setMoreOpen((v) => !v);
          }}
        >
          <DotsIcon size={20} />
        </button>
      </div>

      <Sheet
        open={routeOpen}
        surface="paper"
        className={APPLE_SHEET_CLASS}
        title="挂到哪条线"
        subtitle={gym ? `${gym} · 墙上现有的线` : '墙上现有的线'}
        onClose={() => setRouteOpen(false)}
      >
        <RoutePicker gym={gym} value={draft.routeId ?? null} onPick={pickRoute} />
      </Sheet>
    </section>
  );
}
