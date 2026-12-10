import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { RouteSet } from '@/types';
import { useStore } from '@/store';
import { checkRouteSet, isValidDateStr, todayStr } from '@/features/routes/logic';
import Sheet from '@/ui/Sheet';
import { APPLE_SHEET_CLASS } from '@/features/log';
import Button from '@/ui/Button';
import Chip from '@/ui/Chip';
import { useToast } from '@/ui/Toast';
import s from './SetFormSheet.module.css';

const BananaStorePickerSheet = lazy(() => import('@/features/gym/BananaStorePickerSheet'));

const WALL_PRESETS = ['A 面', 'B 面', 'C 面', 'D 面', '主墙', '抱石区', '速度墙'];

export interface SetFormSheetProps {
  open: boolean;
  /** null = 新建 */
  editing: RouteSet | null;
  /** 打开时把光标放到出问题的日期上(「修正日期」入口) */
  focusField?: 'setDate' | 'teardownDate' | null;
  onClose: () => void;
  onSaved: (set: RouteSet) => void;
}

/** 新增 / 编辑换线批次。岩馆和墙都能从历史里点,不靠键盘也能填完。 */
export default function SetFormSheet({ open, editing, focusField, onClose, onSaved }: SetFormSheetProps) {
  const routeSets = useStore((st) => st.routeSets);
  const sessions = useStore((st) => st.sessions);
  const addRouteSet = useStore((st) => st.addRouteSet);
  const updateRouteSet = useStore((st) => st.updateRouteSet);
  const toast = useToast();
  const today = todayStr();

  const [gym, setGym] = useState('');
  const [storePickerOpen, setStorePickerOpen] = useState(false);
  const [wall, setWall] = useState('');
  const [setDate, setSetDate] = useState(today);
  const [teardownDate, setTeardownDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  /** 原数据里写坏的日期串:清空了才能填进原生 date 框(否则控制台报 warning) */
  const [dropped, setDropped] = useState<string | null>(null);
  const setDateRef = useRef<HTMLInputElement>(null);
  const teardownRef = useRef<HTMLInputElement>(null);

  const knownGyms = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) if (s.gym) set.add(s.gym);
    for (const r of routeSets) if (r.gym) set.add(r.gym);
    return [...set].slice(0, 8);
  }, [sessions, routeSets]);

  const knownWalls = useMemo(() => {
    const set = new Set<string>();
    for (const r of routeSets) {
      if (r.wall && (!gym.trim() || r.gym === gym.trim())) set.add(r.wall);
    }
    const extra = WALL_PRESETS.filter((w) => !set.has(w));
    return [...set, ...extra].slice(0, 8);
  }, [routeSets, gym]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDropped(null);
    if (editing) {
      const badSet = !isValidDateStr(editing.setDate);
      const badTear = !!editing.teardownDate && !isValidDateStr(editing.teardownDate);
      const nextSetDate = badSet ? today : editing.setDate;
      const nextTeardown = badTear ? '' : editing.teardownDate ?? '';
      setGym(editing.gym);
      setWall(editing.wall ?? '');
      setSetDate(nextSetDate);
      setTeardownDate(nextTeardown);
      setNote(editing.note ?? '');
      setDropped(
        badSet ? `上墙日期「${editing.setDate}」` : badTear ? `拆线日期「${editing.teardownDate}」` : null,
      );
      // 从「日期存疑」点进来时,一打开就把问题摆出来,别等用户点了保存才说
      const pre = checkRouteSet({ gym: editing.gym, setDate: nextSetDate, teardownDate: nextTeardown || undefined });
      setError(pre.ok ? null : pre.error ?? null);
    } else {
      setGym('');
      setWall('');
      setSetDate(today);
      setTeardownDate('');
      setNote('');
    }
  }, [open, editing, today]);

  // 「修正日期」:打开就把光标放到出问题的那个日期框上
  useEffect(() => {
    if (!open || !focusField) return;
    const t = window.setTimeout(() => {
      const el = focusField === 'setDate' ? setDateRef.current : teardownRef.current;
      el?.focus();
      el?.select();
    }, 80);
    return () => window.clearTimeout(t);
  }, [open, focusField]);

  const save = () => {
    const check = checkRouteSet({ gym, setDate, teardownDate: teardownDate || undefined });
    if (!check.ok) {
      setError(check.error ?? '填得不太对');
      return;
    }
    const payload = {
      gym: gym.trim(),
      wall: wall.trim() || undefined,
      setDate,
      teardownDate: teardownDate || undefined,
      note: note.trim() || undefined,
    };
    if (editing) {
      updateRouteSet(editing.id, payload);
      toast('改好了', { tone: 'neon' });
      onSaved({ ...editing, ...payload });
    } else {
      const created = addRouteSet(payload);
      toast('新的一批上墙了 · 顺手加点线路?', { tone: 'neon' });
      onSaved(created);
    }
  };

  return (
    <Sheet
      open={open}
      surface="paper"
      className={APPLE_SHEET_CLASS}
      onClose={onClose}
      title={editing ? '改这批' : '换线了?'}
      subtitle={editing ? `${editing.gym} · ${editing.setDate}` : '记一批:哪面墙、哪天上的'}
      footer={
        <div className={s.footer}>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button variant="primary" onClick={save}>{editing ? '保存' : '登记上墙'}</Button>
        </div>
      }
    >
      <div className={s.form}>
        <label className={s.field}>
          <span className={s.label}>岩馆</span>
          <input
            className={s.input}
            value={gym}
            maxLength={32}
            placeholder="打名字,或从下面点"
            onChange={(e) => { setGym(e.target.value); setError(null); }}
          />
        </label>
        <div className={s.chips} role="group" aria-label="常去的岩馆">
          <Chip
            surface="paper"
            size="sm"
            selected={false}
            onClick={() => setStorePickerOpen(true)}
          >
            🍌 香蕉 36 店目录 ›
          </Chip>
          {knownGyms.map((g) => (
            <Chip key={g} surface="paper" size="sm" selected={gym === g} onClick={() => { setGym(g); setError(null); }}>
              {g}
            </Chip>
          ))}
        </div>

        <label className={s.field}>
          <span className={s.label}>哪面墙</span>
          <input
            className={s.input}
            value={wall}
            maxLength={16}
            placeholder="A 面 / 主墙 / 抱石区"
            onChange={(e) => setWall(e.target.value)}
          />
        </label>
        <div className={s.chips} role="group" aria-label="墙面">
          {knownWalls.map((w) => (
            <Chip key={w} surface="paper" size="sm" selected={wall === w} onClick={() => setWall(wall === w ? '' : w)}>
              {w}
            </Chip>
          ))}
        </div>

        <div className={s.dateRow}>
          <label className={s.field}>
            <span className={s.label}>上墙日期</span>
            <input
              ref={setDateRef}
              className={s.input}
              type="date"
              value={isValidDateStr(setDate) ? setDate : ''}
              onChange={(e) => { setSetDate(e.target.value); setError(null); }}
            />
          </label>
          <label className={s.field}>
            <span className={s.label}>预计拆线(可选)</span>
            <input
              ref={teardownRef}
              className={s.input}
              type="date"
              value={isValidDateStr(teardownDate) ? teardownDate : ''}
              min={setDate}
              onChange={(e) => { setTeardownDate(e.target.value); setError(null); }}
            />
          </label>
        </div>
        {teardownDate && (
          <button type="button" className={s.clearDate} onClick={() => setTeardownDate('')}>
            清掉拆线日期 · 表示还在墙上
          </button>
        )}

        <label className={s.field}>
          <span className={s.label}>备注(可选)</span>
          <input
            className={s.input}
            value={note}
            maxLength={40}
            placeholder="这一批的主题、颜色、谁定的线"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {dropped && (
          <p className={s.notice}>
            原数据里 {dropped} 写坏了,已经清空 —— 重填一个,或者留空(表示还在墙上)。
          </p>
        )}

        {error && (
          <p className={s.error} role="alert">
            <span aria-hidden="true">⚠</span> {error}
          </p>
        )}
      </div>
      {storePickerOpen && (
        <Suspense fallback={null}>
          <BananaStorePickerSheet
            open={storePickerOpen}
            selected={gym}
            onClose={() => setStorePickerOpen(false)}
            onSelect={(store) => {
              setGym(store.name);
              setError(null);
            }}
          />
        </Suspense>
      )}
    </Sheet>
  );
}
