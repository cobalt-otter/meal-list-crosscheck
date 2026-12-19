// Deterministic synthetic data for the page and the offline text fixture.
(function (root) {
  "use strict";

  function example() {
    const dishes = [
      ["番茄炒蛋", "番茄 300克", "鸡蛋 3个"],
      ["番茄牛肉汤", "西红柿 200克", "牛肉 250克", "洋葱 1个"],
      ["香菇青菜", "香菇 150克", "青菜 1把"]
    ];
    const recipes = dishes.map(([name, ...items]) => name + "：" + items.join("，")).join("\n");
    const list = ["番茄 300克，鸡蛋 3个，牛肉 0.25公斤", "洋葱 2个，青菜 1把，生姜 1块"].join("\n");
    return { recipes, list, pantry: "" };
  }

  if (typeof module === "object") module.exports = example;
  else root.example = example;
})(globalThis);
