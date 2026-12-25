# P4.9 · 本体范围与缺口

由 [检查脚本](../../scripts/check-story.mjs) 生成。修改规则或下方核对索引后运行 `npm run coverage:write`。CI 用 `npm run data:check` 核对引用和报告差异。数据包为 base-7，本体首周目，按[官方补丁 App 1.17.2 · Regulation 1.17.3](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-version-1172) 规划，核对日期 2026-12-25。

## 关系图与回放

共 585 个进度记录，含 230 个可做战前准备的行动和 6 个自动事实。另有 117 场地区战斗，其中 73 场和进度记录同 ID。去重后 629 个节点，274 个战斗节点，843 条候选关系，29 条跨层。地上 580，地下 49。

[剧情回归](../../tests/story.test.mjs)逐个从空白起点推导、重载、核对图中父节点并尝试破坏前置或时限。包含 6 种互斥结局、15 个计数条件、41 个任选入口和 147 个截止条件。[王城用例](../../tests/progress-gates.test.mjs)覆盖十对来源及老翁掉落先于碎星，[桌面回归](../../tests/encounters-browser.mjs)覆盖交互。测试验证规则内的一致性，无法发现所有尚未录入的条件。

## 获取路径与战斗覆盖

[逐项清单](acquisitions.md)对照 [Roundtable 地区战斗](https://roundtablehold.net/checklists/bosses.html)的 242 行，映射到 240 个本地战斗。两场多阶段战斗各合并一次。该清单不涵盖游戏中的所有敌人。

在 1359 条路径中，1064 条有进度或战斗门槛，其中 1012 条使用进度条件。644 条通过[逐路径映射](../../src/games/elden-ring/acquisitionGates.ts)细化了来源。其余 295 条中，128 条为刷取，1 条保留当地条件确认，166 条按当地拾取或交易安排。各条核对结果见[当地来源](local-review.md)。

装备来源按物品 ID 和路径编号绑定。交付类技能会约束书籍、老师和时限。同一卷轴或祷告书的不同教师互斥。追忆兑换与恩雅出售的装备同时检查对应战斗和面见恩雅。手动确认不能越过未达成的门槛。

## 分区盘点

节点和战斗按图中分区统计。装备按取得路径统计，共 1313 件、1359 条路径。无门槛字段表示没有 gate 或 boss，共 295 条，可能还需寻找、购买或对话。条件确认 745 条，随机刷取 284 条，各列可以重叠。地区战无父边一栏仅统计额外遭遇，共 25 场，不代表开局可达。

| 地区 | 节点 | 战斗 | 地区战无父边 | 装备路径 | 无门槛字段 | 条件确认 | 刷取 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 宁姆格福 | 112 | 30 | 4 | 284 | 89 | 179 | 50 |
| 啜泣半岛 | 18 | 12 | 5 | 50 | 33 | 19 | 13 |
| 史东薇尔城 | 22 | 7 | 0 | 52 | 0 | 31 | 20 |
| 湖之利耶尼亚 | 89 | 32 | 8 | 169 | 84 | 99 | 37 |
| 卡利亚城寨 | 27 | 5 | 0 | 42 | 8 | 15 | 2 |
| 雷亚卢卡利亚 | 15 | 6 | 0 | 38 | 0 | 18 | 5 |
| 盖利德 | 35 | 22 | 5 | 107 | 62 | 55 | 30 |
| 桂奥尔龙墓 | 21 | 10 | 3 | 37 | 18 | 11 | 6 |
| 红狮子城 | 9 | 4 | 0 | 4 | 1 | 0 | 0 |
| 亚坛高原 | 66 | 40 | 0 | 140 | 0 | 74 | 22 |
| 格密尔火山 | 16 | 11 | 0 | 55 | 0 | 25 | 7 |
| 火山官邸 | 29 | 8 | 0 | 29 | 0 | 14 | 3 |
| 王城罗德尔 | 38 | 14 | 0 | 83 | 0 | 50 | 28 |
| 巨人山顶 | 26 | 15 | 0 | 77 | 0 | 48 | 15 |
| 化圣雪原 | 17 | 11 | 0 | 40 | 0 | 16 | 7 |
| 米凯拉的圣树 | 11 | 5 | 0 | 30 | 0 | 17 | 13 |
| 天空城 | 11 | 9 | 0 | 27 | 0 | 18 | 3 |
| 灰城罗德尔 | 3 | 2 | 0 | 12 | 0 | 6 | 0 |
| 黄金树内部 | 7 | 1 | 0 | 0 | 0 | 0 | 0 |
| 希芙拉河 | 6 | 2 | 0 | 15 | 0 | 12 | 9 |
| 诺克隆恩 | 13 | 7 | 0 | 14 | 0 | 8 | 1 |
| 深根底层 | 13 | 5 | 0 | 15 | 0 | 8 | 0 |
| 安瑟尔河下游 | 3 | 2 | 0 | 8 | 0 | 2 | 1 |
| 安瑟尔河主流 | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| 诺克史黛拉 | 1 | 1 | 0 | 14 | 0 | 12 | 12 |
| 腐败湖 | 6 | 4 | 0 | 4 | 0 | 2 | 0 |
| 月光祭坛 | 8 | 6 | 0 | 4 | 0 | 0 | 0 |
| 蒙格温王朝 | 4 | 3 | 0 | 9 | 0 | 6 | 0 |

### 无进度父边的额外遭遇

原 27 场中，亨利克斯已接入加入官邸前的时限，萨米尔古英雄接入监牢用钥条件。这两场已进入进度规则。下表按当地触发方式核查其余遭遇，不强制添加无关战斗。见[逐组依据](../p3/encounters.md#早期地区战复核)。

| 触发方式 | 遭遇 |
| --- | --- |
| 夜间出现 | 湖区黑夜骑兵、龙墓桥黑夜骑兵、战灰破屋猎人、半岛黑夜骑兵、湖东黑夜骑兵、结缘教堂猎人、隐居商人猎人 |
| 进入当地地下城 | 结晶人、瑟利亚坠星兽、蒙流墓地斗士、风暴根脚归树看门犬、片鳞混种、穿刺墓地看门犬、灵庙原野墓地影子、绝路墓地唤灵蜗牛、断崖下墓地看门犬、盖利德墓地影子、小黄金树双看门犬 |
| 到场触发入侵 | 血指涅利乌斯、安娜塔西亚·教堂 |
| 当地小黄金树 | 半岛黄金树化身、湖西黄金树化身、湖东黄金树化身、盖利德腐败化身、龙墓腐败化身 |

## 世界入口索引

索引列出当前世界图的全部连接。关联行动可以是经过该入口的示例，未必是唯一入口或硬性条件。横线表示只有通行记录。四条无独立行动的道路见[通行依据](../p1-coverage.md#普通道路复核)。分区缺少的其他入口见 [P1](../p1-coverage.md)。

| 通行 | 关联行动 ID | 处理方式 |
| --- | --- | --- |
| 献祭大桥 | morneRoad | 半岛道路 |
| 龙息废墟传送陷阱 | selliaTrap | 龙息废墟至坑道，回程限制 |
| 水车下铁少女 | abductor virgins | 水车底被吞入后传送至拷问所 |
| 菈雅的邀请 | ryaNecklace ryaRide | 取回项链后经菈雅传送 |
| 四钟楼 · 候王礼拜堂 | chapelWay | 四钟楼回访开局礼拜堂 |
| 四钟楼 · 崩毁土地 | belfrySky | 四钟楼孤岛，仅能取得平台物品 |
| 四钟楼 · 永恒之城 | belfryNok | 四钟楼孤立平台，不能绕过陨石坑 |
| 癫火封印暗墙 | sewerPass deepAccess | 王城下水道暗墙，毋须接受癫火 |
| 通城隧道 | iron | 关卡 |
| 接肢葛瑞克 | godrick | 关卡 |
| 断桥旁山路 | - | 山路，不强制击杀葛瑞克 |
| 学院封印 | academyKey | 钥匙 |
| 通往城寨的道路 | - | 王室领地废墟北侧幻影墙，无需打地下室 Boss |
| 熏火教堂 | - | 沿路进入盖利德，教堂入侵不作为区域门槛 |
| 盖利德北部 | - | 从奇列姆废墟向东越沟至龙墓西方，不强制走瑟利亚 |
| 野兽神殿传送门 | sanctumWay | 第三教堂后传送 |
| 不破大桥 | festival radahn | 祭典触发与参战 |
| 迪可达斯大升降机 | lift | 完整符节 |
| 古遗迹断崖 | cliff | 断崖登顶 |
| 罪人桥方向 | volcanoRoad manorGate | 山路入官邸 |
| 火山山路 | guestKey prisonTown noble manorDoor juno rykard | 牢镇或委托觐见 |
| 王城东边城墙 | hold audience sentinel capital | 守卫与大卢恩 |
| 洛德大升降机 | rold | 禁域和升降机合并 |
| 圣树秘密符节 | albus niall solHalf secret | 两半符节 |
| 仪典镇奥缇那 | ordina tree-knight | 点四灯后传送入圣树 |
| 巨人火焰大锅 | forge | 点火 |
| 释放命定之死 | maliketh | 灰城切换 |
| 黄金树入口 | loux beast | 黄金树 |
| 希芙拉河井 | siofraWell | 乘井下行 |
| 陨石坑 | radahn nokron | 陨石坑 |
| 大瀑布水潭 | roots | 石像鬼与石棺合并 |
| 死王子宝座 | champions audience capital | 深根传送门与大卢恩 |
| 无名永恒之城 | deepAccess necropolis lakeRot | 深根至主流 |
| 安瑟尔河井 | ainselWell | 仅到下游 |
| 蕾娜魔法师塔 | delivered ranniPortal doll | 交刀后使用塔顶传送门 |
| 乌鲁王朝遗迹 | doll shadow | 地下段合并 |
| 诺克史黛拉水潭 | lakeRot waterfall | 大回廊石棺 |
| 黑暗弃子 | astel moon | 登坛另需戒指 |
| 纯血骑士勋章 | rose dynasty favor medal | 入侵、染布与勋章 |
| 雪原西侧传送门 | secret snowPortal mohgAccess | 雪原西侧传送门 |

## NPC 与跨任务影响

对照 [Roundtable 本体 NPC 清单](https://roundtablehold.net/checklists/npc_questlines.html) 的 42 组人物，列出已关联行动和人工核对范围。共享任务可以引用同一行动。动作覆盖与全部对白分支分别核对。未复制攻略正文。
逐项核对 249 个关联进度（含自动事实）。对可执行行动从空白起点求解，按已有截止条件构造 169 条真实失效路线，检查截止后拒绝补排。其中 145 条撤回最后一步后可重新推导，其余须回到更早的分岔。逐步回放恢复动作并验证清单截止提示与排除项。另有 90 对条件能同时满足，已检查先后顺序。单项求解不代表同一周目可完成全部分支。


| 人物 | 关联行动 ID | 触发、分歧与限制 |
| --- | --- | --- |
| 白金之子艾尔帕斯 | albus secret | 秘密符节右半与合符，拟态罐子定位靠提示 |
| 贝纳尔 | merchantBernahl manorBernahl bernahlSword bernahlStock manorStock vargram bernahlReward bernahl | 破屋、官邸、王城双人委托及天空城入侵 |
| 黑卫兵 | ryaNecklace meetBoggart boggart moatCurse killBoggart blackguardEnd | 先买虾可开启迁移，早杀与外壕冲突 |
| 铁匠修古 | hold spiritTune roderika | 圆桌调灵对话，强化另走材料回放 |
| 布莱泽 | blaiddHowl blaiddGaol blaiddStudy intel blaiddFree endBlaidd | 雾林、监牢、调查、获释与塔外决战 |
| 尤拉 | killYura ravenmount yuraLast yuraRelic yuraSword yuraArt eleonora shabririEnd | 早杀与学院红符互斥，第二教堂与雪山分别判定 |
| 柏克 | coastChiefs boc bocGold prattle beautiful rebirth | 取针、黄金针、唤声泥颅与重生选择 |
| 柯林与金面具 | corhyn corhynRoad corhynDeath corhynRelics mask corhynCity maskAlone immutableShield law lawMiriel lawCorhyn smithRetort regression maskSnow runeOrder | 两位教师、雕像前临时智力与 FP、可选雪山回访及灰城 |
| 狩猎死亡的 D | killD dShop dagger dArmor dGone dBell dStock | 初遇早杀、死根教学、短剑、孪生套装与铃珠转售 |
| D 的弟弟 | dArmor twin dBrother dRevenge twinSword | 宝座回访或导水桥复仇，取回孪生套装与剑 |
| 狄亚罗斯 | diallosLake diallosManor diallos diallosKill jarAttack jarFarewell diallosLoot | 早杀或官邸至壶村，委托或拉卡德、遇袭与刷新 |
| 食粪者 | gaol gaolKill dung-eater runeCurse potionDung dungArmorNow dungPuppet gavel | 开门、外壕、五枚诅咒或药水、监牢早杀 |
| 艾德格 | irina morneKeep morne edgar killEdgar edgarLoot | 送信与城堡战、破屋入侵或提前击杀的葡萄和武器 |
| 恩夏 | ensha | 入侵与符节，圆桌传送合并 |
| 菲雅 | dagger cursemark fiaMove fiaRefuse fiaEmbrace fiaKill fiaHug lichdragon runeDusk | 点火跳过短剑、拒绝后再谈、早杀、交咒痕与入梦 |
| 葛托克 | darkRoom gostocGate gostocShop gostocAway gostocTrade killGostoc gostocBell throne gostocThrone gostocStock | 两段商店窗口，早死保留普通货物，王座古龙岩失效 |
| 基甸 | discardPotion gideonDynasty gideonTree gideonBlood gideonReport gideon | 处理药水、王朝与圣树情报、黑剑截止及灰城战 |
| 大壶 | siofraWell elevatorJar great-jar | 升降机、峡谷及三场红符，合并为一项挑战 |
| 古兰格 | rootGift1 rootGift2 rootGift3 rootGift4 quellBeast rootGift5 rootGift6 rootGift7 rootGift8 gurranq | 九个不同来源、累计交付、第四份后平息敌意 |
| 海妲 | grapesCastle grapesRuins edgar hyettaLake hyettaRuins hyettaBridge vyke hyetta seal | 三枚普通葡萄、指痕葡萄、三指与印记 |
| 伊吉 | ijiShop iji | 布莱泽或加入菈妮后解锁商店、任务善后 |
| 伊蕾娜 | irina | 送信起点 |
| 亚历山大 | alexEarly alexDunes alexLava alexDuel | 早取与决斗互斥，非必需相遇未拆 |
| 小壶 | jarTalk jarKill jarAttack jarFarewell jarBairn | 交遗物可独立进行，若狄亚罗斯迁入则先完成盗猎事件 |
| 肯尼斯 | kennethFort kenneth throne | 要塞回报可独立完成，涅斐丽继位不强制肯尼斯在场 |
| 勒缇娜 | lakeHound albus latenna solHalf secret apostate | 洞窟、右半、左半截止、离教废屋 |
| 梅琳娜 | hold audience rold forge frenzy cure | 邀请、圆桌、恩雅与点火时序 |
| 米莉森与格威 | oneil repairNeedle millicent gowryShop prosthesis pestThreads windmill earlyProsthesis aid-millicent duel-millicent gowryEnd needle | 修针、商店、义手、协助与挑战、格威遗物 |
| 米利耶 | teachMiriel academyScrollMiriel lawMiriel miriel ranniAbsolve sellenAbsolve | 授课与赎罪分开。三卷轴、八祷告书分别选择教师 |
| 涅斐丽 | killNepheli spearGift nepheliVillage hawk nepheli potionNepheli throne | 早杀、白金村、风暴鹰、药水和王座 |
| 帕奇 | patchesChest patchesKill patchesMercy patchesShop patchesBell patchesStock tragoth patchesReturn deadPatches | 饶恕与击杀互斥、商店、委托、回访 |
| 毕迪 | pidiaShop tutorsGone pidia pidiaNepheli pidiaDolores pidiaBell pidiaStock | 交刀或下药后回收铃珠，按涅斐丽是否服药区分傀儡 |
| 菈妮 | joined amberBetrayal ranniAbsolve delivered sword endStars | 祭典暂停、下药暂停与赎罪、交刀与结局 |
| 罗德莉卡 | hold spiritTune roderika | 圆桌修古对话，骨灰强化不在装备库 |
| 罗杰尔 | rogierStorm rogierRapier black-assassin rogier rogierDeath | 城内教学、圆桌赠剑、烙印、沉睡后遗物 |
| 菈雅 | ryaNecklace ryaRide ryaAmnion ryaLeave ryaForget ryaKill ryaReward | 邀请传送、羊膜、离开、遗忘及击杀结局 |
| 瑟濂与杰廉 | pumpkin sellenHostile sellenAbsolve sellenStudy azur sealbreaker lusat sellenSoul castleReset jerrenRuins aid-sellen aid-jerren sellenFinal | 拜师、起源法术、解封、移植、杰廉和大书库分支 |
| 塞尔维斯 | blaidPotion discardPotion potionNepheli potionDung selShop potionCellar puppets scheme charm amberBetrayal tutorsGone selRuins selBell selStock dungPuppet | 三种处置互斥、傀儡、交刀或下药截止与遗物 |
| 夏玻利利 | shabriri shabririEnd | 雪山相遇，不作为三指硬门槛 |
| 塔妮丝 | guestKey istvan rileigh juno tanithVisit tanithStrike tanithKnight | 三次委托、回访和骑士 |
| 托普斯 | thopsMeet academyRoof secondKey thops thopsReturn convertedTower | 第二把钥匙、交付、回访和边境塔 |
| 梵雷 | audience rose dynasty favor maidenInhibit maidenChapel medal varre | 恩雅、离线入侵、两处染布、勋章及红符，联网不计入 |

## 本轮交叉检查与资料边界

- 世界与战斗对照 242 行参考战斗、53 处[地牢](world-review.md)和[固定采集点](../p3/coverage.md)。地下城不按每条走廊拆节点，散落材料未取得穷尽目录。
- 装备逐件试排与重载见[装备测试](../../tests/equipment.test.mjs)。[当地来源](local-review.md)区分刷取、开局自报与独立门槛。
- 学院、封印和盖尔坑道按可定位的固定采集段分别规划 9、4、7 块，保留[整矿数量分歧](../p3/network.md)。
- 人物的跳步、死亡、商店、敌对和赎罪见[分支核对](npc-review.md)。[路线资源](route-supplies.md)包括钥匙、龙飨、复制和施法检查。无需读取游戏存档。具体适用范围见[桌面评审](readiness.md)。
