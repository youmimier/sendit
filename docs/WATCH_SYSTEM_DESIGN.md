# 岩记 · SEND IT. 智能攀岩手表联动系统架构设计

> **版本**：V8.0（智能手表闭环生态）
> **目标**：实现「手表选岩馆/选线/极速打卡 → 自动采集时长/心率/热量/爬升 → 手机端幂等去重同步 → 自动关联岩馆/线路/视频 → 本地 AI 动作分析、成长评估与完整战报」的端到端无缝闭环，同时务实兼容 Apple Watch、Garmin 佳明、COROS 高驰、Wear OS（小米/OPPO/Pixel）及华为手表（HarmonyOS）的真实接口能力与限制。

---

## 1. 全链路闭环架构

```mermaid
flowchart LR
    subgraph W["手表端（攀爬全程不碰手机）"]
        W1["选岩馆 / 地理围栏建议"]
        W2["选在墙线路 / 项目线 / V 级"]
        W3["单手极速打卡<br/>+1 尝试 / 完攀 / FLASH / 在磨"]
        W4["自动体能采集<br/>时长 · 心率 · 热量 · 爬升"]
        W1 --> W2 --> W3
        W4 -.实时绑定时间戳.-> W3
    end

    subgraph T["多品牌传输层（分级适配）"]
        T1["Tier 1 原生/表端 PWA<br/>WatchConnectivity · Data Layer · BroadcastChannel"]
        T2["Tier 2 BLE 心率广播 + 快捷指令<br/>GATT 0x180D · iOS Shortcuts Deep-Link"]
        T3["Tier 3 赛后标准文件解析<br/>.TCX · .GPX · .CSV · .JSON"]
    end

    subgraph P["手机端（幂等整理与关联中心）"]
        P1["幂等指纹去重引擎<br/>syncFingerprint + climb dedupe"]
        P2["智能合并引擎<br/>合并体能 + 补充不重复线路"]
        P3["视频时间轴自动关联<br/>file.lastModified ↔ session/climb"]
        P4["离线存储 & 云端/跨端备份<br/>localStorage + IndexedDB + JSON 墓碑合并"]
        P1 --> P2 --> P3 --> P4
    end

    subgraph AI["AI 攀岩教练与战报引擎"]
        A1["智能整理<br/>热身曲线 · 有效密度 · 心率区间 Z1-Z5"]
        A2["动作与发力诊断<br/>失误模式 · 体感偏差 · 休息节律 · 视频节奏"]
        A3["成长评估雷达<br/>上限突破 · 读线一击 · 续航耐力 · 攻坚韧性"]
        A4["完整攀岩报告 & 可分享战报"]
        A1 --> A2 --> A3 --> A4
    end

    W3 --> T
    W4 --> T
    T --> P1
    P4 --> AI
```

---

## 2. 多品牌手表能力矩阵与分级兼容策略

不同手表平台在**表端第三方 App 权限、后台传感器访问、BLE 广播、健康数据导出**上存在本质差异。强行要求所有品牌跑同一套协议会导致生态割裂，因此本系统采用 **3 层分级适配（Tier 1 / Tier 2 / Tier 3）**：

