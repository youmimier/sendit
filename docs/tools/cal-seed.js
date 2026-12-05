/*
 * 换线日历自测数据注入器(页面上下文执行)。
 *
 * 为什么需要它:store.loadDemo() 会清空 routeSets / routes(CONTRACTS §10.2),
 * 演示数据里没有换线,所以日历页的自测数据必须自己构造。
 *
 * 用法(浏览器控制台 / playwright):
 *   window.__calSeed('wall')   一面墙一批线
 *   window.__calSeed('multi')  多面墙多批 + 一批 62 条 + 一个月内多次换线
 *   window.__calSeed('empty')  清空
 * 配合脚本:python3 docs/tools/shot-cal.py http://127.0.0.1:5107/calendar /tmp/x.png multi
 */
window.__calSeed = function (mode) {
  var st = window.__store.getState();
  st.clearAll();
  if (mode === 'empty') return 'empty';

  var pad = function (n) { return String(n).padStart(2, '0'); };
  var fmt = function (d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  var ago = function (n) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - n);
    return fmt(d);
  };

  function addSet(gym, wall, setAgo, teardownAgo, note, specs) {
    var rs = st.addRouteSet({
      gym: gym,
      wall: wall,
      setDate: ago(setAgo),
      teardownDate: teardownAgo === null ? undefined : ago(teardownAgo),
      note: note,
    });
    var routes = specs.map(function (spec) {
      return st.addRoute({ routeSetId: rs.id, label: spec[0], grade: spec[1], holdColor: spec[2] });
    });
    return { set: rs, routes: routes };
  }

  function climb(dayAgo, gym, entries) {
    var sid = st.createPastSession(ago(dayAgo), gym);
    entries.forEach(function (e) {
      st.addClimb(sid, {
        grade: e[0].grade,
        attempts: e[2] || 2,
        result: e[1],
        routeId: e[0].id,
        holdColor: e[0].holdColor,
        name: e[0].label,
      });
    });
  }

  if (mode === 'wall') {
    var a = addSet('岩时攀岩', 'A 面', 8, null, '这期走粉色系,别问,问就是好看', [
      ['#01', 2, 'pink'], ['#02', 3, 'blue'], ['#03', 4, 'yellow'],
      ['#04', 4, 'pink'], ['#05', 5, 'green'], ['#06', 6, 'black'], ['#07', 3, 'purple'],
    ]);
    climb(5, '岩时攀岩', [[a.routes[1], 'flash', 1], [a.routes[2], 'send', 3]]);
    climb(2, '岩时攀岩', [[a.routes[2], 'send', 2], [a.routes[4], 'project', 4]]);
    return 'wall: 1 gym 1 wall, 7 routes';
  }

  // 同一面墙上好几批都没标拆线(忘了标拆线)—— 页面必须给出修正出口
  if (mode === 'forgot') {
    var f1 = addSet('蜂巢抱石', '主墙', 40, null, '过年前那批', [
      ['01', 3, 'red'], ['02', 4, 'blue'], ['03', 5, 'yellow'],
    ]);
    var f2 = addSet('蜂巢抱石', '主墙', 22, null, '二月换的,忘了标旧的那批拆了', [
      ['01', 4, 'green'], ['02', 5, 'orange'], ['03', 6, 'black'], ['04', 3, 'white'],
    ]);
    var f3 = addSet('蜂巢抱石', '主墙', 5, null, '最新一批', [
      ['01', 5, 'purple'], ['02', 6, 'red'], ['03', 7, 'blue'],
    ]);
    climb(2, '蜂巢抱石', [[f3.routes[0], 'flash', 1], [f3.routes[1], 'send', 3]]);
    climb(9, '蜂巢抱石', [[f2.routes[1], 'send', 4], [f2.routes[2], 'project', 5]]);
    return 'forgot: 3 batches on the same wall, none torn down';
  }

  // 日期存疑:一个在墙上(拆线日写坏)、一个已拆(拆线日早于上墙日)
  if (mode === 'suspect') {
    var bad = st.addRouteSet({
      gym: '岩时攀岩',
      wall: 'A 面',
      setDate: ago(9),
      teardownDate: '2026-13-40', // 写坏:读取时按「还在墙上」算
      note: '拆线日期是瞎填的',
    });
    var r1 = st.addRoute({ routeSetId: bad.id, label: '#01', grade: 4, holdColor: 'blue' });
    st.addRoute({ routeSetId: bad.id, label: '#02', grade: 5, holdColor: 'yellow' });

    var early = st.addRouteSet({
      gym: '创客攀岩',
      wall: 'C 面',
      setDate: ago(20),
      teardownDate: ago(35), // 拆线早于上墙
      note: '拆线日期比上墙还早,明显填反了',
    });
    st.addRoute({ routeSetId: early.id, label: '01', grade: 3, holdColor: 'green' });

    var ok = addSet('创客攀岩', '主墙', 6, null, '这批是正常的', [
      ['01', 3, 'red'], ['02', 4, 'blue'],
    ]);

    climb(3, '岩时攀岩', [[r1, 'send', 2]]);
    climb(1, '创客攀岩', [[ok.routes[0], 'flash', 1]]);
    return 'suspect: 1 live batch with malformed teardown, 1 torn-down batch with teardown < setDate';
  }

  if (mode === 'multi') {
    // 一面墙换了好几批(一个月内多次换线)
    var oldA = addSet('岩时攀岩', 'A 面', 46, 27, '上一期,已经拆了', [
      ['#01', 3, 'red'], ['#02', 4, 'blue'], ['#03', 5, 'yellow'],
    ]);
    var midA = addSet('岩时攀岩', 'A 面', 27, 6, '过渡期那批', [
      ['#01', 4, 'green'], ['#02', 5, 'orange'], ['#03', 6, 'black'], ['#04', 3, 'white'],
    ]);
    var curA = addSet('岩时攀岩', 'A 面', 6, null, '新的一批,难度拉满', [
      ['#01', 4, 'red'], ['#02', 5, 'blue'], ['#03', 6, 'yellow'], ['#04', 7, 'black'],
      ['#05', 8, 'green'], ['#06', 5, 'pink'],
    ]);

    // 一面墙:一批 62 条(极端数据)
    var big = [];
    for (var i = 1; i <= 62; i += 1) {
      big.push(['#' + pad(i), 2 + (i % 7), ['green', 'blue', 'yellow', 'orange', 'red', 'purple', 'pink'][i % 7]]);
    }
    var bigWall = addSet('岩时攀岩', 'B 面', 12, null, '比赛墙,一口气 62 条', big);

    // 填了预计拆线日(9 天后才拆,所以还在墙上)
    var planned = addSet('创客攀岩', '主墙', 20, -9, '月底要换,先把预计日期写上', [
      ['01', 3, 'blue'], ['02', 4, 'green'], ['03', 5, 'red'],
    ]);

    // 已经拆掉的墙
    var gone = addSet('创客攀岩', 'C 面', 60, 9, '拆了,线还在档案里', [
      ['01', 2, 'white'], ['02', 3, 'black'],
    ]);

    // 未来的批次(还没上墙)
    var future = st.addRouteSet({ gym: '岩时攀岩', wall: 'D 面', setDate: ago(-5), note: '下期预告' });

    // 一个月内的多次攀岩
    climb(1, '岩时攀岩', [
      [curA.routes[0], 'flash', 1], [curA.routes[1], 'send', 3], [curA.routes[2], 'project', 5],
    ]);
    climb(3, '岩时攀岩', [[bigWall.routes[4], 'send', 2], [bigWall.routes[5], 'send', 4], [curA.routes[1], 'send', 2]]);
    climb(6, '岩时攀岩', [[midA.routes[1], 'flash', 1], [midA.routes[2], 'project', 6]]);
    climb(9, '创客攀岩', [[gone.routes[0], 'send', 2], [planned.routes[0], 'flash', 1]]);
    climb(14, '岩时攀岩', [[bigWall.routes[8], 'send', 3], [bigWall.routes[9], 'project', 2]]);
    climb(21, '创客攀岩', [[planned.routes[1], 'send', 3]]);
    climb(34, '岩时攀岩', [[oldA.routes[0], 'send', 2]]);

    return 'multi: 4 walls, 62-route batch, multiple sets this month. future set: ' + future.id;
  }

  return 'unknown mode: ' + mode;
};
