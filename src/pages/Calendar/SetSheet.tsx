import { useEffect, useMemo, useRef, useState } from 'react';
import type { Grade, HoldColor, Route, RouteSet } from '@/types';
import { useStore } from '@/store';
import { GRADES, gradeColor, gradeLabel, gradeTextColor } from '@/lib/grades';
import { RESULT_LABEL, daysBetween, effectiveTeardown, routeProgress, setProgress } from '@/features/routes/logic';
import { issueWhere, leftoverText, parseRouteText } from '@/features/routes/parse';
import { HOLD_COLORS, holdColorClass, holdColorStyle } from '@/features/routes/colors';
import Sheet from '@/ui/Sheet';
import { APPLE_SHEET_CLASS } from '@/features/log';
import Button from '@/ui/Button';
import ConfirmDialog from '@/ui/ConfirmDialog';
import GradeBadge from '@/ui/GradeBadge';

import { useToast } from '@/ui/Toast';
import { cx } from '@/ui/cx';
import s from './SetSheet.module.css';

export interface SetSheetProps {
  setId: string | null;
  today: string;
  onClose: () => void;
  onEdit: (set: RouteSet) => void;
  /** 日期存疑:打开表单修正 */
  onFixDate: (set: RouteSet) => void;
  onDeleted: () => void;
}

/**
 * 批次详情:线路清单 + 快速加线路 + 标记拆线 / 删除。
 * 数据直接读写 store(store 已处理级联),页面只负责开关。
 */
