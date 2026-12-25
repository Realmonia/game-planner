# P3.5 · 战前规划的网络证据

[核验方法和来源选择](verification.md) · [按地区查补给](coverage.md) · [字段与资料映射](evidence.mjs)

## 读这张表

本轮检查 223 个会影响战前规划的数值字段。其中 3 项有数量或采集范围分歧，87 项只列一个资料入口。另有 25 个内部编号和 113 个历史经济字段，均不计入本轮。多个链接可能共用来源，也可能只补充地点信息。

武器要求、护符加成、圣杯和21 处古龙岩可用 `npm run data:web` 复查固定提交。点位按人工映射的清单行计数。矿点与路线说明由人工核对。数值一致无法证明每条路线都能到达，亦不代表特定补丁的实测结果。

## 影响规划的改动

- 伊吉的失色 [3] 和 [4] 每档各限购 3 块。规划从完整库存开始，多把武器共享。售罄后可以安排野外拾取。开局前已购买的数量仍未知。
- 亚坛和瑟利亚的坠星兽分别附带失色 [5] 和 [6] 各一块。须先赢下取材战，不能拿本场掉落做本场准备。
- 湖区失色 [4] 改走谷底赐福西侧，保留旧计划中的来源键。矿脉只按本路线保守可取的数量计算。

## 分歧与暂用值

- 锻造石 [3] · 学院结晶坑道 · 黄色矿脉 ×9。总数有 8、10、11 等说法。按图 5、9、10、19、27、28 的固定拾取点分六组，1 + 1 + 1 + 2 + 3 + 1 = 9。不含失色、其他档位和刷怪。 [steamcommunity.com][ref1] [powerpyx.com][ref2] [video-game-guide-walkthrough.supersoluce.com][ref3] [eip.gg][ref4]
- 锻造石 [5] · 封印坑道 · 矿壁 ×4。总数 4 或 5。正文定位首间矿室、升降井、爆炸房西壁和末段树根。EIP 留言提出爆炸房第二段楼梯下东壁，未独立确认，不计入。 [video-game-guide-walkthrough.supersoluce.com][ref5] [wiki.eso-ui.com][ref6] [eip.gg][ref7]
- 锻造石 [4] · 盖尔坑道 · 矿壁 ×7。总数 7 或 8。按正门大洞 1、水洞 2、木台下 2、下层和雾门各 1 计算 7 处。PowerPyx 另列后门，未能排除与雾门附近重复。 [video-game-guide-walkthrough.supersoluce.com][ref8] [eip.gg][ref9] [powerpyx.com][ref2] [gamefaqs.gamespot.com][ref10] [note.com][ref11]

## 逐项依据

按 `npm run evidence:write` 生成。数值来自已审阅的记录，生成前与程序实际引用的数值和石材档位比较。最后一列中的数字也可用于定位上游清单行。

