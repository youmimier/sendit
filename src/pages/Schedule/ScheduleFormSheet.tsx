import { useEffect, useState } from 'react';
import { LITE_SPORTS, type LiteSportId } from '@/sports/summaryLite';
import {
  WEEKDAY_SHORT_LABELS,
  type NewWorkoutPlanInput,
  type ReminderLeadMin,
  type WorkoutPlan,
} from '@/sports/schedule';
import { Button, Sheet, SportMascot, haptic } from '@/ui';
import s from './Schedule.module.css';

export interface ScheduleFormSheetProps {
  open: boolean;
  defaultDate: string;
  editing: WorkoutPlan | null;
  onClose: () => void;
  onSave: (input: NewWorkoutPlanInput, exportIcsNow: boolean) => void;
}

const TIME_PRESETS = [
  { label: '07:30 晨练', value: '07:30' },
  { label: '12:30 午间', value: '12:30' },
  { label: '18:30 傍晚', value: '18:30' },
  { label: '20:00 晚间', value: '20:00' },
] as const;

const DURATION_OPTIONS = [30, 45, 60, 90, 120] as const;

const LEAD_OPTIONS: { value: ReminderLeadMin; label: string }[] = [
  { value: 0, label: '准点' },
  { value: 15, label: '提前 15 分' },
  { value: 30, label: '提前 30 分' },
  { value: 60, label: '提前 1 小时' },
];

