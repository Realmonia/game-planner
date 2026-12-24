# P3.3 · 在周目目标里搭配全身装备

在正式版「周目目标」展开「目标配装」。选装备就可以生成清单，也可以加上通关、支线、少打 Boss 等目标。核心交互离线可用。

1. 点选左右手，各有三个位置。「＋ 副武器」展开其余四个。武器、盾牌、法杖与圣印记共用手持位。可换战技的装备下方能选战灰和质变。目录可按中英文名、种类和地点搜索。
2. 分别选头、身、手、腿和最多四枚护符。添加魔法或祷告，填基础记忆格。这里只定义要穿戴什么，人物数值和各场的强化下限在路线规划中填写。
3. 「成型时点」默认只安排获取。也可以指定要在哪一场进度战前穿上整套。比如选月隐和红狼，盖尔坑道会排到红狼前。改成暗月大剑时，检查红狼进场前还缺哪些条件。
4. 「获取方式与排除」按清单顺序采用第一条未排除来源。起点已有免排获取。随机掉落、未拆完的 NPC 事件和其他有条件的来源要单独确认，确认不会绕过已知地区和前置战。若排除全部来源，会提示恢复其一。
5. 生成路线，到第二页点战斗查看「目标配装」。指定场次将可用加成计入面板，其他场次显示假设穿戴的结果。本场手动护符优先。执行清单按行动顺序列出装备、地点和提示。改目标时先预览差异，无法保留的步骤会提示。旧格式 5 方案可继续打开，新增配装字段为可选项。建议用新版读写含配装的方案。

## 本体对照清单

[正式数据](../../src/games/elden-ring/items.json)中同一 ID 只计一次，来源另计。每个 ID 都有搜索名、分类和至少一条获取提示。[逐条回归](../../tests/equipment.test.mjs)从空白方案分别生成获取行动，序列化重载后核对清单。另将 1,351 条来源逐条放入红狼战前检查，验证改选来源、条件未确认和清单关联。下表按首选来源统计。带前置和需确认可重叠。两列都为零时，仍可能需要按文字提示到场拾取或交易。

| 类别 | 可检索和试排 | 带进度或战斗前置 | 需确认 | 战前检查 |
| --- | ---: | ---: | ---: | --- |
| 武器 | 308 | 160 | 153 | 持握、五项需求、强化类型与材料 |
| 盾牌 | 69 | 32 | 22 | 持握、材料与战灰 |
| 战灰 | 91 | 43 | 60 | 装备适配、质变选择和砥石刀提示 |
| 法术 | 171 | 79 | 87 | 属性、记忆格和相应施法触媒 |
| 防具 | 559 | 363 | 383 | 164 头、201 身、90 手、104 腿，含改装款，计算重量和已知属性加成 |
| 护符 | 115 | 66 | 39 | 护符皮袋、互斥组、已知属性和负重加成 |
| 合计 | 1,313 | 743 | 744 | 逐战重算 |

合计 1,351 条来源提示，32 个条目有多条候选。按任一来源统计，747 个条目带进度或战斗前置，746 个条目含需确认的获取方式，其中 279 个含刷取。数量与程序回放均可复核，不能据此推断所有来源均已实地验证。战灰、法术等不具备单独强化等级。属性护符与部分防具贡献数值，纯战斗增伤、所有套装联动和临时增益未穷举。当前配装对每个 ID 只允许安排一份，尚未模拟多周目同名双持、战灰复制、全部砥石刀获取或追忆复制。

## 数据依据

- 以 [Automatic Checklist](https://github.com/CyberGiant7/Elden-Ring-Automatic-Checklist/tree/be4060d21f4d88bb437bedf76c2a1b06a62590ac/assets/json) 的本体物品 ID 与改装列表作为对照。改装表中 88 条剔除 12 条 DLC 内容，保留 76 条本体变体。按装备 ID 对照[多语言名称](https://github.com/elden-ring-data/msg/tree/4bbba478e478e9018d0293e0b18cd8cf706199e9)。战灰与骨灰分开统计，骨灰未纳入这一版。
- 中文获取提示依据 [Devin Cheung 的清单](https://github.com/devinscheung/elden-ring-checklist/tree/49f50650abcc79ca453b563f94b341bbfb06105b/public/items) 转简体、校订并拆分，保留其 [MIT 声明](../../THIRD_PARTY_NOTICES.md)。结合 [Roundtable Hold 武器表](https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists/weapons.yaml) 补充地点。区域和前置是本项目对已建模路线的映射。
- 对照 [Elden Ring Companion](https://github.com/bartavelle/eldenring-companion/tree/72fcab5694e64057c7ce50a46e11c0d483430357/companion/src/data) 的武器重量和强化类型、[武器参数表 1.17](https://github.com/ThomasJClark/elden-ring-weapon-calculator/blob/3539d87e446f3b9d5b94157f8a2023e28ffea7d2/public/regulation-vanilla-v1.17.js) 的持握需求、[Build Calculator 参数](https://github.com/DanielKinsner/elden-ring-build-calc/tree/7650e9f8a56e9107c91245b6f4d8e956ca427523/data) 的防具、法术、护符和战灰适配。来源有 1.16、1.16.1 和 1.17 等不同版本，不能据此声明适配某一补丁。机制对照见 [负重](https://eldenring.wiki.gg/wiki/Equip_Load)、[防具](https://eldenring.wiki.gg/wiki/Armor)和[战灰](https://eldenring.wiki.gg/wiki/Ashes_of_War)。
- 强化绕行对照[五枚失色矿工铃珠](https://www.powerpyx.com/elden-ring-all-somberstone-miners-bell-bearing-locations/)与[普通和失色古龙岩清单](https://github.com/RoundtableHold/roundtablehold.github.io/blob/94e3d6db37b51db0b68665dda45b8f3d88d6c52b/data/checklists/ancient_dragon_smithing_stones.yaml)。一处古龙岩每周目只计一次，支线奖励在确认条件后再安排。与伊吉限购、矿点分歧相关的口径见[网络核验](network.md)。

## 维护与验收

游戏名称和参数用于标识及核对事实，项目代码的 MIT 许可不扩大到第三方内容。请勿加入游戏资源、原始数据包或攻略正文。扩充前复核来源、版本与再分发范围。保留条目 ID 和既有来源顺序，新增来源追加在末尾。变更已保存的来源编号时需要迁移方案。

- [数据检查](../../scripts/check-data.mjs)验证目录、地点、前置、战斗和战灰引用。[逐项试排](../../tests/equipment.test.mjs)包含正反例、存档和手调保留。[界面回归](../../tests/equipment-browser.mjs)覆盖 1366、390、320 像素下的选装、重载和改线。
- [P3.5](verification.md) 的固定提交数值比对与装备清单的程序回归分开计数。后续按 P3.3b、P3.3c 核对获取和效果，按 P3.6 补逐块地标。P4.1 和 P4.2 继续拆解世界状态、NPC 互斥及错过窗口。
