# 菜篮对单 · Meal List Crosscheck

**AI 写了三道菜，买菜清单却漏了香菇？** 把每道菜的用料和原清单贴进来，就能看出少列、多列或只在清单里出现的食材。点开任意一项，查回是哪道菜用了多少。

An offline checker for Chinese-language AI meal plans and grocery lists. Open `index.html` locally, compare quantities against the original answer, and take a corrected checklist with you.

![三道菜的合成示例中，番茄少列 200 克，香菇漏列，洋葱多列 1 个，生姜只在清单里出现](docs/preview.png)

## 打开就能试

1. 解压整个项目，保留文件相对位置，用桌面浏览器打开 [index.html](index.html)。无需安装、登录、API 密钥或本地服务器。
2. 首屏有 7 种食材，点「需留意」看 4 个差异。展开番茄，看两道菜的 300 克和 200 克如何合计。填入库存「番茄 100克」，需买量变为 400 克。
3. 点「换成我的」或「清空」。分别贴入用料和清单，也可以用「AI 提问模板」，把带标题的完整回复一次粘贴到空的用料框。可拿[合成回复](examples/dinner.txt)试贴。
4. 核对待确认项，点「带走买菜清单」勾选、复制或下载 TXT。复制权限不可用时，可手动复制已选文字。

## 怎样算

- 一道菜一行，例如 `蛋汤：番茄 200克，鸡蛋 2个`。写所有份数的总量。同名重复项相加，清单与库存也一样。需购买量等于菜谱总量减去库存，最低为零。原清单单独比较。
- 支持正数（整数部分最多 5 位、小数最多 3 位）和「半」。重量折成克，1 斤按 500 克，1 两按 50 克。容量折成毫升。个、枚、盒、把等须单位一致。内置别名仅有番茄与西红柿、土豆与马铃薯或洋芋、洋葱与洋葱头。
- 适量、单位冲突、未识别的内容会留给人确认。待确认项在导出中单列，暂时算出的数量可能不完整。按模板使用纯文本，每框最多 12,000 字符，合计最多 400 条。请手动核对 AI 整理后的原文，工具无法发现两段都遗漏的食材。

## 隐私和复验

计算在当前页面内完成，不调用模型，不联网，不保存历史。修改输入会重置勾选。剪贴板、下载文件和用户自行发给 AI 的内容由用户管理。仓库里的示例与截图均为合成数据。

普通使用无需 Node.js。开发复验可用 Node.js 22+。

```sh
node scripts/example.cjs
node --test tests/*.test.cjs
```

真实入口测试另需已安装的 Edge 和 Playwright Core。仅在缺少测试依赖时执行第一行，首次安装可能需要联网。使用 Chrome 可将 `BROWSER_CHANNEL` 环境变量设为 `chrome`。

```sh
npm install --no-save --package-lock=false playwright-core
node tests/browser.cjs
```

[选题、31 个账户项目和相近先例](docs/research.md) · [验证范围](docs/verification.md) · [MITNC-1.0 许可证](LICENSE)

本分支中本项目有权授权的原创材料使用 [MITNC-1.0](LICENSE)。已发布的旧版、第三方组件和单独标注许可的快照，均保留各自的原许可。
