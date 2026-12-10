# 复验记录:`fix/feel-stale`(改难度清空过期体感)

**复验人**:`sendit-6b`(评分与分析窗口)—— **独立复验,不是实施方**
**被验版本**:`52d238c` → 合并 `14649ab` → `v2-dev` `7d39217`
**结论**:**通过**。11 项浏览器实测全过,门禁全绿,13 条单测覆盖到位。

> 背景:我原本被要求写 `fix/feel-stale` 的方案,写完发现**实现已经合进 `v2-dev` 了**。
> 所以这份文档不是方案,是**复验记录** —— 方案里的判据直接拿来当验收清单用。

---

## 1. 门禁

```
tsc --noEmit        0 错误
vitest run          19 文件 / 392 用例全过
vite build          主包 472.58 kB(gzip 153.54),无 chunk 警告
```

`feelStale.test.ts` 单独 13 条用例。

---

## 2. 浏览器实测(375×812,`vite preview` 生产构建)

| # | 检查 | 结果 |
|---|---|---|
| 1 | 打开编辑器:原体感「偏硬」是选中态 | ✅ |
| 2 | 打开时没有「已清空」提示 | ✅ |
| 3 | 改难度后体感被取消选中 | ✅ |
| 4 | 出现「已清空」提示 | ✅ `难度改了，原有体感已清空，如需保留请重新选择。` |
| 5 | 保存后 `grade=6` 且 `feel` 已删除 | ✅ `feel === undefined` |
| 6 | 只改备注:体感保留为 `soft` | ✅ |
| 7 | 重选体感后提示消失 | ✅ |
| 8 | 保存的是新体感 `soft` + 新难度 7 | ✅ |
| 9 | 改回原难度:体感仍是清空的(已知边界) | ✅ 符合预期 |
| 10 | 编辑器打开时无横向溢出 | ✅ 0px |
| 11 | 控制台无 error / warning | ✅ `[]` |

---

## 3. 代码审查

实现**比我的方案更好**。我原本打算加一个 `feelAfterGradeChange(prev, next, feel)` 小函数,
实际实现把它做成了完整的编辑态状态机(`logic.ts`):

- `createClimbEditorState(climb)` —— 初始化
- `changeEditorGrade(state, grade)` —— 改难度:清空 feel、置 `feelClearedByGrade`
- `toggleEditorFeel(state, feel)` —— 选/取消体感,顺手清掉提示
- `toClimbEditPatch(state)` —— 编辑态 → `updateClimb` 的 patch

好处:状态转移全在纯函数里,组件只负责渲染。项目没有 DOM 测试环境
(`vite.config.ts:51` 是 `environment: 'node'`,只收 `src/**/*.test.ts`),
所以这个结构是**唯一能测到的写法**。

**覆盖到的边界**(13 条用例,比我方案里列的 5 条更全):

- 连续改多次难度(V4→V5→V6),提示保持显示不闪烁
- 重复点当前难度(V4→V4)不清空、不弹提示
- 原本没标体感 → 改难度不弹「已清空」提示
- 用户先手动取消体感再改难度 → 不弹提示
- 越界难度 clamp 后等于当前难度 → 视为无变更
- 集成:`updateClimb` 落库后 `gymFeelStats` 不再被污染

---

## 4. 已知边界(不是缺陷)

**改回原难度不会恢复体感。** V4 → V6 → V4,体感已经没了,要恢复得加「暂存」逻辑。
实现里有用例专门锁住这个行为(`改难度后再改回原难度(V4 → V6 → V4),已清空的 feel 不会凭空恢复`),
说明是有意为之,不是漏掉。

**历史脏数据不修。** 已经漂移的 feel 无法判断当时是哪个 grade,只能靠时间冲淡。

---

## 5. 一个 P3 小瑕疵:标点风格不一致

新提示用的是**全角逗号**:

```
难度改了，原有体感已清空，如需保留请重新选择。
```

而全项目 UI 文案用的是**半角逗号 + 半角冒号**:

```
体感不改难度:选「偏硬」,这条线还是 V4,评分也按 V4 算。
```

实测 `src/` 下全角逗号「，」总共只有 3 处,其中 2 处就是这条新提示。

**不影响功能,不影响可读性**,只是和周围文案不齐。要改的话一行的事,建议下次顺手带上,
不用为它单独开分支。

---

## 6. 复现

```bash
export PATH=$HOME/.local/node/bin:$PATH
git worktree add ../sendit-fsp chore/feel-stale-plan
cd ../sendit-fsp && ln -s ../sendit/node_modules node_modules
npx tsc --noEmit && npx vitest run && npx vite build
npx vite preview --port 5341 --strictPort --host 127.0.0.1
# 另开一个终端跑浏览器实测脚本(见交接里的 /tmp/feel-stale-verify.py 思路)
```
