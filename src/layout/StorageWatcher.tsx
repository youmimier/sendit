import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { STORAGE_ERROR_EVENT } from '@/store';
import { useToast } from '@/ui/Toast';

/** 存储写失败时给用户一句人话,并引导去导出备份。同一次会话最多提示一次,免得刷屏。 */
export default function StorageWatcher() {
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    let shown = false;
    const onErr = (e: Event) => {
      if (shown) return;
      shown = true;
      const { where, quota } = (e as CustomEvent<{ where: 'local' | 'video-meta'; quota: boolean }>).detail ?? {};
      const msg =
        where === 'video-meta'
          ? '视频记录没存上(手机存储不够)。先去清理几个视频'
          : quota
            ? '手机存储满了,新记录没存上!先去设置导出备份'
            : '记录没存上,先去设置导出备份';
      toast(msg, { tone: 'orange', duration: 6000 });
      if (where === 'local') window.setTimeout(() => navigate('/settings'), 2500);
    };
    window.addEventListener(STORAGE_ERROR_EVENT, onErr);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onErr);
  }, [toast, navigate]);

  return null;
}
