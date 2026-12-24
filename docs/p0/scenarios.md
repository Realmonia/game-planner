# P0 · 数据草案与反例

[首页](../../README.md) · [上游调研](reuse.md) · [架构](../architecture.md)

## 为什么要有这份样例

如果同一批行动换顺序会改变结果，仅记录“做过什么”就会遗漏风险。若同一地点有不同入口，一条边不满足也不能证明无法到达。下面的模型只检验这些区别。物品、地点和剧情均为局部示例，不能拿来代替完整攻略。

## 数据最小边界

| 对象 | 关键字段草案 | 约束 |
| --- | --- | --- |
| GamePack | id、packVersion、gameVersion、dlc、locales、coverage | 覆盖范围区分已建模、未建模和待复核 |
| Location / Connection | id、from、to、mode、requires、effects、sourceIds | 地点 ID 与入口 ID 独立。默认单向，多个入口可共用端点 |
| Entity / Source | id、kind、names、entityId、locationId、repeatable、quantity | 物品与获取实例拆分，同物多处可得。一次性实例按周目去重 |
| Action | id、requires、effects、sourceIds | 条件无副作用。前置满足后原子应用全部效果，不能只扣一半资源 |
| Goal / Constraint | id、kind、condition、deadline、priority | “必须获得”与“保留可能”分别检查。个人限制不改变游戏事实 |
| Plan / Step | schemaVersion、packRef、planId、parentId、goals、steps | 每个步骤有 stepId、actionId，可选 connectionId。可重复行动的每次发生均可定位 |
| Progress | runId、revision、facts、inventory、observedSteps | 同模板可开多个周目。缺失事实按未知处理，已知空背包须显式表示 |
| Evidence | id、url、locator、checkedAt、scope、confidence、rights | 事实可信度和内容可分发性分开记录。游戏补丁版本与资料日期不是同一字段 |

建议条件为树形数据。第一批算子包括事实判断、数量比较、all、any、not、至少 N 个不同 ID。对至少 N 的判断，已满足数达到 N 即成立，连同未知也不够 N 才失败，否则未知。禁止用字符串表达式执行任意脚本。

## 案例 Q · 交刀和魔力对蝎

**问题**　能否在继续菈妮任务前先领魔力对蝎？对照 [Eldenpedia 护符条目](https://eldenring.wiki.gg/wiki/Magic_Scorpion_Charm) 与 [PC Gamer 塞尔维斯攻略](https://www.pcgamer.com/elden-ring-seluvis-quest-guide/)，交付猎杀指头刀会截断相关任务，护符来自向塞尔维斯交付琥珀星光的阶段。资料复核于 2026-12-23，尚未在指定游戏补丁实测。以下仅讨论本周目自行取得这份任务奖励。

**夹具假设**　玩家已持有刀和琥珀星光，满足两个对话各自其余前置。省略移动、存档刷新、其它支线和结局条件。交刀记录是世界事实，护符持有状态是玩家事实。两个动作均一次性。领取护符后继续交刀，不能据此宣称群星结局的全部前置都已满足。

| 编号 | 初始事实与计划 | 预期结果 |
| --- | --- | --- |
| Q1 | 未交、未领。先领护符，再交刀 | 两步通过，不报目标失效 |
| Q2 | 未交、未领。先交刀，再领护符 | 第一步可以执行但会关闭窗口，第二步受阻。建议调换顺序，实际进度保持原样 |
| Q3 | 实际已交、未领。计划领护符 | 当前任务途径已关闭，不提供重排过去步骤的建议 |
| Q4 | 交刀历史未知，或交刀前护符状态未知 | 分别提示补充历史或核对背包，不假定玩家必然错过 |
| Q5 | 已拾取刀但未交付 | 拾取不会触发交付规则 |

示意规则聚焦于窗口变化。正式规则另需位置、对话、物品消耗和任务阶段。此处 `requires` 中的布尔值必须由已知事实匹配。

```json
{
  "id": "er.ranni.hand-over-blade",
  "requires": { "all": [
    { "fact": "bladeDelivered", "equals": false },
    { "fact": "otherHandoverConditionsMet", "equals": true }
  ] },
  "effects": [{ "set": "bladeDelivered", "value": true }],
  "sourceIds": ["er.magic-scorpion.wiki", "er.seluvis.pc-gamer"]
}
```

提醒由玩家当前目标和前后状态差异产生。不能将“必须已领护符”写成交刀的硬前置，否则会误拦无意收集该护符的玩家。

## 案例 M、R · 反例与边界

| 编号 | 反例 | 需要的行为 |
| --- | --- | --- |
| M1 | 亚坛高原的升降机和古遗迹断崖两条候选分支。缺右符节，另一路已满足 | 升降机分支不可用，另一路仍可用。两条都不通也只说明本例的两个候选失败 |
| M2 | 虚构条件 `(A 且未做 B) 或 C`，已做 B 且 C 成立 | 目标仍可达。不能将分支中的禁止条件提升为全局禁止 |
| R1 | 虚构升级消耗两块同种材料，背包分别有一块、两块 | 一块时失败且不扣，两块时成功并清零。只记录有无无法区分 |

M1 参考[亚坛高原路线](https://www.powerpyx.com/elden-ring-altus-plateau-walkthrough/)及[古遗迹断崖](https://eldenring.wiki.gg/wiki/Ruin-Strewn_Precipice)。省略位置和其余前置，未穷举所有入口。R1 数量仅用于测试，不代表特定游戏强化配方。

## 可运行的 P0 探针

在工作区根目录使用 Node.js 运行以下命令，无需安装第三方依赖。

```sh
node --test docs/p0/probe.test.mjs
```

[探针源码](probe.test.mjs)使用手写的最小模型，Q1 和 Q2 合为一个顺序对照测试。其余为独立反例。它不读取上游数据，不解析上面的 JSON 规则，也不测试真实游戏或未来的正式引擎。进入 P1/P2 后应将同一组输入和期望结果接到正式实现上。

## 后续引擎验收清单

- 同一地点的普通边、特殊技巧边并存。禁用技巧仅删除对应候选，保留失败解释与正常路线。
- 未验证的版本、不可用 DLC、重复领取实例、缺少整档强化材料分别返回不同原因。
- 主线阈值按不同合格对象计数，不能把重复记录当成两个大卢恩。
- 可复访同一地点。重新到达时，物品数量或任务事实可以不同。
- 同一模板的两个周目互不覆盖，导出计划不夹带实玩快照。旧版缺失的字段不能静默改成假。
- 导入后存在未知 ID 时列明位置与受影响步骤，保留原始文件，先预览再写入。
