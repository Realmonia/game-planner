# 角色最近保存的位置

[存档读取器](./save-reader.md)把《艾尔登法环》电脑原版存档中每个角色最近保存的位置放在 `SaveSlot.position`。只有游戏写入文件、规划器重新读取后，位置才会更新。读取器不访问游戏进程，无法跟踪两次保存之间的移动。

- `mapId` 表示所在的游戏地图，例如 `m60_42_36_00`。这里的四个数按游戏地图的命名顺序排列。
- `x` 和 `z` 表示角色在这张地图内的水平位置，`y` 表示高度。把角色画到世界地图上还需要按所在地图换算坐标。室内或地下地图要有对应的转换记录，缺少记录时不能直接套用野外地图的算法。
- 缺少坐标、记录越界、坐标全为零或有非有限数值、地图编号格式异常、编号与角色记录开头不一致时，读取器省略位置，保留已经校验过的进度。最后休息的赐福 `lastGrace` 独立保留。

## 核对方法

从[角色存档各段的顺序](https://github.com/Hapfel1/er-save-manager/blob/f4b8a5b83b7e178b3deadd13fa5f20765f0cb70a/src/er_save_manager/parser/user_data_x.py#L332-L357)可以看到，事件区的结束字节之后有五段长度可变的记录，每段开头用四个字节表示后续数据长度。[位置读取代码](../src/save/savePosition.ts)按长度逐段跳过，检查余下空间能容纳完整的 61 字节角色坐标记录。

[角色位置的字段说明](https://github.com/Hapfel1/er-save-manager/blob/f4b8a5b83b7e178b3deadd13fa5f20765f0cb70a/docs/technical/save-format/elden-ring.md#L841-L855)和[另一份存档格式说明](https://github.com/oisis/EldenRing-SaveForge/blob/main/spec/17-player-coordinates.md)都将这段数据的前三个浮点数列为角色位置，紧随其后的是所在地图编号。联机返回位置、复活点和死亡血迹各自有单独的字段。地图编号的字节顺序可查[地图编号读取方法](https://github.com/Hapfel1/er-save-manager/blob/f4b8a5b83b7e178b3deadd13fa5f20765f0cb70a/src/er_save_manager/parser/er_types.py#L156-L179)。

本机只读核对过内部版本 81 和 251。两份存档各自的地图编号与角色记录开头一致，用场景物件段的标识另行定位后，读到的三个坐标也一致。此检查只核对存档字段，未在游戏内逐点测量地图偏差。

运行 `node --test tests/save-position.test.mjs tests/save-reader.test.mjs` 可复查不同角色、场景记录长度、异常数值与读取边界。测试数据在内存中合成，无需个人存档。