export default function SetSheet({ setId, today, onClose, onEdit, onFixDate, onDeleted }: SetSheetProps) {
  const routeSets = useStore((st) => st.routeSets);
  const allRoutes = useStore((st) => st.routes);
  const sessions = useStore((st) => st.sessions);
  const addRoute = useStore((st) => st.addRoute);
  const removeRoute = useStore((st) => st.removeRoute);
  const updateRouteSet = useStore((st) => st.updateRouteSet);
  const removeRouteSet = useStore((st) => st.removeRouteSet);
  const toast = useToast();

  const set = routeSets.find((x) => x.id === setId) ?? null;

  const [grade, setGrade] = useState<Grade>(3);
  const [color, setColor] = useState<HoldColor | null>(null);
  const [label, setLabel] = useState('');
  const [mode, setMode] = useState<'one' | 'paste'>('one');
  const [text, setText] = useState('');
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [askDeleteSet, setAskDeleteSet] = useState(false);
  const [askDeleteRoute, setAskDeleteRoute] = useState<Route | null>(null);

  const routes = useMemo(
    () => allRoutes.filter((r) => r.routeSetId === setId),
    [allRoutes, setId],
  );

  // 换批次时把表单重置成「沿用难度、清空颜色」
  useEffect(() => {
    if (!set) return;
    setLabel('');
    setColor(null);
    const mine = allRoutes.filter((r) => r.routeSetId === set.id);
    setGrade(mine.length > 0 ? mine[mine.length - 1].grade : 3);
    // 只跟 setId 走:每加一条都把难度/颜色重置的话,就没法连着加了
  }, [setId]);

  const parsed = useMemo(() => parseRouteText(text), [text]);
  const hardErrors = parsed.issues.filter((i) => i.kind === 'error');
  const softIssues = parsed.issues.filter((i) => i.kind === 'warning');

  const progress = useMemo(() => routeProgress(sessions, routes), [sessions, routes]);
  const stat = set ? setProgress(set, allRoutes, sessions) : { total: 0, sent: 0, flashed: 0, touched: 0, attempts: 0 };
  const byGrade = useMemo(() => [...progress].sort((a, b) => b.grade - a.grade || a.label.localeCompare(b.label)), [progress]);
  const eff = set ? effectiveTeardown(set) : { date: undefined, suspect: false };
  const live = eff.date === undefined;

  if (!set) return null;

  const nextLabel = label.trim() || `#${routes.length + 1}`;

  const doAdd = () => {
    const r = addRoute({ routeSetId: set.id, label: nextLabel, grade, holdColor: color ?? undefined });
    setLabel('');
    toast(`加了 ${gradeLabel(grade)} · ${nextLabel}`, { tone: 'neon' });
    return r;
  };

  /** 批量写入:只写解析成功的那些,坏行留在文本框里让用户改 */
  const writeParsed = () => {
    const start = routes.length;
    parsed.routes.forEach((p, i) => {
      addRoute({
        routeSetId: set.id,
        label: p.label || `#${start + i + 1}`,
        grade: p.grade,
        holdColor: p.holdColor,
      });
    });
    const skipped = hardErrors.length;
    toast(
      skipped > 0
        ? `写入 ${parsed.routes.length} 条 · ${skipped} 段没写,改完再粘一次`
        : `写入 ${parsed.routes.length} 条线路`,
      { tone: skipped > 0 ? 'orange' : 'neon' },
    );
    // 好的已经写入;坏的留在文本框里,不然提示说「改完再粘」,用户却没东西可改
    setText(leftoverText(parsed));
  };

  /** 点了错误行:把光标送回文本框,让用户直接改 */
  const backToText = () => {
    taRef.current?.focus();
    taRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  return (
    <>
      <Sheet
        open={setId !== null}
        surface="paper"
        className={APPLE_SHEET_CLASS}
        onClose={onClose}
        title={
          <span className={s.title}>
            {set.wall ?? '没写哪面墙'}
            <span className={s.titleGym}>{set.gym}</span>
          </span>
        }
        subtitle={
          <span className={s.sub}>
            {set.setDate} 上墙 · {live ? `已经 ${Math.max(0, daysBetween(set.setDate, today))} 天` : `${eff.date} 拆线`}
            {eff.suspect ? ' · 日期存疑' : ''}
          </span>
        }
        footer={
          <div className={s.footer}>
            <Button variant="ghost" onClick={() => onEdit(set)}>编辑这批</Button>
            <Button variant="ghost" onClick={() => setAskDeleteSet(true)}>删掉</Button>
          </div>
        }
      >
        <div className={s.summary}>
          <span className={s.sumItem}><b>{stat.total}</b>条</span>
          <span className={s.sumItem}><b>{stat.sent}</b>完攀</span>
          <span className={s.sumItem}><b>{stat.flashed}</b>FLASH</span>
          <span className={s.sumItem}><b>{stat.touched}</b>爬过</span>
          {!live && <span className={s.tornTag}>已拆线</span>}
        </div>

        {set.note && <p className={s.note}>「{set.note}」</p>}

        {eff.suspect && (
          <div className={s.suspect}>
            <p className={s.suspectText}>
              <span aria-hidden="true">⚠</span> {eff.note ?? '这批的日期对不上,先按最保守的方式显示。'}
            </p>
            <button type="button" className={s.suspectBtn} onClick={() => onFixDate(set)}>
              修正日期
            </button>
          </div>
        )}

        <Button
          variant={live ? 'danger' : 'secondary'}
          full
          onClick={() => {
            updateRouteSet(set.id, { teardownDate: live ? today : undefined });
            toast(live ? '标记为已拆线 · 线路和攀爬记录都保留' : '又把这条线挂回去了', { tone: live ? 'orange' : 'neon' });
          }}
        >
          {live ? '这面墙拆了,标记拆线' : '标错了,这条线还挂着'}
        </Button>

        {/* 快速加线路:难度沿用上一条,连着加 */}
        <section className={s.adder} aria-label="加线路">
          <div className={s.adderHead}>
            <span className={s.adderTitle}>加线路</span>
            <div className={s.modes} role="group" aria-label="录入方式">
              <button
                type="button"
                className={cx(s.mode, mode === 'one' && s.modeOn)}
                aria-pressed={mode === 'one'}
                onClick={() => setMode('one')}
              >
                一条一条
              </button>
              <button
                type="button"
                className={cx(s.mode, mode === 'paste' && s.modeOn)}
                aria-pressed={mode === 'paste'}
                onClick={() => setMode('paste')}
              >
                批量粘贴
              </button>
            </div>
          </div>

          {mode === 'paste' ? (
            <div className={s.paste}>
              <textarea
                ref={taRef}
                className={s.textarea}
                value={text}
                rows={5}
                spellCheck={false}
                aria-label="粘贴线路文本"
                placeholder={'一行一条,或用 / 分开:\nV4 红 12 号\nV5 蓝\n#07 V6 黑'}
                onChange={(e) => setText(e.target.value)}
              />

              {text.trim() === '' ? (
                <p className={s.pasteHint}>
                  难度写 V0–V12,颜色写 红橙黄绿蓝紫粉黑白。粘进来先看预览,确认了再写。
                </p>
              ) : (
                <div className={s.preview} aria-live="polite">
                  <p className={s.previewHead}>
                    <b>{parsed.routes.length}</b> 条可以写入
                    {hardErrors.length > 0 && <> · <em className={s.bad}>{hardErrors.length}</em> 段没认出来</>}
                    {softIssues.length > 0 && <> · {softIssues.length} 处提醒</>}
                  </p>

                  {hardErrors.length > 0 && (
                    <ul className={s.issues}>
                      {hardErrors.map((i, k) => (
                        <li key={`e${k}`}>
                          <button type="button" className={s.issueBad} onClick={backToText}>
                            <span className={s.issueWhere}>{issueWhere(i)}</span>
                            <span className={s.issueRaw}>「{i.raw}」</span>
                            <span className={s.issueReason}>{i.reason}</span>
                            <span className={s.issueGo}>去改 →</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {softIssues.length > 0 && (
                    <ul className={s.issues}>
                      {softIssues.map((i, k) => (
                        <li key={`w${k}`} className={s.issueWarn}>
                          <span className={s.issueWhere}>{issueWhere(i)}</span>
                          <span className={s.issueRaw}>「{i.raw}」</span>
                          <span className={s.issueReason}>{i.reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {parsed.routes.length > 0 && (
                    <div className={s.chips}>
                      {parsed.routes.slice(0, 24).map((p, k) => (
                        <span key={k} className={s.pchip}>
                          <b>{gradeLabel(p.grade)}</b>
                          {p.holdColor && <i className={cx(s.chipDot, holdColorClass(p.holdColor))} style={holdColorStyle(p.holdColor)} />}
                          {p.label || `#${routes.length + k + 1}`}
                        </span>
                      ))}
                      {parsed.routes.length > 24 && (
                        <span className={s.pchip}>还有 {parsed.routes.length - 24} 条…</span>
                      )}
                    </div>
                  )}

                  {parsed.truncated > 0 && (
                    <p className={s.pasteHint}>还有 {parsed.truncated} 段没处理:一次最多 200 条,分两次粘。</p>
                  )}
                </div>
              )}

              <Button variant="primary" full disabled={parsed.routes.length === 0} onClick={writeParsed}>
                写入 {parsed.routes.length} 条
              </Button>
            </div>
          ) : (
            <>
          <div className={s.grades} role="group" aria-label="难度">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                className={cx(s.grade, grade === g && s.gradeOn)}
                style={grade === g ? { background: gradeColor(g), color: gradeTextColor(g) } : undefined}
                aria-pressed={grade === g}
                onClick={() => setGrade(g)}
              >
                {gradeLabel(g)}
              </button>
            ))}
          </div>
          <div className={s.colors} role="group" aria-label="岩点颜色">
            {HOLD_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                className={cx(s.color, color === c.key && s.colorOn)}
                aria-pressed={color === c.key}
                aria-label={c.label}
                onClick={() => setColor(color === c.key ? null : c.key)}
              >
                <span className={cx(s.colorDot, holdColorClass(c.key))} style={holdColorStyle(c.key)} />
              </button>
            ))}
          </div>
          <div className={s.addRow}>
            <input
              className={s.labelInput}
              value={label}
              maxLength={16}
              placeholder={nextLabel}
              aria-label="线路编号"
              onChange={(e) => setLabel(e.target.value)}
            />
            <Button variant="primary" onClick={doAdd}>加一条</Button>
          </div>
            </>
          )}
        </section>

        <ul className={s.list}>
          {byGrade.length === 0 && (
            <li className={s.empty}>
              这批一条线都没登记。上面点个难度,「加一条」,连着点就是连着加。
            </li>
          )}
          {byGrade.map((p) => (
            <li key={p.routeId} className={s.row}>
              <GradeBadge grade={p.grade} size="sm" flat />
              <span className={s.rowLabel}>{p.label}</span>
              {p.holdColor && <span className={cx(s.dot, holdColorClass(p.holdColor))} style={holdColorStyle(p.holdColor)} aria-hidden="true" />}
              <span className={cx(s.best, p.best === 'flash' && s.bestFlash, p.best === null && s.bestNone)}>
                {p.best === null ? '没爬过' : RESULT_LABEL[p.best]}
              </span>
              <span className={s.times}>{p.times > 0 ? `${p.times} 次` : '—'}</span>
              <button
                type="button"
                className={s.del}
                aria-label={`删掉 ${p.label}`}
                onClick={() => setAskDeleteRoute(routes.find((r) => r.id === p.routeId) ?? null)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <ConfirmDialog
        open={askDeleteSet}
        danger
        title={`删掉「${set.wall ?? set.gym} ${set.setDate}」这一批?`}
        message={`${stat.total} 条线路会一起删掉,爬过的记录保留(只是不再挂线路)。删了就找不回来。`}
        confirmText="连线路一起删"
        onCancel={() => setAskDeleteSet(false)}
        onConfirm={() => {
          removeRouteSet(set.id);
          setAskDeleteSet(false);
          toast('批次已删 · 攀爬记录还在', { tone: 'orange' });
          onDeleted();
        }}
      />

      <ConfirmDialog
        open={askDeleteRoute !== null}
        danger
        title={`删掉线路「${askDeleteRoute?.label ?? ''}」?`}
        message="爬过的记录会保留,只是不再挂在这条线路上。"
        confirmText="删掉这条线"
        onCancel={() => setAskDeleteRoute(null)}
        onConfirm={() => {
          if (askDeleteRoute) removeRoute(askDeleteRoute.id);
          setAskDeleteRoute(null);
        }}
      />
    </>
  );
}