| 品牌 / 平台 | 硬件与系统真实限制 | 推荐联动层级 | 选线/打卡方式 | 运动数据采集方式 | 同步通道 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Apple Watch**<br/>(watchOS 10+) | 独立 App 强，HealthKit 封闭在原生 App 内，Web 无直接 HealthKit API；支持快捷指令自动化 | **Tier 1 / 2** | 原生 watchOS 伴侣端（WatchConnectivity）或 PWA 表端 `/watch`；散场快捷指令自动拉起 | Watch 体能训练「攀岩」采集心率/热量，或 HeartCast/ECHO 转发 BLE 0x180D | 原生 `transferUserInfo` / 快捷指令 Deep-Link (`/log?watch=apple...`) / HealthFit `.gpx` |
| **Garmin 佳明**<br/>(Fenix / Forerunner / Instinct) | 内置原生「抱石/室内攀岩」模式可记 V 级；支持原生 **BLE 心率广播**；Connect IQ (Monkey C) 内存受限（~64–128KB） | **Tier 1 / 2 / 3** | 表端直接开佳明抱石模式或连接岩记 `/watch` 表端接收实时心率 | 开启「广播心率」直连 Web Bluetooth `0x180D`；或结束导出 `.tcx` / `.gpx` | BLE 实时流 / Garmin Connect 导出 `.tcx` `.gpx` / Connect IQ JSON |
| **COROS 高驰**<br/>(PACE / APEX / VERTIX) | 气压计高度爬升极准，原生支持抱石计时与 **BLE 心率广播**；第三方表端 App 生态受限 | **Tier 2 / 3** | 高驰开「抱石」+ 心率广播联动 `/watch`，或赛后 15 秒速记 V 级 | 气压计累计爬升 + BLE 0x180D 心率广播 / 赛后 `.tcx` `.gpx` | BLE 实时心率 + `.tcx` / `.gpx` 无损解析 |
| **Wear OS**<br/>(Pixel / 三星 / 小米 Watch 2 / OPPO Watch X) | 支持独立表端 App、Health Services API、Tile 磁贴、部分支持浏览器 PWA | **Tier 1 / 2** | 表端 PWA `/watch` 或 Wear OS Compose 独立端（大按钮 + 旋钮选 V 级） | Health Services 实时 HR/kcal，或 BLE 心率广播 | Wearable Data Layer API / BroadcastChannel / Deep-Link |
| **华为手表**<br/>(HarmonyOS GT / Watch 4) | GT 系列为 Lite Wearable，第三方 App 内存与后台受限；运动健康导出需经华为健康/第三方桥接 | **Tier 2 / 3** | 手表开「攀岩」自动记录生理数据 + 散场 15 秒速记 / `/watch` 辅助 | 华为手表光学心率 + 热量；部分型号支持心率广播 | 导出 `.tcx` / `.gpx` / `.csv` + 快捷导入 |

> **关键设计原则**：所有品牌最终都归一到同一套 **`WatchSessionPacket`** 标准数据包进入手机端去重与 AI 分析管线，确保上游硬件差异对下游数据资产零污染。

---

## 3. 表端交互状态机（镁粉手单手盲操设计）

攀岩时双手沾满镁粉、前臂泵臂、注意力集中在岩壁上，手表端必须遵守 **「三零原则」**：**零键盘输入、零多层嵌套菜单、零小目标误触（所有触控区 `≥ 48px`，主确认键占据屏幕下半区）**。

```mermaid
stateDiagram-v2
    [*] --> SelectGym: 启动手表模式
    SelectGym --> SelectRoute: 1 次点击选岩馆<br/>(优先最近岩馆 / 地理围栏)
    SelectRoute --> ReadyToClimb: 选在墙线路 / 在磨项目 / V 级+色标
    ReadyToClimb --> OnWall: 点「开始上墙」或直接打卡
    OnWall --> Resting: 点「+1 尝试」<br/>自动启动 90s 休息倒计时
    OnWall --> LoggedSend: 点「完攀 SEND」<br/>(若尝试=1 自动升格 FLASH)
    OnWall --> LoggedFlash: 点「⚡ FLASH」<br/>(强制 1 次完攀)
    Resting --> OnWall: 休息结束 / 再次上墙
    Resting --> LoggedProject: 点「☆ 标为在磨」<br/>记录累计尝试数
    LoggedSend --> SelectRoute: 震动反馈 + 自动快照当前心率
    LoggedFlash --> SelectRoute: 双连震动反馈 + FLASH 荣誉标记
    LoggedProject --> SelectRoute: 归入项目线列表
    SelectRoute --> SyncSummary: 点「结束并同步」
    SyncSummary --> [*]: 生成幂等数据包 → 手机同步 + AI 战报
```

### 表端防误触与极速判定规则
1. **自动 FLASH 推断**：用户点击「完攀 SEND」时，若当前线路 `attempts <= 1`，系统自动规范化为 `result = 'flash', attempts = 1`（与 store 的 `normalizeClimb` 不变量一致）。
2. **尝试累加 + 自动休息计时**：每次点击 `+1 掉线/尝试`，尝试数递增且自动开启休息计时器（默认 90 秒参考线），避免泵臂盲目连刷导致掉线。
3. **生理快照随线路落盘**：每条线路完攀/掉线落盘瞬间，同步捕获当时的实时心率 `hrAtClimb` 与上一条线路间隔 `restSec`，供赛后 AI 分析「心率与完攀率的关系」。

