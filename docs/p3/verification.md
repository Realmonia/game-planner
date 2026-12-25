# P3.5 · 候选数据与核验记录

[开发计划](../roadmap.md#p3-status) · [可复现样例](../build.md) · [离线检查脚本](checks.mjs)

## 范围和证据

当前规划目标为[官方 App 1.17.2、Regulation 1.17.3](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-version-1172)。2026-12-25 对照[官方更新列表](https://www.eldenring.jp/news.html)，适用 Steam、PlayStation 与 Xbox 本体首周目。[1.17 公告](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-version-117)中单独购买的 Tarnished Pack 未计入本体。

后续补丁先核对 App 和 Regulation 两个版本号、平台及影响范围，再更新[版本定义](../../src/games/elden-ring/version.ts)、相关数据、示例与迁移测试。补丁说明优先，未说明的行为查公开数据及攻略。来源版本、目标版本分别保留。资料有分歧时保留上下界和选择依据。

本轮以可追溯的公开资料核对本体战前规划。见[223 项数值和三处矿点分歧](network.md)。其中 79 项可用固定提交重复比对，其余按攻略、清单和规则人工查对。361 个参考字段还包括 25 个内部编号和 113 个历史经济字段，正式回放已移除卢恩。实机记录只用于自愿补证，不作为验收或发布条件。

## 数据源如何取舍

| 资料 | 用途 | 不能据此判定 |
| --- | --- | --- |
| [Thomas Clark 的武器表](https://github.com/ThomasJClark/elden-ring-weapon-calculator/blob/3539d87e446f3b9d5b94157f8a2023e28ffea7d2/public/regulation-vanilla-v1.17.js) | 固定到标注为 1.17 的数据。逐名核对四把武器的 11 个持握字段，打刀无智力要求按 0 处理 | 玩家安装版本、持握方式和临时属性增益 |
| [Roundtable Hold 清单](https://github.com/RoundtableHold/roundtablehold.github.io/tree/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists) | 解析七件护符的加成。将 30 条黄金种子映射到 28 处地点，另查 12 处圣杯露滴、21 处古龙岩和三条护符皮袋记录 | 清单行的地点配对由人工审阅，核对器检查行是否存在和数量。三条皮袋记录只对照名称，不算进 79 项。清单不能验证任务顺序或进场前可用性 |
| [Eldenpedia](https://eldenring.wiki.gg/wiki/Iji)、[Neoseeker](https://www.neoseeker.com/elden-ring/Bosses/Fallingstar_Beast) 及分区攻略 | 交叉检查伊吉限购、战后掉落和位置。遇到不同数量先区分整洞、矿脉和单点 | 页面会更新，同源转载不增加可信度。[Fextralife](https://eldenring.wiki.fextralife.com/Elden_Ring_Wiki) 和 [Fandom](https://eldenring.fandom.com/wiki/Elden_Ring_Wiki) 本次未取得可复核正文，未作数值依据 |
| [万代南梦宫补丁说明](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-version-1172) | 区分 App 和 Regulation。例如 App 1.17.2 对应 Regulation 1.17.3 | 无法从公告推断 1.17 武器表已适配该组合，或当前玩家正在用该版本 |

[武器计算器的包声明](https://github.com/ThomasJClark/elden-ring-weapon-calculator/blob/3539d87e446f3b9d5b94157f8a2023e28ffea7d2/package.json)和 [Roundtable Hold 的许可](https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/LICENSE)分别标注 MIT 和 GPL-3.0。这里仅保留核对所需的数值、条目标识和链接。未引入上游代码、整表或图片。项目的 MIT 许可不替代各来源的条款。

## 如何复核

1. 运行 `npm run data:web`。脚本只向 GitHub 请求两份指定提交的五个文件，按 JSON 和清单文本读取，不执行下载内容，不写入游戏或本地计划。上游字段变化、缺行、重复 ID、数值不符或网络异常均须人工检查。
2. 人工逐条核对 [映射表](evidence.mjs) 的地点、数量、普通与失色档位及来源范围。数量冲突保留双方出处与采用理由。更新固定提交时也要重新检查清单 ID 和地点的对应关系。
3. 变更后运行 `npm run evidence:write`、`npm run coverage:write` 和 `npm run data:check`，检查生成差异并补充正反例。离线检查只将规划器和本仓库的核验记录比较，不访问网站。
4. 若要解决冲突，可按下方方法补充游戏内读数。用实测标注单独的地点和版本，不能将首次比对通过推广为全部路线已验证。

## 补充资料与历史试算

下表保留内部编号、早期卢恩试算和补给上限的出处。当前战前数值以[逐项网络清单](network.md)为准。

| 核验项 | 当前建模 | 资料及限制 |
| --- | --- | --- |
| 武器与护符 | 暗月大剑 3090000，名刀月隐 9060000，打刀 9000000，魔力对蝎 0x200007D0 | [物品 ID 对照](https://github.com/veeenu/eldenring-practice-tool/blob/main/xtask/src/codegen/item_ids.yml)使用含物品类别的编号，与单张参数表的行号分开。标识只供交叉检查 |
| 材料 | 种子 0x4000271A，露滴 0x40002724。普通石 [1–8] 从 0x40002774 起，末档 0x4000279C。失色 [1–8] 从 0x400027B0 起，**[9] 为 0x400027D8**，古龙岩失色为 0x400027B8 | 同上。最后两档不能顺推编号。共检查 25 个不同标识，未使用外部程序操作游戏 |
| 单手面板和逐级强化费 | 按力气、灵巧、智力排列。暗月大剑 16/11/38，月隐 12/18/23，打刀 11/15/无智力门槛。各自升满预估 18,810、11,880、26,350 卢恩 | [暗月大剑](https://rankedboost.com/elden-ring/dark-moon-greatsword/)、[月隐](https://rankedboost.com/elden-ring/moonveil/)、[打刀](https://rankedboost.com/elden-ring/uchigatana/)、[属性对照](https://mobalytics.gg/gamebase/guides/elden-ring-best-weapons)。强化费用依赖同一数据站，优先实测 |
| 配方和商店 | 普通每档 2、4、6 块，+25 另用 1 块。失色各 1 块。伊吉前四档单价 2,000、3,000、4,000、6,000 | [普通石配方](https://eldenring.wiki.gg/wiki/Smithing_Stones)、[伊吉库存](https://primagames.com/tips/where-to-find-smithing-master-iji-the-war-counselor-in-elden-ring)。正式规划按伊吉可交易估算，前两档不限量，第三、四档各限购 3 块。开局前的购买历史和 NPC 状态变化未知 |
| 武器与矿点 | 盖尔坑道熔岩土龙掉落月隐，首周目计 7,500。打刀假设起点已有。宁姆格福坑道可选 8 块锻造石 [1] | [月隐](https://www.gameskinny.com/tips/elden-ring-where-to-find-the-moonveil-katana-location/)、[打刀初始持有](https://eldenring.wiki.gg/wiki/Uchigatana)、[坑道矿点](https://www.gamepur.com/guides/elden-ring-all-smithing-stone-locations-in-limgrave-tunnels)。失色取材位置见[强化样例](../build.md) |
| 首周目基础卢恩 | 覆盖规划网标为 Boss 的 17 个节点。组合战按一次结算。灾厄影子、杂兵、卖出物品等未计入 | [卢恩表](https://eldenring.wiki.gg/wiki/Runes)、[Boss 对照](https://www.eldenringcompass.com/bosses)。基甸有冲突，见下文 |
| 圣杯 | 初始 4 次，每两次升级增加 1 颗费用，共需 30 颗到 14 次。露滴逐级升到 +12 | [次数与费用](https://eldenring.wiki.gg/wiki/Flask_of_Cerulean_Tears)、[露滴](https://eldenring.wiki.gg/wiki/Sacred_Tear)、[种子点位](https://www.powerpyx.com/elden-ring-all-golden-seed-locations/)、[露滴点位](https://www.powerpyx.com/elden-ring-all-sacred-tear-locations/)。收录 40 处绕行，未覆盖全图，不含敌人随机掉落 |

## 战前路线参考值

下列为[首批来源](early.md)的依据，数量按能定位的一次完整搜集估计。交易和击杀各结算一次。不同攻略可能合并相邻尸体、混用普通石和失色石或算入增益，优先核对会改变第一处缺口的数值。

| 适用范围 | 参考依据与待核项 |
| --- | --- |
| 剑刃戟 | [持握要求](https://eldenring.hundodex.com/items/nightrider-glaive)按 26 力气、10 灵巧。[逐级费用](https://rankedboost.com/elden-ring/nightrider-glaive/)暂取 +1 为 690，此后每级多 138，+25 为 4,002。按[湖区骑兵](https://diamondlobby.com/elden-ring/how-to-beat-nights-cavalry/)掉落和 5,600 收入建模 |
| 厚重质变 | [铁砥石刀](https://eldenring.wiki.gg/wiki/Iron_Whetblade)和[钥匙](https://eldenring.wiki.gg/wiki/Stonesword_Key)与玛尔基特打包，默认保留狩猎巨人。另可选[战吼](https://eldenring.wiki.gg/wiki/Ash_of_War%3A_War_Cry)，估价 800 |
| 人物 | [职业起点](https://eip.gg/elden-ring/guides/classes/)、[双手持握](https://mistergamers.com/guides/elden-ring-weapon-scaling-attributes-explained/)和[升级费用](https://tarnishedforge.com/level-calculator)。按当前等级逐级向下取整再加 1。流浪骑士从 9 级升到 21 级估算 19,673，需核验低等级分段及取整 |
| 买价和解锁 | [购石单价](https://segmentnext.com/elden-ring/items/smithing-stones)按每档 200、400、600、900、1,200、1,500、2,400、3,600 处理。[四枚矿工铃珠与安歇教堂](https://www.pcgamer.com/where-to-get-smithing-stones-elden-ring/)用于访问与古龙岩校验 |
| 普通石采集 | 按区域从 Tarnished 的 [2](https://tarnished.app/other/smithing-stone--2-)、[3](https://tarnished.app/other/smithing-stone--3-)、[4](https://tarnished.app/other/smithing-stone--4-)、[5](https://tarnished.app/other/smithing-stone--5-)、[6](https://tarnished.app/other/smithing-stone--6-)、[7](https://tarnished.app/other/smithing-stone--7-)、[8](https://tarnished.app/other/smithing-stone--8-) 档中选取。检查瑟利亚与亚坛合计能否得到 12 块 [5]、亚雷萨裂像能否取到 2 块 [6]，并确认买石补差 |
| 早期战斗 | [龙墓骑兵](https://marco.gendry.dev/eldenring/guide/regions/greyolls-dragonbarrow/) 42,000，与湖区骑兵分开。[结晶人和玛尔基特](https://plarium.com/en/blog/elden-ring-boss-locations/) 3,000、12,000，[亚坛与瑟利亚坠星兽](https://www.neoseeker.com/elden-ring/Bosses/Fallingstar_Beast) 11,000、7,600。战斗和矿石归同一来源时一并记账 |
| 桂奥尔 | [Millenium](https://www.millenium.org/guide/389180.html)和[龙墓攻略](https://tarnishedtraveler.com/elden-ring-caelid-guide-part-3-into-the-dragonbarrow/)涉及本体和小龙的不同口径。暂只收本体 50,000，排除增益、小龙和重复结算。需分开观察每次到账 |
| 红狼前冲 +21 | 核对[火山官邸](https://eip.gg/elden-ring/guides/volcano-manor-walkthrough/)、[深根](https://www.neoseeker.com/elden-ring/walkthrough/Deeproot_Depths)、[蒙格温王朝](https://www.gamerguides.com/elden-ring/database/locations/mohgwyn-palace/mohgwyn-palace)和[梵雷的线下路线](https://eldenring.wiki.gg/wiki/White_Mask_Varr%C3%A9)。王朝、深根仅在允许长线时纳入。道具位置、NPC 存活、离线入侵及战后可达性须逐项验证 |

历史试算用于模型对照。模拟输出不应填入观测表。

## 历史卢恩参考值的分歧

[卢恩汇总表](https://eldenring.wiki.gg/wiki/Runes)列出基甸 180,000。[Prima Games](https://primagames.com/gaming/elden-ring-how-to-beat-sir-gideon-ofnir-the-all-knowing) 与 [EIP Gaming](https://eip.gg/elden-ring/guides/how-to-beat-sir-gideon-ofnir-the-all-knowing/) 的单场攻略均列 150,000。样例暂用后者，差额 30,000 不影响更早的蒙葛特战前检查。实测时优先排除增益、多人和周目差异。现阶段没有实机数据，不能把这个差异写成特定补丁改动。

## ERDB 评估

[固定提交说明](https://github.com/EldenRingDatabase/erdb/blob/e2028a6e044b920a471388fb4e1c468b31b64350/README.md)介绍了按表生成 JSON、结构校验和版本差异工具。适合离线比对物品、装备参数及版本差异。路线中的先后顺序、能否返回铁匠、哪条绕路顺手仍需独立证据。此次访问 [OpenAPI](https://api.erdb.wiki/openapi.json) 未成功，无法验证线上字段、版本覆盖或响应；也未读取本地游戏文件。现阶段保留独立建模与数据比对。

[MIT 许可](https://github.com/EldenRingDatabase/erdb/blob/e2028a6e044b920a471388fb4e1c468b31b64350/LICENSE)适用于工具代码。游戏素材、图标、生成物和上游命名各有来源，未据此推定再分发权。应用没有打包上游数据表、图标或 ERDB 代码。上表只列事实核对与出处，外部编号保留在开发核验资料中。公开发行前仍需检查来源条款和项目许可。

## 怎样对照实机

以下流程仅供自愿补证。

**从艾雷教堂开始，首次到达时记录一项即可。** 不需要读档工具、联网服务或修改游戏。

1. 拍标题画面的 App Ver. 和 Regulation Ver.。两个值分别照填。记录平台、DLC 是否安装、周目和单人或联机状态。
2. 找到锻造台前，在置物包里查看普通锻造石 [1] 的数量。拍下地点和拾取前数值，然后只拿台上的一件物品，再拍一次相同物品的数量。已经拿过就换一处，不用重开。期间不要买卖、强化或整理木箱。
3. 打开构建生成的 `dist/observe.html`，搜索“艾雷教堂”，填前后读数及截图文件名，点「检查本次变化」。护符可记录佩戴前后同一项受影响的基础属性，只改变一件装备，避开 99 上限。矿洞整批数量需要完整采集，不要拿部分采集量与全洞比较。
4. 点「保存 JSON 到本机」，连同原截图保存在个人目录。文件默认不参与构建。保留不一致的原始读数，单条符合也不能自动把整个版本标成已验证。对外讨论时只分享必要截图和脱敏结果，隐藏账号和本机路径。
5. 验收记录按平台、双版本和模式分别核对。评审者需检查物品档位、地点、拾取条件、前后差值与证据是否吻合。出现分歧先复现再修订来源与回归用例。剧情前置、钥匙消耗和可否返回需额外文字记录。

记录页只列可从背包和属性界面观察的拾取与加成。下面的开发检查还包含 ID、历史费用等旧版参考字段。正式战前规划不使用卢恩。页面及脚本测试均用合成读数，实测计数保持为零。

[脚本](checks.mjs)提供 361 个数值检查项。空值表示未观察，不能将参考值直接用作实测证据。运行以下命令不会访问游戏或联网。

```powershell
node docs/p3/checks.mjs
New-Item -ItemType Directory -Force docs/local | Out-Null
node docs/p3/checks.mjs --blank | Set-Content -Encoding UTF8 -NoClobber docs/local/p3-observed.json
node docs/p3/checks.mjs docs/local/p3-observed.json
```

在本地记录平台、App 和 Regulation 两个版本、DLC 状态、周目与模式、证据位置和实际读数。编号必须按十进制整数填入。允许部分核对。脚本输出检查数、待查数及差异，发现差异或输入无效时返回非零状态。输出不会修改计划或自动标记补丁已验证。尚需人工核对地点、对话条件及商店状态。
