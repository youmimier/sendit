import { useEffect, useMemo, useState } from 'react';
import type { RouteSet } from '@/types';
import { useStore } from '@/store';
import { checkRouteSet, todayStr } from '@/features/routes/logic';
import Sheet from '@/ui/Sheet';
import Button from '@/ui/Button';
import Chip from '@/ui/Chip';
import { useToast } from '@/ui/Toast';
import s from './SetFormSheet.module.css';

const WALL_PRESETS = ['A 面', 'B 面', 'C 面', 'D 面', '主墙', '抱石区', '速度墙'];

export interface SetFormSheetProps {
  open: boolean;
  /** null = 新建 */
  editing: RouteSet | null;
  onClose: () => void;
  onSaved: (set: RouteSet) => void;
}

/** 新增 / 编辑换线批次。岩馆和墙都能从历史里点,不靠键盘也能填完。 */
export default function SetFormSheet({ open, editing, onClose, onSaved }: SetFormSheetProps) {
  const routeSets = useStore((st) => st.routeSets);
  const sessions = useStore((st) => st.sessions);
  const addRouteSet = useStore((st) => st.addRouteSet);
  const updateRouteSet = useStore((st) => st.updateRouteSet);
  const toast = useToast();
  const today = todayStr();

  const [gym, setGym] = useState('');
  const [wall, setWall] = useState('');
  const [setDate, setSetDate] = useState(today);
  const [teardownDate, setTeardownDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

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
    if (editing) {
      setGym(editing.gym);
      setWall(editing.wall ?? '');
      setSetDate(editing.setDate);
      setTeardownDate(editing.teardownDate ?? '');
      setNote(editing.note ?? '');
    } else {
      setGym('');
      setWall('');
      setSetDate(today);
      setTeardownDate('');
      setNote('');
    }
  }, [open, editing, today]);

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
      onClose={onClose}
      title={editing ? '改这批' : '换线了?'}
      subtitle={editing ? `${editing.gym} · ${editing.setDate}` : '记一批:哪面墙、哪天上的'}
      footer={
        <div className={s.footer}>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button variant="neon" onClick={save}>{editing ? '保存' : '登记上墙'}</Button>
        </div>
      }
    >
      <div className={s.form}>
        <label className={s.field}>
          <span className={s.label}>岩馆</span>
          <input
            className={s.input}
            value={gym}
            maxLength={24}
            placeholder="打名字,或从下面点"
            onChange={(e) => { setGym(e.target.value); setError(null); }}
          />
        </label>
        {knownGyms.length > 0 && (
          <div className={s.chips} role="group" aria-label="常去的岩馆">
            {knownGyms.map((g) => (
              <Chip key={g} size="sm" selected={gym === g} onClick={() => { setGym(g); setError(null); }}>
                {g}
              </Chip>
            ))}
          </div>
        )}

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
            <Chip key={w} size="sm" selected={wall === w} onClick={() => setWall(wall === w ? '' : w)}>
              {w}
            </Chip>
          ))}
        </div>

        <div className={s.dateRow}>
          <label className={s.field}>
            <span className={s.label}>上墙日期</span>
            <input
              className={s.input}
              type="date"
              value={setDate}
              onChange={(e) => { setSetDate(e.target.value); setError(null); }}
            />
          </label>
          <label className={s.field}>
            <span className={s.label}>预计拆线(可选)</span>
            <input
              className={s.input}
              type="date"
              value={teardownDate}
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

        {error && (
          <p className={s.error} role="alert">
            <span aria-hidden="true">⚠</span> {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
