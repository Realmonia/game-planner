# P0 · 上游项目与复用评估

[首页](../../README.md) · [验收样例](scenarios.md) · [决策记录](../decisions.md)

调研快照为 2026-12-23。下文 GitHub 文件链接固定到本次读取的完整提交，便于回查。对项目进行了源码、测试文件、许可证和文档的静态审阅，并在内存中解析了 QuestBro 的法环样例。没有构建或运行上游应用，未对路径质量、线上服务可用性或发行版本兼容性做保证。

## 先读结论

最接近产品的是 **QuestBro**，最值得借鉴的地图路由实现是 **Guidance of Grace**。两者都把复杂问题拆成了可研究的小块。直接采用其中一套会分别失去数值消耗的表达能力，或缺少行动沿途改变状态的语义。建议先实现一套小型、可解释的逐步检查器。图形显示和结构校验交给成熟库。

| P0 结论 | 对象 | 具体边界 |
| --- | --- | --- |
| 优先试用现成依赖 | Cytoscape.js、Ajv | 图形交互、导入结构校验。使用发布包，尚未安装 |
| 延后按需引入 | Graphology 和 shortest-path | 只在需要独立于 UI 的批量寻路时评估，避免两套图长期同步 |
| 可考虑按许可移植小部分 | QuestBro、Elden Ring Tracker、Celer | 优先参考规则、测试场景与格式。移植前先证明比独立实现更省维护 |
| 参考设计 | Guidance of Grace、PopTracker、Path of Building、PDX Tools | 不把它们作为运行时依赖，不复制游戏数据 |
| 候选数据工具 | ERDB | P3 验证物品 ID 与数值，保留离线路径，单独核查生成物来源 |
| 排除打包 | SoulsRandomizers、授权不清的代码及素材 | 不随产品发布，不作为核心数据来源 |

## 1. QuestBro · 多目标与冲突检测

[项目说明](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/README.md) · [Apache-2.0](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/LICENSE) · [实际法环样例](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/data/games/elden-ring.json)

**相似度最高。** 项目将动作、目标、优先级、禁止前置与玩家进度放在一个模型中。共享逻辑采用 Kotlin，桌面另有 [SAT 实现](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/src/desktopMain/kotlin/com/questbro/sat/SATGameActionGraph.kt)。下列观察限定在本次审阅的公共逻辑，不能外推为所有平台的完整行为。

