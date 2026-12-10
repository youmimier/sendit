import { useEffect } from 'react';
import { useLocation, useNavigate, useRouteError } from 'react-router-dom';
import { Button, Card } from '@/ui';
import s from './NotFound.module.css';

/**
 * 未知路径兜底页。挂在 AppShell 的 children 末尾（path:'*'），是正常渲染，
 * 不走错误边界，所以控制台不会留下 react-router 的英文报错日志。
 */
export default function NotFoundPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <div className={s.page}>
      <span className={s.kicker}>SEND IT. / OFF ROUTE</span>

      <div className={s.hero}>
        <span className={s.big} aria-hidden="true">404</span>
      </div>

      <h1 className={s.title}>墙上没这条线</h1>
      <p className={s.sub}>地址打错了，或者这条线已经被删了。两条路都能走。</p>

      <Card variant="raised" pad="sm" className={s.pathCard}>
        <span className={s.pathLabel}>你敲的是</span>
        <code className={s.code}>{pathname}</code>
      </Card>

      <div className={s.actions}>
        <Button variant="primary" size="lg" full onClick={() => navigate('/')}>回首页</Button>
        <Button variant="secondary" size="md" full onClick={() => navigate('/log')}>去记录</Button>
      </div>

      <p className={s.hint}>底部导航还在，想去哪点哪。</p>
    </div>
  );
}

/**
 * 运行时错误兜底。挂在根路由的 errorElement 上，渲染在 AppShell 之外，
 * 所以自己撑满一屏、自己留安全区。
 */
export function RouteErrorPage() {
  const error = useRouteError();
  const navigate = useNavigate();

  useEffect(() => {
    // 生产环境控制台必须 0 error（QUALITY.md §4），错误只在开发环境打出来
    if (import.meta.env.DEV) console.error('[route-error]', error);
  }, [error]);

  return (
    <div className={`${s.page} ${s.standalone}`}>
      <span className={s.kicker}>SEND IT. / ERROR</span>

      <div className={s.hero}>
        <span className={`${s.big} ${s.bigError}`} aria-hidden="true">!</span>
      </div>

      <h1 className={s.title}>掉线了</h1>
      <p className={s.sub}>这一页出了点问题，不是你的错。重试一下，或者先回首页。</p>

      <div className={s.actions}>
        <Button variant="primary" size="lg" full onClick={() => navigate('/')}>回首页</Button>
        <Button variant="secondary" size="md" full onClick={() => window.location.reload()}>重试</Button>
      </div>
    </div>
  );
}
