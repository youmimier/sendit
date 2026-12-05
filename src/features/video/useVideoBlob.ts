import { useEffect, useState } from 'react';
import { getVideoBlob } from '@/lib/videoStore';

export type VideoBlobState =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'missing' }
  | { status: 'error' };

/**
 * 按 id 取视频文件并创建 objectURL;切换 id / 卸载时释放,避免内存泄漏。
 * missing = 元数据还在、IndexedDB 里没有文件(换手机 / 被系统清理)。
 */
export function useVideoBlob(id: string | null): VideoBlobState {
  const [state, setState] = useState<VideoBlobState>({ status: 'loading' });

  useEffect(() => {
    if (!id) return;
    let url: string | null = null;
    let cancelled = false;
    setState({ status: 'loading' });

    getVideoBlob(id)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setState({ status: 'missing' });
          return;
        }
        url = URL.createObjectURL(blob);
        setState({ status: 'ready', url });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });

    return () => {
      cancelled = true;
      if (url) {
        // 立刻 revoke 会让还在解码的 <video> 抛 ERR_FILE_NOT_FOUND;延后一拍再释放
        const stale = url;
        window.setTimeout(() => URL.revokeObjectURL(stale), 1000);
      }
    };
  }, [id]);

  return state;
}
