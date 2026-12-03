import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '@/store';

/**
 * 评审用:带 ?demo 进入且本地没有数据时,自动载入演示数据(不会覆盖已有数据)。
 * 空数据状态去掉 ?demo 即可看到。
 */
export function useDemoPreview(): void {
  const [params] = useSearchParams();
  const demo = params.has('demo');

  useEffect(() => {
    if (!demo) return;
    const st = useStore.getState();
    if (st.sessions.length === 0) st.loadDemo();
  }, [demo]);
}
