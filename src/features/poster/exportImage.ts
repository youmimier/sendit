import { POSTER_H, POSTER_W } from './types';
import { loadPosterFonts } from './fonts';

export type ShareResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /:(.*?);/.exec(head)?.[1] ?? 'image/png';
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/**
 * 把 1080×1920 的海报节点渲染成 PNG dataURL。
 * 流程:按节点实际文字加载字体 → document.fonts.ready → 预热渲染一次(丢弃)→ 正式渲染。
 * 预热很重要:第一帧经常在字体/样式注入完成前就截图,会掉字或错位。
 */
export async function renderPosterPng(node: HTMLElement, backgroundColor = '#0B0B0B'): Promise<string> {
  await loadPosterFonts(node.textContent ?? '');
  // html-to-image 只有导海报时才用得到:动态引入,别让它占首屏包(主包曾因它顶到 500 kB)
  const { toPng } = await import('html-to-image');

  const options = {
    width: POSTER_W,
    height: POSTER_H,
    pixelRatio: 1,
    cacheBust: true,
    backgroundColor,
    // 预览时节点被 transform: scale() 缩放过,导出必须还原成 1:1
    style: { transform: 'none', transformOrigin: 'top left' },
  };

  await toPng(node, options); // 预热:结果丢弃
  return toPng(node, options);
}

/** 直接下载 dataURL 为文件。 */
export function downloadDataUrl(dataUrl: string, filename: string): boolean {
  try {
    const url = URL.createObjectURL(dataUrlToBlob(dataUrl));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch {
    return false;
  }
}

/** Web Share API 可用则分享文件,否则退回下载。 */
export async function shareOrDownload(dataUrl: string, filename: string, text: string): Promise<ShareResult> {
  const file = new File([dataUrlToBlob(dataUrl)], filename, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };

  if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
    try {
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: '香蕉攀岩 · BANANA CLIMB', text });
        return 'shared';
      }
    } catch (err) {
      const name = (err as DOMException)?.name;
      if (name === 'AbortError') return 'cancelled';
      // 其他错误(权限 / NotAllowed)继续走下载
    }
  }

  return downloadDataUrl(dataUrl, filename) ? 'downloaded' : 'failed';
}