// 周一到周日排列更符合中文习惯（对应 JS getDay: 1,2,3,4,5,6,0）
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export function ScheduleFormSheet({
  open,
  defaultDate,
  editing,
  onClose,
  onSave,
}: ScheduleFormSheetProps) {
  const [sport, setSport] = useState<LiteSportId>('climbing');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('19:30');
  const [durationMin, setDurationMin] = useState(60);
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [watchReminder, setWatchReminder] = useState(true);
  const [remindLeadMin, setRemindLeadMin] = useState<ReminderLeadMin>(30);
  const [syncIcsOnSave, setSyncIcsOnSave] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setSport(editing.sport);
      setDate(editing.date);
      setTime(editing.time);
      setDurationMin(editing.durationMin);
      setRepeatDays(editing.repeatDays ?? []);
      setLocation(editing.location ?? '');
      setNote(editing.note ?? '');
      setWatchReminder(editing.watchReminder);
      setRemindLeadMin(editing.remindLeadMin);
      setSyncIcsOnSave(false);
    } else {
      setSport('climbing');
      setDate(defaultDate);
      setTime('19:30');
      setDurationMin(60);
      setRepeatDays([]);
      setLocation('');
      setNote('');
      setWatchReminder(true);
      setRemindLeadMin(30);
      setSyncIcsOnSave(false);
    }
  }, [open, editing, defaultDate]);

  const toggleDay = (dow: number) => {
    haptic('light');
    setRepeatDays((prev) => (prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow]));
  };

  const handleSubmit = () => {
    haptic('success');
    onSave(
      {
        sport,
        date: date || defaultDate,
        time: time || '19:30',
        durationMin,
        repeatDays,
        location: location.trim() || undefined,
        note: note.trim() || undefined,
        watchReminder,
        remindLeadMin,
      },
      syncIcsOnSave,
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title={editing ? '编辑运动日程' : '新建运动日程'}
      subtitle="设定运动时间与手表提醒，准点出发不拖延"
      footer={
        <Button variant="primary" full onClick={handleSubmit}>
          {editing ? '保存日程修改' : syncIcsOnSave ? '保存并同步到手表 (.ics)' : '保存日程'}
        </Button>
      }
    >
      <div className={s.sheetForm}>
        {/* 1. 选择运动类型 */}
        <div className={s.field}>
          <span className={s.fieldLbl}>选择运动项目</span>
          <div className={s.sportPickGrid}>
            {LITE_SPORTS.map((sp) => {
              const active = sport === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  aria-pressed={active}
                  className={`${s.sportPickBtn} ${active ? s.sportPickBtnOn : ''}`}
                  style={active ? { background: sp.softBg, borderColor: sp.accent } : undefined}
                  onClick={() => {
                    haptic('light');
                    setSport(sp.id);
                  }}
                >
                  <SportMascot sport={sp.id} size={28} />
                  <span>{sp.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. 日期与开始时间 */}
        <div className={s.twoCol}>
          <label className={s.field}>
            <span className={s.fieldLbl}>开始日期</span>
            <input
              type="date"
              className={s.input}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className={s.field}>
            <span className={s.fieldLbl}>开始时间</span>
            <input
              type="time"
              className={s.input}
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>

        <div className={s.chipWrap}>
          {TIME_PRESETS.map((tp) => (
            <button
              key={tp.value}
              type="button"
              className={`${s.chip} ${time === tp.value ? s.chipOn : ''}`}
              onClick={() => {
                haptic('light');
                setTime(tp.value);
              }}
            >
              {tp.label}
            </button>
          ))}
        </div>

        {/* 3. 预计时长 */}
        <div className={s.field}>
          <span className={s.fieldLbl}>预计时长</span>
          <div className={s.chipWrap}>
            {DURATION_OPTIONS.map((m) => (
              <button
                key={m}
                type="button"
                className={`${s.chip} ${durationMin === m ? s.chipOn : ''}`}
                onClick={() => {
                  haptic('light');
                  setDurationMin(m);
                }}
              >
                {m} 分钟
              </button>
            ))}
          </div>
        </div>

        {/* 4. 重复周期 */}
        <div className={s.field}>
          <div className={s.fieldRow}>
            <span className={s.fieldLbl}>每周重复（可选）</span>
            {repeatDays.length > 0 && (
              <button
                type="button"
                className={s.clearLink}
                onClick={() => {
                  haptic('light');
                  setRepeatDays([]);
                }}
              >
                改为仅当天
              </button>
            )}
          </div>
          <div className={s.weekRow}>
            {WEEK_ORDER.map((dow) => {
              const on = repeatDays.includes(dow);
              return (
                <button
                  key={dow}
                  type="button"
                  aria-pressed={on}
                  className={`${s.weekDayBtn} ${on ? s.weekDayBtnOn : ''}`}
                  onClick={() => toggleDay(dow)}
                >
                  {WEEKDAY_SHORT_LABELS[dow]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. 手表提醒配置 */}
        <div className={s.reminderBox}>
          <div className={s.reminderRow}>
            <div>
              <strong className={s.reminderTitle}>手表震动提醒</strong>
              <p className={s.reminderSub}>支持 Apple Watch / 佳明 / 华为 / 高驰到点提醒</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={watchReminder}
              className={`${s.switchBtn} ${watchReminder ? s.switchBtnOn : ''}`}
              onClick={() => {
                haptic('light');
                setWatchReminder((v) => !v);
              }}
            >
              <span className={s.switchThumb} />
            </button>
          </div>

          {watchReminder && (
            <>
              <div className={s.chipWrap}>
                {LEAD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`${s.chip} ${remindLeadMin === opt.value ? s.chipOn : ''}`}
                    onClick={() => {
                      haptic('light');
                      setRemindLeadMin(opt.value);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <label className={s.checkRow}>
                <input
                  type="checkbox"
                  checked={syncIcsOnSave}
                  onChange={(e) => setSyncIcsOnSave(e.target.checked)}
                />
                <span>保存后立即导出 .ics 文件添加到系统日历（手表息屏稳定提醒）</span>
              </label>
            </>
          )}
        </div>

        {/* 6. 地点与目标备注 */}
        <label className={s.field}>
          <span className={s.fieldLbl}>地点 / 场馆（选填）</span>
          <input
            type="text"
            className={s.input}
            placeholder="例如：香蕉攀岩馆 / 滨江跑道 / 25m 泳池"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={36}
          />
        </label>

        <label className={s.field}>
          <span className={s.fieldLbl}>训练目标（选填）</span>
          <input
            type="text"
            className={s.input}
            placeholder="例如：有氧 5km / 冲 2 条 V4 项目线"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={60}
          />
        </label>
      </div>
    </Sheet>
  );
}
