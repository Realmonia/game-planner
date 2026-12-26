# 《艾尔登法环》分步指引

地图上标出出发的赐福和物品所在的位置。两点之间可能隔着高墙、屋顶或上下两层木台，不能照着直线走。沿途根据眼前的地标手动切换步骤，选到第四步只表示正在看最后一段走法，不会把物品记为已收集。

## 三条路线怎么辨认

- **城寨下部 → 夜与火之剑**　上桥后第一个岔口往左，下一个平台往右。先从桥左侧跳到方形屋顶，再往北下到有梯子的屋顶，沿梯子进屋开箱。转弯顺序见[游侠网的城寨图文攻略](https://gl.ali213.net/html/2022-5/837567.html)，两个落脚点和宝箱位置见 [PowerPyx 的卡利亚城寨攻略](https://www.powerpyx.com/elden-ring-caria-manor-walkthrough/)，房门出口见 [Prima Games 的取剑说明](https://primagames.com/tips/how-to-get-the-sword-of-night-and-flame-in-elden-ring)。
- **法洛斯要塞 → 拉达冈的糜烂烙印**　先爬上高塔，再落到屋顶找有梯子的洞。到夹层后沿木板往东北走，看到老鼠再回头，向西南跳到另一段木台。拿护符要从那边下到一楼。[GosuNoob 的要塞路线](https://www.gosunoob.com/elden-ring/radagons-soreseal-location/)说明从入口到屋顶的走法，[游民星空的护符图解](https://www.gamersky.com/handbook/202205/1483313_21.shtml)标出了转身跳跃的位置，[Neoseeker 的龙墓攻略](https://www.neoseeker.com/elden-ring/walkthrough/Southern_Greyolls_Dragonbarrow)列出夹层方向和下楼的梯子。
- **艾奥尼亚沼泽岸边 → 陨石杖**　从赐福沿崖向北，在贤者镇的废墟西南角找有毒花的石屋。法杖在窗台上的尸体处。若到了地下室入口，往南折返。[Cultured Vultures 的沿崖走法](https://culturedvultures.com/ELDEN-RING-HOW-TO-OBTAIN-THE-METEORITE-STAFF/)和 [GameSkinny 的石屋说明](https://www.gameskinny.com/tips/elden-ring-where-to-find-the-meteorite-staff-location/)可对照查看。[Gameranx 的两处拾取点说明](https://gameranx.com/features/id/303283/article/elden-ring-how-to-get-the-meteorite-staff-at-level-1-s-scaling-int-guide/)标明了北侧地下室里的另一件奖励。

## 核对范围

[指引数据](../src/save/walkthroughs.ts)用收集编号读取[现有地图标记](../src/save/mapPoints.ts)，地点来源和坐标换算见[地图说明](map-points.md)。交界地的平面图把同一建筑的多层投在一起，所以没有为转弯、起跳或落脚处添加推测的坐标。两版都以玩家手动选择的步骤为准。

在项目目录运行 `node --test tests/walkthroughs.test.mjs`，检查[起终点编号、名称、地图层和四步说明](../tests/walkthroughs.test.mjs)。走法按上述图文资料交叉核对，尚未在游戏中逐段复走。若现场与文字有出入，应优先核查桥边的落脚点、要塞夹层的跳跃方向和石屋窗口的位置。
