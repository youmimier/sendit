import { useEffect, useState } from 'react';
import { Button, Sheet } from '@/ui';
import { backupDestination, copyText, detectBackupPlatform } from '@/lib/backup';
import s from './BackupResultSheet.module.css';

export interface BackupResultSheetProps {
  open: boolean;
  /** 下载是否真的触发了；false = 被浏览器拦住了 */
  ok: boolean;
  /** 这次导出的 JSON（复制出口用） */
  json: string;
  onClose: () => void;
  /** 再试一次（由页面重新导出） */
  onRetry: () => void;
}

/** 导出之后：文件去哪了、怎么才算真备份、失败时的两条出口。 */
export default function BackupResultSheet({ open, ok, json, onClose, onRetry }: BackupResultSheetProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) setCopied(false);
  }, [open]);

  const platform = detectBackupPlatform(
    typeof navigator === 'undefined' ? '' : navigator.userAgent,
    typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints,
  );
  const dest = backupDestination(platform);

  const copy = async () => {
    setCopied(await copyText(json));
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      surface="paper"
      className={s.sheetPanel}
      title={ok ? '备份文件已导出' : '下载被浏览器拦住了'}
      subtitle={ok ? '下载只是第一步 —— 文件挪出下载目录才算真备份' : '文件还在页面里，复制走一样能保住'}
      footer={
        <div className={s.actions}>
          <Button variant="secondary" size="md" full onClick={() => void copy()}>
            {copied ? '已复制 ✓' : '复制 JSON'}
          </Button>
          <Button variant="primary" size="md" full onClick={onRetry}>
            再试一次
          </Button>
        </div>
      }
    >
      <div className={s.body}>
        <div className={s.where}>
          <p className={s.whereTitle}>{dest.title}</p>
          <ol className={s.steps}>
            {dest.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <p className={s.truth}>{dest.truth}</p>
        <p className={s.note}>视频文件不在备份里；换手机时视频不会跟着回来。</p>
        {!ok && (
          <p className={s.fail}>
            浏览器没让下载开始。点「复制 JSON」把内容存到备忘录或网盘，或者「再试一次」。
          </p>
        )}
        {copied && <p className={s.copiedNote}>已复制。粘贴到备忘录、网盘或发给自己的微信收藏。</p>}
      </div>
    </Sheet>
  );
}