| 字段 | 取值 | 项目或材料 | 资料 | 备注 |
| --- | ---: | --- | --- | --- |
| `talisman.starscourge.bonus` | 5 | 碎星的传说 · 每项属性加成 | [github.com][ref12] [eldenring.wiki.gg][ref13] | 5_9 |
| `talisman.stargazer.bonus` | 5 | 观星少女的传说 · 每项属性加成 | [github.com][ref12] [eldenring.wiki.gg][ref14] | 4_8 |
| `talisman.prosthesis.bonus` | 5 | 义手剑士的传说 · 每项属性加成 | [github.com][ref12] [eldenring.wiki.gg][ref15] | 5_4 |
| `talisman.radagon.bonus` | 3 | 拉达冈的烙印 · 每项属性加成 | [github.com][ref12] [eldenring.wiki.gg][ref13] | 1_6 |
| `talisman.radagon-sore.bonus` | 5 | 拉达冈的糜烂烙印 · 每项属性加成 | [github.com][ref12] [eldenring.wiki.gg][ref13] | 5_5 |
| `talisman.marika.bonus` | 3 | 玛莉卡的烙印 · 每项属性加成 | [github.com][ref12] [eldenring.wiki.gg][ref16] | 13_2 |
| `talisman.marika-sore.bonus` | 5 | 玛莉卡的糜烂烙印 · 每项属性加成 | [github.com][ref12] [eldenring.wiki.gg][ref16] | 10_4 |
| `talisman.20000442.bonus` | 5 | 双指的传说 · 每项属性加成 | [gamerguides.com][ref17] | 净化废墟地下室，信仰 |
| `talisman.200004E2.bonus` | 5 | 米莉森的义手 · 每项属性加成 | [eldenring.wiki.gg][ref18] | 风车村或挑战分支，灵巧 |
| `glaive.str` | 26 | 黑夜骑兵剑刃戟 · 力气 | [github.com][ref19] [eldenring.wiki.gg][ref20] | Nightrider Glaive |
| `glaive.dex` | 10 | 黑夜骑兵剑刃戟 · 灵巧 | [github.com][ref19] [eldenring.wiki.gg][ref20] | Nightrider Glaive |
| `iji.3.stock` | 3 | 伊吉 · 失色 [3] 限购 | [eldenring.wiki.gg][ref21] [neoseeker.com][ref22] | 每档全程共享 |
| `iji.4.stock` | 3 | 伊吉 · 失色 [4] 限购 | [eldenring.wiki.gg][ref21] [neoseeker.com][ref22] | 每档全程共享 |
| `site.limgrave-tunnels.count` | 8 | 锻造石 [1] · 宁姆格福坑道 | [gamepur.com][ref23] [powerpyx.com][ref2] | PowerPyx 概述 7。采用 Gamepur 可逐点定位的第 1 至 6、8、9 处，另列第 7 处失色矿。 |
| `site.lucaria-yellow.count` | 9 | 锻造石 [3] · 学院结晶坑道 · 黄色矿脉 | [steamcommunity.com][ref1] [powerpyx.com][ref2] [video-game-guide-walkthrough.supersoluce.com][ref3] [eip.gg][ref4] | 分歧 · 总数有 8、10、11 等说法。按图 5、9、10、19、27、28 的固定拾取点分六组，1 + 1 + 1 + 2 + 3 + 1 = 9。不含失色、其他档位和刷怪。 |
| `site.sellia-yellow.count` | 8 | 锻造石 [5] · 瑟利亚结晶坑道 · 普通矿脉 | [video-game-guide-walkthrough.supersoluce.com][ref24] [gamesradar.com][ref25] | 后者约计 8 |
| `site.sellia.upper-wall.somber4.count` | 1 | 失色 [4] · 瑟利亚结晶坑道 · 上层矿壁 | [video-game-guide-walkthrough.supersoluce.com][ref24] [eldenring.wiki.gg][ref26] | 只取其中一块，不按整洞总量 |
| `site.altus-yellow.count` | 6 | 锻造石 [5] · 亚坛坑道 | [video-game-guide-walkthrough.supersoluce.com][ref27] [wiki.eso-ui.com][ref6] |  |
| `site.sealed-yellow.count` | 4 | 锻造石 [5] · 封印坑道 · 矿壁 | [video-game-guide-walkthrough.supersoluce.com][ref5] [wiki.eso-ui.com][ref6] [eip.gg][ref7] | 分歧 · 总数 4 或 5。正文定位首间矿室、升降井、爆炸房西壁和末段树根。EIP 留言提出爆炸房第二段楼梯下东壁，未独立确认，不计入。 |
| `site.shaded.count` | 5 | 锻造石 [5] · 日荫城 | [video-game-guide-walkthrough.supersoluce.com][ref28] |  |
| `site.auriza.count` | 2 | 锻造石 [6] · 亚雷萨英雄墓地北侧 · 裂像 | [wiki.eso-ui.com][ref29] [tarnished.app][ref30] |  |
| `site.altus-beast.somber5` | 1 | 失色 [5] · 城外战场南侧 · 坠星兽 | [eldenring.wiki.gg][ref31] [neoseeker.com][ref32] | 仅战后 |
| `site.altus-beast.count` | 5 | 锻造石 [6] · 城外战场南侧 · 坠星兽 | [eldenring.wiki.gg][ref31] [neoseeker.com][ref32] |  |
| `site.gelmir-statue.count` | 3 | 锻造石 [6] · 隐士破屋附近 · 裂像 | [wiki.eso-ui.com][ref29] |  |
| `site.guest.count` | 4 | 锻造石 [6] · 火山官邸 · 迎宾厅周边 | [tarnished.app][ref30] | 屋顶与小岛各 2 |
| `site.nokstella-stones.count` | 3 | 锻造石 [6] · 诺克史黛拉 · 街道 | [tarnished.app][ref30] | 三处各取一块 |
| `site.skull.count` | 2 | 锻造石 [7] · 腐败病教堂北侧 · 巨大头骨 | [wiki.eso-ui.com][ref33] |  |
| `site.sellia-beast.somber6` | 1 | 失色 [6] · 瑟利亚结晶坑道 · 坠星兽 | [eldenring.wiki.gg][ref31] [neoseeker.com][ref32] | 仅战后 |
| `site.sellia-beast.count` | 5 | 锻造石 [7] · 瑟利亚结晶坑道 · 坠星兽 | [eldenring.wiki.gg][ref31] [neoseeker.com][ref32] |  |
| `site.guest-cave.count` | 1 | 锻造石 [7] · 火山官邸 · 岩浆洞穴 | [eip.gg][ref34] |  |
| `site.cloister.count` | 1 | 锻造石 [7] · 大回廊 · 瀑布下 | [tarnished.app][ref35] [gamesatlas.io][ref36] |  |
| `site.dynasty.count` | 2 | 锻造石 [7] · 蒙格温王朝 · 血池与台阶 | [eip.gg][ref37] | 血池与陵庙台阶各一块，梵雷路线另查 |
| `site.roots.count` | 1 | 锻造石 [7] · 深根底层 · 塔楼下层屋顶 | [tarnished.app][ref35] |  |
| `site.gazebos.count` | 6 | 锻造石 [7] · 月光祭坛 · 南侧凉亭 | [eip.gg][ref38] [tarnished.app][ref35] | 左右各 3 |
| `site.marika.count` | 3 | 锻造石 [7] · 玛莉卡第一教堂东侧 | [wiki.eso-ui.com][ref33] |  |
| `site.mistwood.count` | 1 | 锻造石 [2] · 雾林废墟 · 中央宝箱 | [powerpyx.com][ref2] | 单箱保守计入一块 |
| `site.west-prawn.count` | 3 | 锻造石 [2] · 煮虾子的破屋西北侧 | [eldenring.wiki.gg][ref39] [neoseeker.com][ref40] | 破屋西北方向，按亭子辨认 |
| `site.south-gate.count` | 3 | 锻造石 [2] · 学院门前镇 · 巨蟹旁 | [whatifgaming.com][ref41] [neoseeker.com][ref40] | 学院门前镇，巨蟹旁尸体 |
| `site.temple-quarter.count` | 3 | 锻造石 [2] · 教堂区东侧 | [eldenring.wiki.gg][ref39] |  |
| `site.testu.count` | 3 | 锻造石 [2] · 特斯魔法师塔东南 | [eldenring.wiki.gg][ref39] |  |
| `site.gate-town.count` | 3 | 锻造石 [3] · 学院门前镇东南 | [tarnished.app][ref42] |  |
| `site.east-bank.count` | 3 | 锻造石 [3] · 利耶尼亚湖东岸赐福西南 | [tarnished.app][ref42] [wiki.eso-ui.com][ref43] | 东岸赐福西南的椅子 |
| `site.gael-yellow.count` | 7 | 锻造石 [4] · 盖尔坑道 · 矿壁 | [video-game-guide-walkthrough.supersoluce.com][ref8] [eip.gg][ref9] [powerpyx.com][ref2] [gamefaqs.gamespot.com][ref10] [note.com][ref11] | 分歧 · 总数 7 或 8。按正门大洞 1、水洞 2、木台下 2、下层和雾门各 1 计算 7 处。PowerPyx 另列后门，未能排除与雾门附近重复。 |
| `site.aeonia.count` | 3 | 锻造石 [4] · 艾奥尼亚沼泽南岸 | [wiki.eso-ui.com][ref44] [tarnished.app][ref45] |  |
| `site.shaded-timber.count` | 2 | 锻造石 [4] · 日荫城 · 木棚 | [tarnished.app][ref45] | 外院木棚与内院马厩各一块 |
| `site.skull-eight.count` | 1 | 锻造石 [8] · 腐败病教堂北侧 · 椅旁尸体 | [tarnished.app][ref46] |  |
| `site.altar-eight.count` | 3 | 锻造石 [8] · 月光祭坛 · 中间凉亭 | [eip.gg][ref38] |  |
| `site.repose.count` | 1 | 古龙岩锻造石 · 安歇教堂东南 · 巨人头骨 | [github.com][ref47] | 古龙岩清单 2 |
| `site.altus-somber-five.count` | 1 | 失色 [5] · 亚坛坑道 · 第二处洞窟 | [pushsquare.com][ref48] |  |
| `site.elleh-anvil.count` | 1 | 锻造石 [1] · 艾雷教堂 · 锻造台 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.siofra-entry.count` | 1 | 锻造石 [2] · 希芙拉河井底 · 石阶 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.crystal-floor.count` | 1 | 锻造石 [2] · 湖旁结晶洞窟 · 底层 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.siofra-waterfall.count` | 1 | 锻造石 [4] · 希芙拉河井底 · 瀑布 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.ravine-hut.count` | 1 | 锻造石 [5] · 谷底 · 水中小屋 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.capital-east.count` | 1 | 锻造石 [6] · 王城东边城墙 · 庭院 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.sewer-scarab.count` | 1 | 失色 [6] · 地底大道旁 · 管道粪金龟 | [powerpyx.com][ref49] |  |
| `site.dragon-tower.count` | 1 | 失色 [8] · 盖利德神授塔 · 爆炸粪金龟 | [tarnished.app][ref50] [upcomer.com][ref51] |  |
| `site.dragon-chairs.count` | 1 | 失色 [9] · 盖利德神授塔 · 塔底椅群 | [thenerdstash.com][ref52] [eldenring.wiki.gg][ref53] |  |
| `site.farum-start.count` | 1 | 锻造石 [8] · 逐渐崩毁的法姆·亚兹拉 · 落点 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.sewer-pipe.count` | 1 | 失色 [7] · 地底大道旁 · 龙虾池管口 | [gamerguides.com][ref54] |  |
| `site.yelough-ancient.count` | 1 | 古龙岩锻造石 · 耶罗亚尼斯坑道 · 深处 | [github.com][ref47] [eip.gg][ref55] | 古龙岩清单 5 |
| `site.halig-ancient.count` | 1 | 古龙岩失色锻造石 · 艾布雷菲尔 · 祈祷室外宝箱 | [github.com][ref47] [gameskinny.com][ref56] | 古龙岩清单 17 |
| `site.mohg-ancient.count` | 1 | 古龙岩失色锻造石 · 王朝灵庙中段 · 宝箱 | [github.com][ref47] [gameskinny.com][ref56] | 古龙岩清单 14 |
| `site.stormhill-chairs.count` | 3 | 锻造石 [1] · 风暴山丘的破屋 · 椅群 | [eldenring.wiki.gg][ref57] |  |
| `site.saintsbridge-body.count` | 2 | 锻造石 [1] · 圣人桥 · 桥面 | [eldenring.wiki.gg][ref57] |  |
| `site.stormhill-statue.count` | 5 | 锻造石 [1] · 习战者的破屋南 · 发光雕像 | [eldenring.wiki.gg][ref57] |  |
| `site.sacrifice-bridge.count` | 3 | 锻造石 [1] · 献祭大桥 · 桥中央 | [eldenring.wiki.gg][ref57] |  |
| `site.sacrifice-road.count` | 1 | 锻造石 [2] · 献祭大桥 · 南侧道路 | [eldenring.wiki.gg][ref58] |  |
| `site.morne-yard.count` | 3 | 锻造石 [1] · 摩恩城 · 庭院尽头 | [eldenring.wiki.gg][ref57] |  |
| `site.morne-stairs.count` | 1 | 锻造石 [2] · 摩恩城 · 升降机左侧 | [eldenring.wiki.gg][ref58] |  |
| `site.morne-beam.count` | 1 | 锻造石 [2] · 摩恩城 · 监牢木梁 | [eldenring.wiki.gg][ref58] |  |
| `site.morne-tunnel-wall.count` | 9 | 锻造石 [1] · 摩恩坑道 · 矿脉 | [eldenring.wiki.gg][ref57] |  |
| `site.storm-courtyard.count` | 3 | 锻造石 [1] · 史东薇尔城 · 升降机旁的房间外 | [eldenring.wiki.gg][ref57] |  |
| `site.storm-secluded.count` | 3 | 锻造石 [2] · 史东薇尔城 · 深处小房间旁 | [eldenring.wiki.gg][ref58] |  |
| `site.limgrave-white.count` | 1 | 失色 [1] · 宁姆格福坑道 · 升降井石台 | [gamepur.com][ref23] | 第 7 处，升降井石台 |
| `site.siofra-right.count` | 1 | 锻造石 [4] · 希芙拉河井底 · 门内右阶 | [powerpyx.com][ref2] [eip.gg][ref59] | 与门内左阶和瀑布拾取分开 |
| `site.caria-upper.count` | 1 | 锻造石 [3] · 卡利亚城寨 · 上层壶群 | [powerpyx.com][ref2] [neoseeker.com][ref60] | 上层平台活壶附近 |
| `site.yura-thanks.count` | 1 | 锻造石 [5] · 学院正门 · 尤拉的谢礼 | [eldenring.wiki.gg][ref61] [dualshockers.com][ref62] | 协战结束后在桥上对话领取 |
| `site.stormhill-statue-two.count` | 1 | 锻造石 [2] · 习战者的破屋南 · 雕像中的二级石 | [eldenring.wiki.gg][ref58] [tarnished.app][ref63] | 破屋南雕像的另一档材料 |
| `site.storm-statue-one.count` | 5 | 锻造石 [1] · 史东薇尔城 · 中庭裂像一级石 | [video-game-guide-walkthrough.supersoluce.com][ref64] [neoseeker.com][ref65] | 两份图解均列五块普通一，采用图示数量，另有二级石 |
| `site.storm-statue-two.count` | 1 | 锻造石 [2] · 史东薇尔城 · 中庭裂像二级石 | [video-game-guide-walkthrough.supersoluce.com][ref64] [neoseeker.com][ref65] | 中庭雕像的另一档材料 |
| `site.storm-nepheli.count` | 4 | 锻造石 [1] · 史东薇尔城 · 涅斐丽房间 | [powerpyx.com][ref2] [powerpyx.com][ref66] | 屋内角落，无需对话 |
| `site.storm-lower.count` | 1 | 锻造石 [1] · 史东薇尔城 · 门旁下层平台 | [powerpyx.com][ref2] [powerpyx.com][ref66] | 仅按可定位的下层平台计一块 |
| `site.storm-upper.count` | 1 | 锻造石 [2] · 史东薇尔城 · 门旁上层平台 | [powerpyx.com][ref2] [powerpyx.com][ref66] | 分开计算上层、断墙和两条岔路 |
| `site.storm-breach.count` | 1 | 锻造石 [2] · 史东薇尔城 · 正门断墙 | [powerpyx.com][ref2] | 分开计算上层、断墙和两条岔路 |
| `site.storm-stairs.count` | 1 | 锻造石 [2] · 史东薇尔城 · 战鹰左侧楼梯 | [powerpyx.com][ref2] [powerpyx.com][ref66] | 分开计算上层、断墙和两条岔路 |
| `site.storm-lane.count` | 1 | 锻造石 [2] · 史东薇尔城 · 巨人阶前右巷 | [powerpyx.com][ref2] [powerpyx.com][ref66] | 分开计算上层、断墙和两条岔路 |
| `site.artist-body.count` | 1 | 锻造石 [1] · 画家的破屋 · 屋外 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.marika-pond.count` | 1 | 锻造石 [2] · 玛莉卡第三教堂 · 池塘 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.highroad-bats.count` | 3 | 锻造石 [1] · 大道下洞窟 · 瀑布上层 | [powerpyx.com][ref2] [eip.gg][ref67] | 蝙蝠旁一组拾取 |
| `site.storm-kegs.count` | 1 | 锻造石 [2] · 史东薇尔城 · 城墙塔火药桶 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.storm-hawks.count` | 1 | 锻造石 [3] · 史东薇尔城 · 断崖战鹰 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.crystal-deep.count` | 1 | 锻造石 [4] · 湖旁结晶洞窟 · 紫晶底层 | [powerpyx.com][ref2] [eip.gg][ref68] |  |
| `site.lucaria-white.count` | 4 | 失色 [3] · 学院结晶坑道 · 失色矿石 | [eip.gg][ref4] | 雕像、横梁和两段升降井 |
| `site.lucaria-shaft.count` | 1 | 失色 [2] · 学院结晶坑道 · 井壁支路 | [eip.gg][ref4] | 中段井壁支路，不是入口箱 |
| `site.precipice-post.count` | 1 | 锻造石 [3] · 古遗迹断崖 · 石柱旁 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.precipice-wall.count` | 1 | 锻造石 [4] · 古遗迹断崖 · 矿工旁 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.caria-fountain.count` | 1 | 锻造石 [2] · 卡利亚城寨 · 喷泉 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.caria-altar.count` | 1 | 锻造石 [4] · 卡利亚城寨 · 下部祭坛 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.academy-arch.count` | 1 | 锻造石 [5] · 魔法学院 · 断桥拱脚 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.gael-shaft.count` | 1 | 失色 [2] · 盖尔坑道 · 竖井 | [eip.gg][ref9] [video-game-guide-walkthrough.supersoluce.com][ref8] |  |
| `site.gael-octopus.count` | 1 | 失色 [4] · 盖尔坑道 · 章鱼水洞 | [eip.gg][ref9] [powerpyx.com][ref49] |  |
| `site.coffin-cart.count` | 1 | 锻造石 [5] · 弃置棺材 · 车上遗体 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.sealed-white.count` | 1 | 失色 [5] · 封印坑道 · 铁少女房 | [eip.gg][ref7] |  |
| `site.sealed-statue.count` | 1 | 锻造石 [6] · 封印坑道 · 裂像 | [eip.gg][ref7] | 铁少女击碎裂像后拾取 |
| `site.old-wall.count` | 6 | 锻造石 [5] · 旧亚坛坑道 · 矿壁 | [eip.gg][ref69] | 召唤池、爆桶、木屋两侧、犬室两块，仅计流程正文 |
| `site.old-white.count` | 2 | 失色 [6] · 旧亚坛坑道 · 木屋 | [eip.gg][ref69] | 两间木屋各一块 |
| `site.old-shack.count` | 1 | 失色 [4] · 旧亚坛坑道 · 底层木屋 | [eip.gg][ref69] |  |
| `site.old-dog.count` | 1 | 失色 [5] · 旧亚坛坑道 · 犬室 | [eip.gg][ref69] |  |
| `site.capital-church.count` | 1 | 锻造石 [6] · 王城下层教堂 · 门外 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.capital-fire.count` | 1 | 锻造石 [4] · 王城东边城墙 · 喷火敌人旁 | [powerpyx.com][ref2] | 仅按可定位的单点取一块，不推算周边总数 |
| `site.yelough-wall.count` | 9 | 锻造石 [8] · 耶罗亚尼斯坑道 · 冰壁 | [eip.gg][ref55] | 下层四处、篝火和梯子两处、冰室两处、捷径一处 |
| `site.yelough-white.count` | 1 | 失色 [8] · 耶罗亚尼斯坑道 · 冰室西北 | [eip.gg][ref55] |  |
| `site.yelough-north.count` | 1 | 失色 [9] · 耶罗亚尼斯坑道 · 冰室北龛 | [eip.gg][ref55] |  |
| `site.ancient-1.count` | 1 | 古龙岩锻造石 · 野兽神殿 · 古兰格 | [github.com][ref47] | 古龙岩清单 1 |
| `site.ancient-3.count` | 1 | 古龙岩锻造石 · 雪原车队 · 双黑夜骑兵 | [github.com][ref47] | 古龙岩清单 3 |
| `site.ancient-4.count` | 1 | 古龙岩锻造石 · 结冰瀑布 · 岩台 | [github.com][ref47] | 古龙岩清单 4 |
| `site.ancient-6.count` | 1 | 古龙岩锻造石 · 圣树镇广场 · 雕像 | [github.com][ref47] | 古龙岩清单 6 |
| `site.ancient-7.count` | 1 | 古龙岩锻造石 · 圣树大舞台 · 升降机旁 | [github.com][ref47] | 古龙岩清单 7 |
| `site.ancient-8.count` | 1 | 古龙岩锻造石 · 天空城 · 弧形回廊古龙 | [github.com][ref47] | 古龙岩清单 8 |
| `site.ancient-9.count` | 1 | 古龙岩锻造石 · 龙教堂祭坛 · 浮空石柱 | [github.com][ref47] | 古龙岩清单 9 |
| `site.ancient-10.count` | 1 | 古龙岩锻造石 · 龙教堂屋顶 · 雷龙 | [github.com][ref47] | 古龙岩清单 10 |
| `site.ancient-11.count` | 1 | 古龙岩锻造石 · 学院大书库 · 杰廉 | [github.com][ref47] | 古龙岩清单 11 |
| `site.ancient-12.count` | 1 | 古龙岩锻造石 · 谒见厅 · 涅斐丽 | [github.com][ref47] | 古龙岩清单 12 |
| `site.ancient-13.count` | 1 | 古龙岩锻造石 · 谒见厅 · 葛托克 | [github.com][ref47] | 古龙岩清单 13 |
| `site.ancient-15.count` | 1 | 古龙岩失色锻造石 · 结冰河道 · 安娜塔西亚 | [github.com][ref47] | 古龙岩清单 15 |
| `site.ancient-16.count` | 1 | 古龙岩失色锻造石 · 祈祷室 · 外墙长廊 | [github.com][ref47] | 古龙岩清单 16 |
| `site.ancient-19.count` | 1 | 古龙岩失色锻造石 · 灰城 · 龙翼旁 | [github.com][ref47] | 古龙岩清单 19 |
| `site.ancient-20.count` | 1 | 古龙岩失色锻造石 · 离教废屋 · 勒缇娜 | [github.com][ref47] | 古龙岩清单 20 |
| `site.ancient-21.count` | 1 | 古龙岩失色锻造石 · 腐败女神 · 金针 | [github.com][ref47] | 古龙岩清单 21 |
| `site.lucaria-entrance-ore.count` | 1 | 失色 [1] · 雷亚卢卡利亚结晶坑道 · 结晶人房前左侧 | [powerpyx.com][ref49] [video-game-guide-walkthrough.supersoluce.com][ref3] |  |
| `site.lucaria-chest.count` | 1 | 失色 [2] · 雷亚卢卡利亚结晶坑道 · 赐福右侧双敌宝箱 | [powerpyx.com][ref49] [video-game-guide-walkthrough.supersoluce.com][ref3] |  |
| `site.manor-wall.count` | 1 | 失色 [3] · 卡利亚城寨 · 下部城墙右侧跳下，走到尽头 | [powerpyx.com][ref49] |  |
| `site.lucaria-vein.count` | 1 | 失色 [4] · 谷底赐福西侧 · 悬崖边椅子上的遗体 | [eldenring.wiki.gg][ref70] [eip.gg][ref71] | 改用谷底赐福西侧。原矿洞资料有分歧，保留存档键。 |
| `site.nokron-bridge.count` | 1 | 失色 [5] · 诺克隆恩 · 仿身泪滴后的长桥 | [video-game-guide-walkthrough.supersoluce.com][ref72] |  |
| `site.nokstella-scarab.count` | 1 | 失色 [6] · 诺克史黛拉 · 阶梯底部粪金龟 | [gamerguides.com][ref73] |  |
| `site.rot-west.count` | 1 | 失色 [7] · 腐败湖畔 · 赐福西南小块陆地的尸体 | [eldenring.wiki.gg][ref74] |  |
| `site.rot-east.count` | 1 | 失色 [8] · 腐败湖 · 东南角尸体 | [vgkami.com][ref75] |  |
| `site.rot-platform.count` | 1 | 失色 [9] · 腐败湖 · 踩机关升起平台，白王附近尸体 | [eldenring.wiki.gg][ref53] |  |
| `site.farum-gazebo.count` | 1 | 古龙岩失色锻造石 · 天空城 · 龙教堂屋顶向下，雷龙后方凉亭 | [github.com][ref47] [gameskinny.com][ref56] | 古龙岩清单 18 |
| `sword.str` | 16 | 暗月大剑 · 力气 | [github.com][ref19] [eldenring.wiki.gg][ref76] | Dark Moon Greatsword |
| `sword.dex` | 11 | 暗月大剑 · 灵巧 | [github.com][ref19] [eldenring.wiki.gg][ref76] | Dark Moon Greatsword |
| `sword.int` | 38 | 暗月大剑 · 智力 | [github.com][ref19] [eldenring.wiki.gg][ref76] | Dark Moon Greatsword |
| `veil.str` | 12 | 名刀月隐 · 力气 | [github.com][ref19] [eldenring.wiki.gg][ref77] | Moonveil |
| `veil.dex` | 18 | 名刀月隐 · 灵巧 | [github.com][ref19] [eldenring.wiki.gg][ref77] | Moonveil |
| `veil.int` | 23 | 名刀月隐 · 智力 | [github.com][ref19] [eldenring.wiki.gg][ref77] | Moonveil |
| `uchi.str` | 11 | 打刀 · 力气 | [github.com][ref19] [eldenring.wiki.gg][ref78] | Uchigatana |
| `uchi.dex` | 15 | 打刀 · 灵巧 | [github.com][ref19] [eldenring.wiki.gg][ref78] | Uchigatana |
| `uchi.int` | 0 | 打刀 · 智力 | [github.com][ref19] [eldenring.wiki.gg][ref78] | Uchigatana |
| `normal.1.total` | 12 | 锻造石 [1] · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `normal.2.total` | 12 | 锻造石 [2] · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `normal.3.total` | 12 | 锻造石 [3] · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `normal.4.total` | 12 | 锻造石 [4] · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `normal.5.total` | 12 | 锻造石 [5] · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `normal.6.total` | 12 | 锻造石 [6] · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `normal.7.total` | 12 | 锻造石 [7] · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `normal.8.total` | 12 | 锻造石 [8] · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `normal.9.total` | 1 | 古龙岩锻造石 · 升满用量 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.1.count` | 2 | 普通武器 +1 · 锻造石 [1] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.2.count` | 4 | 普通武器 +2 · 锻造石 [1] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.3.count` | 6 | 普通武器 +3 · 锻造石 [1] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.4.count` | 2 | 普通武器 +4 · 锻造石 [2] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.5.count` | 4 | 普通武器 +5 · 锻造石 [2] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.6.count` | 6 | 普通武器 +6 · 锻造石 [2] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.7.count` | 2 | 普通武器 +7 · 锻造石 [3] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.8.count` | 4 | 普通武器 +8 · 锻造石 [3] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.9.count` | 6 | 普通武器 +9 · 锻造石 [3] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.10.count` | 2 | 普通武器 +10 · 锻造石 [4] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.11.count` | 4 | 普通武器 +11 · 锻造石 [4] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.12.count` | 6 | 普通武器 +12 · 锻造石 [4] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.13.count` | 2 | 普通武器 +13 · 锻造石 [5] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.14.count` | 4 | 普通武器 +14 · 锻造石 [5] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.15.count` | 6 | 普通武器 +15 · 锻造石 [5] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.16.count` | 2 | 普通武器 +16 · 锻造石 [6] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.17.count` | 4 | 普通武器 +17 · 锻造石 [6] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.18.count` | 6 | 普通武器 +18 · 锻造石 [6] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.19.count` | 2 | 普通武器 +19 · 锻造石 [7] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.20.count` | 4 | 普通武器 +20 · 锻造石 [7] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.21.count` | 6 | 普通武器 +21 · 锻造石 [7] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.22.count` | 2 | 普通武器 +22 · 锻造石 [8] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.23.count` | 4 | 普通武器 +23 · 锻造石 [8] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.24.count` | 6 | 普通武器 +24 · 锻造石 [8] | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `uchi.25.count` | 1 | 普通武器 +25 · 古龙岩锻造石 | [oneringcalculator.com][ref79] [tarnishedsaga.com][ref80] |  |
| `site.haight.seeds` | 1 | 黄金种子 · 海德要塞外 | [github.com][ref81] [powerpyx.com][ref82] | 1_5 |
| `site.third.tears` | 1 | 圣杯露滴 · 玛莉卡第三教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_4 |
| `site.manor.seeds` | 1 | 黄金种子 · 卡利亚城寨上部 | [github.com][ref81] [powerpyx.com][ref82] | 1_12 |
| `site.bellum.tears` | 1 | 圣杯露滴 · 彼鲁姆教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_6 |
| `site.town.seeds` | 1 | 黄金种子 · 学院门前镇 | [github.com][ref81] [powerpyx.com][ref82] | 1_9 |
| `site.gate.seeds` | 1 | 黄金种子 · 学院正门封印外 | [github.com][ref81] [powerpyx.com][ref82] | 1_10 |
| `site.parlor.seeds` | 1 | 黄金种子 · 讨论室外庭院 | [github.com][ref81] [powerpyx.com][ref82] | 1_11 |
| `site.irith.tears` | 1 | 圣杯露滴 · 伊利斯教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_5 |
| `site.junction.seeds` | 1 | 黄金种子 · 亚坛大道三叉口 | [github.com][ref81] [powerpyx.com][ref82] | 1_19 |
| `site.second.tears` | 1 | 圣杯露滴 · 玛莉卡第二教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_9 |
| `site.outer.seeds` | 2 | 黄金种子 · 城外幻影树旁的两棵小黄金树 | [github.com][ref81] [powerpyx.com][ref82] | 1_22、1_23 |
| `site.rampart.seeds` | 1 | 黄金种子 · 王城西边城墙 | [github.com][ref81] [powerpyx.com][ref82] | 1_27 |
| `site.forbidden.seeds` | 1 | 黄金种子 · 禁域 | [github.com][ref81] [powerpyx.com][ref82] | 1_31 |
| `site.first.tears` | 1 | 圣杯露滴 · 玛莉卡第一教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_12 |
| `site.repose.tears` | 1 | 圣杯露滴 · 安歇教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_11 |
| `site.stormgate.seeds` | 1 | 黄金种子 · 风暴关卡上坡主路 | [github.com][ref81] [powerpyx.com][ref82] | 1_3 |
| `site.morne-road.seeds` | 1 | 黄金种子 · 摩恩城城墙前方 · 南侧道路 | [github.com][ref81] [powerpyx.com][ref82] | 1_1 |
| `site.woods.seeds` | 1 | 黄金种子 · 信仰者森林 · 西北石桥尽头 | [github.com][ref81] [powerpyx.com][ref82] | 1_39 |
| `site.ravine.seeds` | 1 | 黄金种子 · 谷底 · 水道尽头小屋前 | [github.com][ref81] [powerpyx.com][ref82] | 1_13 |
| `site.sanctum.seeds` | 1 | 黄金种子 · 野兽神殿 · 南侧道路 | [github.com][ref81] [powerpyx.com][ref82] | 1_16 |
| `site.caelid-road.seeds` | 1 | 黄金种子 · 盖利德大道南方 | [github.com][ref81] [powerpyx.com][ref82] | 1_14 |
| `site.sellia-stairs.seeds` | 1 | 黄金种子 · 瑟利亚镇 · 长阶平台 | [github.com][ref81] [powerpyx.com][ref82] | 1_15 |
| `site.hill.seeds` | 1 | 黄金种子 · 近黄金树的山丘 | [github.com][ref81] [powerpyx.com][ref82] | 1_18 |
| `site.seethewater.seeds` | 1 | 黄金种子 · 沸滚河 · 往格密尔山的河道 | [github.com][ref81] [powerpyx.com][ref82] | 1_29 |
| `site.windmill.seeds` | 1 | 黄金种子 · 风车村南侧 | [github.com][ref81] [powerpyx.com][ref82] | 1_21 |
| `site.minor-altus.seeds` | 1 | 黄金种子 · 亚坛小黄金树西北方 | [github.com][ref81] [eldenring.wiki.gg][ref84] | 1_20 |
| `site.outer-north.seeds` | 2 | 黄金种子 · 城外幻影树东北方 · 第二棵树 | [github.com][ref81] [powerpyx.com][ref82] | 1_24、1_25 |
| `site.iniquity.seeds` | 1 | 黄金种子 · 移送罪人之路 · 从第九休息站绕过坠星兽 | [github.com][ref81] [powerpyx.com][ref82] | 1_30 |
| `site.shack.seeds` | 1 | 黄金种子 · 风暴山丘破屋 · 罗德莉卡离开后回访，已领过则跳过 | [github.com][ref81] [powerpyx.com][ref82] | 1_4 |
| `site.valley.seeds` | 1 | 黄金种子 · 古遗迹降雪谷东北方 | [github.com][ref81] [powerpyx.com][ref82] | 1_34 |
| `site.forge-foot.seeds` | 1 | 黄金种子 · 火焰大锅下方北侧 | [github.com][ref81] [powerpyx.com][ref82] | 1_33 |
| `site.eternal.seeds` | 1 | 黄金种子 · 诺克史黛拉 · 西侧升降机下方 | [github.com][ref81] [eldenring.wiki.gg][ref84] | 1_41 |
| `site.temple-lift.seeds` | 1 | 黄金种子 · 龙教堂升降机 · 需两把石剑钥匙 | [github.com][ref81] [eldenring.wiki.gg][ref84] | 1_37 |
| `site.temple-roof.seeds` | 1 | 黄金种子 · 龙教堂屋顶 · 东南方向 | [github.com][ref81] [eldenring.wiki.gg][ref84] | 1_38 |
| `site.pilgrimage.tears` | 1 | 圣杯露滴 · 巡礼教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_2 |
| `site.fourth.tears` | 1 | 圣杯露滴 · 玛莉卡第四教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_3 |
| `site.callu.tears` | 1 | 圣杯露滴 · 卡尔洗礼教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_1 |
| `site.plague.tears` | 1 | 圣杯露滴 · 腐败病教堂 · 从龙墓沿山路下行 | [github.com][ref81] [powerpyx.com][ref83] | 2_8 |
| `site.inhibition.tears` | 1 | 圣杯露滴 · 镇静教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_7 |
| `site.stormcaller.tears` | 1 | 圣杯露滴 · 唤雷教堂 | [github.com][ref81] [powerpyx.com][ref83] | 2_10 |

