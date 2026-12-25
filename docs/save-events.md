# 怎样从存档判断《艾尔登法环》的进度

[读取存档](save-reader.md)后，规划器分别检查角色持有的物品、游戏记下的事件。物品说明现在能用什么。事件用来判断这次游戏已经发生过什么。卖出一件武器不会让首领复活，拿到别人赠送的武器也不能证明打过相应的首领。

## 识别范围

- [事件和行动对照](../src/save/flagMilestones.ts)列出 131 项独立战斗，另有 50 项行动、14 项对话或剧情记录。缺少对话记录时不能确定玩家从未做过这一步。
- 规划图另列 44 项地区战斗。其中 36 项能核对胜利记录，6 项可以在首周目核对固定战利品的发放记录。地区战斗和主线列表会重叠。例如王城墓地的鲜血祭司在两处出现。两份清单不宜相加计算击杀总数。击败矿坑首领也不能证明已把铃珠交给商人。
- [赐福对照](../src/save/flagGraces.ts)包含 314 处本体地点。显示存档里已点亮的地点。王城变为灰城后，部分原来的赐福会消失。没有点亮某处赐福不能证明玩家没去过。点亮了亚坛高原的赐福也不能推断玩家选了哪条上山的路。
- [判断进度](../src/save/events.ts)时，只对首周目核对支线和固定奖励。后续周目及无法确定周目的角色只显示能核对的战斗、赐福和结局进度。未覆盖的支线和扩展地区需要另行确认。
- 有些情况要看多项记录。例如神授桥可以通过传送到达，单凭桥上的赐福不能判定已经进入王城。击败最终首领后还要核对是否已观看结局。已看过结局仍能探索，无法区分具体结局时只提示已经看过。
- 游戏中有些事件没有永久记录。规划器会把缺少依据、未收录或无法读取的事件留待确认。自动检查只能检验已收录的规则，不能保证每一个游戏版本中的每条剧情都识别正确。

## 容易错过的奖励

在菈妮支线中，取得猎杀指头刀、交出刀和领取魔力对蝎是三件事。存档分别记录开箱、交刀后的对话或奖励、塞尔维斯发放的护符。取刀后仍可以领取护符。若已交刀且未领取，就无法再通过塞尔维斯获得。护符领取记录无法读取时，请核对实际情况。

另一个例子是亚历山大的两种碎片。末期决斗奖励与早期碎片的记录可能同时出现。这里仅使用能确认决斗奖励的记录，不能据此倒推出早期击杀。

## 如何复核

在项目根目录运行 `node --test tests/save-events.test.mjs`。测试使用内存中的虚构角色，检查首领与地点对应、角色隔离、交刀前后、未识别的事件、癫火解除、灰城、结局与多周目。实机复核时可在一次行动前后分别读取，检查角色、周目和相关目标。请勿把个人存档、角色资料或原始事件数据提交到项目。

下列资料用于核对必要的事件编号与语义。中文地点按本项目路线和游戏内位置整理。游戏更新时需重新核实。

- [游戏事件说明和首领编号](https://soulsmodding.com/doku.php?id=er-refmat:event-flag-list)及[事件分类](https://github.com/zebbedaja/er-save-parser/blob/d6acae09edeaac1cd91f0538b006425902524df4/src/event-flags.ts)用于核对首周目、癫火、结局和各地点的记录。
- [首领所处地图](https://github.com/EthanShoeDev/elden-ring-compass/blob/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/packages/data/src/generated/bosses.ts)、[赐福编号](https://github.com/EthanShoeDev/elden-ring-compass/blob/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/packages/data/src/generated/graces.ts)及[胜利标志和附带记录的区别](https://github.com/oisis/EldenRing-SaveForge/blob/b86e1e85c1d969c5f286f56c8ccfb48a0eab8a8b/spec/38-boss-multiflag.md)用于区分同名首领和不同的存档记录。火焰巨人的地图编号与战斗记录有分歧，这里采用[胜利记录](https://github.com/oisis/EldenRing-SaveForge/blob/b86e1e85c1d969c5f286f56c8ccfb48a0eab8a8b/backend/db/data/bosses.go)中列出的 1252520800。
- [剧情行动前后的记录变化](https://github.com/Hapfel1/er-save-manager/blob/f4b8a5b83b7e178b3deadd13fa5f20765f0cb70a/src/er_save_manager/data/quest_flags.json)、[菈妮支线的阶段说明](https://github.com/EthanShoeDev/elden-ring-compass/blob/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/apps/web/src/lib/quests/lines/ranni.ts)、[塞尔维斯的离开条件](https://github.com/EthanShoeDev/elden-ring-compass/blob/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/apps/web/src/lib/quests/lines/seluvis.ts)和[奖励发放编号](https://github.com/FrankvdStam/SoulSplitter/wiki/elden-ring-item-pickup-flags)用于核对支线和唯一奖励。
