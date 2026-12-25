# P4 规则和硬编码检查

## 从哪里开始

运行 `npm run audit:hardcodes` 查看按目录汇总的候选，运行 `node scripts/audit-hardcodes.mjs --details` 定位。脚本读取src、scripts、tests 和公开 docs 下的源码，检查 ID 分支、名称、数字、前缀和数量字样。字符串不是缺陷计数，生成的物品数据由 `npm run data:check` 逐条检查。通用进度引擎直接按本游戏 ID 选分支会使检查失败。

## 数据与决策的归属

| 玩家动作 | 决策依据 | 防回归证据 |
| --- | --- | --- |
| 打开示例或编辑空白周目 | 唯一[普通方案](../../examples/showcase.json)经文件读取器载入。空白起点不继承示例的武器、目标或步骤 | [回放和空白状态](../../tests/showcase.test.mjs) |
| 选择武器和补齐前置 | 装备记录提供要求、强化类型、取得路径和战斗来源。格式 5 的旧武器代号继续解析为原物品 | [目录与持握测试](../../tests/acquisition-gates.test.mjs) |
| 查看行动截止、入口、清单分段 | [截止与入口](../../src/games/elden-ring/itinerary.ts)引用同一进度图。按已走前缀取候选，任务结果由[目标表](../../src/games/elden-ring/objectives.ts)提供 | [逐步恢复](../../scripts/check-story.mjs) |
| 载入旧方案 | [旧武器输入](../../src/storage/legacyArms.ts)、[旧浏览器草稿](../../src/storage/legacyJourney.ts)与[版本迁移](../../src/storage/plans.ts)保留字段语义。旧文件仅作测试输入 | [兼容回归](../../tests/journey-library.test.mjs) |
| 规划偏好 | 尽量少战、避免夜战、避开指定战斗以及[单体与重复战斗偏好](../../src/games/elden-ring/fightPreferences.ts)影响候选排序。显式排除、剧情条件与必达目标仍约束可行性 | [软偏好测试](../../tests/journey-preferences.test.mjs) |

## 仍须分开核对的部分

- 游戏 ID 仍用于声明地区坐标、入口、来源、商店、任务状态和别名。物品或剧情扩展时应修改数据和规则，并增加未解锁与改线测试。
- 旧版单武器材料轨、伊吉限购、瑟利亚矿点及普通锻造石七级绕行仍有专用逻辑。绕行已按当前战斗回放，不承诺能自动枚举任意材料的所有绕行。旧数据迁移不会直接给出未验证的取得结果。
- 同步版本、说明、生成表和实测范围。静态检查不能证明遗漏为零。未签收项目见[桌面评审](readiness.md)。
