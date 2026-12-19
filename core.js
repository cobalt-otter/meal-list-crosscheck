// Pure comparison logic. Keep quantities in thousandths of the base unit.
(function (root) {
  "use strict";

  const names = new Map([
    ["西红柿", "番茄"], ["马铃薯", "土豆"], ["洋芋", "土豆"],
    ["洋葱头", "洋葱"]
  ]);
  const units = new Map([
    ["g", ["克", 1]], ["克", ["克", 1]], ["千克", ["克", 1000]],
    ["公斤", ["克", 1000]], ["kg", ["克", 1000]], ["斤", ["克", 500]],
    ["两", ["克", 50]], ["ml", ["毫升", 1]], ["毫升", ["毫升", 1]],
    ["l", ["毫升", 1000]], ["升", ["毫升", 1000]]
  ]);
  for (const unit of "个颗只枚根把束棵片块条盒袋包瓶罐听瓣勺杯张支碗份头朵段卷串") {
    units.set(unit, [unit, 1]);
  }
  const labels = { recipes: "用料", list: "清单", pantry: "库存" };
  const headings = new Map([
    ["菜谱用料", "recipes"], ["每道菜用料", "recipes"], ["菜谱", "recipes"], ["用料", "recipes"],
    ["买菜清单", "list"], ["采购清单", "list"], ["购物清单", "list"], ["食材清单", "list"],
    ["家里已有", "pantry"], ["库存", "pantry"]
  ]);

  function clean(text) {
    return text.normalize("NFKC").trim().replace(/\*\*|__|\x60/g, "")
      .replace(/^(?:#{1,6}\s*|(?:[-*+•·]|\d+[.)、])\s+)(?:\[[ xX]\]\s*)?/, "").trim();
  }

  function heading(line) {
    return headings.get(clean(line).replace(/:$/, "").replace(/^【(.+)】$/, "$1").trim());
  }

  // Check canonical section names before splitting or parsing any ingredients.
  function duplicateHeading(text) {
    const first = new Map();
    for (const [i, raw] of text.split(/\r\n?|\n/).entries()) {
      const key = heading(clean(raw).split(":", 1)[0]);
      if (!key) continue;
      if (first.has(key)) {
        return "「" + labels[key] + "」标题重复（第 " + first.get(key) + "、" + (i + 1) +
          " 行）。请核对两段并去除重复内容，每类只保留一个标题。修正后请分栏填写，或将完整回复重新粘贴到空的用料框。";
      }
      first.set(key, i + 1);
    }
    return "";
  }

  // Split only a whole answer with one unambiguous transition to the shopping list.
  function splitAnswer(text) {
    if (duplicateHeading(text)) return null;
    const parts = { recipes: [], list: [], pantry: [] };
    let section = "recipes";
    for (const line of text.split(/\r\n?|\n/)) {
      const next = heading(line);
      if (!next) parts[section].push(line);
      else if (next === "recipes" && section !== "recipes") return null;
      else section = next;
    }
    for (const key in parts) parts[key] = parts[key].join("\n").trim();
    return parts.recipes && parts.list ? parts : null;
  }

  function validName(name) {
    return /^[\p{L}][\p{L} ]{0,31}$/u.test(name) &&
      !/(?:适量|少许|少量|若干|左右|大约|大概|大致|约|各|或|以及|至少|最多|每份|可选|或者|加上|和$|共$|半$)/u.test(name);
  }

  function ingredient(raw, source, line, dish) {
    const value = clean(raw).replace(/\s+/g, " ");
    const ref = { source, line, dish, raw: raw.trim() };
    if (value.length > 90) return { ...ref, reason: "请分隔每种食材和用量" };
    const quantified = value.match(/^([\p{L} ]+?)\s*[:×]?\s*(\d{1,5}(?:\.\d{1,3})?|半)\s*([\p{L}]+)$/u);
    const vague = value.match(/^([\p{L} ]+?)\s*:?\s*(适量|少许|少量|若干)$/u);
    const match = quantified || vague;
    if (!match || !validName(match[1].trim())) return { ...ref, reason: "请写成「食材 数字单位」" };
    const given = match[1].trim().replace(/\s+/g, " ");
    const name = names.get(given) || given;
    if (vague) return { ...ref, name, reason: "缺少确切用量" };
    const measure = units.get(match[3].toLowerCase());
    if (!measure) return { ...ref, name, reason: "无法换算这个单位" };
    const amount = match[2] === "半" ? 500 : Math.round(Number(match[2]) * 1000);
    if (amount === 0) return { ...ref, name, reason: "用量必须大于零" };
    return { ...ref, name, unit: measure[0], qty: amount * measure[1] };
  }

  function parse(text, source) {
    const entries = [];
    let title = "";
    text.split(/\r\n?|\n/).forEach((rawLine, idx) => {
      let line = clean(rawLine);
      if (!line) return;
      const lineNo = idx + 1;
      const prefix = line.match(/^([^:,、;]{1,45}):\s*(.*)$/u);
      const section = heading(prefix ? prefix[1] : line);
      if (section && section !== source) {
        throw new Error(labels[source] + "第 " + lineNo + " 行出现了「" + labels[section] +
          "」标题。请将各段分开填写，或清空后将模板回复粘贴到用料框。");
      }
      if (section && !prefix) return;
      let dish = title;
      if (prefix && !/^(?:\d|半|约|适量|少许|少量|若干|[一二两三四五六七八九十]+[个枚颗斤两克盒只])/u.test(prefix[2])) {
        dish = prefix[1].trim();
        line = prefix[2];
        if (!line) {
          title = dish;
          return;
        }
      } else if (/^\s*#/.test(rawLine) && !/\d|半|适量|若干|少许|少量/.test(line)) {
        title = line;
        return;
      }
      if (/\d,\d/.test(line)) {
        entries.push({ source, line: lineNo, raw: rawLine.trim(), reason: "数字中请勿使用逗号" });
        return;
      }
      for (const raw of line.split(/[,、;，；]/u)) {
        if (raw.trim()) entries.push(ingredient(raw, source, lineNo, dish));
      }
    });
    return entries;
  }

  function fmt(qty, unit) {
    return String(qty / 1000) + " " + unit;
  }

  function summarize(items) {
    const totals = new Map();
    let unknown = false;
    for (const item of items) {
      if (item.reason) unknown = true;
      else totals.set(item.unit, (totals.get(item.unit) || 0) + item.qty);
    }
    const values = [...totals].map(([unit, qty]) => fmt(qty, unit));
    if (unknown) values.push("待定");
    return values.join(" + ") || "—";
  }

  function compare(name, refs) {
    const bySource = (source) => refs.filter(r => r.source === source);
    const recipes = bySource("recipes"), list = bySource("list"), pantry = bySource("pantry");
    const row = { name, refs, recipe: summarize(recipes), listed: summarize(list),
      home: summarize(pantry), hasPantry: pantry.length > 0 };
    const mixed = new Set(refs.filter(r => !r.reason).map(r => r.unit)).size > 1;
    const issue = refs.find(r => r.reason);
    if (issue || mixed) {
      return { ...row, kind: "review", message: issue ? "用量待定" : "单位不同",
        reason: issue ? issue.reason : "单位不一致，请统一单位后再核对。" };
    }
    const sum = arr => arr.reduce((acc, r) => acc + r.qty, 0);
    const unit = refs[0].unit;
    const need = Math.max(0, sum(recipes) - sum(pantry));
    const delta = sum(list) - need;
    const item = { ...row, need, delta, unit, buy: fmt(need, unit) };
    if (!recipes.length && !list.length) return { ...item, kind: "stock", message: "仅库存" };
    if (!recipes.length) return { ...item, kind: "extra", message: "仅清单有" };
    if (!list.length && need > 0) return { ...item, kind: "missing", message: "漏列" };
    if (delta < 0) return { ...item, kind: "short", message: "少 " + fmt(-delta, unit) };
    if (delta > 0) return { ...item, kind: "over", message: "多 " + fmt(delta, unit) };
    return { ...item, kind: "ok", message: need ? "一致" : "家里够用" };
  }

  const priority = ["missing", "short", "review", "over", "extra", "ok", "stock"];
  const attention = r => r.kind !== "ok" && r.kind !== "stock";

  function audit(input) {
    const grouped = new Map(), loose = [];
    let recipeCount = 0, count = 0;
    for (const key of Object.keys(labels)) {
      const text = input[key] || "";
      const duplicate = text.length <= 36000 && duplicateHeading(text);
      if (duplicate) throw new Error(duplicate);
      if (text.length > 12000) throw new Error(labels[key] + "超过 12000 字，请分批核对。");
      for (const entry of parse(text, key)) {
        if (++count > 400) throw new Error("超过 400 条用料，请分批核对。");
        if (!entry.name) loose.push(entry);
        else {
          if (key === "recipes") recipeCount++;
          if (!grouped.has(entry.name)) grouped.set(entry.name, []);
          grouped.get(entry.name).push(entry);
        }
      }
    }
    const rows = Array.from(grouped, ([name, refs]) => compare(name, refs))
      .sort((a, b) => priority.indexOf(a.kind) - priority.indexOf(b.kind));
    return { rows, loose, recipeCount, flagged: rows.filter(attention).length };
  }

  function basket(result) {
    const buy = [], review = [], extras = [];
    for (const row of result.rows) {
      if (row.kind === "review") {
        review.push(row.name + "（" + row.message + "） " +
          row.refs.map(r => labels[r.source] + " " + r.raw).join(" / "));
      } else if (row.kind === "extra") extras.push(row.name + " " + row.listed);
      else if (row.need > 0) buy.push(row.name + " " + row.buy);
    }
    for (const r of result.loose) {
      review.push(labels[r.source] + "第 " + r.line + " 行 " + (r.dish ? r.dish + " · " : "") + r.raw);
    }
    return { buy, review, extras };
  }

  function shoppingText(items, checked) {
    const lines = ["买菜清单（按菜谱扣除库存）"];
    if (items.review.length) lines.push("有待确认项，已算数量可能不完整。");
    const check = s => (checked.has(s) ? "☑ " : "☐ ") + s;
    lines.push(...items.buy.map(check));
    if (items.extras.length) lines.push("", "仅原清单有，按需选购", ...items.extras.map(check));
    if (items.review.length) lines.push("", "待确认，未计入", ...items.review.map(s => "· " + s));
    return lines.join("\n");
  }

  const api = { audit, basket, shoppingText, labels, splitAnswer, duplicateHeading, attention };
  if (typeof module === "object") module.exports = api;
  else root.MealCheck = api;
})(globalThis);
