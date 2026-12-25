# 规划网中的前置战与掉落

## 玩家如何选路

在「路线规划」中直接左键点未排入的卡片。普通支路补入缺少的步骤，战斗排在最早满足已知条件的后续战斗前。缺少的前置战一起加入，一次撤销恢复整组。已排入的节点只打开详情。搜索、右键查看和前置链接只定位。排好后可以在详情选择后续战斗，或打开「战斗试排」调整组内顺序。

如果改线会移除原有清单项，先看差异。若已排除、缺少地区入口、禁止夜战、已有互斥选择或没有后续战斗可挂靠，保留原路线。尚未实现把独立战斗作为整条路线的末步，纯取装计划中无法挂靠的前置战由清单单列待安排。

- 搜「尸山血海」定位血指老翁，点卡片后检查火焰巨人进场。已有洛德符节时可排在巨人前，武器在老翁战后取得，属性和强化仍单独检查。
- 搜「带魔力破露滴」定位湖东黄金树化身。灵药结晶露滴列入执行清单。只有黄金种子影响这里的圣杯瓶数，圣杯露滴仍通过补给拾取提高恢复量。
- 点「圣树腐败树灵」，在已安排洛德符节和火焰巨人的路线里检查老将尼奥、圣树骑士罗蕾塔及树灵三场。继续选「协助米莉森」或「挑战米莉森」时会检查互斥。符节另一半、仪典镇解谜、修针和 NPC 对话等仍按文字提示确认。

## 图和排程共用什么

当前本体共有 **161 个可选节点**，含 44 个进度节点与 117 场独立战斗。127 条直接关系中，79 条进入独立战斗，涉及 68 场。其余 49 场当前没有已建模的进度或战斗前置。这里既有可以开局直达的遭遇，也有尚未拆成节点的条件。不能据此推断开局一定能打。

- [图布局](../../src/planning/layout.ts)按区域和入口邻近排布，新增节点必须登记位置。箭头来自[进度规则](../../src/games/elden-ring/progress.ts)和[战斗条件](../../src/planning/arsenal.ts)。同一门槛若已通过前置战间接满足，图上省去重复直连。任选入口与同时满足的前置按各自规则求解。
- 卡片上的「某战前」与组内编号表示玩家的排程，不生成额外的依赖线。夜间、矿洞入口、排除项、互斥和截止战单独检查。显式试排若把无名白面具放在鲜血君王蒙格之后，[回放](../../src/planning/ledger.ts)不给这次入侵记战利品。
- [掉落资料](../../src/games/elden-ring/encounterDrops.ts)供卡片、搜索、详情和清单使用。[装备来源](../../src/games/elden-ring/items.json)以战斗 ID 关联战前检查。战后需对话、刷取或交付的物品仍可能需要手动确认。战斗中不会提前享用本场掉落。
- [逻辑回归](../../tests/encounters.test.mjs)检查门槛、互斥、顺序、掉落时点与重载。[桌面回归](../../tests/encounters-browser.mjs)覆盖搜索、左键、右键、撤销与清单联动。[布局回归](../../prototypes/p39/fusion/check-map.mjs)检查边没有穿过其他卡片、节点不重叠。

## 资料和边界

本次从 73 场扩至 117 场。以下分类可重叠。仅记录可核对的本体路线，保留未确认的版本状态。部分战斗有其他到达方式，当前的边仅约束已录路线。

| 范围 | 已接入的判断 | 参考资料 |
| --- | --- | --- |
| 16 场被入侵、11 场红符或委托、2 场协战 | 同名不同地点分开。无名白面具仅列掉套装的一场。按梵雷离线路线进王朝。恩夏按白金村取得符节后回圆桌的路线说明 | [入侵地图索引](https://marco.gendry.dev/eldenring/guide/locations/invader/)、[敌对 NPC 分类](https://www.gamersky.com/handbook/202205/1481730.shtml)、[安娜塔西亚](https://eldenring.wiki.gg/wiki/Anastasia)、[白面具时限](https://www.pcgamer.com/elden-ring-white-mask-location/)、[恩夏](https://eldenring.wiki.gg/wiki/Ensha) |
| 火山官邸 | 拉卡德按牢镇、神皮贵族路线。官邸委托须提前，王城城寨协战另受灰城限制。帕奇和贝纳尔的委托仍需相关 NPC 在场 | [官邸路线](https://www.powerpyx.com/elden-ring-volcano-manor-walkthrough/)、[帕奇的信](https://eldenring.wiki.gg/wiki/Letter_to_Patches)、[贝纳尔的信](https://eldenring.wiki.gg/wiki/Letter_to_Bernahl) |
| 10 场灵药露滴来源 | 七处化身、蚯蚓脸、格密尔树灵、艾琉诺拉。可按中文掉落名反查。未模拟灵药调配和有效期 | [露滴地点](https://vulkk.com/2022/03/14/elden-ring-flask-of-wondrous-physick-and-crystal-tears-guide/)、[中文名与位置](https://www.gamersky.com/handbook/202204/1472741_17.shtml) |
| 9 场树灵 | 其中 8 场战后各计一枚黄金种子。格密尔另列灵药露滴。圣树树灵是米莉森后续条件，战后不会直接取得米凯拉的针 | [树灵](https://eldenring.wiki.gg/wiki/Ulcerated_Tree_Spirit)、[腐败树灵](https://eldenring.wiki.gg/wiki/Putrid_Tree_Spirit)、[黄金种子位置](https://tarnished.app/other/golden-seed) |
| 互斥奖励 | 圣树协助或挑战米莉森，大书库协助瑟濂或杰廉。已接入对应战斗、奖励和部分前置。完整对话阶段、提前击杀与其他收束路径留在 P4.2 | [米莉森任务](https://eldenring.wiki.gg/wiki/Millicent)、[瑟濂任务](https://www.pcgamer.com/elden-ring-sellen-quest-location/) |

P1 继续细化各区入口和替代路径，P3.6 补缺失的战斗与掉落，P4.1 和 P4.2 处理世界状态、结局和任务阶段。全图验收需要按外部本体清单对账，见[开发计划](../roadmap.md#p4-status)。上表只统计已录入内容。
