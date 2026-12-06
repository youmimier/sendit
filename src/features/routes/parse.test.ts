import { describe, expect, it } from 'vitest';
import { errorCount, issueWhere, leftoverText, parseRouteText } from './parse';

const reasons = (t: string) => parseRouteText(t).issues.map((i) => i.reason);

describe('批量粘贴解析:正常写法', () => {
  it('一行多段(任务书里的写法)', () => {
    const r = parseRouteText('V4 红 / V5 蓝 / V3 黄');
    expect(r.routes).toEqual([
      { grade: 4, holdColor: 'red', label: '' },
      { grade: 5, holdColor: 'blue', label: '' },
      { grade: 3, holdColor: 'yellow', label: '' },
    ]);
    expect(r.issues).toEqual([]);
    expect(r.total).toBe(3);
  });

  it('多行 + 名称 + 序号,顺序无所谓', () => {
    const r = parseRouteText(['#07 V6 黑', 'V3 绿 小点区', 'v2 白 #11'].join('\n'));
    expect(r.routes).toEqual([
      { grade: 6, holdColor: 'black', label: '#07' },
      { grade: 3, holdColor: 'green', label: '小点区' },
      { grade: 2, holdColor: 'white', label: '#11' },
    ]);
  });

  it('难度和颜色连写也能认', () => {
    expect(parseRouteText('V4红色').routes).toEqual([{ grade: 4, holdColor: 'red', label: '' }]);
    expect(parseRouteText('V10黑 那条').routes).toEqual([{ grade: 10, holdColor: 'black', label: '那条' }]);
  });

  it('「V 4」被空格拆开也认', () => {
    expect(parseRouteText('V 4 粉').routes[0]).toMatchObject({ grade: 4, holdColor: 'pink' });
  });
});

describe('批量粘贴解析:边界', () => {
  it('空行不算错,也不算线路', () => {
    const r = parseRouteText('\n\nV4 红\n\n\n   \nV5 蓝\n\n');
    expect(r.routes).toHaveLength(2);
    expect(r.issues).toEqual([]);
    expect(r.total).toBe(2);
  });

  it('全角空格 / 全角字母数字都归一化', () => {
    const r = parseRouteText('Ｖ４　红\nＶ５　蓝');
    expect(r.routes).toEqual([
      { grade: 4, holdColor: 'red', label: '' },
      { grade: 5, holdColor: 'blue', label: '' },
    ]);
    expect(r.issues).toEqual([]);
  });

  it('未知颜色:不吞掉,放进名称并给 warning', () => {
    const r = parseRouteText('V4 银色');
    expect(r.routes[0]).toEqual({ grade: 4, holdColor: undefined, label: '银色' });
    expect(r.issues).toHaveLength(1);
    expect(r.issues[0]).toMatchObject({ kind: 'warning', line: 1 });
    expect(r.issues[0].reason).toContain('不是已知颜色');
  });

  it('V 级越界:进 error,指出第几行第几段', () => {
    const r = parseRouteText('V4 红 / V13 蓝\nV99 黄');
    expect(r.routes).toHaveLength(1);
    const errs = r.issues.filter((i) => i.kind === 'error');
    expect(errs).toHaveLength(2);
    expect(errs[0]).toMatchObject({ line: 1, seg: 2 });
    expect(errs[0].reason).toContain('超出范围');
    expect(errs[1]).toMatchObject({ line: 2 });
    expect(errs[1].seg).toBeUndefined();
    expect(errorCount(r)).toBe(2);
  });

  it('没有难度:进 error,不猜', () => {
    const r = parseRouteText('红 12 号');
    expect(r.routes).toEqual([]);
    expect(r.issues[0]).toMatchObject({ kind: 'error', line: 1 });
    expect(r.issues[0].reason).toContain('没找到难度');
  });

  it('名称超长:截断并提示,不报错', () => {
    const long = '这是一条名字特别特别长的线路啊真的很长很长';
    const r = parseRouteText(`V4 红 ${long}`, { maxLabelLen: 8 });
    expect(r.routes[0].label).toHaveLength(8);
    expect(r.issues[0]).toMatchObject({ kind: 'warning' });
    expect(r.issues[0].reason).toContain('名称太长');
  });

  it('超过段数上限:多余的不处理并告诉用户', () => {
    const text = Array.from({ length: 7 }, (_, i) => `V${i % 6} 红`).join('\n');
    const r = parseRouteText(text, { maxLines: 5 });
    expect(r.routes).toHaveLength(5);
    expect(r.truncated).toBe(2);
    expect(r.total).toBe(7);
  });

  it('空白输入 → 什么都没有,也不报错', () => {
    const r = parseRouteText('   \n\n  ');
    expect(r).toEqual({ routes: [], issues: [], total: 0, truncated: 0 });
  });

  it('issueWhere 的文案', () => {
    expect(issueWhere({ line: 2, raw: 'x', kind: 'error', reason: 'r' })).toBe('第 2 行');
    expect(issueWhere({ line: 2, seg: 3, raw: 'x', kind: 'error', reason: 'r' })).toBe('第 2 行第 3 段');
  });

  it('坏行不影响好行:能解析的部分照样给出来', () => {
    const r = parseRouteText('V4 红\n瞎写\nV6 黑');
    expect(r.routes).toHaveLength(2);
    expect(errorCount(r)).toBe(1);
    expect(r.issues[0]).toMatchObject({ line: 2, raw: '瞎写' });
    expect(reasons('瞎写')).toHaveLength(1);
  });
});

describe('leftoverText', () => {
  it('只留解析失败的段,好的段不留(已经写入了)', () => {
    const r = parseRouteText('V4 红 / V5 蓝\nV99 黑\n乱写的一行');
    expect(leftoverText(r)).toBe('V99 黑\n乱写的一行');
  });
  it('全部成功 → 空串', () => {
    expect(leftoverText(parseRouteText('V4 红\nV5 蓝'))).toBe('');
  });
  it('留下来的文本再解析,错误还在、好线路不会重复出现', () => {
    const left = leftoverText(parseRouteText('V4 红 / V99 黑'));
    const again = parseRouteText(left);
    expect(again.routes).toHaveLength(0);
    expect(again.issues).toHaveLength(1);
  });
});
