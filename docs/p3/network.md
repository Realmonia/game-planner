# P3.5 · 战前规划的网络证据

[核验方法和来源选择](verification.md) · [按地区查补给](coverage.md) · [字段与资料映射](evidence.mjs)

## 读这张表

本轮检查 170 个会影响战前规划的数值字段。其中 3 项有数量或采集范围分歧，50 项只列一个资料入口。另有 25 个内部编号和 113 个历史经济字段，均不计入本轮。多个链接可能共用来源，也可能只补充地点信息。

武器要求、护符加成、圣杯和21 处古龙岩可用 `npm run data:web` 复查固定提交。点位按人工映射的清单行计数。矿点与路线说明由人工核对。数值一致无法证明每条路线都能到达，亦不代表特定补丁的实测结果。

## 影响规划的改动

- 伊吉的失色 [3] 和 [4] 每档各限购 3 块。规划从完整库存开始，多把武器共享。售罄后可以安排野外拾取。开局前已购买的数量仍未知。
- 亚坛和瑟利亚的坠星兽分别附带失色 [5] 和 [6] 各一块。须先赢下取材战，不能拿本场掉落做本场准备。
- 湖区失色 [4] 改走谷底赐福西侧，保留旧计划中的来源键。矿脉只按本路线保守可取的数量计算。

## 分歧与暂用值

- 锻造石 [3] · 学院结晶坑道 · 黄色矿脉 ×8。三份清单分别列 8、10 和 11。采集范围可能不同，矿壁路线取 8。 [steamcommunity.com][ref1] [powerpyx.com][ref2] [video-game-guide-walkthrough.supersoluce.com][ref3]
- 锻造石 [5] · 封印坑道 · 矿壁 ×4。4 与 5，暂取 4 [video-game-guide-walkthrough.supersoluce.com][ref4] [wiki.eso-ui.com][ref5]
- 锻造石 [4] · 盖尔坑道 · 矿壁 ×7。7 与 8，暂取 7 [video-game-guide-walkthrough.supersoluce.com][ref6] [gamefaqs.gamespot.com][ref7] [note.com][ref8]

## 逐项依据

按 `npm run evidence:write` 生成。数值来自已审阅的记录，生成前与程序实际引用的数值和石材档位比较。最后一列中的数字也可用于定位上游清单行。

