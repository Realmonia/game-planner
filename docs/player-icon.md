# 从游戏大地图找到角色

[图标识别](../src/save/playerIcon.ts)只处理已传入的一帧画面，返回角色在画面中的像素位置。左上角是原点，向右和向下为正方向。[地图读取流程](../src/save/mapReader.worker.ts)在画面与底图对齐后才查图标，再由[窗口识别流程](../src/save/useScreenMap.ts)把连续两次确认的位置用于地图。

《艾尔登法环》的白色十字圆环是地图游标。移动地图时，角色的金色标记可以离开这个圆环。程序在整幅画面中找亮金色的竖菱形、周围较暗的轮廓、小圆环和朝外伸出的金针。方向变化时金针会转动，菱形仍保持直立。识别不要求角色在中心，也不把游标、赐福或黄色引导线当作位置依据。

## 已做的核对

在 Chrome 中将公开截图等比放入 960 × 540 画面，保留两侧空白。分别直接读取画面，并让画布以每秒 4 帧生成视频，播放后重新读取像素。下表记录两种方式下的图标识别结果。这里只测图标，未据此判断地图是否能对齐。

| 公开实机截图 | 两种方式下的结果 |
| --- | --- |
| [Windows Central 攻略中的地图](https://cdn.mos.cms.futurecdn.net/pNJ3ugaNf9fyLMyma9AjEH.jpg) | 角色在十字左上方，约为 (434, 217) |
| [Steam 攻略中的地图](https://steamuserimages-a.akamaihd.net/ugc/2062132621138426218/6D776E1C9B8C11E3238E5565C767B4DE88349391/) | 角色与赐福重合，约为 (590, 153) |
| [Steam 地图画面一](https://steamuserimages-a.akamaihd.net/ugc/1840289448322650219/FA034F483D79ECCAA774EA84AE39B2D6C346250C/)与[画面二](https://steamuserimages-a.akamaihd.net/ugc/2046361661489912486/81465914885EFCECA6813AEB29CE6FD5D9AD3EA7/) | 两次朝向不同，均位于 (480, 270) |
| [地图截图一](https://cdn.mos.cms.futurecdn.net/4eoRCVZTrtfX5pwep8Z65.jpg)与[截图二](https://cdn.mos.cms.futurecdn.net/9jTomoH9V4gezFPCiJHX8o.jpg) | 角色在中心，均为 (480, 270) |
| [仅有游标的地图截图](https://cdn.gameleap.com/images/articles/art_CULvrzrEk-/art-img_Rmzp_WUbg/1x.webp) | 中心只有游标，未返回位置 |

[单元测试](../tests/player-icon.test.mjs)使用几何图形和像素噪声，覆盖偏离中心、平移、遮挡、宽屏、缺少特征、多个候选、模糊和无效输入。项目没有内置上述截图。测试未启动游戏、读取个人画面或测量实战识别率。

## 不能确认位置的情况

- 画面边缘的标记不完整、白色游标完全遮住金针、出现多个候选或轮廓模糊时会放弃识别。可以轻移大地图，确保整个金色标记清晰可见，再停留片刻。
- 缩放方式、过度压缩、颜色设置和界面修改都可能影响识别。比如将第一张截图裁掉两侧空白后，从 950 × 540 拉伸至 960 × 540 再经过视频流，图标细节已不足以确认位置。
- 形状相似的其他图案仍有可能被误认。图标识别本身无法判断画面属于哪块地图，也无法从第三人称游玩画面推断角色坐标。