---

## 4. 数据模型与幂等去重同步协议

### 4.1 扩展数据模型（完全向下兼容 V1/V2/V3 备份）

在 `Session.watch` (`WatchMetrics`) 上以**纯增量可选字段**扩展：

```ts
export interface WatchMetrics {
  source: 'apple' | 'garmin' | 'coros' | 'huawei' | 'other';
  avgHr?: number;
  maxHr?: number;
  calories?: number;
  elevationGainM?: number;
  durationSec?: number;
  activityName?: string;
  /** 幂等去重指纹：source:startBucket5m:durationBucket5m:gymNorm */
  syncFingerprint?: string;
  /** 蓝牙心率 / 表端采集的降采样心率时间轴（最多 48 点，紧凑存储） */
  hrTimeline?: Array<{ offsetSec: number; bpm: number }>;
  /** 同步来源通道标识 */
  syncChannel?: 'watch-mode' | 'ble' | 'file' | 'shortcut';
}
```

在 `Climb` 上增量可选字段（用于精确去重与生理归因）：

```ts
export interface Climb {
  // ...既有字段不变
  /** 手表端生成的稳定事件 ID，用于重试/多通道同步时严格去重 */
  watchClimbId?: string;
  /** 该条线路记录瞬间的心率快照 (bpm) */
  hrAtClimb?: number;
  /** 距离上一条线路的休息间隔 (秒) */
  restSec?: number;
}
```

### 4.2 三级防重复机制（保证记录绝不重复）

用户在现实中极易发生以下重复同步场景：
- 同一份 `.tcx` 文件不小心导入两次；
- 快捷指令自动拉起了一次，回家后又导了一次 HealthFit `.gpx`；
- 攀爬中用手机手动记了 3 条线，同时手表记了心率 + 2 条线。

系统通过 **`findWatchSyncConflict()` + `mergeWatchSession()`** 实现三级幂等保障：

1. **L1 场次指纹精确匹配（Exact Duplicate）**：
   - 计算 `syncFingerprint = "${source}:${Math.round(startedAt / 300_000)}:${Math.round(durationSec / 300)}:${normalizeGym(gym)}"`。
   - 若已存在同 `syncFingerprint` 场次，直接判定为 `duplicate`：绝不新建重复场次；仅在本次携带了尚未合入的新线路时，按 L3 增量补齐线路。
2. **L2 时间窗口重叠智能合并（Overlap Smart Merge）**：
   - 若同日期存在与手表运动时段重叠（允许前后 `±30 分钟` 缓冲，例如手机先开场、手表晚 5 分钟按开始）的既有场次，判定为 `overlap`：
   - 保留手机既有线路与备注，**合并补全手表体能指标（心率/热量/爬升/心率曲线）**，并将手表新记线路经 L3 去重后增量追加。
3. **L3 线路级去重（Climb-Level Deduplication）**：
   - 优先比对 `watchClimbId` 完全一致则跳过；
   - 否则比对「同 `grade` + 同 `result` + 同 `routeId/name` + `createdAt` 间隔 `≤ 90 秒`」，命中即视为同一条线路，避免「手表和手机同时点了一下」产生双倍计数。

---

## 5. 视频时间轴自动关联引擎

攀岩者通常用手机架三脚架拍完攀视频，事后相册里散落 5~15 段未命名视频。本系统提供**零人工拖拽的时间轴自动匹配**：

1. **场次级窗口匹配**：读取视频拍摄时间 `videoTs = clip.createdAt`（或批量导入相册文件时的 `file.lastModified`），若落在 `[session.startedAt - 10min, session.endedAt + 15min]` 内，自动归属到该场次与对应岩馆。
2. **线路级精准挂靠**：在场次所有线路中寻找 `Math.abs(videoTs - climb.createdAt)` 最小且 `≤ 8 分钟` 的线路；若线路带有 `routeId`，自动继承岩馆换线日历中的线路名称、色标与 V 级。
3. **批量回溯整理**：详情页提供「自动关联视频 / 批量选相册视频按时间归位」，手机端拍完所有视频后一键全选导入，自动对号入座到每条线路下方。

