# 改难度后体感过期修复 (`fix/feel-stale`)

**分支**：`fix/feel-stale`（基于 `origin/v2-dev` @ `ee5e97e`）  
**拍板方案**：`docs/handoff/data-quality.md` §3 选项 A —— 改难度时清空体感 + 提示重标，不动 `types.ts`、`store` 及备份格式。

---

## 1. 改动文件

| 文件 | 变更内容 |
|---|---|
| `src/features/log/logic.ts` | 新增纯状态与转移函数：`ClimbEditorState`、`createClimbEditorState`、`changeEditorGrade`、`toggleEditorFeel`、`toClimbEditPatch`。 |
| `src/features/log/ClimbEditor.tsx` | 用 `createClimbEditorState` 管理编辑态；在 `GradeChips` 的 `onChange` 事件中走 `changeEditorGrade`（绝不在 render / `useEffect` 写死清空），改难度后允许同次编辑立即重选新体感且提示自动消失。 |
| `src/features/log/ClimbEditor.module.css` | 新增 `.feelClearedNote` 样式：左侧 `--c-orange` 提示条 + `--c-orange-dark` 文案（在 `--c-paper` 浅底上对比度 5.26:1，满足 WCAG AA ≥4.5）。 |
| `src/features/log/feelStale.test.ts` | 新增 13 条单测与集成测试（10 条纯逻辑状态转移 + 3 条 `useStore.updateClimb` + `gymFeelStats` 端到端集成）。 |

`src/types.ts`、`src/store/`、备份导入导出均**未改动**。

---

## 2. 状态转移规则

- **难度变动且原本 `feel !== null`**：`feel` 置为 `null`，`feelClearedByGrade = true`，在体感区下方显示 `role="status"` 提示：「难度改了，原有体感已清空，如需保留请重新选择。」
- **同次编辑立即重选新体感**：点选「偏软 / 相当 / 偏硬」走 `toggleEditorFeel`，`feel` 更新为新值，`feelClearedByGrade` 复位为 `false`（提示立即消失），保存时新体感落库。
- **重选后再改难度**：因 `feel !== null`，再次清空并重新提示。
- **连续改难度（V4 → V5 → V6）**：保留 `feelClearedByGrade = true`，避免提示在第二次点击时闪烁消失。
- **原本 `feel === null`（未标体感或用户先手动取消）**：改难度不弹「已清空」提示。
- **重复点击当前相同难度（V4 → V4）或只改非难度字段（attempts / result / name / note / holdColor）**：完整保留原有 `feel`，不弹提示。
- **落库清理**：`toClimbEditPatch` 在 `feel === null` 时传入 `feel: undefined`，经 `store.updateClimb` → `normalizeClimb` 删键，旧体感不再进入 `gymFeelStats`。

---

## 3. 变异测试记录（红 → 绿）

为了证明新增单测真正覆盖「改难度清空体感」逻辑，临时将 `src/features/log/logic.ts` 的 `changeEditorGrade` 中 `feel: null` 改坏为 `feel: state.feel`：

### 变异态（预期红）

```text
npx vitest run src/features/log/feelStale.test.ts

 ❯ src/features/log/feelStale.test.ts (13 tests | 6 failed)
   × 原本有 feel,改难度后清空 feel 并置 feelClearedByGrade = true
     AssertionError: expected 'hard' to be null
   × 改难度清空后,同一次编辑允许立即重新选中新难度下的体感,且提示自动消失
     AssertionError: expected 'hard' to be null
   × 重选体感后再次改难度,新体感同样会被清空并重新提示
     AssertionError: expected 'soft' to be null
   × 连续改多次难度(V4 → V5 → V6)时,已清空提示保持显示不闪烁消失
     AssertionError: expected 'fair' to be null
   × 改难度后再改回原难度(V4 → V6 → V4),已清空的 feel 不会凭空恢复
     AssertionError: expected 'hard' to be null
   × V4 标了偏硬 → 改为 V6 直接保存:落库 feel === undefined 且不再污染岩馆体感统计
     AssertionError: expected 'hard' to be undefined

 Test Files  1 failed (1)
      Tests  6 failed | 7 passed (13)
```

### 恢复后（预期绿）

```text
npx vitest run src/features/log/feelStale.test.ts

 ✓ src/features/log/feelStale.test.ts (13 tests)

 Test Files  1 passed (1)
      Tests  13 passed (13)
```

---

## 4. 真实浏览器验证（Playwright 375×812，端口 5202）

启动 `npx vite preview --port 5202 --host 127.0.0.1 --strictPort --bypass-lock`，在 375×812（`device_scale_factor=2`）实测全部 4 个交互场景：

1. **带 `feel: 'hard'` 线路改难度 V4 → V6 直接保存**：3 个体感按钮全部变为 `aria-pressed="false"`，出现提示「难度改了，原有体感已清空，如需保留请重新选择。」；保存后 `localStorage['sendit.v1']` 中该线路 `grade === 6` 且不含 `feel` 键（`undefined`）。
2. **带 `feel: 'hard'` 线路改难度 V4 → V6 后同次重选「偏软」保存**：改难度后提示出现，立即点「偏软」后 `aria-pressed="true"` 且提示消失；保存后落库 `grade === 6, feel === 'soft'`。
3. **带 `feel: 'hard'` 线路仅改备注不改难度**：无提示，「偏硬」保持选中；保存后落库 `grade === 4, note === '右脚踩稳', feel === 'hard'`。
4. **原本无 `feel` 线路改难度 V4 → V6**：无「已清空」提示，保存后 `grade === 6` 且不含 `feel` 键。
5. **布局与无障碍检查**：
   - Console error / warning：`0`（`[]`）
   - 横向溢出：`0`（编辑态、提示出现态、`/insights` 页均 `scrollWidth <= innerWidth`）
   - 触摸目标：体感按钮 `107×56`、难度 chips `47–50×44`、底部删除/保存按钮 `165×48`（全部 ≥44px）

---

## 5. 门禁结果

- `npx tsc --noEmit`：0 错误
- `npm test`：19 个测试文件，**392 / 392 通过**（基线 379 + 新增 13）
- `npm run build`：0 warning，主包 `dist/assets/index-*.js` **472.58 kB**（gzip 153.54 kB，基线 470.93 kB，增量 +1.65 kB，远低于 500 kB 红线）
