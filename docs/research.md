# 为什么核对 AI 的买菜清单

2026-12-19 · 选题时的公开资料快照。只阅读公开仓库的说明、许可证和公开讨论。所有演示输入另行编造。

## 从真实困扰出发

[预算做饭社区](https://www.reddit.com/r/budgetfood/comments/1353knj/)有人提到，ChatGPT 给出多天菜单后，购物清单会漏掉重要原料。[植物饮食社区](https://www.reddit.com/r/WholeFoodsPlantBased/comments/1frgl3o/)也有人在实际使用中遇到漏项。两条讨论说明这一问题确实存在，无法据此估计发生率。每次换菜、改份数或重复使用同一种食材，都得重新把两段文字对一遍。

验收问题很小。两道菜分别需要番茄 300 克和西红柿 200 克。AI 写了番茄 1 斤，家里还有 100 克。这次该买 400 克，原清单多列了 100 克。能否看清这个差额，同时找回 AI 完全忘掉的鸡蛋？

## 查重和取舍

以 [cobalt-otter 的公开项目](https://github.com/cobalt-otter?tab=repositories) 为范围，GitHub 搜索 `user:cobalt-otter is:public fork:true` 返回 31 项。核对了各 README 的开头。与本题最接近的机制是 [export-contract](https://github.com/cobalt-otter/export-contract) 的跨格式核对和 [denominator-check](https://github.com/cobalt-otter/denominator-check) 的数量解释，前者需要表格及预期，后者比较百分比，均未处理多道菜的用量、库存与买菜清单。排除已有的截图遮挡、交接、学习复习、日历例外等方向，也排除开发与写作场景。

在 GitHub 和网页检索 `meal plan grocery list reconcile`、`ChatGPT shopping list missing ingredients`、`shopping list compare recipe ingredients`、`AI 买菜清单 核对` 等组合。下表仅比较公开文档明确说明的流程，不代表穷尽同类项目或实测过这些应用。

| 公开先例 | 已有能力 | 取舍 |
| --- | --- | --- |
| [CookCLI](https://github.com/cooklang/cookcli)（MIT）与 [cook-mcp](https://github.com/cook-md/cook-mcp)（MIT） | 从 Cooklang 菜谱和菜单合并采购量，后者还能扣库存 | 淘汰另做菜谱汇总器的方案。用户已有两段回答，无需先建菜谱库或接入代理。 |
| [Meals](https://github.com/marco308/meals)（AGPL-3.0） | 按原计划生成清单、合并同单位条目、显示用在哪道菜 | 保留逐菜复核，把 AI 原清单也作为独立输入，原清单独有的项目与少列的数量都有记录。 |
| [饭事有谱](https://github.com/Windy-Field/DishPoise)（AGPL-3.0） | Android 本地菜谱、库存缺口、手写采购量与缺口取较大值 | 淘汰冰箱管家。这里并排保留原采购量与净需求，即使 AI 写得更多也显示差额。 |
| [AI Grocery List Optimizer](https://github.com/willbyers1/AI-Grocery-List-Optimizer)（公开 README） | 调用 Gemini 从自由文本整合、分区生成清单 | 淘汰再次用模型重算的方案。只做可复算的加减，模糊数量或不同单位交给人。 |

**选择**　粘贴每道菜的定量用料和原购物清单，逐项查漏、查多、查少，展开看原行，按净用量带走一份勾选清单。既不负责判断菜谱本身是否合理，也不能发现两段中同时缺失的食材。

## 核对过的账户项目

[import-swapcheck](https://github.com/cobalt-otter/import-swapcheck) · [nb-output-receipt](https://github.com/cobalt-otter/nb-output-receipt) · [app-copy-check](https://github.com/cobalt-otter/app-copy-check) · [jats-byline-check](https://github.com/cobalt-otter/jats-byline-check) · [png-mask-audit](https://github.com/cobalt-otter/png-mask-audit) · [readme-argv](https://github.com/cobalt-otter/readme-argv) · [ship-receipt](https://github.com/cobalt-otter/ship-receipt) · [export-contract](https://github.com/cobalt-otter/export-contract)

[export-window-proof](https://github.com/cobalt-otter/export-window-proof) · [upgrade-proof](https://github.com/cobalt-otter/upgrade-proof) · [survey-delta](https://github.com/cobalt-otter/survey-delta) · [junit-matrix-witness](https://github.com/cobalt-otter/junit-matrix-witness) · [handout-anchor-map](https://github.com/cobalt-otter/handout-anchor-map) · [first-run-card](https://github.com/cobalt-otter/first-run-card) · [slide-release-ledger](https://github.com/cobalt-otter/slide-release-ledger) · [agent-handoff-studio](https://github.com/cobalt-otter/agent-handoff-studio)

[svg-legend-proof](https://github.com/cobalt-otter/svg-legend-proof) · [run-preflight](https://github.com/cobalt-otter/run-preflight) · [cue-relabel](https://github.com/cobalt-otter/cue-relabel) · [source-review-desk](https://github.com/cobalt-otter/source-review-desk) · [analysis-claim-workbench](https://github.com/cobalt-otter/analysis-claim-workbench) · [blend-receipt](https://github.com/cobalt-otter/blend-receipt) · [chapter-cut-ledger](https://github.com/cobalt-otter/chapter-cut-ledger) · [denominator-check](https://github.com/cobalt-otter/denominator-check)

[syllabus-exceptions](https://github.com/cobalt-otter/syllabus-exceptions) · [page-tie-witness](https://github.com/cobalt-otter/page-tie-witness) · [cell-transit](https://github.com/cobalt-otter/cell-transit) · [tiny-repro](https://github.com/cobalt-otter/tiny-repro) · [action-receipt](https://github.com/cobalt-otter/action-receipt) · [submit-check](https://github.com/cobalt-otter/submit-check) · [quiz-grade-parity](https://github.com/cobalt-otter/quiz-grade-parity)
