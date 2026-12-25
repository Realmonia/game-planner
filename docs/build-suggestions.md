# 用已有装备选择流派

读取电脑存档，选好角色后查看流派。默认按当前基础属性推荐，背包和仓库都会核对。勾选「只用已有装备」即可排除需要找装备或学法术的组合。标为「仓库」的武器需要取出才可按显示的强化等级使用。

在「想玩什么」里选流派，或输入核心武器、战灰或法术的中英文名称。例如输入「岩石球」，会同时核对施放它所需的法杖。点「生成缺件路线」只安排这套组合里缺少的核心物品。先核对路线上的前置、消耗与获取条件，未在库存中找到的物品也可能已经转交或用掉。

## 推荐依据

- [已收录的搭配](../src/save/buildSuggestions.ts)包括出血近战、双刀连击、直剑与盾、双手重武器、寒冷战灰、智力近战、信仰近战、远程和近战魔法、雷电和火焰祷告、龙飨吐息。只在这些候选中找缺件最少的搭配，排除已知途径关闭的缺件。缺件相同时优先少调点，再比较已有武器当前强化等级占上限的比例之和。默认每个流派先列一套，指定流派后列出排序靠前的八套。
- 按[装备目录和核对范围](p3/equipment.md)计算单手要求，双手重武器按[项目持握规则](../src/planning/arsenal.ts)折算力气。近战刀剑按属性要求筛选，双刀只考虑两种不同的刀。施法同时检查法术和法杖或圣印记。寒冷战灰只配适用武器。已有护符作为可选建议。请另行核对防具、总负重、记忆空格、专注值和各种加成。组合排序不预测实际伤害。
- 「允许洗点」会在等级不变的前提下给出满足最低门槛的属性调整示例。保持生命力、集中力、耐力，其他属性只挪用超过 20 点且高于需求的部分。出身未知时用 20 点作保守预留，游戏中的实际下限由出身决定。部分实际可行的组合因此可能没有列出。洗点前需在游戏里核对[原始属性限制](https://www.pushsquare.com/guides/elden-ring-how-to-respec-character-stats)、是否已解锁重新诞生及是否持有泪滴幼体。规划器不会自动洗点或更改存档。

玩法与搭配参考[官方防御反击说明](https://www.bandainamcoent.com/es_mx/news/elden-ring-introduction-part-4-combat-guide)、[同类武器双持](https://www.windowscentral.com/elden-ring-how-power-stance-weapons)、[出血武器](https://mobalytics.gg/gamebase/guides/elden-ring-bleed-build)、[龙飨祷告](https://mobalytics.gg/gamebase/guides/elden-ring-dragon-build)和[护符效果](https://gamefaqs.gamespot.com/ps5/323053-elden-ring/faqs/80028/talismans)。应用运行时无须联网。用 `node --test tests/build-suggestions.test.mjs` 可运行合成库存与属性检查。
