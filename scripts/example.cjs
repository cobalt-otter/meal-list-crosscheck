const { writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { recipes, list } = require("../example.js")();
writeFileSync(join(__dirname, "../examples/dinner.txt"), `【菜谱用料】
${recipes}

【买菜清单】
${list}
`);
