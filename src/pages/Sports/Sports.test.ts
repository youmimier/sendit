import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/ui';
import SportsHubPage from './index';

describe('SportsHubPage 多运动智能中心', () => {
  it('完整渲染 6 项运动切换条、综合运动档案与三频道 Tab', () => {
    const html = renderToString(
      createElement(
        ToastProvider,
        null,
        createElement(MemoryRouter, { initialEntries: ['/sports'] }, createElement(SportsHubPage)),
      ),
    );
    expect(html).toContain('多运动智能中心');
    expect(html).toContain('攀岩');
    expect(html).toContain('跑步');
    expect(html).toContain('健身');
    expect(html).toContain('骑行');
    expect(html).toContain('徒步');
    expect(html).toContain('游泳');
    expect(html).toContain('Strava 云同步');
    expect(html).toContain('手表文件导入');
    expect(html).toContain('离线备份 · 云同步');
    expect(html).toContain('AI 分析与报告');
    expect(html).toContain('6 项运动档案');
  });
});
