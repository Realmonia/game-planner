# 本体 NPC 路线复核

本表沿用 [Roundtable Guides 的 NPC 清单](https://roundtablehold.net/checklists/npc_questlines.html)及其 42 个分组。引用该清单时，链接文字是页内的英文小节名。其余链接用于核对死亡、跳步、商店或分歧。优先采用能说明触发条件、替代途径和掉落位置的资料，保留来源分歧。未用玩家存档复现实机事件。

[分支测试](../../tests/npc-branches.test.mjs)逐行从空白周目求解「目标」，按真实顺序重放，再排除「禁用」行动，要求同一目标无解。每行只代表一个可证伪的条件。[人物索引](../../scripts/check-story.mjs)另外逐项检查已列行动和截止点。目标与禁用列使用正式 ID，便于和[规则](../../src/games/elden-ring/npcReview.ts)、[剧情](../../src/games/elden-ring/story.ts)及[装备来源](../../src/games/elden-ring/acquisitionGates.ts)核对。

| 序 | 人物 | 目标 | 禁用 | 依据 | 路线结论与边界 |
| --- | --- | --- | --- | --- | --- |
| 1 | 白金之子艾尔帕斯 | secret | albus | [Albus](https://roundtablehold.net/checklists/npc_questlines.html) | 在白金村解除拟态取右半。解除拟态与交谈合并，左半不能单独开启密道。 |
| 2 | 贝纳尔 | bernahlReward | vargram | [Bernahl](https://eldenring.wiki.gg/wiki/Bernahl) | 王城委托须在拉卡德前回报。离开官邸后座椅上的剑仍可教战技。破屋击杀与铃珠升级条件待拆。 |
| 3 | 黑卫兵 | moatCurse | meetBoggart | [Blackguard Big Boggart](https://roundtablehold.net/checklists/npc_questlines.html) | 取回项链不等于买虾。破屋早杀后不能再买虾或触发外壕诅咒。暂时敌对躲避袭击的玩法未计。 |
| 4 | 铁匠修古 | spiritTune | hold | [Blacksmith Hewg](https://roundtablehold.net/checklists/npc_questlines.html) | 调灵需圆桌对话。告别对白合并，强化材料独立计算。 |
| 5 | 布莱泽 | endBlaidd | sword | [Blaidd](https://roundtablehold.net/checklists/npc_questlines.html) | 雾林与监牢会面有截止，释放不强制。菈妮线结束后塔外决战与早期误伤分开。 |
| 6 | 尤拉 | yuraLast | ravenmount | [Yura](https://eldenring.wiki.gg/wiki/Yura) | 第二教堂继承需学院红符。早杀或被夏玻利利取代后可另取长牙和突刺，雪山后拾取地点按上次相遇检查。 |
| 7 | 柏克 | beautiful | prattle | [Boc the Seamster](https://roundtablehold.net/checklists/npc_questlines.html) | 唤声与泪滴重生分开。金针和可修改的半神服饰是独立改衣条件，末段对话还需现场核对。 |
| 8 | 柯林与金面具 | runeOrder | regression | [Goldmask](https://eldenring.wiki.gg/wiki/Goldmask) · [柯林商店](https://eldenring.wiki.gg/wiki/Scribe_Corhyn) | 原本可给两位教师之一。会合后解锁光环，向金面具揭密后解锁不变盾牌。见下文的单独推进与施法检查。 |
| 9 | 狩猎死亡的 D | dShop | rootGift1 | [D](https://eldenring.wiki.gg/wiki/D%2C_Hunter_of_the_Dead) | 活人授课和死后铃珠分开。初遇击杀、交短剑、点火后回圆桌可取套装。 |
| 10 | D 的弟弟 | twin | dArmor | [D, Beholder of the Dead](https://roundtablehold.net/checklists/npc_questlines.html) | 交装后若兄长死于玩家之手，在导水桥刷新并反击。否则在死王子宝座回访，两条路线都给剑。 |
| 11 | 狄亚罗斯 | jarFarewell | jarAttack | [Diallos](https://eldenring.wiki.gg/wiki/Diallos_Hoslow) | 圆桌初见可跳过。湖区早杀可取头盔和鞭。正常路线先在官邸见面，离开后推进盗猎事件。 |
| 12 | 食粪者 | dungPuppet | potionDung | [Seluvis](https://eldenring.wiki.gg/wiki/Seluvis) · [Dung-Eater](https://roundtablehold.net/checklists/npc_questlines.html) | 药水与修复卢恩互斥。喂药后要兼得套装须在离开前击杀。开通傀儡交易后另付 5 个星光碎片。 |
| 13 | 艾德格 | edgar | morne | [Edgar](https://eldenring.wiki.gg/wiki/Edgar) | 破屋入侵按送信与城堡战推进。提前在摩恩城击杀并刷新也可取得葡萄和戟，海妲线不强制破屋战。 |
| 14 | 恩夏 | ensha | hold | [Ensha](https://eldenring.wiki.gg/wiki/Ensha) | 任一半秘密符节都可触发，回圆桌才发生入侵。残局首次回圆桌的极端时序待查。 |
| 15 | 菲雅 | runeDusk | fiaHug | [Fia](https://eldenring.wiki.gg/wiki/Fia) · [点火跳步记录](https://www.trueachievements.com/a354501/lichdragon-fortissax-achievement) | 圆桌正常告别或点火后在深根会面，拒绝可改口，交咒痕前杀死则失去梦境和卢恩。 |
| 16 | 葛托克 | gostocThrone | throne | [Gostoc](https://eldenring.wiki.gg/wiki/Gostoc) · [Gatekeeper Gostoc](https://roundtablehold.net/checklists/npc_questlines.html) | 正门或小路可开启早期商店。葛瑞克死后暂停，王座后增售古龙岩。早死铃珠只能转售基础库存。 |
| 17 | 基甸 | gideonReport | malenia | [Gideon Ofnir](https://roundtablehold.net/checklists/npc_questlines.html) | 分开地点情报与击杀报告，黑剑后无法再在圆桌报告。漏报后的孪生老妪补售待拆。 |
| 18 | 大壶 | great-jar | elevatorJar | [Great Jar](https://roundtablehold.net/checklists/npc_questlines.html) | 希芙拉河出口通往竞技场。三场红符为连续挑战，中途失败需重试，不授予部分奖励。 |
| 19 | 古兰格 | rootGift5 | quellBeast | [Gurranq](https://roundtablehold.net/checklists/npc_questlines.html) | 按逐份交付规划。第四份后暴走要压制，不以赎罪代替。一次交多份和主动击杀的报酬未计。 |
| 20 | 海妲 | seal | hyetta | [Hyetta](https://roundtablehold.net/checklists/npc_questlines.html) | 先交三颗葡萄，桥上讲明真相并刷新，再交指痕葡萄。取印记另需三指。 |
| 21 | 伊吉 | iji | endBlaidd | [Iji](https://roundtablehold.net/checklists/npc_questlines.html) | 商店解锁可经布莱泽或加入菈妮。报告结局必须先处理塔外决战，再刷新取遗物。 |
| 22 | 伊蕾娜 | edgar | irina | [Irina](https://roundtablehold.net/checklists/npc_questlines.html) | 合并接信和送信，保留正常回访与艾德格早死的差异。未单列伊蕾娜被玩家杀死的时序。 |
| 23 | 亚历山大 | alexDuel | alexLava | [Alexander](https://eldenring.wiki.gg/wiki/Alexander%2C_Warrior_Jar) | 早杀失去决斗和内容物。油壶会面与火焰巨人召唤不作必经步骤。 |
| 24 | 小壶 | jarBairn | alexDuel | [Jar-Bairn](https://eldenring.wiki.gg/wiki/Jar-Bairn) · [独立交付](https://www.gamepressure.com/elden-ring/jar-bairn/z3fc8b) | 小壶仍存活且取得内容物即可走独立路线。若狄亚罗斯已迁入，先完成盗猎与告别。 |
| 25 | 肯尼斯 | kenneth | kennethFort | [Kenneth Haight](https://roundtablehold.net/checklists/npc_questlines.html) · [王座条件](https://eldenring.wiki.gg/wiki/Nepheli) | 清要塞影响本人回报，不阻止涅斐丽继位。加入其麾下的对白合并。 |
| 26 | 勒缇娜 | apostate | latenna | [Latenna](https://roundtablehold.net/checklists/npc_questlines.html) | 持右半经洞窟相邀，先拿左半则失去正常邀约。直接拾骨灰不按完成离教废屋委托处理。 |
| 27 | 梅琳娜 | forge | giant | [Melina](https://roundtablehold.net/checklists/npc_questlines.html) | 先见三指会改变点火人选。解除癫火可重开其他结局，不能让梅琳娜回归。 |
| 28 | 米莉森与格威 | pestThreads | prosthesis | [Gowry](https://eldenring.wiki.gg/wiki/Gowry) | 格威开店后还要交义手才能购买虫丝。早杀、挑战与协助决定护符和金针。格威可重现的化身与最终遗物有别。 |
| 29 | 米利耶 | lawMiriel | teachMiriel | [Church of Vows](https://eldenring.wiki.gg/wiki/Church_of_Vows) | 交书无需先赎罪。按事件处理菈妮与瑟濂的敌对，赎罪不复活已死角色。未模拟米利耶被杀后的全部书目。 |
| 30 | 涅斐丽 | throne | nepheli | [Nepheli](https://eldenring.wiki.gg/wiki/Nepheli) | 交古王骨灰与服药互斥。继位需蒙葛特，肯尼斯与葛托克的缺席不阻断她的古龙岩。 |
| 31 | 帕奇 | tragoth | patchesMercy | [Patches](https://eldenring.wiki.gg/wiki/Patches) | 早杀关闭委托，铃珠仍保留普通商品。饶恕后日荫城和回洞窟连为一次回访，手势时点未拆。 |
| 32 | 毕迪 | pidiaNepheli | potionNepheli | [Pidia](https://eldenring.wiki.gg/wiki/Pidia) | 交刀或尝试给菈妮下药后死亡。仅涅斐丽服药时给其傀儡，其余给眠箭傀儡，铃珠可转售。 |
| 33 | 菈妮 | endStars | sword | [Ranni](https://roundtablehold.net/checklists/npc_questlines.html) · [琥珀药](https://eldenring.wiki.gg/wiki/Seluvis) | 祭典中暂停加入，碎星后可补。尝试下药须另行赎罪才能交刀，取得大剑后仍可选其他结局。 |
| 34 | 罗德莉卡 | roderika | spiritTune | [Roderika](https://roundtablehold.net/checklists/npc_questlines.html) | 圆桌两人往返开启调灵，不强制先送蛹群遗物。水母、手势与移居时点未拆。 |
| 35 | 罗杰尔 | rogier | black-assassin | [Rogier](https://roundtablehold.net/checklists/npc_questlines.html) | 城内学习、赠剑、烙印调查和沉睡遗物分开。加入菈妮后不能再走烙印调查，未细分睡前刷新次数。 |
| 36 | 菈雅 | ryaLeave | ryaAmnion | [Rya](https://roundtablehold.net/checklists/npc_questlines.html) | 交羊膜后离开、遗忘、击杀互斥，保留共同护符结果。未单列信件和秘药全部流向。 |
| 37 | 瑟濂与杰廉 | sellenFinal | lusat | [Sellen/Jerren](https://roundtablehold.net/checklists/npc_questlines.html) · [误伤](https://eldenring.wiki.gg/wiki/Witchbane_Ruins) | 拜师前误伤可赎罪。大书库协助或挑战不可互换，卢瑟特套装另需解封。 |
| 38 | 塞尔维斯 | charm | scheme | [Seluvis](https://eldenring.wiki.gg/wiki/Seluvis) | 三种药水去向互斥。魔力对蝎无需背叛菈妮。死后可转交铃珠，已开启的傀儡交易在遗体处延续。 |
| 39 | 夏玻利利 | shabriri | rold | [Shabriri](https://eldenring.wiki.gg/wiki/Shabriri) | 已受三指则不再安排见面，浪人套装可回原处取。会面不作三指前置。 |
| 40 | 塔妮丝 | tanithKnight | tanithStrike | [Tanith](https://roundtablehold.net/checklists/npc_questlines.html) | 官邸委托在拉卡德前完成。击杀拉卡德后回访并攻击塔妮丝才触发骑士。打击乐器不作该战前置。 |
| 41 | 托普斯 | thopsReturn | secondKey | [Thops](https://roundtablehold.net/checklists/npc_questlines.html) | 交的是学院屋顶第二把钥匙。校舍回收与睿智动作的用途分开，供奉卢恩与交谈合并。 |
| 42 | 梵雷 | medal | favor | [White-Faced Varré](https://roundtablehold.net/checklists/npc_questlines.html) | 按离线入侵推进，染布可去镇静教堂或候王礼拜堂。红符和勋章分开，联网入侵未纳入。 |

## 资料分歧与检查边界

- **菲雅**。[Eldenpedia](https://eldenring.wiki.gg/wiki/Fia)把短剑请求与祭典开启关联，Roundtable 按通常的亚坛路线描述。采用已开祭典的条件。英雄战和进王城传送门均不要求圆桌告别。若点火前未交短剑，按可核实的点火后跳步安排。其他导致她自然离开的更早时机尚未确认。
- **狄亚罗斯与小壶**。[人物条目](https://eldenring.wiki.gg/wiki/Diallos_Hoslow)与 Roundtable 对首次可离开的委托数写法不一。规划采用第二封委托或拉卡德，第一封后能否稳定离开待证。壶村以人物位置变化和倒地事件为准，不把刷新五次或六次写成固定次数。[提前击杀后交遗物](https://www.gosunoob.com/elden-ring/jar-bairn-npc-questline/)与正常告别均可走通。小壶死亡不提供赎罪恢复，未判定攻击其他村民后是否仍可挽回。
- **金面具**。[柯林已死时仍可继续](https://primagames.com/GAMING/ELDEN-RING-GOLDMASK-CORHYN-AGE-OF-ORDER-SECRET-ENDING)，本轮拆出亚坛大道提前死亡的路径。[雪山桥回访](https://www.ggrecon.com/guides/elden-ring-corhyn-quest/)可选。提交黄金律法原本只解锁购买。[回归性原理](https://eldenring.wiki.gg/wiki/Law_of_Regression)在雕像前另查智力 37、剩余 55 FP、已记忆 1 格法术与可用圣印记。[临时配装检查](../../src/games/elden-ring/npcCasting.ts)不改人物常驻数值，增益能否叠加及持续时间需按施法当时确认。
- **商店和敌对**。葛托克、D、塞尔维斯和毕迪的开店与购买分别记录。窗口结束后，只有已购买的商品继续有效，未购买的要等恢复交易或交铃珠。其他商人的实时库存和未记录的敌对不作推断。瑟濂拜师前受伤、琥珀药、古兰格暴走、D 的弟弟复仇分别采用赎罪、赎罪、压制和战斗。两次赎罪各自要求在对应事件后完成，未模拟同一滴同时解除多人的敌对。

本次覆盖 42 组的指定用例。未拆的例外、完整商店品目、任意时点死亡或复仇和全部隐藏对白仍归 P4.2，不能据此推出完整变体数量或 P4.9 全量结论。
