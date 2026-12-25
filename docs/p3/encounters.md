# 规划网中的前置战与掉落

## 桌面规划图

「地上」包含 580 个节点，「地下」包含 49 个。按[地区方位](https://www.gamesradar.com/elden-ring-map-fragments/)组织[相对布局](../../src/journey/geography.ts)，用区域内的留白容纳支路。距离不代表跑图时间，点位不提供精确拾取坐标。王城地底入口归王城，马格纳斯归亚坛，点燃大锅归巨人山顶。进度计算和掉落表沿用原 ID。

- 实心点已排入，空心点待选，金色强调选中点及其直接关系。虚线外圈标记跨层关系。单击后，详情顶部按「前置 → 后续」列出关系，点带下划线的另一端即可跳层。例如「地上 · 碎星拉塔恩 → 地下 · 进入诺克隆恩」。全图共有 26 条跨层关系。
- 拖动画布、滚轮缩放，点百分比回到全图。空间不足时优先显示选中节点、有关联的战斗和地区，悬停看名称与状态。单击查看后点「局部」，查看一层或两层关系。局部图同时展示地上和地下，虚线箭头连接跨层节点，圆环表示相隔的关系步数。没有已记录关系的节点会显示说明。
- 搜索会定位到目标所在图层。搜索、切换视图和跨层跳转均保留手排路线。选中战斗后，数字只表示该场主战前同一组补给战的进场顺序，每组从 1 开始。在详情展开「补给战顺序」查看完整名单，点任意战斗定位，跨层也适用。

## 玩家如何选路

在「路线规划」右下角的图例旁打开「操作指南」。

| 操作 | 效果 |
| --- | --- |
| 单击节点、搜索、点击前置链接 | 查看详情和定位，保留原计划 |
| 双击节点，或右键选择「加入路线」 | 加入支路。独立战斗排在最早满足已知条件的后续战斗前，未安排的前置战一并加入。撤销恢复整组 |
| 右键选择「移出路线」 | 只调整本次计划。之后重新推导仍可选用该节点 |
| 右键选择「排除此节点」 | 当前路线尝试绕开该节点，后续推导也避开它。再次右键可取消排除 |
| 调整补给战 | 在详情选择后续战斗，或打开「战斗试排」调整组内顺序 |

双击马卡尔可单独加入这场战斗，保留已经选好的升降机路线。要替换亚坛入口，选「古遗迹断崖」并查看改线差异。

若改线还会移除其他行动或已勾选的行动，先看差异。必达目标和受保护的前置无法移出时，右键菜单会提示原因。若已排除、缺少地区入口、禁止夜战、已有互斥选择或没有后续战斗可挂靠，保留原路线。尚未实现把独立战斗作为整条路线的末步，纯取装计划中无法挂靠的前置战由清单单列待安排。

- 搜「尸山血海」定位血指老翁，双击节点后检查火焰巨人进场。已有洛德符节时可排在巨人前，武器在老翁战后取得，属性和强化仍单独检查。
- 搜「带魔力破露滴」定位湖东黄金树化身。灵药结晶露滴列入执行清单。只有黄金种子影响这里的圣杯瓶数，圣杯露滴仍通过补给拾取提高恢复量。
- 双击「圣树腐败树灵」，在已安排洛德符节和火焰巨人的路线里检查老将尼奥、圣树骑士罗蕾塔及树灵三场。继续选「协助米莉森」或「挑战米莉森」时会检查互斥。另一半符节和金针已接入进度。仪典镇解谜、修针过程和部分 NPC 对话按文字提示确认。

## 王城的两枚大卢恩

[常规进城条件](https://eldenring.wiki.gg/wiki/Bosses)中，两枚大卢恩可由葛瑞克、满月女王、碎星、[拉卡德](https://eldenring.wiki.gg/wiki/Rykard%27s_Great_Rune)和鲜血君王蒙格中的任意两位提供。入口可以选择龙装大树守卫或[深根底层的传送门](https://eldenring.wiki.gg/wiki/Sending_Gate)。前往圆桌和面见恩雅各有独立步骤，前者完成且持有至少一枚大卢恩后可与恩雅对话。

- 五条候选关系用点线表示。打开「双卢恩进王城」的局部图，可同时查看地上与地下的来源。恶兆之子蒙格不提供大卢恩。
- 只统计清单中排在进城前的来源，每位最多贡献一枚。进城后才打的拉卡德显示为「进城后 · 不计入」。额外的大卢恩不增加恩雅的护符皮袋数量。
- 自动推导优先使用已指定的来源。右键移出碎星或满月女王时重算剩余组合。若暗月大剑等独立目标仍需要该战斗，会列出真正的依赖链。见[十种组合与反例](../../tests/progress-gates.test.mjs)和[规则说明](../p4/model.md)。

## 护符取得与前置战

进入「战前准备 → 人物 → 护符」。首次选择默认本场前取得。已经在更早战斗前取得并生效的护符沿用原时间。按实际战斗顺序列出可选时点，同组补给战按各自进场计算。保留手动声明起点持有和暂不安排的选择。旧存档或换序使取得时间超出范围时，提示原时间不可用。

例如在荷莱·露前选玛莉卡的糜烂烙印。老将尼奥、圣树骑士罗蕾塔尚未排入时点「安排前置战斗」，两战已排在最终战前时点「提前前置战斗」。只在试排能够补齐本场缺口时提供操作，排除、进度冲突或自身掉落会显示原因。应用后可撤销。仍需按提示自行取得另一半秘密符节、解开仪典镇封印和备好石剑钥匙。

## 图和排程共用什么

当前图谱有 **629 个节点**。585 个进度记录与 117 场地区战斗有 73 个相同 ID。去重后有 843 条候选关系。25 场按时段或所在地触发，无需为了连线增加必打战斗。见[逐区评审](../p4/coverage.md)。

- [分层图](../../src/journey/RouteGraph.tsx)按地区聚类。新增地区需指定图层和范围。箭头来自[进度规则](../../src/games/elden-ring/progress.ts)和[战斗条件](../../src/planning/arsenal.ts)。同一门槛若已通过前置战间接满足，图上省去重复直连。任选入口与同时满足的前置按各自规则求解。
- 状态栏上的「某战前」与组内编号表示玩家的排程，不生成额外的依赖线。夜间、矿洞入口、排除项、互斥和截止战单独检查。显式试排若把无名白面具放在鲜血君王蒙格之后，[回放](../../src/planning/ledger.ts)不给这次入侵记战利品。
- [掉落资料](../../src/games/elden-ring/encounterDrops.ts)供节点、搜索、详情和清单使用。[装备来源](../../src/games/elden-ring/items.json)以战斗 ID 关联战前检查。战后需对话、刷取或交付的物品仍可能需要手动确认。战斗中不会提前享用本场掉落。
- [逻辑回归](../../tests/encounters.test.mjs)检查门槛、互斥、顺序、掉落时点与重载。[节点操作](../../tests/graph-actions.test.mjs)核对独立加战、替代入口、排除和恢复。[桌面回归](../../tests/encounters-browser.mjs)覆盖分层节点总数、跨层跳转、局部关系、搜索、缩放、平移、单击、双击、右键菜单、护符前置战提前、撤销与清单联动。

## 资料和边界

本次从 73 场扩至 117 场。以下分类可重叠。仅记录可核对的本体路线，保留未确认的版本状态。部分战斗有其他到达方式，当前的边仅约束已录路线。

| 范围 | 已接入的判断 | 参考资料 |
| --- | --- | --- |
| 16 场被入侵、11 场红符或委托、2 场协战 | 同名不同地点分开。无名白面具仅列掉套装的一场。按梵雷离线路线进王朝。恩夏按白金村取得符节后回圆桌的路线说明 | [入侵地图索引](https://marco.gendry.dev/eldenring/guide/locations/invader/)、[敌对 NPC 分类](https://www.gamersky.com/handbook/202205/1481730.shtml)、[安娜塔西亚](https://eldenring.wiki.gg/wiki/Anastasia)、[白面具时限](https://www.pcgamer.com/elden-ring-white-mask-location/)、[恩夏](https://eldenring.wiki.gg/wiki/Ensha) |
| 火山官邸 | 拉卡德可经牢镇神皮贵族，或做完委托后觐见。官邸委托须提前，王城城寨协战另受灰城限制。帕奇和贝纳尔的委托仍需相关 NPC 在场 | [官邸路线](https://www.powerpyx.com/elden-ring-volcano-manor-walkthrough/)、[帕奇的信](https://eldenring.wiki.gg/wiki/Letter_to_Patches)、[贝纳尔的信](https://eldenring.wiki.gg/wiki/Letter_to_Bernahl) |
| 10 场灵药露滴来源 | 七处化身、蚯蚓脸、格密尔树灵、艾琉诺拉。可按中文掉落名反查。未模拟灵药调配和有效期 | [露滴地点](https://vulkk.com/2022/03/14/elden-ring-flask-of-wondrous-physick-and-crystal-tears-guide/)、[中文名与位置](https://www.gamersky.com/handbook/202204/1472741_17.shtml) |
| 9 场树灵 | 其中 8 场战后各计一枚黄金种子。格密尔另列灵药露滴。圣树树灵是米莉森后续条件，战后不会直接取得米凯拉的针 | [树灵](https://eldenring.wiki.gg/wiki/Ulcerated_Tree_Spirit)、[腐败树灵](https://eldenring.wiki.gg/wiki/Putrid_Tree_Spirit)、[黄金种子位置](https://tarnished.app/other/golden-seed) |
| 互斥奖励 | 圣树协助或挑战米莉森，大书库协助瑟濂或杰廉。已接入对应战斗、奖励和部分前置。完整对话阶段、提前击杀与其他收束路径留在 P4.2 | [米莉森任务](https://eldenring.wiki.gg/wiki/Millicent)、[瑟濂任务](https://www.pcgamer.com/elden-ring-sellen-quest-location/) |

P1 继续细化各区入口和替代路径，P3.6 补缺失的战斗与掉落，P4.1 和 P4.2 处理世界状态、结局和任务阶段。全图验收需要按外部本体清单对账，见[开发计划](../roadmap.md#p4-status)。上表只统计已录入内容。

## 早期地区战复核

按[触发方式](../p4/coverage.md#无进度父边的额外遭遇)复核 27 场。两场需要独立进度规则，其余 25 场保留当地触发。没有父边只表示尚无其他必做行动。昼夜、地点和进入地牢仍然重要。

| 场景 | 处理与依据 |
| --- | --- |
| 判律者亨利克斯 | [加入火山官邸后不再入侵](https://eldenring.wiki.gg/wiki/Recusant_Henricus)。选择大槌护符时将入侵排到入会前。已入会时不能再补领。排除入侵时不能按该来源取得。 |
| 萨米尔古英雄 | [啜泣的封印监牢](https://www.powerpyx.com/elden-ring-all-talisman-locations/)需要石剑钥匙。拉达冈的烙印须在赢得这场战斗后获得，封印计入计划消耗。 |
| 7 场夜战 | [黑夜骑兵](https://www.neoseeker.com/elden-ring/Bosses/Nights_Cavalry)和[铃珠猎人](https://eldenring.wiki.gg/wiki/Bell_Bearing_Hunter)保留夜间要求，后者需等当地 NPC 离开。时段和刷新不生成虚构的前置 Boss。 |
| 11 场地下城 | [骨灰与墓地](https://www.powerpyx.com/elden-ring-all-ashen-remains-locations/)、[绝路地下墓地](https://www.pushsquare.com/guides/elden-ring-how-to-complete-roads-end-catacombs)、[摩恩坑道](https://eldenring.wiki.gg/wiki/Morne_Tunnel)、[瑟利亚结晶坑道](https://eldenring.wiki.gg/wiki/Sellia_Crystal_Tunnel)、[学院结晶坑道](https://eldenring.wiki.gg/wiki/Raya_Lucaria_Crystal_Tunnel)。本组分别补充进洞或开门提示与掉落。采集沿途矿石无需击败守关者，铃珠等战利品需等战后。 |
| 5 场小黄金树 | [黄金树化身](https://eldenring.wiki.gg/wiki/Erdtree_Avatar)按树所在位置区分。掉落的结晶露滴按地点和战斗关联。 |
| 2 场当地入侵 | [涅利乌斯](https://eldenring.wiki.gg/wiki/Bloody_Hunter_Nerijus)在蒙流峡谷、[安娜塔西亚](https://eldenring.wiki.gg/wiki/Anastasia_Tarnished-Eater)在熏火教堂附近触发。途经该地区不强制完成入侵。 |

[规则回归](../../tests/encounters.test.mjs)核对入会时限、取得顺序和监牢用钥。[覆盖检查](../../scripts/check-story.mjs)逐项比对剩余名单、夜战标记和本组地下城的掉落。
