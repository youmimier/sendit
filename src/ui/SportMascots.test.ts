import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ALL_SPORTS } from '@/sports/registry';
import {
  CyclistFox,
  FitnessBear,
  HikerGoat,
  RunnerCheetah,
  SPORT_MASCOT_NAMES,
  SportMascot,
  SwimmerOtter,
} from './SportMascots';

describe('SportMascots — 6 项运动专属统一画风动物吉祥物', () => {
  it('为全部 6 项运动提供独立名称与互不相同的插画 SVG', () => {
    const rendered = new Map<string, string>();

    for (const sp of ALL_SPORTS) {
      expect(SPORT_MASCOT_NAMES[sp.id]).toBeTruthy();
      const html = renderToString(
        createElement(SportMascot, { sport: sp.id, size: 96, floating: true }),
      );
      expect(html).toContain('<svg');
      expect(html).toContain('viewBox="0 0 180 180"');
      expect(html).toContain('#1B1917');
      expect(html).toContain('si-mascot');
      expect(html).toContain('si-banana-float');
      rendered.set(sp.id, html);
    }

    // 去除 React useId 生成的随机 id 属性后，6 项运动的插画几何内容必须各不相同
    const normalized = new Set(
      Array.from(rendered.values()).map((svg) =>
        svg.replace(/id="[^"]*"/g, 'id=""').replace(/url\(#[^)]*\)/g, 'url(#)'),
      ),
    );
    expect(normalized.size).toBe(6);
  });

  it('5 个新增运动动物组件均可独立渲染并保持统一香蕉金与暖墨描边', () => {
    const components = [RunnerCheetah, FitnessBear, CyclistFox, HikerGoat, SwimmerOtter];
    for (const Comp of components) {
      const html = renderToString(createElement(Comp, { size: 80 }));
      expect(html).toContain('<svg');
      expect(html).toContain('width="80"');
      expect(html).toContain('height="80"');
      expect(html).toContain('#1B1917');
      expect(html).toContain('#FFD200');
    }
  });
});
