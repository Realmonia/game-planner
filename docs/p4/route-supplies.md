# 周目内的补给、兑换与临时配装

以“拿到以后才能用”为准。选择获取目标或本场武器后，在规划网查看前置，在执行清单查看本次取用、建议地点与累计需求。输入数值和起点已有装备即可开始。不读取游戏存档，不按出身限制物品，不推断玩家已经拿到随机掉落。自报持有只免去取得过程，仍需满足装备属性。

## 计算顺序

1. [装备取得](../../src/games/elden-ring/equipment.ts)按物品 ID 合并物品目标和装备槽。同一物品有多条路径时按选中路径检查，排除后重新推导。手动确认保留刷取或交易这一选择，不能代替未完成的战斗和剧情。
2. [自动规划](../../src/journey/goals.ts)先求行动顺序，必要时加取钥匙与产出龙心脏的行动。每个战前截止只使用入场前已发生的产出。新顺序也要通过进度检查。
3. [路线回放](../../src/games/elden-ring/routeSupplies.ts)按实际顺序分配来源。固定点和商店数量是备选路线的保守值。缺口列在该步和资源摘要。建议不会直接改变库存，也不会替玩家勾选执行清单。

## 按资源核对

| 用途 | 规则与来源 | 失败时 |
| --- | --- | --- |
| 雾门 | [石剑钥匙清单](https://roundtablehold.net/checklists/stonesword_keys_imp_seals.html)按门计一或两把。29 处有独立进度的普通封印按门去重，官邸吊笼厅和温床诅咒共用一扇门。玛莉卡的糜烂烙印另在实际领取时计一把 | 仅使用已能到达的固定点或商人，给出缺数和更早的入口建议 |
| 四钟楼 | [魔石剑钥匙](https://eldenring.wiki.gg/wiki/Imbued_Sword_Key)独立计数。先用最高处宝箱，再考虑瑟利亚和学院屋顶 | 同时选三门时检查第二、第三把的前置顺序。排除来源时保留缺口 |
| 龙飨 | [本体龙心脏](https://eldenring.wiki.gg/wiki/Dragon_Heart)按独立战斗合计 23 颗。按所选路径支付，先满足有战前截止的法术。[桂奥尔的咆哮的具体兑换流程](https://www.powerpyx.com/elden-ring-all-legendary-sorceries-incantations-locations/)记 3 颗，采用该值，保留[旧表](https://win.gg/news/all-incantation-dragons-heart-locations-in-elden-ring/)的差异 | 战后产出不能支付本场，手动确认也不能透支。所有首选祷告共需 20 颗，额外龙战只为补足缺口 |
| 追忆 | [漫步灵庙](https://eldenring.wiki.gg/wiki/Walking_Mausoleum)每处用一次。普通追忆优先分配两座无钟灵庙，碎片君王限五座有钟灵庙。服装交易不消费追忆 | 复制点尚不可达时提示先到达所需地区，全部用完时提示本周目不足 |
| 傀儡 | [塞尔维斯](https://eldenring.wiki.gg/wiki/Preceptor_Seluvis)的路线先免费选壶男，再花 2 个[星光碎片](https://eldenring.wiki.gg/wiki/Stone_Astrolabe)选指头女巫。若已购[食粪者傀儡](https://eldenring.wiki.gg/wiki/Dung_Eater_Puppet)则计 5 个，免去额外购买 | 同一星盘不重复分配。玩家改变免费选择时以该步提示的另一价格为准 |
| 赎罪 | 每次独立安排的赎罪分配一处[星星泪滴](https://eldenring.wiki.gg/wiki/Celestial_Dew)来源 | 当前未排取得前置时给出提示，赎罪不能复活死亡角色 |

## 配装条件

- [砥石刀](https://roundtablehold.net/checklists/whetstones.html)按战灰与武器适配检查。标准或战灰原生质变无需额外刀具。其他可选质变需要对应刀具。祭典影响红狮子城的取得窗口，[神圣砥石刀](https://eldenring.wiki.gg/wiki/Sanctified_Whetblade)必须在王城变灰前取得。
- [回归性原理](https://eldenring.wiki.gg/wiki/Law_of_Regression)需要智力 37、可用 FP 55、记忆法术和可用圣印记。选择雕像前的节点填写本次配装，未满足时清单会带回核对位置。此处的暂时加成由玩家填入，不能覆盖其他场次。
- 检查方法见[规划回归](../../tests/p4-readiness.test.mjs)、[桌面操作](../../tests/route-readiness-browser.mjs)和[资源回放](../../tests/resources.test.mjs)。尚未按每种可能的临时增益计算叠加与持续时间，也不估算商人刷新、真实余额和随机刷取次数。
