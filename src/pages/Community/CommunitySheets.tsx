import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  FEED_STYLE_TAGS,
  MEETUP_GRADE_PRESETS,
  MEETUP_TIME_PRESETS,
  parseBuddyShareInput,
  summarizeSharedSession,
  type MeetupAccent,
  type UserFeedPost,
  type UserMeetup,
} from '@/lib/community';
import { weekdayCn } from '@/lib/date';
import type { GymDirectoryItem } from '@/lib/gymDirectory';
import type { Grade, Session } from '@/types';
import { Button, Sheet, haptic } from '@/ui';
import s from './Community.module.css';

const BananaStorePickerSheet = lazy(() => import('@/features/gym/BananaStorePickerSheet'));

function sessionStats(session: Session): {
  sends: number;
  flashes: number;
  bestGrade: Grade | null;
} {
  let sends = 0;
  let flashes = 0;
  let bestGrade: Grade | null = null;
  for (const c of session.climbs) {
    if (c.result !== 'project') {
      sends += 1;
      if (c.result === 'flash') flashes += 1;
      if (bestGrade === null || c.grade > bestGrade) bestGrade = c.grade;
    }
  }
  return { sends, flashes, bestGrade };
}

function shortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}/${d} ${weekdayCn(dateStr)}`;
}

/* ==================== 1. 发动态 / 晒战绩 Sheet ==================== */

export interface PublishPostSheetProps {
  open: boolean;
  sessions: Session[];
  defaultGym: string;
  onClose: () => void;
  onPublish: (post: Omit<UserFeedPost, 'id' | 'createdAt'>) => void;
}

export function PublishPostSheet({
  open,
  sessions,
  defaultGym,
  onClose,
  onPublish,
}: PublishPostSheetProps) {
  const recentSessions = useMemo(() => sessions.slice(0, 8), [sessions]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [gym, setGym] = useState(defaultGym);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [gymPickerOpen, setGymPickerOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const latest = recentSessions[0];
    setSelectedSessionId(latest?.id ?? '');
    setGym(latest?.gym?.trim() || defaultGym || '');
    setCaption(latest?.note?.trim() || '');
    setTags([]);
  }, [open, recentSessions, defaultGym]);

  const linkedSession = useMemo(
    () => recentSessions.find((sess) => sess.id === selectedSessionId) ?? null,
    [recentSessions, selectedSessionId],
  );

  const toggleTag = (tag: string) => {
    haptic('light');
    setTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= 3) return [...prev.slice(1), tag];
      return [...prev, tag];
    });
  };

  const handleSelectSession = (id: string) => {
    haptic('light');
    setSelectedSessionId(id);
    const hit = recentSessions.find((x) => x.id === id);
    if (hit?.gym?.trim()) setGym(hit.gym.trim());
    if (hit?.note?.trim() && !caption.trim()) setCaption(hit.note.trim());
  };

  const canSubmit = caption.trim().length > 0 || linkedSession !== null;

  const submit = () => {
    if (!canSubmit) return;
    const stats = linkedSession
      ? sessionStats(linkedSession)
      : { sends: 0, flashes: 0, bestGrade: null };
    const finalGym = (linkedSession?.gym?.trim() || gym.trim() || '抱石馆').slice(0, 32);
    const defaultCaption = linkedSession
      ? `刚在 ${finalGym} 爬了 ${linkedSession.climbs.length} 条线，拿下 ${stats.sends} 条完攀${
          stats.flashes > 0 ? `（含 ${stats.flashes} 条 FLASH）` : ''
        }！`
      : '';
    const finalCaption = (caption.trim() || defaultCaption).slice(0, 140);
    const fallbackTags =
      tags.length > 0
        ? tags
        : [
            stats.bestGrade !== null ? `最高 V${stats.bestGrade}` : '岩壁打卡',
            ...(stats.flashes > 0 ? [`${stats.flashes} FLASH`] : []),
          ];

    haptic('success');
    onPublish({
      sessionId: linkedSession?.id,
      gym: finalGym,
      caption: finalCaption,
      tags: fallbackTags.slice(0, 3),
      bestGrade: stats.bestGrade,
      sends: stats.sends,
      flashes: stats.flashes,
    });
    onClose();
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        surface="paper"
        title="发一条运动动态"
        subtitle="可关联本机真实场次，发布后支持一键生成搭子战绩链接"
        footer={
          <Button variant="primary" full disabled={!canSubmit} onClick={submit}>
            发布到社区
          </Button>
        }
      >
        <div className={s.sheetForm}>
          {recentSessions.length > 0 && (
            <div className={s.field}>
              <span className={s.fieldLabel}>关联攀岩记录（可选）</span>
              <div className={s.chipScroll} role="radiogroup" aria-label="选择关联场次">
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedSessionId === ''}
                  className={`${s.pickChip} ${selectedSessionId === '' ? s.pickChipOn : ''}`}
                  onClick={() => handleSelectSession('')}
                >
                  纯文字动态
                </button>
                {recentSessions.map((sess) => {
                  const st = sessionStats(sess);
                  const active = selectedSessionId === sess.id;
                  return (
                    <button
                      key={sess.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${s.pickChip} ${active ? s.pickChipOn : ''}`}
                      onClick={() => handleSelectSession(sess.id)}
                    >
                      {shortDate(sess.date)} · {sess.gym || '抱石馆'}
                      {st.bestGrade !== null ? ` · V${st.bestGrade}` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className={s.field}>
            <label htmlFor="comm-post-gym" className={s.fieldLabel}>
              所在岩馆
            </label>
            <div className={s.inputRow}>
              <input
                id="comm-post-gym"
                type="text"
                className={s.textInput}
                value={gym}
                maxLength={32}
                placeholder="输入岩馆名，或点右侧从全国目录挑选"
                onChange={(e) => setGym(e.target.value)}
              />
              <button
                type="button"
                className={s.sideBtn}
                onClick={() => {
                  haptic('light');
                  setGymPickerOpen(true);
                }}
              >
                选岩馆
              </button>
            </div>
          </div>

          <div className={s.field}>
            <label htmlFor="comm-post-caption" className={s.fieldLabel}>
              今天爬得怎么样？
            </label>
            <textarea
              id="comm-post-caption"
              className={s.textarea}
              rows={3}
              maxLength={140}
              value={caption}
              placeholder="比如：B 区黄点动态终于稳住起跳了！欢迎同馆搭子一起交流 Beta…"
              onChange={(e) => setCaption(e.target.value)}
            />
          </div>

          <div className={s.field}>
            <span className={s.fieldLabel}>风格标签（最多 3 个）</span>
            <div className={s.tagPickGrid}>
              {FEED_STYLE_TAGS.map((tag) => {
                const on = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={on}
                    className={`${s.pickChip} ${on ? s.pickChipOn : ''}`}
                    onClick={() => toggleTag(tag)}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Sheet>

      {gymPickerOpen && (
        <Suspense fallback={null}>
          <BananaStorePickerSheet
            open={gymPickerOpen}
            selected={gym}
            onClose={() => setGymPickerOpen(false)}
            onSelect={(store: GymDirectoryItem) => setGym(store.name)}
          />
        </Suspense>
      )}
    </>
  );
}

/* ==================== 2. 导入搭子战绩链接 Sheet ==================== */

export interface ImportBuddySheetProps {
  open: boolean;
  onClose: () => void;
  onImport: (payload: {
    nickname: string;
    token: string;
    shared: ReturnType<typeof parseBuddyShareInput> extends infer R
      ? R extends { shared: infer S }
        ? S
        : never
      : never;
  }) => void;
}

export function ImportBuddySheet({ open, onClose, onImport }: ImportBuddySheetProps) {
  const [rawInput, setRawInput] = useState('');
  const [nickname, setNickname] = useState('');
  const [clipMsg, setClipMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setRawInput('');
    setNickname('');
    setClipMsg(null);
  }, [open]);

  const parsed = useMemo(() => parseBuddyShareInput(rawInput), [rawInput]);
  const summary = useMemo(
    () => (parsed ? summarizeSharedSession(parsed.shared) : null),
    [parsed],
  );

  const pasteClipboard = async () => {
    haptic('light');
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setClipMsg('当前浏览器不支持一键读取剪贴板，请长按输入框直接粘贴');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipMsg('剪贴板里暂时没有内容');
        return;
      }
      setRawInput(text);
      setClipMsg(null);
    } catch {
      setClipMsg('未获得剪贴板权限，请直接长按输入框粘贴');
    }
  };

  const handleConfirm = () => {
    if (!parsed) return;
    haptic('success');
    onImport({
      nickname: nickname.trim().slice(0, 16) || '真实搭子',
      token: parsed.token,
      shared: parsed.shared,
    });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      title="导入搭子战绩卡"
      subtitle="免后端直连：粘贴搭子发来的 #share= 链接或整段分享文案，自动加入动态与排行榜"
      footer={
        <Button variant="primary" full disabled={!parsed} onClick={handleConfirm}>
          导入到动态 & 排行榜
        </Button>
      }
    >
      <div className={s.sheetForm}>
        <div className={s.field}>
          <div className={s.fieldLabelRow}>
            <label htmlFor="comm-import-raw" className={s.fieldLabel}>
              粘贴搭子分享链接 / 文案
            </label>
            <button type="button" className={s.inlineLinkBtn} onClick={pasteClipboard}>
              从剪贴板粘贴
            </button>
          </div>
          <textarea
            id="comm-import-raw"
            className={s.textarea}
            rows={3}
            value={rawInput}
            placeholder="粘贴含 #share=... 的链接，或直接粘贴微信里整段战绩分享消息"
            onChange={(e) => {
              setRawInput(e.target.value);
              setClipMsg(null);
            }}
          />
          {clipMsg && <p className={s.fieldHint}>{clipMsg}</p>}
          {rawInput.trim().length > 0 && !parsed && (
            <p className={s.fieldError}>未识别到有效的 MiGo 香蕉派分享链接（需包含 #share=... 战绩片段）</p>
          )}
        </div>

        <div className={s.field}>
          <label htmlFor="comm-import-nick" className={s.fieldLabel}>
            给这位搭子起个称呼（可选）
          </label>
          <input
            id="comm-import-nick"
            type="text"
            className={s.textInput}
            maxLength={16}
            value={nickname}
            placeholder="例如：老王 / 望京搭子（不填默认「真实搭子」）"
            onChange={(e) => setNickname(e.target.value)}
          />
        </div>

        {parsed && summary && (
          <div className={s.importPreview} role="status" aria-live="polite">
            <div className={s.importPreviewTop}>
              <span className={s.realBadge}>已识别有效战绩卡</span>
              <span className={s.importDate}>{parsed.shared.date}</span>
            </div>
            <p className={s.importGym}>{parsed.shared.gym || '抱石攀岩场次'}</p>
            <p className={s.importStats}>
              共 {summary.total} 条 · 完攀 {summary.sends} · FLASH {summary.flashes} · 最高{' '}
              {summary.bestGrade !== null ? `V${summary.bestGrade}` : '—'}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/* ==================== 3. 发起约攀局 Sheet ==================== */

export interface CreateMeetupSheetProps {
  open: boolean;
  defaultGym: string;
  recentGyms: string[];
  onClose: () => void;
  onCreate: (meetup: Omit<UserMeetup, 'id' | 'createdAt'>) => void;
}

const ACCENT_OPTIONS: { value: MeetupAccent; label: string }[] = [
  { value: 'banana', label: '阳光金' },
  { value: 'mint', label: '清新绿' },
  { value: 'orange', label: '热血橙' },
  { value: 'sky', label: '晴空蓝' },
];

export function CreateMeetupSheet({
  open,
  defaultGym,
  recentGyms,
  onClose,
  onCreate,
}: CreateMeetupSheetProps) {
  const [title, setTitle] = useState('');
  const [dateLabel, setDateLabel] = useState(MEETUP_TIME_PRESETS[0]);
  const [gym, setGym] = useState(defaultGym);
  const [gradeRange, setGradeRange] = useState('V2–V5');
  const [capacity, setCapacity] = useState(5);
  const [vibe, setVibe] = useState('互相拍 Beta · 轻松氛围');
  const [accent, setAccent] = useState<MeetupAccent>('banana');
  const [gymPickerOpen, setGymPickerOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setDateLabel(MEETUP_TIME_PRESETS[0]);
    setGym(defaultGym || '');
    setGradeRange('V2–V5');
    setCapacity(5);
    setVibe('互相拍 Beta · 轻松氛围');
    setAccent('banana');
  }, [open, defaultGym]);

  const canSubmit = gym.trim().length > 0 && dateLabel.trim().length > 0;

  const submit = () => {
    if (!canSubmit) return;
    const cleanGym = gym.trim().slice(0, 32);
    const cleanTitle = (title.trim() || `${cleanGym} MiGo 约练局`).slice(0, 28);
    haptic('success');
    onCreate({
      title: cleanTitle,
      dateLabel: dateLabel.trim().slice(0, 20),
      gym: cleanGym,
      gradeRange,
      vibe: vibe.trim().slice(0, 40) || '一起快乐上墙',
      capacity,
      accent,
    });
    onClose();
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        surface="paper"
        title="发起一场约攀局"
        subtitle="发布后可一键复制约攀口令，直接发微信群 / 小红书摇人"
        footer={
          <Button variant="primary" full disabled={!canSubmit} onClick={submit}>
            发布约攀局
          </Button>
        }
      >
        <div className={s.sheetForm}>
          <div className={s.field}>
            <label htmlFor="comm-meetup-gym" className={s.fieldLabel}>
              约攀岩馆 *
            </label>
            <div className={s.inputRow}>
              <input
                id="comm-meetup-gym"
                type="text"
                className={s.textInput}
                maxLength={32}
                value={gym}
                placeholder="输入或从全国 74 家岩馆目录挑选"
                onChange={(e) => setGym(e.target.value)}
              />
              <button
                type="button"
                className={s.sideBtn}
                onClick={() => {
                  haptic('light');
                  setGymPickerOpen(true);
                }}
              >
                全国目录
              </button>
            </div>
            {recentGyms.length > 0 && (
              <div className={s.chipScroll}>
                {recentGyms.slice(0, 4).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`${s.pickChip} ${gym === g ? s.pickChipOn : ''}`}
                    onClick={() => {
                      haptic('light');
                      setGym(g);
                    }}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={s.field}>
            <label htmlFor="comm-meetup-title" className={s.fieldLabel}>
              局名（选填，不填自动生成）
            </label>
            <input
              id="comm-meetup-title"
              type="text"
              className={s.textInput}
              maxLength={28}
              value={title}
              placeholder="例如：周五下班夜爬刷 V3–V5"
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className={s.field}>
            <label htmlFor="comm-meetup-time" className={s.fieldLabel}>
              集合时间 *
            </label>
            <div className={s.tagPickGrid}>
              {MEETUP_TIME_PRESETS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={dateLabel === t}
                  className={`${s.pickChip} ${dateLabel === t ? s.pickChipOn : ''}`}
                  onClick={() => {
                    haptic('light');
                    setDateLabel(t);
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            <input
              id="comm-meetup-time"
              type="text"
              className={s.textInput}
              maxLength={20}
              value={dateLabel}
              placeholder="自定义时间，如 12/14 周日 15:00"
              onChange={(e) => setDateLabel(e.target.value)}
            />
          </div>

          <div className={s.field}>
            <span className={s.fieldLabel}>目标难度区间</span>
            <div className={s.tagPickGrid}>
              {MEETUP_GRADE_PRESETS.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={gradeRange === g}
                  className={`${s.pickChip} ${gradeRange === g ? s.pickChipOn : ''}`}
                  onClick={() => {
                    haptic('light');
                    setGradeRange(g);
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className={s.splitRow}>
            <div className={s.field}>
              <span className={s.fieldLabel}>人数上限</span>
              <div className={s.stepperRow}>
                <button
                  type="button"
                  className={s.stepBtn}
                  aria-label="减少人数上限"
                  disabled={capacity <= 2}
                  onClick={() => {
                    haptic('light');
                    setCapacity((c) => Math.max(2, c - 1));
                  }}
                >
                  −
                </button>
                <span className={s.stepVal}>{capacity} 人</span>
                <button
                  type="button"
                  className={s.stepBtn}
                  aria-label="增加人数上限"
                  disabled={capacity >= 12}
                  onClick={() => {
                    haptic('light');
                    setCapacity((c) => Math.min(12, c + 1));
                  }}
                >
                  +
                </button>
              </div>
            </div>

            <div className={s.field}>
              <span className={s.fieldLabel}>卡片色标</span>
              <div className={s.accentRow}>
                {ACCENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={`选择${opt.label}`}
                    aria-pressed={accent === opt.value}
                    className={`${s.accentDot} ${s[`dot_${opt.value}`]} ${
                      accent === opt.value ? s.accentDotOn : ''
                    }`}
                    onClick={() => {
                      haptic('light');
                      setAccent(opt.value);
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className={s.field}>
            <label htmlFor="comm-meetup-vibe" className={s.fieldLabel}>
              氛围说明
            </label>
            <input
              id="comm-meetup-vibe"
              type="text"
              className={s.textInput}
              maxLength={40}
              value={vibe}
              placeholder="例如：互相拍 Beta · 萌新友好 · 爬完干饭"
              onChange={(e) => setVibe(e.target.value)}
            />
          </div>
        </div>
      </Sheet>

      {gymPickerOpen && (
        <Suspense fallback={null}>
          <BananaStorePickerSheet
            open={gymPickerOpen}
            selected={gym}
            onClose={() => setGymPickerOpen(false)}
            onSelect={(store: GymDirectoryItem) => setGym(store.name)}
          />
        </Suspense>
      )}
    </>
  );
}
