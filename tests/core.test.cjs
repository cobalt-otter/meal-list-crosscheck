const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { audit, basket, splitAnswer, shoppingText } = require("../core.js");
const example = require("../example.js");

const run = (recipes, list = "", pantry = "") => audit({ recipes, list, pantry });
const find = (result, name) => result.rows.find(r => r.name === name);

test("the committed offline fixture and the visible example agree", () => {
  const raw = readFileSync(join(__dirname, "../examples/dinner.txt"), "utf8");
  assert.deepEqual(splitAnswer(raw), example());
  const result = audit(example());
  assert.equal(result.flagged, 4);
  assert.deepEqual(result.rows.map(r => r.kind), ["missing","short","over","extra","ok","ok","ok"]);
  assert.equal(result.loose.length, 0);
  assert.equal(find(result, "番茄").message, "少 200 克");
  assert.equal(find(result, "牛肉").recipe, "250 克");
  assert.deepEqual(basket(result).extras, ["生姜 1 块"]);
  assert.equal(basket(result).buy.length, 6);
});

test("repeated ingredients and aliases keep the dishes and lines behind each number", () => {
  const r = run("炒蛋：番茄300克\r\n汤：西红柿 0.2kg", "番茄 半斤、番茄 5两", "番茄100克");
  const tomato = find(r, "番茄");
  assert.equal(tomato.message, "多 100 克");
  assert.equal(tomato.buy, "400 克");
  assert.equal(tomato.refs[1].line, 2);
  assert.equal(tomato.refs[1].dish, "汤");
  assert.equal(tomato.refs[1].raw, "西红柿 0.2kg");
  assert.equal(tomato.refs.length, 5);
});

test("counts, full-width characters, markdown and mixed separators", () => {
  const r = run("## 煎蛋\n- **鸡蛋**：２个；黄油 ５Ｇ\n* 牛奶：０.３Ｌ", "- [ ] 鸡蛋 2个\n1. 黄油:5克\n牛奶 300ml");
  assert.deepEqual(r.loose, []);
  assert.equal(r.rows.length, 3);
  assert.equal(r.flagged, 0);
  assert.equal(find(r, "黄油").refs[0].dish, "煎蛋");
});

test("small decimal quantities sum exactly in base units", () => {
  const r = run("水 0.1毫升,水 0.2ml,水 0.001毫升", "水 0.301ML");
  assert.equal(r.flagged, 0);
  assert.equal(r.rows[0].buy, "0.301 毫升");
});

test("only explicit aliases are merged, related foods stay separate", () => {
  const r = run("土豆 1个、番茄酱 10克、牛肉 100克", "马铃薯 1个、番茄 10克、牛肉干 100克");
  assert.equal(r.rows.length, 5);
  assert.equal(r.flagged, 4);
});

test("pantry cannot make demand negative or create a purchase", () => {
  const r = run("豆腐 1盒", "", "豆腐 2盒，面条 100克");
  assert.equal(r.flagged, 0);
  assert.equal(find(r, "豆腐").buy, "0 盒");
  assert.equal(find(r, "面条").kind, "stock");
  assert.deepEqual(basket(r).buy, []);
});

test("never convert packaging to mass or volume to grams", () => {
  const r = run("牛奶 1盒，面粉 50克，蒜 1瓣", "牛奶 250毫升，面粉 1杯", "蒜 1头");
  assert.ok(r.rows.every(row => row.kind === "review" && row.message === "单位不同"));
  assert.equal(basket(r).review.length, 3);
  assert.deepEqual(basket(r).buy, []);
});

test("vague or unsupported quantities hold the whole ingredient for review", () => {
  const r = run("盐 1克，盐适量，胡椒少许，米 1磅，水 0ml", "盐1克");
  assert.equal(r.flagged, 4);
  assert.equal(basket(r).review.length, 4);
  assert.equal(basket(r).buy.length, 0);
});

test("unsupported fragments stay visible and never become a silent match", () => {
  for (const token of ["鸡蛋", "1/2个鸡蛋", "土豆 3-4个", "生菜 1,000克", "盐约2克", "面粉 -3克", "汁 0.0001升", "油 1勺 盐 1克", "<b>蛋 1个</b>"]) {
    const r = run(token);
    assert.equal(r.loose.length, 1, token);
    assert.equal(basket(r).buy.length, 0, token);
    assert.equal(basket(r).review.length, 1, token);
  }
});

test("text output retains unresolved entries, optional extras and checkmarks", () => {
  const items = basket(run("饭：米 1斤，盐 适量，白糖", "米 300克，醋 1瓶", "米 100克"));
  const text = shoppingText(items, new Set(["米 400 克"]));
  for (const part of ["☑ 米 400 克", "☐ 醋 1 瓶", "盐 适量", "白糖", "待确认"]) assert.ok(text.includes(part));
});

