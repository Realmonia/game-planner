# 电脑存档读取范围

只读《艾尔登法环》电脑版原版存档 `ER0000.sl2`。请在游戏完成保存后选择文件和角色。规划器只能看到最近一次写入磁盘的进度。游戏更新后如果出现格式提示，请保留原存档，等读取器支持新格式再试。

## 能确认哪些信息

- 最多读取十个角色。每个角色单独读取名字、等级、八项基础属性、累计游玩时间、死亡次数、最后休息的赐福编号与周目。周目由存档记录的通关轮数加一得到。读取周目与验证多周目的路线是两件事，当前路线规则只覆盖本体首周目。
- 背包与仓库分别读取。武器保留强化和质变，同名武器可以有多个实例。武器类里可能包含弹药。空手、已消耗的道具和无法关联到实际物品的记录不计入持有量。缺少物品记录不能证明玩家从未获得它。
- 游戏把许多事情是否发生记录成独立的开关。读取器按编号查询开关。已知位置可以读到开或关，编号超出已核对范围则返回未知。具体开关如何对应一场战斗或一个剧情步骤，由[进度对照表](../src/save/flagMilestones.ts)单独定义。一次读取无法恢复所有行动的先后顺序。

## 文件检查

[读取器](../src/save/reader.ts)核对文件类型、总长度、存档目录、角色资料和每个使用中的角色位置。用存档已有的 MD5 校验值检查角色目录和在用角色的数据是否完整。任何一处失败都会停止整次导入，避免只取到部分角色。校验成功不能鉴别存档是否经过修改。

当前允许的内部版本范围是角色目录 21 至 251、角色数据 81 至 251。内部版本与游戏显示的补丁号不同。实测覆盖两种角色物品表长度，尚未逐一验证区间内的版本。暂不承诺支持主机、模组和扩展地区的事件。

读取器在内存中解析所选文件，不提供写回游戏或上传功能。不要把包含个人信息的存档、原始事件数据或截图提交到仓库。

## 复核依据

装备按项目物品目录匹配，强化等级取同名武器中的最高值。锻造石、钥匙、龙心脏和其他消耗品按[游戏中的物品编号](https://github.com/veeenu/eldenring-practice-tool/blob/main/xtask/src/codegen/item_ids.yml)核对。仓库材料单列，取出之前不计入战前余额。普通锻造石按每级需求扣减，失色石逐级扣减。显示每场战斗相对前一场的新增缺口，假定前一场要求已补齐。不会自动确认沿途拾取或购买。

以下社区资料用于核对文件结构和编号。应用运行时不需要联网下载这些资料。

- [角色目录、属性、物品与各段长度](https://github.com/arfipod/eldenring-savegame-analyzer/blob/6573cdba243be416cb6e4e55d2817453e80bc00c/src/lib/save-parser.ts)以及[装备和事件的编号规则](https://github.com/arfipod/eldenring-savegame-analyzer/blob/6573cdba243be416cb6e4e55d2817453e80bc00c/src/lib/semantic.ts)。
- [角色进度中的通关轮数](https://github.com/Hapfel1/er-save-manager/blob/f4b8a5b83b7e178b3deadd13fa5f20765f0cb70a/src/er_save_manager/parser/user_data_x.py)与[可变长度记录](https://github.com/ClayAmore/ER-Save-Lib/blob/664ff9e83b7022a6fdc5a8332e8b7b22dce34e0f/src/save/user_data_x.rs)。
- [事件组位置参考表](https://github.com/CyberGiant7/Elden-Ring-Automatic-Checklist/blob/be4060d21f4d88bb437bedf76c2a1b06a62590ac/assets/json/eventflag_bst.json)与[本体位置计算](../src/save/binaryFlags.ts)。核对了 9,498 组的起始位置。位置一致只说明能够找到这些开关，具体含义仍需单独核实。

运行 `node --test tests/save-reader.test.mjs` 可检查多角色、空槽、周目、两种物品表长度、事件位置、仓库、物品栏空位与损坏文件处理。测试仅使用在内存中生成的虚构数据，不能用于游戏。
