// 从视频文件里取一帧做封面、读时长。失败不影响导入。

import { dataUrlBytes } from './format';

export const MAX_THUMB_BYTES = 4096;
const TIMEOUT_MS = 8000;
/** 从大到小试;320 是卡片 2 倍屏的极限,168 是"这张图还能看出是攀岩"的底线 */
const THUMB_WIDTHS = [320, 256, 208, 168];
const QUALITIES = [0.5, 0.4, 0.3];

export interface VideoProbe {
  thumbDataUrl?: string;
  durationSec?: number;
}

function once(el: HTMLElement, event: string, timeoutMs = TIMEOUT_MS): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('timeout'));
    }, timeoutMs);
    const onOk = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error('media-error'));
    };
    function cleanup() {
      window.clearTimeout(timer);
      el.removeEventListener(event, onOk);
      el.removeEventListener('error', onErr);
    }
    el.addEventListener(event, onOk, { once: true });
    el.addEventListener('error', onErr, { once: true });
  });
}

/**
 * 压到 MAX_THUMB_BYTES 以内的 JPEG data URL。
 * 只降质量很难压进 4KB(真实照片在 320px × 0.22 时约 6–10KB),
 * 所以先降质量、再降尺寸,命中第一个合格的就收。全都不合格 → 不给封面。
 */
function encodeThumb(video: HTMLVideoElement, srcW: number, srcH: number): string | undefined {
  for (const width of THUMB_WIDTHS) {
    const scale = Math.min(1, width / srcW);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.round(srcW * scale));
    canvas.height = Math.max(2, Math.round(srcH * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    for (const quality of QUALITIES) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrlBytes(dataUrl) <= MAX_THUMB_BYTES) return dataUrl;
    }
  }
  return undefined;
}

/**
 * 读时长 + 截一帧封面。任何一步失败都返回已经拿到的部分,不抛错。
 * 目的:格式不支持 / 解码失败时,导入仍能继续,只是没有封面。
 */
export async function probeVideo(file: Blob): Promise<VideoProbe> {
  if (typeof document === 'undefined') return {};
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;
  const result: VideoProbe = {};

  try {
    video.src = url;
    await once(video, 'loadedmetadata');
    if (Number.isFinite(video.duration) && video.duration > 0) result.durationSec = Math.round(video.duration);

    // 取 1/3 处那一帧,避开开头的黑场;最长不超过 3 秒
    const target = result.durationSec ? Math.min(result.durationSec / 3, 3) : 0.1;
    try {
      video.currentTime = Math.max(0, target);
      await once(video, 'seeked');
    } catch {
      // 没有时长信息(部分录音/录屏格式)时跳不动,退回当前帧
      await once(video, 'loadeddata', 3000).catch(() => undefined);
    }

    const w = video.videoWidth;
    const h = video.videoHeight;
    if (w > 0 && h > 0) {
      result.thumbDataUrl = encodeThumb(video, w, h);
    }
  } catch {
    // 静默:封面和时长都是"有更好",不是导入的前置条件
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
  return result;
}
