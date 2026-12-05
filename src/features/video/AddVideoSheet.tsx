import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { gradeLabel } from '@/lib/grades';
import { requestPersistence } from '@/lib/videoStore';
import Button from '@/ui/Button';
import { formatBytes } from './format';
import { importVideo, LARGE_VIDEO_BYTES, videoErrorMessage } from './importVideo';
import type { VideoClip } from '@/types';
import s from './AddVideoSheet.module.css';

export interface AddVideoSheetProps {
  open: boolean;
  onClose: () => void;
  /** persisted = 浏览器是否给持久化存储;metaDurable = 视频元数据是否真的落盘 */
  onImported: (clip: VideoClip, info: { persisted: boolean; metaDurable: boolean }) => void;
  /** 从某次攀岩/某条线路进来时预选;不传则用"进行中 → 最近一次" */
  defaultSessionId?: string;
  defaultClimbId?: string;
}

const cx = (...v: (string | false | undefined)[]) => v.filter(Boolean).join(' ');

/** 导入视频:选文件 → 选攀岩/线路 → 体积确认 → 写入 */
export default function AddVideoSheet({
  open,
  onClose,
  onImported,
  defaultSessionId,
  defaultClimbId,
}: AddVideoSheetProps) {
  const navigate = useNavigate();
  const sessions = useStore((st) => st.sessions);
  const videoCount = useStore((st) => st.videos.length);
  const videosReady = useStore((st) => st.videosReady);

  const [file, setFile] = useState<File | null>(null);
  const [sessionId, setSessionId] = useState('');
  const [climbId, setClimbId] = useState('');
  const [largeOk, setLargeOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  // 只在「打开」这一刻取默认值;打开期间 store 变化(比如别的窗口写入)不重置用户已选的表单
  useEffect(() => {
    if (!open) return;
    const st = useStore.getState();
    const preferred =
      defaultSessionId && st.sessions.some((x) => x.id === defaultSessionId)
        ? defaultSessionId
        : st.activeSessionId ?? st.sessions[0]?.id ?? '';
    const climbBelongs =
      !!defaultClimbId &&
      !!st.sessions.find((x) => x.id === preferred)?.climbs.some((c) => c.id === defaultClimbId);
    setSessionId(preferred);
    setClimbId(climbBelongs ? defaultClimbId! : '');
    setFile(null);
    setLargeOk(false);
    setError(null);
    // 只在 open 变 true 时跑:default* 在打开期间不会变
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const session = sessions.find((x) => x.id === sessionId);
  const tooLarge = !!file && file.size > LARGE_VIDEO_BYTES;
  const canImport = !!file && !!sessionId && !busy && (!tooLarge || largeOk);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    e.target.value = ''; // 允许连续选同一个文件
    setFile(f);
    setLargeOk(false);
    setError(null);
  };

  const submit = async () => {
    if (!file || !sessionId || busy) return;
    setBusy(true);
    setError(null);
    try {
      // 元数据还在读回时(videosReady=false)不能断定"这是第一段",否则会误弹持久化提示
      const first = videosReady && videoCount === 0;
      const { clip, metaDurable } = await importVideo({ file, sessionId, climbId: climbId || undefined });
      let persisted = true;
      if (first) persisted = await requestPersistence();
      onImported(clip, { persisted, metaDurable });
      onClose();
    } catch (err) {
      setError(videoErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className={s.root} role="dialog" aria-modal="true" aria-label="添加视频">
      <div className={s.backdrop} onClick={() => !busy && onClose()} aria-hidden="true" />
      <div className={s.sheet}>
        <header className={s.head}>
          <span className={s.kicker}>ADD CLIP</span>
          <h2 className={s.title}>加一段攀岩视频</h2>
          <p className={s.note}>视频只存在这台手机上,备份 JSON 不含视频文件。</p>
        </header>

        {sessions.length === 0 ? (
          <div className={s.noSession}>
            <p>还没有攀岩记录,视频要挂在某一次上。</p>
            <Button variant="neon" shadow="neon" onClick={() => { onClose(); navigate('/log'); }}>
              先去记录一次
            </Button>
          </div>
        ) : (
          <>
            <div className={s.pickRow}>
              <Button variant="blue" onClick={() => fileRef.current?.click()} disabled={busy}>
                选择视频
              </Button>
              <Button variant="ghost" shadow="paper" onClick={() => camRef.current?.click()} disabled={busy}>
                拍一段
              </Button>
              <input ref={fileRef} type="file" accept="video/*" hidden onChange={pick} />
              <input ref={camRef} type="file" accept="video/*" capture="environment" hidden onChange={pick} />
            </div>

            {file && (
              <div className={cx(s.fileBox, tooLarge && s.fileBoxWarn)}>
                <span className={s.fileName}>{file.name || '（相机拍摄）'}</span>
                <span className={s.fileSize}>{formatBytes(file.size)}</span>
                {tooLarge && (
                  <div className={s.warn}>
                    <p>这个视频有点大,会占不少手机存储。确定要存进来吗?</p>
                    <label className={s.check}>
                      <input type="checkbox" checked={largeOk} onChange={(e) => setLargeOk(e.target.checked)} />
                      <span>知道了,还是要存</span>
                    </label>
                  </div>
                )}
              </div>
            )}

            <label className={s.field}>
              <span>这是哪次攀岩</span>
              <select value={sessionId} onChange={(e) => { setSessionId(e.target.value); setClimbId(''); }} disabled={busy}>
                {sessions.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.date} {x.gym ? `· ${x.gym}` : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className={s.field}>
              <span>哪条线路(可选)</span>
              <select value={climbId} onChange={(e) => setClimbId(e.target.value)} disabled={busy || !session}>
                <option value="">不指定</option>
                {session?.climbs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {gradeLabel(c.grade)} {c.name ? `· ${c.name}` : ''}
                  </option>
                ))}
              </select>
            </label>

            {error && <p className={s.error}>{error}</p>}

            <div className={s.actions}>
              <Button variant="ghost" shadow="paper" onClick={onClose} disabled={busy}>
                取消
              </Button>
              <Button variant="neon" shadow="neon" onClick={submit} disabled={!canImport}>
                {busy ? '导入中…' : '存进相册'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