[ref1]: https://steamcommunity.com/sharedfiles/filedetails/?id=3067080786
[ref2]: https://www.powerpyx.com/elden-ring-all-smithing-stone-locations/
[ref3]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/liurnia-of-the-lakes/raya-lucaria-crystal-tunnel/
[ref4]: https://eip.gg/elden-ring/guides/raya-lucaria-crystal-tunnel-dungeon-walkthrough/
[ref5]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/capital-outskirts/sealed-tunnel/
[ref6]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_5
[ref7]: https://eip.gg/elden-ring/guides/sealed-tunnel-dungeon-walkthrough/
[ref8]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/caelid/gael-tunnel/
[ref9]: https://eip.gg/elden-ring/guides/gael-tunnel-dungeon-walkthrough/
[ref10]: https://gamefaqs.gamespot.com/ps5/398082-elden-ring-shadow-of-the-erdtree/faqs/79824/caelid-dragonbarrow
[ref11]: https://note.com/amizay/n/nd599cd8c0357
[ref12]: https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists/talismans.yaml
[ref13]: https://eldenring.wiki.gg/wiki/Strength
[ref14]: https://eldenring.wiki.gg/wiki/Intelligence
[ref15]: https://eldenring.wiki.gg/wiki/Dexterity
[ref16]: https://eldenring.wiki.gg/wiki/Arcane
[ref17]: https://www.gamerguides.com/elden-ring/database/items//talismans/two-fingers-heirloom
[ref18]: https://eldenring.wiki.gg/wiki/Millicent%27s_Prosthesis
[ref19]: https://github.com/ThomasJClark/elden-ring-weapon-calculator/blob/3539d87e446f3b9d5b94157f8a2023e28ffea7d2/public/regulation-vanilla-v1.17.js
[ref20]: https://eldenring.wiki.gg/wiki/Nightrider_Glaive
[ref21]: https://eldenring.wiki.gg/wiki/Iji
[ref22]: https://www.neoseeker.com/elden-ring/NPCs/War_Counselor_Iji
[ref23]: https://www.gamepur.com/guides/elden-ring-all-smithing-stone-locations-in-limgrave-tunnels
[ref24]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/caelid/sellia-crystal-tunnel/
[ref25]: https://www.gamesradar.com/elden-ring-smithing-stones/
[ref26]: https://eldenring.wiki.gg/wiki/Sellia_Crystal_Tunnel
[ref27]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/altus-plateau/altus-tunnel/
[ref28]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/altus-plateau/the-shaded-castle/
[ref29]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_6
[ref30]: https://tarnished.app/other/smithing-stone--6-
[ref31]: https://eldenring.wiki.gg/wiki/Fallingstar_Beast
[ref32]: https://www.neoseeker.com/elden-ring/Bosses/Fallingstar_Beast
[ref33]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_7
[ref34]: https://eip.gg/elden-ring/guides/volcano-manor-walkthrough/
[ref35]: https://tarnished.app/other/smithing-stone--7-
[ref36]: https://gamesatlas.io/elden-ring/locations/smithing-stone-7/
[ref37]: https://eip.gg/elden-ring/guides/mohgwyn-palace-walkthrough/
[ref38]: https://eip.gg/elden-ring/guides/moonlight-altar-walkthrough/
[ref39]: https://eldenring.wiki.gg/wiki/Smithing_Stone_2
[ref40]: https://www.neoseeker.com/elden-ring/walkthrough/Liurnia_of_the_Lakes_North
[ref41]: https://whatifgaming.com/elden-ring-smithing-stone-2-locations/
[ref42]: https://tarnished.app/other/smithing-stone--3-
[ref43]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_3
[ref44]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_4
[ref45]: https://tarnished.app/other/smithing-stone--4-
[ref46]: https://tarnished.app/other/smithing-stone--8-
[ref47]: https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists/ancient_dragon_smithing_stones.yaml
[ref48]: https://www.pushsquare.com/guides/elden-ring-how-to-complete-altus-tunnel
[ref49]: https://www.powerpyx.com/elden-ring-all-somber-smithing-stone-locations/
[ref50]: https://tarnished.app/other/somber-smithing-stone--8-
[ref51]: https://upcomer.com/how-to-find-a-somber-smithing-stone-8-in-elden-ring/
[ref52]: https://thenerdstash.com/elden-ring-all-smithing-stone-locations/
[ref53]: https://eldenring.wiki.gg/wiki/Somber_Smithing_Stone_9
[ref54]: https://www.gamerguides.com/elden-ring/guide/leyndell-royal-capital/locations/how-to-complete-the-subterranean-shunning-grounds/
[ref55]: https://eip.gg/elden-ring/guides/yelough-anix-tunnel-walkthrough/
[ref56]: https://www.gameskinny.com/tips/elden-ring-where-to-find-somber-ancient-dragon-smithing-stone-locations/
[ref57]: https://eldenring.wiki.gg/wiki/Smithing_Stone_%281%29
[ref58]: https://eldenring.wiki.gg/wiki/Smithing_Stone_%282%29
[ref59]: https://eip.gg/elden-ring/guides/siofra-river-dungeon-walkthrough/
[ref60]: https://www.neoseeker.com/elden-ring/walkthrough/Caria_Manor
[ref61]: https://eldenring.wiki.gg/wiki/Yura
[ref62]: https://www.dualshockers.com/elden-ring-complete-yuras-questline/
[ref63]: https://tarnished.app/other/smithing-stone--1-
[ref64]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-main-areas/stormveil-castle/stormveil-castle-part-2/
[ref65]: https://www.neoseeker.com/elden-ring/walkthrough/Stormveil_Castle
[ref66]: https://www.powerpyx.com/elden-ring-stormveil-castle-walkthrough/
[ref67]: https://eip.gg/elden-ring/guides/highroad-cave-dungeon-walkthrough/
[ref68]: https://eip.gg/elden-ring/guides/lakeside-crystal-cave-dungeon-walkthrough/
[ref69]: https://eip.gg/elden-ring/guides/old-altus-tunnel-dungeon-walkthrough/
[ref70]: https://eldenring.wiki.gg/wiki/Somber_Smithing_Stone_4
[ref71]: https://eip.gg/elden-ring/guides/liurnia-of-the-lakes-walkthrough/
[ref72]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/nokron-eternal-city/nokron-eternal-city-part-1/
[ref73]: https://www.gamerguides.com/elden-ring/database/items/upgrade-materials/somber-smithing-stone-6
[ref74]: https://eldenring.wiki.gg/wiki/Somber_Smithing_Stone_7
[ref75]: https://vgkami.com/elden-ring-where-to-find-somber-smithing-stones/
[ref76]: https://eldenring.wiki.gg/wiki/Dark_Moon_Greatsword
[ref77]: https://eldenring.wiki.gg/wiki/Moonveil
[ref78]: https://eldenring.wiki.gg/wiki/Uchigatana
[ref79]: https://www.oneringcalculator.com/en/tools/elden-ring-smithing-stone-calculator
[ref80]: https://tarnishedsaga.com/guides/upgrading-weapons/
[ref81]: https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists/flasks.yaml
[ref82]: https://www.powerpyx.com/elden-ring-all-golden-seed-locations/
[ref83]: https://www.powerpyx.com/elden-ring-all-sacred-tear-locations/
[ref84]: https://eldenring.wiki.gg/wiki/Golden_Seed
