// 视频相关的小格式化工具

function trimZero(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.0+$/, '');
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  if (n < 1024 * 1024 * 1024) {
    const mb = n / (1024 * 1024);
    return `${mb >= 100 ? Math.round(mb) : trimZero(mb, 1)} MB`;
  }
  return `${trimZero(n / (1024 * 1024 * 1024), 1)} GB`;
}

/** 秒 → m:ss(≥1 小时时 h:mm:ss) */
export function formatDuration(sec?: number): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** 'YYYY-MM-DD' → { ym: '2026-12', label: '12 月 3 日' } */
export function splitDate(date: string): { ym: string; label: string } {
  const [y, m, d] = date.split('-');
  return { ym: `${y}-${m}`, label: `${Number(m)} 月 ${Number(d)} 日` };
}

/** data URL 的近似字节数(base64) */
export function dataUrlBytes(dataUrl: string): number {
  const i = dataUrl.indexOf(',');
  const body = i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
  return Math.round((body.length * 3) / 4);
}
