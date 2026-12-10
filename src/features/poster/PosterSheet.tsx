import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { haptic } from '@/ui';
import { Poster } from './Poster';
import { POSTER_TEMPLATES, type PosterData, type PosterTemplateId } from './types';
import { downloadDataUrl, renderPosterPng, shareOrDownload } from './exportImage';
import { loadPosterFonts } from './fonts';
import p from './PosterSheet.module.css';

const NICK_KEY = 'sendit.w4.poster.nickname';
const MAX_NICK = 20;
const DEFAULT_NICK = 'CLIMBER';

const cx = (...v: (string | false | undefined | null)[]) => v.filter(Boolean).join(' ');

function readNickname(): string {
  try {
    return localStorage.getItem(NICK_KEY)?.slice(0, MAX_NICK) || DEFAULT_NICK;
  } catch {
    return DEFAULT_NICK;
  }
}

function saveNickname(v: string) {
  try {
    localStorage.setItem(NICK_KEY, v);
  } catch {
    /* 隐私模式下 localStorage 可能不可用,忽略 */
  }
}

export interface PosterSheetProps {
  open: boolean;
  onClose: () => void;
  data: PosterData;
  /** 标题栏文案,默认「生成海报」 */
  heading?: string;
}

/**
 * 海报工作台：3 套大香蕉 × Apple Craft 模板预览 / 昵称编辑 / 1080×1920 高清 PNG 保存与分享。
 */
export function PosterSheet({ open, onClose, data, heading = '生成海报' }: PosterSheetProps) {
  const [template, setTemplate] = useState<PosterTemplateId>('banana');
  const [nickname, setNickname] = useState(readNickname);
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [scale, setScale] = useState(0.28);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // 预览缩放：按舞台可用宽高取小值，保持 1080:1920
  useLayoutEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const s = Math.min((el.clientWidth - 24) / 1080, (el.clientHeight - 20) / 1920);
      setScale(Math.max(0.05, s));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  // 打开时预加载字体
  useEffect(() => {
    if (!open) return;
    void loadPosterFonts(nickname);
  }, [open, nickname]);

  // 打开时锁背景滚动
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  if (!open) return null;

  const meta = POSTER_TEMPLATES.find((t) => t.id === template) ?? POSTER_TEMPLATES[0];
  const safeNick = nickname.trim() || DEFAULT_NICK;
  const filename = `${data.slug}-${template}.png`;

  const handleSave = async () => {
    if (!canvasRef.current || busy) return;
    setBusy('save');
    try {
      const url = await renderPosterPng(canvasRef.current, meta.swatch);
      const ok = downloadDataUrl(url, filename);
      if (ok) haptic('success');
      showToast(ok ? 'PNG 已保存，尺寸 1080×1920' : '下载被浏览器拦住了');
    } catch (err) {
      console.error('[poster] export failed', err);
      showToast('生成失败，换 Chrome / Safari 再试');
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    if (!canvasRef.current || busy) return;
    setBusy('share');
    try {
      const url = await renderPosterPng(canvasRef.current, meta.swatch);
      const result = await shareOrDownload(url, filename, `${data.subline} · ${data.title.name}`);
      if (result === 'shared') {
        haptic('success');
        showToast('已分享');
      } else if (result === 'cancelled') {
        showToast('已取消');
      } else if (result === 'downloaded') {
        haptic('success');
        showToast('当前浏览器不支持分享，已下载 PNG');
      } else {
        showToast('分享失败，试试保存图片');
      }
    } catch (err) {
      console.error('[poster] share failed', err);
      showToast('生成失败，换 Chrome / Safari 再试');
    } finally {
      setBusy(null);
    }
  };

  const thumbScale = 76 / 1080;

  const content = (
    <div className={p.root} role="dialog" aria-modal="true" aria-label={heading}>
      <header className={p.head}>
        <button
          type="button"
          className={p.iconBtn}
          onClick={onClose}
          disabled={busy !== null}
          aria-label="关闭"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </button>
        <div className={p.headTitle}>
          <h2>{heading}</h2>
          <span>1080 × 1920 · {meta.name}</span>
        </div>
        <span className={p.headSpacer} />
      </header>

      <div ref={stageRef} className={p.stage}>
        <div
          className={p.stageBox}
          style={{
            width: Math.round(1080 * scale),
            height: Math.round(1920 * scale),
          }}
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: 1080, height: 1920 }}>
            <Poster ref={canvasRef} data={data} template={template} nickname={safeNick} />
          </div>
        </div>
      </div>

      <div className={p.controls}>
        <div className={p.thumbs} role="tablist" aria-label="海报模板">
          {POSTER_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={template === t.id}
              className={cx(p.thumb, template === t.id && p.thumbActive)}
              onClick={() => {
                haptic('light');
                setTemplate(t.id);
              }}
            >
              <span className={p.thumbImg} style={{ width: 76, height: 135 }}>
                <span
                  className={p.thumbInner}
                  style={{ transform: `scale(${thumbScale})`, transformOrigin: 'top left' }}
                >
                  <Poster data={data} template={t.id} nickname={safeNick} />
                </span>
              </span>
              <span className={p.thumbLabel}>{t.name}</span>
            </button>
          ))}
        </div>

        <label className={p.nickRow}>
          <span className={p.nickLabel}>署 名</span>
          <input
            className={p.nickInput}
            value={nickname}
            maxLength={MAX_NICK}
            placeholder={DEFAULT_NICK}
            onChange={(e) => {
              setNickname(e.target.value);
              saveNickname(e.target.value);
            }}
            aria-label="海报上的昵称"
          />
        </label>

        <div className={p.actions}>
          <button type="button" className={p.btn} onClick={handleSave} disabled={busy !== null}>
            {busy === 'save' ? '生成中…' : '保存图片'}
          </button>
          <button type="button" className={cx(p.btn, p.btnPrimary)} onClick={handleShare} disabled={busy !== null}>
            {busy === 'share' ? '生成中…' : '分享'}
          </button>
        </div>
      </div>

      {toast && (
        <div className={p.toast} role="status">
          {toast}
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}

export default PosterSheet;
