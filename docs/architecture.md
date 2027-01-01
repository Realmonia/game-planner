# 桌面规划器的技术架构

[项目首页](../README.md) · [操作指南](planner.md) · [数据与存储](p4/model.md) · [决策记录](decisions.md) · [开发计划](roadmap.md)

桌面版是一个在浏览器里运行的 React 与 TypeScript 应用。Vite 将本体规则、资料和界面打包为可离线打开的 `dist/index.html`。规划、校验和本机保存无需服务器、账号或游戏存档。下文以 v0.4.0 为基础，单独标出[主线新增、尚未发版的操作](planner.md#步骤排序与进度回退)。

## 从一个目标到执行清单

假设玩家想在碎星拉塔恩战前拿到尸山血海。正常取得这把武器需要先进入王城。碎星可以提供一枚大卢恩，但这次得先凑齐另外两枚。规划器分别检查路线是否可走、装备能否按时取得、进场时是否能用。完整例子见[反常规路线](p4/model.md#先看一条反常规路线)。

```mermaid
flowchart TD
  Goals["目标、偏好、手排与配装"] --> Solve["推导候选路线"]
  Rules["本体行动与条件"] --> Solve
  Solve --> Check["从新周目起点逐步校验"]
  Check -->|前置冲突| Error["指出受阻步骤与原因"]
  Check -->|前置满足| Replay["回放战斗与补给"]
  Sources["装备来源与材料数量"] --> Replay
  Replay --> View["规划图、缺口与清单"]
```

1. [周目界面](../src/journey/app.tsx)收集输入。[目标推导](../src/journey/goals.ts)把必达目标与[配装前置](../src/journey/kitPlan.ts)合并，调用[通用求解器](../src/core/progression.ts)。先求一段不打碎星也能取武器的路线，再从这段结束时的状态继续求解。手动排除限制候选范围，尽量避免夜战等偏好只影响取舍。
2. [周目模型](../src/journey/model.ts)的 `project` 从新周目起点按所选顺序回放。它调用[路线校验](../src/games/elden-ring/draft.ts)，逐步检查前置，核对末步是否已覆盖必达目标。王城只计算当时已经取得的不同大卢恩。已发生、未发生、未知三种事实中，未知不能补足计数。
3. [战前回放](../src/planning/ledger.ts)依次处理取材、强化和战斗。武器共用库存，一次性来源不能重复领取。先计算入场状态，再记战后奖励。[战前检查](../src/planning/readiness.ts)会标出握法、属性、强化等缺口，便于调整。正式规划不计算卢恩，也不自动加点。
4. 同一次回放生成[规划图](../src/journey/RouteGraph.tsx)、战前信息和清单所用的数据。地图位置表示地区，连线表示候选前置，清单按实际排定的顺序分段。切换[关键节点与全部节点](../src/journey/graphScope.ts)只改变显示。判断多选、截止与暂停条件仍需查看节点规则。

## 模块边界

| 入口 | 负责什么 | 边界 |
| --- | --- | --- |
| [core](../src/core/progression.ts) | 对行动 ID、条件与状态求值，搜索和回放一次性里程碑 | 具体 Boss、物品与游戏版本由游戏模块提供 |
| [games/elden-ring](../src/games/elden-ring/progress.ts) | 组合[剧情规则](../src/games/elden-ring/story.ts)、[地区](../src/games/elden-ring/world.ts)与[装备获取条件](../src/games/elden-ring/equipment.ts)等本体资料供规划使用 | 地理连接和行动前置分别建模，能到某地不保证奖励仍可取得 |
| [journey](../src/journey/model.ts) 与 [planning](../src/planning/ledger.ts) | 前者组织周目、生成步骤与清单，后者回放战前配装和补给，两者都包含法环专属逻辑 | 只在已收录的规则与来源内检查可行性，不保证全局最优 |
| [会话](../src/journey/session.ts)与[方案库](../src/PlanTools.tsx) | 管理本机草稿、独立副本、导入预览和文件下载 | [文件格式与校验](../src/storage/plans.ts)独立于界面状态，载入时按当前规则重新计算 |

[数据检查](../scripts/check-data.mjs)与[分区核对](../scripts/check-story.mjs)在开发和构建验证时检查引用与覆盖清单。离线页面使用随包发布的数据。资料清单通过校验只说明已收录内容符合相应检查，已知分歧见[范围与缺口](p4/coverage.md)。

## 哪些操作会改动草稿

- **改线和试排。** 预览时保留当前方案，采用后更新草稿。v0.4.0 可调整战斗顺序。主线的[步骤排序](../src/journey/stepOrder.ts)还允许移动非战斗编号步骤，按原有步骤集合重放。新增前置冲突、资源缺口、手排失效或勾选丢失会阻止应用。把学院辉石钥匙移到红狼之后就是一个[反例](../tests/step-editor-browser.mjs)。
- **返回和撤销。** 顶栏「返回」只切换浏览位置。「撤销操作」从内存恢复编辑前的状态，刷新后撤销历史清空。
- **清单回退。** 主线把[勾选快照](../src/journey/runHistory.ts)随当前草稿暂存在本机。可预览和恢复旧勾选，保留当前路线和配装。不能恢复其中任一项时，整次回退都不能应用。
- **另存和换设备。** 命名方案与导出文件只保存规划输入。导入时先[校验并重建周目](../src/journey/files.ts)，确认后才替换草稿。旧版中途开局不能作为零进度方案载入。[存储说明](p4/model.md#数据存在哪里)列出容量、兼容和失败恢复办法。

## 历史设计与后续范围

[P1.5 原型](progression.md)中的「实玩记录」和早期[强化样例](build.md)中的收支试算用于检验规则。旧界面已移除。`dist/observe.html` 是[自愿核对实机读数](p3/verification.md#怎样对照实机)的独立工具，不向周目写入进度。

当前清单只记录玩家勾选。用计划外的战斗、装备和库存建立实际快照，再重算未完成路线，属于 [P5.3–P5.4](roadmap.md#p5-status)。[可选存档读取](roadmap.md#p7-status)另行评审。跨游戏的公共接口等[其他游戏有实际需求](roadmap.md#后续游戏的进入条件)后再提取。