| 字段 | 取值 | 项目或材料 | 资料 | 备注 |
| --- | ---: | --- | --- | --- |
| `talisman.starscourge.bonus` | 5 | 碎星的传说 · 每项属性加成 | [github.com][ref9] [eldenring.wiki.gg][ref10] | 5_9 |
| `talisman.prosthesis.bonus` | 5 | 义手剑士的传说 · 每项属性加成 | [github.com][ref9] [eldenring.wiki.gg][ref11] | 5_4 |
| `talisman.stargazer.bonus` | 5 | 观星少女的传说 · 每项属性加成 | [github.com][ref9] [eldenring.wiki.gg][ref12] | 4_8 |
| `talisman.radagon.bonus` | 3 | 拉达冈的烙印 · 每项属性加成 | [github.com][ref9] [eldenring.wiki.gg][ref10] | 1_6 |
| `talisman.radagon-sore.bonus` | 5 | 拉达冈的糜烂烙印 · 每项属性加成 | [github.com][ref9] [eldenring.wiki.gg][ref10] | 5_5 |
| `talisman.marika.bonus` | 3 | 玛莉卡的烙印 · 每项属性加成 | [github.com][ref9] [eldenring.wiki.gg][ref13] | 13_2 |
| `talisman.marika-sore.bonus` | 5 | 玛莉卡的糜烂烙印 · 每项属性加成 | [github.com][ref9] [eldenring.wiki.gg][ref13] | 10_4 |
| `glaive.str` | 26 | 黑夜骑兵剑刃戟 · 力气 | [github.com][ref14] [eldenring.wiki.gg][ref15] | Nightrider Glaive |
| `glaive.dex` | 10 | 黑夜骑兵剑刃戟 · 灵巧 | [github.com][ref14] [eldenring.wiki.gg][ref15] | Nightrider Glaive |
| `iji.3.stock` | 3 | 伊吉 · 失色 [3] 限购 | [eldenring.wiki.gg][ref16] [neoseeker.com][ref17] | 每档全程共享 |
| `iji.4.stock` | 3 | 伊吉 · 失色 [4] 限购 | [eldenring.wiki.gg][ref16] [neoseeker.com][ref17] | 每档全程共享 |
| `site.limgrave-tunnels.count` | 8 | 锻造石 [1] · 宁姆格福坑道 | [gamepur.com][ref18] |  |
| `site.lucaria-yellow.count` | 8 | 锻造石 [3] · 学院结晶坑道 · 黄色矿脉 | [steamcommunity.com][ref1] [powerpyx.com][ref2] [video-game-guide-walkthrough.supersoluce.com][ref3] | 分歧 · 三份清单分别列 8、10 和 11。采集范围可能不同，矿壁路线取 8。 |
| `site.sellia-yellow.count` | 8 | 锻造石 [5] · 瑟利亚结晶坑道 · 普通矿脉 | [video-game-guide-walkthrough.supersoluce.com][ref19] [gamesradar.com][ref20] | 后者约计 8 |
| `site.sellia.upper-wall.somber4.count` | 1 | 失色 [4] · 瑟利亚结晶坑道 · 上层矿壁 | [video-game-guide-walkthrough.supersoluce.com][ref19] [eldenring.wiki.gg][ref21] | 只取其中一块，不按整洞总量 |
| `site.altus-yellow.count` | 6 | 锻造石 [5] · 亚坛坑道 | [video-game-guide-walkthrough.supersoluce.com][ref22] [wiki.eso-ui.com][ref5] |  |
| `site.sealed-yellow.count` | 4 | 锻造石 [5] · 封印坑道 · 矿壁 | [video-game-guide-walkthrough.supersoluce.com][ref4] [wiki.eso-ui.com][ref5] | 分歧 · 4 与 5，暂取 4 |
| `site.shaded.count` | 5 | 锻造石 [5] · 日荫城 | [video-game-guide-walkthrough.supersoluce.com][ref23] |  |
| `site.auriza.count` | 2 | 锻造石 [6] · 亚雷萨英雄墓地北侧 · 裂像 | [wiki.eso-ui.com][ref24] [tarnished.app][ref25] |  |
| `site.altus-beast.somber5` | 1 | 失色 [5] · 城外战场南侧 · 坠星兽 | [eldenring.wiki.gg][ref26] [neoseeker.com][ref27] | 仅战后 |
| `site.altus-beast.count` | 5 | 锻造石 [6] · 城外战场南侧 · 坠星兽 | [eldenring.wiki.gg][ref26] [neoseeker.com][ref27] |  |
| `site.gelmir-statue.count` | 3 | 锻造石 [6] · 隐士破屋附近 · 裂像 | [wiki.eso-ui.com][ref24] |  |
| `site.guest.count` | 4 | 锻造石 [6] · 火山官邸 · 迎宾厅周边 | [tarnished.app][ref25] | 屋顶与小岛各 2 |
| `site.nokstella-stones.count` | 3 | 锻造石 [6] · 诺克史黛拉 · 街道 | [tarnished.app][ref25] | 三处各取一块 |
| `site.skull.count` | 2 | 锻造石 [7] · 腐败病教堂北侧 · 巨大头骨 | [wiki.eso-ui.com][ref28] |  |
| `site.sellia-beast.somber6` | 1 | 失色 [6] · 瑟利亚结晶坑道 · 坠星兽 | [eldenring.wiki.gg][ref26] [neoseeker.com][ref27] | 仅战后 |
| `site.sellia-beast.count` | 5 | 锻造石 [7] · 瑟利亚结晶坑道 · 坠星兽 | [eldenring.wiki.gg][ref26] [neoseeker.com][ref27] |  |
| `site.guest-cave.count` | 1 | 锻造石 [7] · 火山官邸 · 岩浆洞穴 | [eip.gg][ref29] |  |
| `site.cloister.count` | 1 | 锻造石 [7] · 大回廊 · 瀑布下 | [tarnished.app][ref30] [gamesatlas.io][ref31] |  |
| `site.dynasty.count` | 2 | 锻造石 [7] · 蒙格温王朝 · 血池与台阶 | [eip.gg][ref32] | 血池与陵庙台阶各一块，梵雷路线另查 |
| `site.roots.count` | 1 | 锻造石 [7] · 深根底层 · 塔楼下层屋顶 | [tarnished.app][ref30] |  |
| `site.gazebos.count` | 6 | 锻造石 [7] · 月光祭坛 · 南侧凉亭 | [eip.gg][ref33] [tarnished.app][ref30] | 左右各 3 |
| `site.marika.count` | 3 | 锻造石 [7] · 玛莉卡第一教堂东侧 | [wiki.eso-ui.com][ref28] |  |
| `site.mistwood.count` | 1 | 锻造石 [2] · 雾林废墟 · 中央宝箱 | [powerpyx.com][ref2] | 单箱保守计入一块 |
| `site.west-prawn.count` | 3 | 锻造石 [2] · 煮虾子的破屋西北侧 | [eldenring.wiki.gg][ref34] [neoseeker.com][ref35] | 破屋西北方向，按亭子辨认 |
| `site.south-gate.count` | 3 | 锻造石 [2] · 学院门前镇 · 巨蟹旁 | [whatifgaming.com][ref36] [neoseeker.com][ref35] | 学院门前镇，巨蟹旁尸体 |
| `site.temple-quarter.count` | 3 | 锻造石 [2] · 教堂区东侧 | [eldenring.wiki.gg][ref34] |  |
| `site.testu.count` | 3 | 锻造石 [2] · 特斯魔法师塔东南 | [eldenring.wiki.gg][ref34] |  |
| `site.gate-town.count` | 3 | 锻造石 [3] · 学院门前镇东南 | [tarnished.app][ref37] |  |
| `site.east-bank.count` | 3 | 锻造石 [3] · 利耶尼亚湖东岸赐福西南 | [tarnished.app][ref37] [wiki.eso-ui.com][ref38] | 东岸赐福西南的椅子 |
| `site.gael-yellow.count` | 7 | 锻造石 [4] · 盖尔坑道 · 矿壁 | [video-game-guide-walkthrough.supersoluce.com][ref6] [gamefaqs.gamespot.com][ref7] [note.com][ref8] | 分歧 · 7 与 8，暂取 7 |
| `site.aeonia.count` | 3 | 锻造石 [4] · 艾奥尼亚沼泽南岸 | [wiki.eso-ui.com][ref39] [tarnished.app][ref40] |  |
| `site.shaded-timber.count` | 2 | 锻造石 [4] · 日荫城 · 木棚 | [tarnished.app][ref40] | 外院木棚与内院马厩各一块 |
| `site.skull-eight.count` | 1 | 锻造石 [8] · 腐败病教堂北侧 · 椅旁尸体 | [tarnished.app][ref41] |  |
| `site.altar-eight.count` | 3 | 锻造石 [8] · 月光祭坛 · 中间凉亭 | [eip.gg][ref33] |  |
| `site.repose.count` | 1 | 古龙岩锻造石 · 安歇教堂东南 · 巨人头骨 | [github.com][ref42] | 古龙岩清单 2 |
| `site.altus-somber-five.count` | 1 | 失色 [5] · 亚坛坑道 · 第二处洞窟 | [pushsquare.com][ref43] |  |
| `site.elleh-anvil.count` | 1 | 锻造石 [1] · 艾雷教堂 · 锻造台 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.siofra-entry.count` | 1 | 锻造石 [2] · 希芙拉河井底 · 石阶 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.crystal-floor.count` | 1 | 锻造石 [2] · 湖旁结晶洞窟 · 底层 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.siofra-waterfall.count` | 1 | 锻造石 [4] · 希芙拉河井底 · 瀑布 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.ravine-hut.count` | 1 | 锻造石 [5] · 谷底 · 水中小屋 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.capital-east.count` | 1 | 锻造石 [6] · 王城东边城墙 · 庭院 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.sewer-scarab.count` | 1 | 失色 [6] · 地底大道旁 · 管道粪金龟 | [powerpyx.com][ref44] |  |
| `site.dragon-tower.count` | 1 | 失色 [8] · 盖利德神授塔 · 爆炸粪金龟 | [tarnished.app][ref45] [upcomer.com][ref46] |  |
| `site.dragon-chairs.count` | 1 | 失色 [9] · 盖利德神授塔 · 塔底椅群 | [thenerdstash.com][ref47] [eldenring.wiki.gg][ref48] |  |
| `site.farum-start.count` | 1 | 锻造石 [8] · 逐渐崩毁的法姆·亚兹拉 · 落点 | [powerpyx.com][ref2] | 单点计划取一块 |
| `site.sewer-pipe.count` | 1 | 失色 [7] · 地底大道旁 · 龙虾池管口 | [gamerguides.com][ref49] |  |
| `site.yelough-ancient.count` | 1 | 古龙岩锻造石 · 耶罗亚尼斯坑道 · 深处 | [github.com][ref42] [eip.gg][ref50] | 古龙岩清单 5 |
| `site.halig-ancient.count` | 1 | 古龙岩失色锻造石 · 艾布雷菲尔 · 祈祷室外宝箱 | [github.com][ref42] [gameskinny.com][ref51] | 古龙岩清单 17 |
| `site.mohg-ancient.count` | 1 | 古龙岩失色锻造石 · 王朝灵庙中段 · 宝箱 | [github.com][ref42] [gameskinny.com][ref51] | 古龙岩清单 14 |
| `site.ancient-1.count` | 1 | 古龙岩锻造石 · 野兽神殿 · 古兰格 | [github.com][ref42] | 古龙岩清单 1 |
| `site.ancient-3.count` | 1 | 古龙岩锻造石 · 雪原车队 · 双黑夜骑兵 | [github.com][ref42] | 古龙岩清单 3 |
| `site.ancient-4.count` | 1 | 古龙岩锻造石 · 结冰瀑布 · 岩台 | [github.com][ref42] | 古龙岩清单 4 |
| `site.ancient-6.count` | 1 | 古龙岩锻造石 · 圣树镇广场 · 雕像 | [github.com][ref42] | 古龙岩清单 6 |
| `site.ancient-7.count` | 1 | 古龙岩锻造石 · 圣树大舞台 · 升降机旁 | [github.com][ref42] | 古龙岩清单 7 |
| `site.ancient-8.count` | 1 | 古龙岩锻造石 · 天空城 · 弧形回廊古龙 | [github.com][ref42] | 古龙岩清单 8 |
| `site.ancient-9.count` | 1 | 古龙岩锻造石 · 龙教堂祭坛 · 浮空石柱 | [github.com][ref42] | 古龙岩清单 9 |
| `site.ancient-10.count` | 1 | 古龙岩锻造石 · 龙教堂屋顶 · 雷龙 | [github.com][ref42] | 古龙岩清单 10 |
| `site.ancient-11.count` | 1 | 古龙岩锻造石 · 学院大书库 · 杰廉 | [github.com][ref42] | 古龙岩清单 11 |
| `site.ancient-12.count` | 1 | 古龙岩锻造石 · 谒见厅 · 涅斐丽 | [github.com][ref42] | 古龙岩清单 12 |
| `site.ancient-13.count` | 1 | 古龙岩锻造石 · 谒见厅 · 葛托克 | [github.com][ref42] | 古龙岩清单 13 |
| `site.ancient-15.count` | 1 | 古龙岩失色锻造石 · 结冰河道 · 安娜塔西亚 | [github.com][ref42] | 古龙岩清单 15 |
| `site.ancient-16.count` | 1 | 古龙岩失色锻造石 · 祈祷室 · 外墙长廊 | [github.com][ref42] | 古龙岩清单 16 |
| `site.ancient-19.count` | 1 | 古龙岩失色锻造石 · 灰城 · 龙翼旁 | [github.com][ref42] | 古龙岩清单 19 |
| `site.ancient-20.count` | 1 | 古龙岩失色锻造石 · 离教废屋 · 勒缇娜 | [github.com][ref42] | 古龙岩清单 20 |
| `site.ancient-21.count` | 1 | 古龙岩失色锻造石 · 腐败女神 · 金针 | [github.com][ref42] | 古龙岩清单 21 |
| `site.lucaria-entrance-ore.count` | 1 | 失色 [1] · 雷亚卢卡利亚结晶坑道 · 结晶人房前左侧 | [powerpyx.com][ref44] [video-game-guide-walkthrough.supersoluce.com][ref3] |  |
| `site.lucaria-chest.count` | 1 | 失色 [2] · 雷亚卢卡利亚结晶坑道 · 赐福右侧双敌宝箱 | [powerpyx.com][ref44] [video-game-guide-walkthrough.supersoluce.com][ref3] |  |
| `site.manor-wall.count` | 1 | 失色 [3] · 卡利亚城寨 · 下部城墙右侧跳下，走到尽头 | [powerpyx.com][ref44] |  |
| `site.lucaria-vein.count` | 1 | 失色 [4] · 谷底赐福西侧 · 悬崖边椅子上的遗体 | [eldenring.wiki.gg][ref52] [eip.gg][ref53] | 改用谷底赐福西侧。原矿洞资料有分歧，保留存档键。 |
| `site.nokron-bridge.count` | 1 | 失色 [5] · 诺克隆恩 · 仿身泪滴后的长桥 | [video-game-guide-walkthrough.supersoluce.com][ref54] |  |
| `site.nokstella-scarab.count` | 1 | 失色 [6] · 诺克史黛拉 · 阶梯底部粪金龟 | [gamerguides.com][ref55] |  |
| `site.rot-west.count` | 1 | 失色 [7] · 腐败湖畔 · 赐福西南小块陆地的尸体 | [eldenring.wiki.gg][ref56] |  |
| `site.rot-east.count` | 1 | 失色 [8] · 腐败湖 · 东南角尸体 | [vgkami.com][ref57] |  |
| `site.rot-platform.count` | 1 | 失色 [9] · 腐败湖 · 踩机关升起平台，白王附近尸体 | [eldenring.wiki.gg][ref48] |  |
| `site.farum-gazebo.count` | 1 | 古龙岩失色锻造石 · 天空城 · 龙教堂屋顶向下，雷龙后方凉亭 | [github.com][ref42] [gameskinny.com][ref51] | 古龙岩清单 18 |
| `sword.str` | 16 | 暗月大剑 · 力气 | [github.com][ref14] [eldenring.wiki.gg][ref58] | Dark Moon Greatsword |
| `sword.dex` | 11 | 暗月大剑 · 灵巧 | [github.com][ref14] [eldenring.wiki.gg][ref58] | Dark Moon Greatsword |
| `sword.int` | 38 | 暗月大剑 · 智力 | [github.com][ref14] [eldenring.wiki.gg][ref58] | Dark Moon Greatsword |
| `veil.str` | 12 | 名刀月隐 · 力气 | [github.com][ref14] [eldenring.wiki.gg][ref59] | Moonveil |
| `veil.dex` | 18 | 名刀月隐 · 灵巧 | [github.com][ref14] [eldenring.wiki.gg][ref59] | Moonveil |
| `veil.int` | 23 | 名刀月隐 · 智力 | [github.com][ref14] [eldenring.wiki.gg][ref59] | Moonveil |
| `uchi.str` | 11 | 打刀 · 力气 | [github.com][ref14] [eldenring.wiki.gg][ref60] | Uchigatana |
| `uchi.dex` | 15 | 打刀 · 灵巧 | [github.com][ref14] [eldenring.wiki.gg][ref60] | Uchigatana |
| `uchi.int` | 0 | 打刀 · 智力 | [github.com][ref14] [eldenring.wiki.gg][ref60] | Uchigatana |
| `normal.1.total` | 12 | 锻造石 [1] · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `normal.2.total` | 12 | 锻造石 [2] · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `normal.3.total` | 12 | 锻造石 [3] · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `normal.4.total` | 12 | 锻造石 [4] · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `normal.5.total` | 12 | 锻造石 [5] · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `normal.6.total` | 12 | 锻造石 [6] · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `normal.7.total` | 12 | 锻造石 [7] · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `normal.8.total` | 12 | 锻造石 [8] · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `normal.9.total` | 1 | 古龙岩锻造石 · 升满用量 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.1.count` | 2 | 普通武器 +1 · 锻造石 [1] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.2.count` | 4 | 普通武器 +2 · 锻造石 [1] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.3.count` | 6 | 普通武器 +3 · 锻造石 [1] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.4.count` | 2 | 普通武器 +4 · 锻造石 [2] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.5.count` | 4 | 普通武器 +5 · 锻造石 [2] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.6.count` | 6 | 普通武器 +6 · 锻造石 [2] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.7.count` | 2 | 普通武器 +7 · 锻造石 [3] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.8.count` | 4 | 普通武器 +8 · 锻造石 [3] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.9.count` | 6 | 普通武器 +9 · 锻造石 [3] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.10.count` | 2 | 普通武器 +10 · 锻造石 [4] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.11.count` | 4 | 普通武器 +11 · 锻造石 [4] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.12.count` | 6 | 普通武器 +12 · 锻造石 [4] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.13.count` | 2 | 普通武器 +13 · 锻造石 [5] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.14.count` | 4 | 普通武器 +14 · 锻造石 [5] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.15.count` | 6 | 普通武器 +15 · 锻造石 [5] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.16.count` | 2 | 普通武器 +16 · 锻造石 [6] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.17.count` | 4 | 普通武器 +17 · 锻造石 [6] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.18.count` | 6 | 普通武器 +18 · 锻造石 [6] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.19.count` | 2 | 普通武器 +19 · 锻造石 [7] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.20.count` | 4 | 普通武器 +20 · 锻造石 [7] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.21.count` | 6 | 普通武器 +21 · 锻造石 [7] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.22.count` | 2 | 普通武器 +22 · 锻造石 [8] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.23.count` | 4 | 普通武器 +23 · 锻造石 [8] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.24.count` | 6 | 普通武器 +24 · 锻造石 [8] | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `uchi.25.count` | 1 | 普通武器 +25 · 古龙岩锻造石 | [oneringcalculator.com][ref61] [tarnishedsaga.com][ref62] |  |
| `site.haight.seeds` | 1 | 黄金种子 · 海德要塞外 | [github.com][ref63] [powerpyx.com][ref64] | 1_5 |
| `site.third.tears` | 1 | 圣杯露滴 · 玛莉卡第三教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_4 |
| `site.manor.seeds` | 1 | 黄金种子 · 卡利亚城寨上部 | [github.com][ref63] [powerpyx.com][ref64] | 1_12 |
| `site.bellum.tears` | 1 | 圣杯露滴 · 彼鲁姆教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_6 |
| `site.town.seeds` | 1 | 黄金种子 · 学院门前镇 | [github.com][ref63] [powerpyx.com][ref64] | 1_9 |
| `site.gate.seeds` | 1 | 黄金种子 · 学院正门封印外 | [github.com][ref63] [powerpyx.com][ref64] | 1_10 |
| `site.parlor.seeds` | 1 | 黄金种子 · 讨论室外庭院 | [github.com][ref63] [powerpyx.com][ref64] | 1_11 |
| `site.irith.tears` | 1 | 圣杯露滴 · 伊利斯教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_5 |
| `site.junction.seeds` | 1 | 黄金种子 · 亚坛大道三叉口 | [github.com][ref63] [powerpyx.com][ref64] | 1_19 |
| `site.second.tears` | 1 | 圣杯露滴 · 玛莉卡第二教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_9 |
| `site.outer.seeds` | 2 | 黄金种子 · 城外幻影树旁的两棵小黄金树 | [github.com][ref63] [powerpyx.com][ref64] | 1_22、1_23 |
| `site.rampart.seeds` | 1 | 黄金种子 · 王城西边城墙 | [github.com][ref63] [powerpyx.com][ref64] | 1_27 |
| `site.forbidden.seeds` | 1 | 黄金种子 · 禁域 | [github.com][ref63] [powerpyx.com][ref64] | 1_31 |
| `site.first.tears` | 1 | 圣杯露滴 · 玛莉卡第一教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_12 |
| `site.repose.tears` | 1 | 圣杯露滴 · 安歇教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_11 |
| `site.stormgate.seeds` | 1 | 黄金种子 · 风暴关卡上坡主路 | [github.com][ref63] [powerpyx.com][ref64] | 1_3 |
| `site.morne-road.seeds` | 1 | 黄金种子 · 摩恩城城墙前方 · 南侧道路 | [github.com][ref63] [powerpyx.com][ref64] | 1_1 |
| `site.woods.seeds` | 1 | 黄金种子 · 信仰者森林 · 西北石桥尽头 | [github.com][ref63] [powerpyx.com][ref64] | 1_39 |
| `site.ravine.seeds` | 1 | 黄金种子 · 谷底 · 水道尽头小屋前 | [github.com][ref63] [powerpyx.com][ref64] | 1_13 |
| `site.sanctum.seeds` | 1 | 黄金种子 · 野兽神殿 · 南侧道路 | [github.com][ref63] [powerpyx.com][ref64] | 1_16 |
| `site.caelid-road.seeds` | 1 | 黄金种子 · 盖利德大道南方 | [github.com][ref63] [powerpyx.com][ref64] | 1_14 |
| `site.sellia-stairs.seeds` | 1 | 黄金种子 · 瑟利亚镇 · 长阶平台 | [github.com][ref63] [powerpyx.com][ref64] | 1_15 |
| `site.hill.seeds` | 1 | 黄金种子 · 近黄金树的山丘 | [github.com][ref63] [powerpyx.com][ref64] | 1_18 |
| `site.seethewater.seeds` | 1 | 黄金种子 · 沸滚河 · 往格密尔山的河道 | [github.com][ref63] [powerpyx.com][ref64] | 1_29 |
| `site.windmill.seeds` | 1 | 黄金种子 · 风车村南侧 | [github.com][ref63] [powerpyx.com][ref64] | 1_21 |
| `site.minor-altus.seeds` | 1 | 黄金种子 · 亚坛小黄金树西北方 | [github.com][ref63] [eldenring.wiki.gg][ref66] | 1_20 |
| `site.outer-north.seeds` | 2 | 黄金种子 · 城外幻影树东北方 · 第二棵树 | [github.com][ref63] [powerpyx.com][ref64] | 1_24、1_25 |
| `site.iniquity.seeds` | 1 | 黄金种子 · 移送罪人之路 · 从第九休息站绕过坠星兽 | [github.com][ref63] [powerpyx.com][ref64] | 1_30 |
| `site.shack.seeds` | 1 | 黄金种子 · 风暴山丘破屋 · 罗德莉卡离开后回访，已领过则跳过 | [github.com][ref63] [powerpyx.com][ref64] | 1_4 |
| `site.valley.seeds` | 1 | 黄金种子 · 古遗迹降雪谷东北方 | [github.com][ref63] [powerpyx.com][ref64] | 1_34 |
| `site.forge-foot.seeds` | 1 | 黄金种子 · 火焰大锅下方北侧 | [github.com][ref63] [powerpyx.com][ref64] | 1_33 |
| `site.eternal.seeds` | 1 | 黄金种子 · 诺克史黛拉 · 西侧升降机下方 | [github.com][ref63] [eldenring.wiki.gg][ref66] | 1_41 |
| `site.temple-lift.seeds` | 1 | 黄金种子 · 龙教堂升降机 · 需两把石剑钥匙 | [github.com][ref63] [eldenring.wiki.gg][ref66] | 1_37 |
| `site.temple-roof.seeds` | 1 | 黄金种子 · 龙教堂屋顶 · 东南方向 | [github.com][ref63] [eldenring.wiki.gg][ref66] | 1_38 |
| `site.pilgrimage.tears` | 1 | 圣杯露滴 · 巡礼教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_2 |
| `site.fourth.tears` | 1 | 圣杯露滴 · 玛莉卡第四教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_3 |
| `site.callu.tears` | 1 | 圣杯露滴 · 卡尔洗礼教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_1 |
| `site.plague.tears` | 1 | 圣杯露滴 · 腐败病教堂 · 从龙墓沿山路下行 | [github.com][ref63] [powerpyx.com][ref65] | 2_8 |
| `site.inhibition.tears` | 1 | 圣杯露滴 · 镇静教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_7 |
| `site.stormcaller.tears` | 1 | 圣杯露滴 · 唤雷教堂 | [github.com][ref63] [powerpyx.com][ref65] | 2_10 |