test("a complete AI reply can be split, a partial reply stays untouched", () => {
  assert.equal(splitAnswer("米饭：米1杯"), null);
  assert.equal(splitAnswer("米1杯\n购物清单\n"), null);
  assert.deepEqual(splitAnswer("## 用料\n米 2杯\n**购物清单**：\n米 1杯\n【库存】\n米 1杯"),
    { recipes: "米 2杯", list: "米 1杯", pantry: "米 1杯" });
});

test("reject excessive input instead of silently truncating it", () => {
  assert.throws(() => run("长".repeat(12001)), /分批/);
  assert.throws(() => run("米 1杯，".repeat(401)), /分批/);
});

test("invariant for 1,000 synthetic combinations of demand, list and pantry", () => {
  for (let a = 1; a <= 10; a++) for (let b = 0; b < 10; b++) for (let c = 0; c < 10; c++) {
    const r = run("萝卜 " + a + "斤", b ? "萝卜 " + b + "斤" : "", c ? "萝卜 " + c + "斤" : "");
    const net = Math.max(0, a - c);
    assert.equal(r.rows[0].need, net * 500000);
    assert.equal(r.rows[0].delta, (b - net) * 500000);
    assert.equal(r.flagged, Number(b !== net));
  }
});

test("a second section in a single field cannot double the recipe demand", () => {
  assert.throws(() => run("菜谱用料\n鸡蛋2个\n【买菜清单】\n鸡蛋1个"), /分开/);
  assert.throws(() => run("鸡蛋2个\n购物清单：鸡蛋 3个"), /分开/);
  assert.throws(() => run("鸡蛋2个", "鸡蛋1个\n库存：鸡蛋1个"), /分开/);
  assert.equal(run("用料：鸡蛋2个", "买菜清单：鸡蛋2个").flagged, 0);
});

test("keep context in exported fragments for a vague original line", () => {
  const r = run("虾仁：约200克\n蛋汤：鸡蛋，生姜1块");
  const review = basket(r).review.join("\n");
  assert.match(review, /虾仁.*约200克/);
  assert.match(review, /蛋汤.*鸡蛋/);
});

test("an unknown quantity with a colon stays linked to the named food", () => {
  const r = run("盐：适量，鸡蛋：两个", "鸡蛋2个");
  assert.equal(find(r, "盐").kind, "review");
  assert.ok(basket(r).review.join("").includes("鸡蛋"));
});

const eggs = "【菜谱用料】\n炒蛋：鸡蛋 4个\n【买菜清单】\n鸡蛋 2个\n【库存】\n鸡蛋 2个";

test("never merge repeated inventory or shopping sections, including aliases", () => {
  for (const [section, text] of [
    ["库存", eggs + "\n家里已有\n鸡蛋 2个"],
    ["库存", eggs + "\n【库存】\n鸡蛋 2个"],
    ["清单", eggs.replace("【库存】", "## **购物清单**：\n鸡蛋 2个\n【库存】")],
    ["清单", eggs + "\n采购清单\n鸡蛋 2个"],
    ["用料", "每道菜用料\n" + eggs],
    ["用料", eggs + "\n用料\n鸡蛋 2个"]
  ]) {
    const raw = text.replaceAll("\n", "\r\n");
    assert.equal(splitAnswer(raw), null, section);
    assert.throws(() => run(raw), new RegExp(section + ".*重复.*只保留一个"));
  }
});

test("duplicate headings also block a single field, including inline section labels", () => {
  assert.throws(() => run("鸡蛋 4个", "食材清单：鸡蛋 2个\n买菜清单：鸡蛋 2个"), /清单.*重复/);
  assert.throws(() => run("鸡蛋 4个", "鸡蛋 2个", "库存\n鸡蛋 2个\n家里已有：鸡蛋 2个"), /库存.*重复/);
});

test("corrected egg answer and repeated ingredients inside one section still sum", () => {
  for (const text of [eggs, "用料\n鸡蛋 2个\n鸡蛋 2个\n购物清单\n鸡蛋 1个\n鸡蛋 1个\n家里已有\n鸡蛋 1个\n鸡蛋 1个"]) {
    const result = audit(splitAnswer(text));
    const r = find(result, "鸡蛋");
    assert.deepEqual([r.recipe, r.listed, r.home, r.buy, r.kind], ["4 个", "2 个", "2 个", "2 个", "ok"]);
    assert.deepEqual(basket(result).buy, ["鸡蛋 2 个"]);
  }
});