- [条件引擎](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/src/commonMain/kotlin/com/questbro/domain/PreconditionEngine.kt#L5-L39)递归求值，背包由已完成动作的奖励集合派生。能表示持有和互斥，无法在这个集合中区分一块和两块锻造石，或一次消耗前后。
- [路径搜索](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/src/commonMain/kotlin/com/questbro/domain/GameActionGraph.kt#L318-L344)用行动 ID 记录已访问项。[多目标路径](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/src/commonMain/kotlin/com/questbro/domain/GameActionGraph.kt#L504-L528)先合并行动再按依赖排序。我们的条件可能随资源和任务窗口变化，同一行动在不同状态下意义不同。即使拿到候选顺序也需逐步回放。
- [行动对目标的影响](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/src/commonMain/kotlin/com/questbro/domain/GameActionGraph.kt#L417-L434)适合转成编辑器中的预警。需要额外区分“其中一个获取来源失效”与“全部已知来源失效”。对于 `(A 且未做 B) 或 C`，完成 B 后若 C 仍成立，不能把目标判死。
- [数据完整性测试](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/src/commonTest/kotlin/com/questbro/data/GameDataValidationTest.kt#L54-L315)和[冲突测试](https://github.com/AplusKminus/QuestBro/blob/7752ac4a92bff7c0579a233b38ebb1e6ad9b0a60/src/commonTest/kotlin/com/questbro/domain/ConflictDetectionTest.kt#L99-L296)值得优先参考。迁移测试意图，新增可重访区域、替代入口和实际进度不可回退用例。

**实读数据。** 对上述 JSON 统计得 19 个行动、14 个物品。递归遍历行动前置，共 21 个必需行动引用、4 个禁止行动引用、5 个 AND、2 个 OR、1 个恒真节点。样例中没有物品前置节点。按行动前置和奖励 ID 检查未发现悬空引用。数据规模适合研究表示法，远不足以支持法环全流程。样例将要塞行动作为升降机前置，我们应记录符节本身，允许导入已持有符节的进度。

**复用建议。** 保留行动与目标分类，借鉴测试清单。采用独立的 TypeScript 条件求值与数量账本。若将来需要兼容其数据，提供只读转换器，明确标记无法映射的地点、数量和证据，避免混入正式包。

## 2. Guidance of Grace · 地点与物品路由

[项目说明](https://github.com/yeager-j/elden-router/blob/6c639e07b115477167be5659c7d12713440b3822/README.md) · [路由依赖](https://github.com/yeager-j/elden-router/blob/6c639e07b115477167be5659c7d12713440b3822/packages/routing/package.json) · [设置和边元数据](https://github.com/yeager-j/elden-router/blob/6c639e07b115477167be5659c7d12713440b3822/packages/routing/src/types.ts#L60-L80)

- [建图和过滤](https://github.com/yeager-j/elden-router/blob/6c639e07b115477167be5659c7d12713440b3822/packages/routing/src/graph.ts#L57-L132)建立多重图，按传入的设置过滤边，保存被剔除的原因。[边条件](https://github.com/yeager-j/elden-router/blob/6c639e07b115477167be5659c7d12713440b3822/packages/routing/src/utils/graph-utils.ts#L174-L242)覆盖旗标、Boss、技巧、物品和任务。适合回答当前条件下哪条连接受阻。
- [候选目的地与权重](https://github.com/yeager-j/elden-router/blob/6c639e07b115477167be5659c7d12713440b3822/packages/routing/src/graph.ts#L146-L190)从宁姆格福出发，处理一物多地。所读实现中允许任意 Boss 时回调权重为零，其他情形按所需 Boss 数加权，再按路径边数比较目的地。这个目标函数不能当作旅行时间，也不能据此宣称保证最少步数。
- 对我们的启发是将同一地点对之间的不同入口分开记录，为每条边分配 ID。玩家从当前落点出发。每一步改变背包或旗标后都需重查后续边。允许特殊技巧应落实到具体地点。

**授权状态。** 在固定提交检查根目录 LICENSE、LICENSE.md、LICENSE.txt、README 及路由包清单，未确认可复用授权。按[未指定许可的处理原则](https://choosealicense.com/no-permission/)只研究方法。Graphology 有独立许可，可直接评估其上游包。

## 3. 周目文件与贡献体验

| 项目与证据 | 值得采用 | 本项目的改动 |
| --- | --- | --- |
| Elden Ring Tracker · [MIT](https://github.com/Evendyce/Elden-Ring-Tracker/blob/5a3625f02ef4a56a773e1309b1c5a2b800102a59/LICENSE) · [暂停维护说明](https://github.com/Evendyce/Elden-Ring-Tracker/blob/5a3625f02ef4a56a773e1309b1c5a2b800102a59/README.md#L4-L31) · [路线清单](https://github.com/Evendyce/Elden-Ring-Tracker/blob/5a3625f02ef4a56a773e1309b1c5a2b800102a59/public/data/manifest.json) · [进度导入导出](https://github.com/Evendyce/Elden-Ring-Tracker/blob/5a3625f02ef4a56a773e1309b1c5a2b800102a59/public/app.v5.js#L211-L220) | 清单发现路线、分阶段浏览、按路线保存勾选状态 | 现有导出关注 STATE。我们将可编辑计划和实玩进度拆成两种文件。同一模板的两个周目使用独立实例 ID |
| PopTracker · [GPL v3 文本](https://github.com/black-sliver/PopTracker/blob/90f9e28fd4e1bea9e298b843e8c65f8c47b42888/LICENSE) · [包与变体](https://github.com/black-sliver/PopTracker/blob/90f9e28fd4e1bea9e298b843e8c65f8c47b42888/doc/PACKS.md#L1-L43) · [访问规则](https://github.com/black-sliver/PopTracker/blob/90f9e28fd4e1bea9e298b843e8c65f8c47b42888/doc/PACKS.md#L502-L519) | 包清单、规则引用、计数、区分可查看和可取得、特殊通路 | 数据贡献者写声明式规则。首版分享文件不提供 Lua 脚本入口。未知证据、个人禁用和地理不可达分别显示 |
| Celer · [MIT](https://github.com/Pistonight/celer/blob/596f0d4caa8e4418094d945f25a3ac8008843d70/LICENSE) · [路线分段与打包诊断](https://github.com/Pistonight/celer/blob/596f0d4caa8e4418094d945f25a3ac8008843d70/packages/celer-lib/src/api/mod.rs#L11-L35) · [计数器与分段](https://celer.pistonite.org/docs/route/counter-and-splits) | 作者维护的章节和步骤与最终显示分离，允许一次返回多条诊断 | 保留章节和稳定步骤 ID。损坏的草稿可预览，未通过检查时不显示“可执行”。计时留到 P6 |
| Path of Building Community · [MIT 及第三方声明](https://github.com/PathOfBuildingCommunity/PathOfBuilding/blob/440bbac6f362c08eaa53d3488f64f2a9e95ee645/LICENSE.md) · [Build 版本读写](https://github.com/PathOfBuildingCommunity/PathOfBuilding/blob/440bbac6f362c08eaa53d3488f64f2a9e95ee645/src/Modules/Build.lua#L1144-L1189) | 文件记录目标版本、明确处理旧档 | 分离文件格式、游戏版本和数据包版本。导入时预览迁移，不直接移植 XML 或游戏公式 |
| PDX Tools · [AGPL v3 文本](https://github.com/pdx-tools/pdx-tools/blob/815bf737648f7b424e80910315cacda27e721448/LICENSE) · [本地分析与静态部署](https://github.com/pdx-tools/pdx-tools/blob/815bf737648f7b424e80910315cacda27e721448/README.md#L112-L138) · [多存档更新记录](https://pdx.tools/changelog/) | 导入实际快照再看趋势，默认本地处理 | EU4 将来先设计目标与观测值比较，再考虑独立接入存档。当前法环以手工确认进度起步 |

## 4. 法环数据来源

**ERDB** 提供[CLI、API、差异与数据来源说明](https://github.com/EldenRingDatabase/erdb/blob/e2028a6e044b920a471388fb4e1c468b31b64350/README.md#L19-L46)和[结构校验说明](https://github.com/EldenRingDatabase/erdb/blob/e2028a6e044b920a471388fb4e1c468b31b64350/README.md#L62-L76)。[MIT 许可](https://github.com/EldenRingDatabase/erdb/blob/e2028a6e044b920a471388fb4e1c468b31b64350/LICENSE)用于评估工具代码。其说明提及游戏文件、外部参数命名与图标提取，不能仅据代码许可推定所有输出均可再发布。未实测公开 API 或核对目标版本覆盖。

P3 可以先选一件武器、一个强化材料和一个护符，核对实体 ID、版本、属性、名称映射及缺失字段。获取路线、任务冲突和替代地点仍需独立证据。P1 用自编的事实记录和自绘拓扑，避免让外部 API 或地图素材成为启动条件。

**SoulsRandomizers** 明示为[源码可见的受限项目](https://github.com/thefifthmatt/SoulsRandomizers/blob/f0577ab40de7ab7b06f1a47ede010111b5d6709b/README.md#L8-L17)。[自定义许可](https://github.com/thefifthmatt/SoulsRandomizers/blob/f0577ab40de7ab7b06f1a47ede010111b5d6709b/LICENSE.md#L17-L32)对修改、分发和可传递的文件种类有专门限定。本项目不移植其求解器，不打包其数据或程序。

## 5. 优先复用哪些库

| 依赖 | 适配点 | 首次验证与退出条件 |
| --- | --- | --- |
| [Cytoscape.js](https://js.cytoscape.org/) · [MIT](https://github.com/Cytoscape/cytoscape.js/blob/74bc7328f536883bbe36f09637c79ecbaa34864f/LICENSE) | 支持图模型和交互显示。让视图消费投影，不让图组件掌管游戏状态 | 检查平行边、单向连接、折叠后定位、中文标签与选择保持。若全图难以阅读，先改用区域分层和局部展开 |
| [Ajv](https://ajv.js.org/guide/getting-started.html) · [MIT](https://github.com/ajv-validator/ajv/blob/c486d29d089eef3bb1ab7fd98a2a41e94e23ee3d/LICENSE) | 用项目自带 JSON Schema 验证贡献包与分享文件，可共用于前端和 CI | 验证类型错误、缺字段、非法枚举的字段路径。悬空引用、同一实例重复消费和剧情冲突交给领域检查器。只编译随应用发布的 schema |
| [Graphology](https://graphology.github.io/standard-library/shortest-path.html) · [MIT](https://github.com/graphology/graphology/blob/86a1ceb14bb621a764f04495870b59b6c8c1fe8a/LICENSE.txt) · [最短路子包](https://github.com/graphology/graphology/blob/86a1ceb14bb621a764f04495870b59b6c8c1fe8a/src/shortest-path/package.json) | 可作为固定状态下的独立寻路库 | P1 暂不重复引入图模型。到 P6 若需要离线批量计算，再对照小图手算结果、权重和边 ID 一致性 |

许可观察仅针对所链接快照。上游分支快照不是依赖锁文件。引入时需核查实际发布包、传递依赖、NOTICE 和所带资源。计划直接复用某段代码时，在 PR 标出文件、提交、改动和需保留的声明。来源不清的内容保留链接，不复制进发行包。

## 6. 复核 QuestBro 样例统计

以下仅为研究复核方法。在上述固定版本的 JSON 本地副本上，用 Node.js 执行，输入为 `elden-ring.json`。脚本只读，不导入上游程序。计数用于检查模型覆盖，不能证明游戏规则正确。

```js
const { actions, items } = JSON.parse(require('node:fs').readFileSync('elden-ring.json', 'utf8'))
const counts = {}
const missing = []
function visit(expr) {
  counts[expr.type] = (counts[expr.type] ?? 0) + 1
  if (expr.actionId && !Object.hasOwn(actions, expr.actionId)) missing.push(expr.actionId)
  if (expr.itemId && !Object.hasOwn(items, expr.itemId)) missing.push(expr.itemId)
  for (const child of expr.expressions ?? []) visit(child)
}
for (const action of Object.values(actions)) {
  visit(action.preconditions)
  for (const reward of action.rewards ?? []) {
    if (!Object.hasOwn(items, reward.itemId)) missing.push(reward.itemId)
  }
}
console.log(Object.keys(actions).length, Object.keys(items).length, counts, missing)
```