---

## 6. AI 智能整理、动作分析与成长评估引擎

为保证**离线可用、零隐私外泄、零延迟且不依赖付费云端 API**，系统在 `src/lib/aiCoach.ts` 构建了确定性领域智能分析引擎（同时输出结构化 JSON，未来若接入云端多模态视觉模型可直接作为上下文 Prompt 增强层）：

1. **智能数据整理**：
   - 自动拆分场次阶段：**热身段（前 25%）→ 巅峰攻坚段（中 50%）→ 耐力收尾段（后 25%）**；
   - 基于手表心率自动划分 **Zone 1–5 强度区间分布**（估算最大心率 `HRmax = max(190, session.maxHr + 5)`），识别「低心率技术流」vs「高心率无氧泵臂流」。
2. **动作与发力诊断（Movement & Execution Diagnostics）**：
   - **读线与爆发效率**：分析 Flash 率与平均尝试次数（`attempts / send`）。如 `Flash率 ≥ 45%` 提示读线准确、脚法稳健；如高 V 级平均尝试 `> 3.5` 且高心率，诊断为「难点 Beta 解读/指力耐力瓶颈」，给出针对性训练处方。
   - **间歇恢复节律**：结合线路时间戳间隔与心率曲线，检测「连刷不歇（间隔 < 60s 且掉线率陡升）」或「冷身过久（间隔 > 8min）」，给出科学休息窗口建议（高难线建议 2~3 分钟充分磷酸原恢复）。
   - **体感校准分析**：结合用户标注的 `soft / fair / hard` 体感与视频片段时长（长视频通常对应耐力/平衡型线路，短视频对应爆发/动态线路），识别个人风格偏科。
3. **四维成长评估雷达（对比近 30 天 & 历史基线）**：
   - **上限突破（Peak）**：本场最高完攀 V 级对比历史最佳及近 30 天均值；
   - **一击读线（Flash）**：本场 Flash 率对比历史均值变化（Δ%）；
   - **续航效率（Endurance）**：单位小时有效完攀数 + 同难度心率效率（若有手表数据）；
   - **攻坚韧性（Grit）**：多次尝试后最终完攀的转化率与项目线推进。
4. **完整攀岩战报**：汇总生成「总评分（0–100）+ 称号标签 + 核心亮点 + 动作诊断 + 下次训练处方」，内置于 `SessionDetail` 详情页与手表同步完成直达页，并支持一键复制纯文本战报分享。

---

## 7. 线上工程落地映射（岩记 · SEND IT.）

| 系统模块 | 代码文件 | 职责 |
| :--- | :--- | :--- |
| 数据契约扩展 | `src/types.ts` | 增量扩展 `WatchMetrics`（指纹/心率曲线/通道）与 `Climb`（`watchClimbId`/`hrAtClimb`/`restSec`） |
| BLE 心率采集 | `src/lib/watchBle.ts` | Web Bluetooth 标准心率服务 `0x180D` / `0x2A37` 实时连接、解析与断线清理 |
| 幂等去重与视频匹配 | `src/lib/watchSync.ts` | `computeWatchFingerprint`、三层去重合并决策、视频时间轴自动匹配 |
| AI 攀岩报告引擎 | `src/lib/aiCoach.ts` | 阶段拆分、心率区间、动作诊断、四维成长评估、训练处方与文本战报生成 |
| 表端实时打卡模式 | `src/pages/WatchMode/index.tsx` | `/watch` 独立懒加载表盘交互页（选岩馆 → 选在墙线/项目/V级 → 极速打卡 + 实时 BLE/模拟心率 + 休息倒计时 + 一键同步） |
| 手表联动工作台 | `src/features/watch/WatchSyncSheet.tsx` | 3 合 1 工作台（表端入口 & 品牌兼容矩阵 / 去重导入 & 智能合并 / 快捷指令自动化） |
| 场次详情 & AI 战报 | `src/features/report/AiClimbingReport.tsx` + `src/pages/SessionDetail/index.tsx` | 展示心率曲线、视频一键时间轴关联、完整 AI 动作分析与成长战报 |
