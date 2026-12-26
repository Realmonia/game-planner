# 角色在世界地图上的位置

[地图定位代码](../src/save/projectPosition.ts)把[存档中的场景和角色位置](./save-position.md)换算成地图上的点。小地图与大地图使用同一组像素坐标，北朝上。游戏尚未写入文件的移动不会反映在图上。楼层、隧道与地表可能重合，图上的点表示水平位置，不能据此判断门在哪一层或两点间能否直走。

## 如何对齐

- [游戏场景和地表分格说明](https://soulsmodding.com/doku.php?id=er-refmat%3Amap-overview)列出了《艾尔登法环》场景编号和相邻区域。编号以 `m60` 开头的野外场景对应交界地，`m61` 对应幽影之地。小、中、大格边长分别为 256、512、1024。以格子中心为原点，向东加 X，向北加 Z。Y 代表高度，不改变水平位置。剧情改变后的同一格沿用原位置。
- [Elden Ring Compass 的底图规格](https://github.com/EthanShoeDev/elden-ring-compass/blob/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/packages/data/images/map-tiles/manifest.json)和[底图校准说明](https://github.com/EthanShoeDev/elden-ring-compass/blob/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/apps/web/src/lib/map-affine.ts)给出每边 10496 像素的原始尺寸。一个水平坐标单位对应一个像素。根据场景编号算出格子中心，再加角色在格子内的偏移。世界坐标换成像素时，横向取 X 减 7168，纵向取 16640 减 Z。
- 城堡、地下河流等有独立原点。依据 [Compass 的场景参照点](https://github.com/EthanShoeDev/elden-ring-compass/blob/43ea2265e0fc4afdbba4443eb3c21d2eec8c0556/packages/data/src/generated/world-map-legacy-conv.ts)与[地图对齐工具 Elden Ring Coordinator 的参照点](https://github.com/thefifthmatt/thefifthmatt.github.io/blob/119add3c2160fdba2bb11046332ab2f904382b1e/eldencoordinator/data.js)换算出可用的原点或对应地表格。地下河流等使用交界地地下图，小洞窟依照其入口所在的地表图标示。这里只在本地做换算，无需向资料站点发送坐标。

## 有分歧或缺少数据时

- 最终战区域 `m19_00_00_00` 在 Coordinator 中与灰城 `m11_05_00_00` 的地表格、格内偏移均相同。结合[公开的传送点位置](https://gist.github.com/gracenotes/75ca6b323dd951d7ec8746cf59be369a)，采用与灰城相同的世界地图原点。塔之镇 `m20_00_00_00` 在幽影之地图上的原点是 (4332, 5595)。
- 天空城与圣树各有两个相距很远的候选原点。两处都取与 Coordinator 独立记录吻合的那个。安瑟尔河、希芙拉河等场景有多个入口，按距离最近的参照点计算，切换参照点时可能有少量跳动。深根底层的两份资料相差约 36 像素，选用与底图、标记同源的 Compass 参照点。
- 圆桌厅堂与地表位置关系不明确，指头产房的两个参照点相距很近却指向不同区域，均不输出角色位置。未识别的场景、过场动画、无效坐标和越界位置也会返回空值。未采用没有可靠角色位置资料的幽影之地地下图。

## 验证

运行 `node --test tests/project-position.test.mjs` 可复核不同大小的地表格、方向、两张地表图、地下图、相连场景和无法定位时的处理。本次还按上述版本对照了 93 个独立场景的原点或入口，不含野外格子。这些检查验证坐标计算，未逐处进游戏核对落点。
