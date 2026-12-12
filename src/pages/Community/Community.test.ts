import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/ui';
import CommunityPage from './index';

function renderCommunity(): string {
  return renderToString(
    createElement(
      ToastProvider,
      null,
      createElement(MemoryRouter, { initialEntries: ['/community'] }, createElement(CommunityPage)),
    ),
  );
}

describe('CommunityPage', () => {
  it('渲染 MiGo 搭子社区完整头部、快捷入口与三频道 Tab', () => {
    const html = renderCommunity();
    expect(html).toContain('MiGo 搭子社区');
    expect(html).toContain('晒战绩');
    expect(html).toContain('导入搭子卡');
    expect(html).toContain('+ 发起约攀');
    expect(html).toContain('搭子动态');
    expect(html).toContain('岩馆排行');
    expect(html).toContain('约攀广场');
  });

  it('文案与演示搭子角色统一为 MiGo 体系，无残余旧称呼', () => {
    const html = renderCommunity();
    expect(html).toContain('阿奇');
    expect(html).toContain('阿岩');
    expect(html).not.toContain('小蕉');
    expect(html).not.toContain('大蕉哥');
    expect(html).not.toContain('香蕉搭子');
    expect(html).not.toContain('新手小猴');
  });
});
