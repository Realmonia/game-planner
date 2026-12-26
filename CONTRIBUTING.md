# 贡献指南

欢迎提供一条可复现的路线、纠正一处拾取条件，或改进规划器。请先查看[开发计划](docs/roadmap.md)和[本体清单](docs/p3/coverage.md)。玩家可以直接描述“想做什么、按哪几步做、在哪一步与游戏不符”。无需提交代码。

## 从想法到合并

1. **先对齐目标。** 在 Issues 里选择「路线或数据问题」或「新功能或新游戏」模板。写清要解决的玩家问题、一个验收例子和不包含的范围。小改动可以直接提 PR。
2. **开独立分支。** 协作者从最新的 `origin/main` 建立 `feat/<主题>` 或 `feature/<主题>` 分支。修复、文档和测试也用这两个前缀，用提交标题区分类型。其他贡献者从自己的 Fork 提交 PR。每个 PR 只处理一件可独立评审和回退的事。
3. **尽早提交草稿。** 在 GitHub 选择目标分支 `main`，源分支选自己的功能分支。大改动先开 Draft PR，关联 Issue，说明需要讨论的点。后续提交直接推到同一分支。
4. **验证和评审。** 完成本地验证后将草稿转为 Ready for review。等 `Planner checks / verify` 通过，由仓库所有者评审、处理反馈并合并。遇到冲突，在功能分支合入最新的 `origin/main`，不要覆盖别人的工作。
5. **压缩合并。** PR 统一用 **Squash and merge**，标题写成能独立读懂的提交摘要。合并前检查作者及共同作者署名。合并后，下一个改动从最新的 `main` 另开分支，避免重复带入已合并的提交。

协作者在已有克隆中开始新工作时，可以这样操作。

```sh
git fetch origin
git switch -c feat/stone-sources --no-track origin/main
# 编辑、验证并提交后
git push -u origin HEAD
```

已经有人推送了功能分支时，先 `git fetch origin`，再用 `git switch --track origin/feat/stone-sources` 检出该分支。请把示例分支名替换成实际名称。使用 Fork 时，从上游仓库的最新主干开始，将功能分支推到自己的 Fork。

主干和发布标签由仓库所有者维护。日常开发走 PR。确需修复主干历史时，所有者先核对远端、备份并通知协作者，使用带预期提交号的 `--force-with-lease`。历史重写后请先保留本地改动，重新获取远端引用，从新主干或指定的衔接分支继续开发，避免把旧历史合回主干。

## 提交与验证

1. 提交前用 `git config user.name` 和 `git config user.email` 检查本地署名。提交邮箱会随 Git 历史公开，请使用自己 GitHub 账号关联的地址，或使用 GitHub 提供的隐私邮箱。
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
