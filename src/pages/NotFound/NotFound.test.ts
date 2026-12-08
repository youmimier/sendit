import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import NotFoundPage from './index';

function render(path: string) {
  return renderToString(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(NotFoundPage)),
  );
}

describe('NotFoundPage', () => {
  it('未知路径给中文兜底,不出现 react-router 的英文报错', () => {
    const html = render('/data');
    expect(html).toContain('墙上没这条线');
    expect(html).not.toContain('Unexpected Application Error');
    expect(html).not.toContain('404 Not Found');
  });

  it('两个出口都在:回首页 / 去记录', () => {
    const html = render('/foo/bar');
    expect(html).toContain('回首页');
    expect(html).toContain('去记录');
  });

  it('把用户敲错的路径原样显示出来', () => {
    expect(render('/foo/bar')).toContain('/foo/bar');
  });
});