[ref1]: https://steamcommunity.com/sharedfiles/filedetails/?id=3067080786
[ref2]: https://www.powerpyx.com/elden-ring-all-smithing-stone-locations/
[ref3]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/liurnia-of-the-lakes/raya-lucaria-crystal-tunnel/
[ref4]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/capital-outskirts/sealed-tunnel/
[ref5]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_5
[ref6]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/caelid/gael-tunnel/
[ref7]: https://gamefaqs.gamespot.com/ps5/398082-elden-ring-shadow-of-the-erdtree/faqs/79824/caelid-dragonbarrow
[ref8]: https://note.com/amizay/n/nd599cd8c0357
[ref9]: https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists/talismans.yaml
[ref10]: https://eldenring.wiki.gg/wiki/Strength
[ref11]: https://eldenring.wiki.gg/wiki/Dexterity
[ref12]: https://eldenring.wiki.gg/wiki/Intelligence
[ref13]: https://eldenring.wiki.gg/wiki/Arcane
[ref14]: https://github.com/ThomasJClark/elden-ring-weapon-calculator/blob/3539d87e446f3b9d5b94157f8a2023e28ffea7d2/public/regulation-vanilla-v1.17.js
[ref15]: https://eldenring.wiki.gg/wiki/Nightrider_Glaive
[ref16]: https://eldenring.wiki.gg/wiki/Iji
[ref17]: https://www.neoseeker.com/elden-ring/NPCs/War_Counselor_Iji
[ref18]: https://www.gamepur.com/guides/elden-ring-all-smithing-stone-locations-in-limgrave-tunnels
[ref19]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/caelid/sellia-crystal-tunnel/
[ref20]: https://www.gamesradar.com/elden-ring-smithing-stones/
[ref21]: https://eldenring.wiki.gg/wiki/Sellia_Crystal_Tunnel
[ref22]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/altus-plateau/altus-tunnel/
[ref23]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/altus-plateau/the-shaded-castle/
[ref24]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_6
[ref25]: https://tarnished.app/other/smithing-stone--6-
[ref26]: https://eldenring.wiki.gg/wiki/Fallingstar_Beast
[ref27]: https://www.neoseeker.com/elden-ring/Bosses/Fallingstar_Beast
[ref28]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_7
[ref29]: https://eip.gg/elden-ring/guides/volcano-manor-walkthrough/
[ref30]: https://tarnished.app/other/smithing-stone--7-
[ref31]: https://gamesatlas.io/elden-ring/locations/smithing-stone-7/
[ref32]: https://eip.gg/elden-ring/guides/mohgwyn-palace-walkthrough/
[ref33]: https://eip.gg/elden-ring/guides/moonlight-altar-walkthrough/
[ref34]: https://eldenring.wiki.gg/wiki/Smithing_Stone_2
[ref35]: https://www.neoseeker.com/elden-ring/walkthrough/Liurnia_of_the_Lakes_North
[ref36]: https://whatifgaming.com/elden-ring-smithing-stone-2-locations/
[ref37]: https://tarnished.app/other/smithing-stone--3-
[ref38]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_3
[ref39]: https://wiki.eso-ui.com/index.php/Elden_Ring%3ASmithing_Stone_4
[ref40]: https://tarnished.app/other/smithing-stone--4-
[ref41]: https://tarnished.app/other/smithing-stone--8-
[ref42]: https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists/ancient_dragon_smithing_stones.yaml
[ref43]: https://www.pushsquare.com/guides/elden-ring-how-to-complete-altus-tunnel
[ref44]: https://www.powerpyx.com/elden-ring-all-somber-smithing-stone-locations/
[ref45]: https://tarnished.app/other/somber-smithing-stone--8-
[ref46]: https://upcomer.com/how-to-find-a-somber-smithing-stone-8-in-elden-ring/
[ref47]: https://thenerdstash.com/elden-ring-all-smithing-stone-locations/
[ref48]: https://eldenring.wiki.gg/wiki/Somber_Smithing_Stone_9
[ref49]: https://www.gamerguides.com/elden-ring/guide/leyndell-royal-capital/locations/how-to-complete-the-subterranean-shunning-grounds/
[ref50]: https://eip.gg/elden-ring/guides/yelough-anix-tunnel-walkthrough/
[ref51]: https://www.gameskinny.com/tips/elden-ring-where-to-find-somber-ancient-dragon-smithing-stone-locations/
[ref52]: https://eldenring.wiki.gg/wiki/Somber_Smithing_Stone_4
[ref53]: https://eip.gg/elden-ring/guides/liurnia-of-the-lakes-walkthrough/
[ref54]: https://video-game-guide-walkthrough.supersoluce.com/solution/elden-ring-guide-walkthrough/er-optional-areas/nokron-eternal-city/nokron-eternal-city-part-1/
[ref55]: https://www.gamerguides.com/elden-ring/database/items/upgrade-materials/somber-smithing-stone-6
[ref56]: https://eldenring.wiki.gg/wiki/Somber_Smithing_Stone_7
[ref57]: https://vgkami.com/elden-ring-where-to-find-somber-smithing-stones/
[ref58]: https://eldenring.wiki.gg/wiki/Dark_Moon_Greatsword
[ref59]: https://eldenring.wiki.gg/wiki/Moonveil
[ref60]: https://eldenring.wiki.gg/wiki/Uchigatana
[ref61]: https://www.oneringcalculator.com/en/tools/elden-ring-smithing-stone-calculator
[ref62]: https://tarnishedsaga.com/guides/upgrading-weapons/
[ref63]: https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists/flasks.yaml
[ref64]: https://www.powerpyx.com/elden-ring-all-golden-seed-locations/
[ref65]: https://www.powerpyx.com/elden-ring-all-sacred-tear-locations/
[ref66]: https://eldenring.wiki.gg/wiki/Golden_Seed
