# 贡献指南

欢迎提供一条可复现的路线、纠正一处拾取条件，或改进规划器。请先查看[开发计划](docs/roadmap.md)和[本体清单](docs/p3/coverage.md)。玩家可以直接描述“想做什么、按哪几步做、在哪一步与游戏不符”。无需提交代码。

## 提交与验证

1. 从最新 `main` 建立短分支，如 `feat/stone-sources` 或 `fix/talisman-timing`。一个合并请求围绕一个可评审的变化，说明对应阶段、玩家影响和回退办法。
2. 使用 Node.js 24，执行 `npm ci`。规则变动至少补一条可达例和一条反例。改数据时记录来源、条件、版本与未知项，运行 `npm run coverage:write`。实机反馈参照[记录说明](docs/p3/verification.md#怎样对照实机)。
3. 运行 `npm test`、`npm run data:check`、`npm run build`。涉及交互、布局或文件读写时，在装有 Chrome 的环境运行 `npm run check:ui`。主分支、合并请求和所有版本标签均验证桌面 Web 与离线路径。
4. 使用 `feat(scope)`、`fix(scope)`、`docs(scope)` 或 `test(scope)` 等提交前缀。PR 描述列明兼容性和验证结果。重要变化同步更新版本日志，合并前检查差异和新增依赖的许可。

### 桌面发布与可选手机端检查

构建后运行 `npm run check:ui`。兼容命令 `npm run check:ui:release` 执行同一组桌面检查。手机端放在后续探索阶段，不计入 1.0.0 验收。手动运行 `npm run check:ui:mobile` 或在 GitHub Actions 的 Planner checks 中勾选 `mobile_ui`，可额外运行[窄屏和触控矩阵](tests/ui-profile.mjs)与[归档用例](tests/archive/mobile.mjs)。

请只提交有权分享的原创代码、文字及可核对的事实。不要提交游戏资源、存档、整份第三方数据、账号信息、个人观测文件或带私密信息的图片。代码使用仓库的 [MIT 许可](LICENSE)。外部内容须单独注明来源和使用范围。内置依赖声明随离线应用分发。

变更装备时请参照[配装清单和来源](docs/p3/equipment.md)。保留稳定 ID 和来源顺序，新增来源须验证地区、前置和是否需要确认。单条变更也要运行逐件试排与来源切换回归。

## 版本和里程碑

- 产品版本以 `package.json` 为准，同步锁文件根版本。每个可独立检出的重大功能或里程碑用附注标签 `vX.Y.Z` 标记，未验收的迭代用 `-alpha.N`、`-beta.N` 或 `-rc.N`。同版本已推送标签不移动、不复用。
- 兼容承诺覆盖公开计划格式、导入导出与已记录的外部接口。1.0 前保持 `0.Y.Z`，修正增加 Z，新功能或破坏性变更增加 Y，破坏性变更需写出迁移路径。1.0 起不兼容变更升主版本，兼容功能升次版本，兼容修复升补丁版本。
- P 编号记录开发范围。方案格式记录文件结构。游戏 App 与 Regulation 记录实测环境。四者独立演进。新增来源 ID 后回测旧文件，无法无损升级时保留原件并显式报错。
- 发布时执行 `npm version <版本> --no-git-tag-version`，更新日志与开发计划，运行完整验证，在干净工作树复核分发文件、许可和私密信息。提交后用 `git tag -a v<版本> -m "<里程碑>"`，再用 `git push --atomic origin main refs/tags/v<版本>`。对照远端标签解引用和提交号，确认 CI。源码标签与面向玩家的二进制发布分开管理。
- P3 候选版需保留未核验标记。新增战前数值须附可定位的公开来源，记录冲突和采用值的理由。变更后运行 `npm run evidence:write` 和 `npm run data:check`。可用 `npm run data:web` 比对固定提交。实机读数可用于补证，声称适配特定版本时须注明平台和双版本并提供可复核记录，具体条目见 [P3.5 和 P3.6](docs/roadmap.md#p3-status)。
