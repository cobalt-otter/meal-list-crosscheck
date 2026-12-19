(function () {
  "use strict";

  const $ = id => document.getElementById(id);
  const { audit, labels, splitAnswer, duplicateHeading, basket, shoppingText, attention } = window.MealCheck;
  const foods = new Map([
    ["香菇", "mushroom"], ["蘑菇", "mushroom"], ["番茄", "tomato"], ["洋葱", "onion"],
    ["生姜", "ginger"], ["姜", "ginger"], ["鸡蛋", "egg"], ["牛肉", "beef"], ["青菜", "green"]
  ]);
  const fields = Object.keys(labels);
  const sample = window.example();
  const checked = new Set();
  let result, items, isDemo, flaggedOnly = false, toastTimer;

  function el(tag, cls, text) {
    const out = document.createElement(tag);
    if (cls) out.className = cls;
    if (text !== undefined) out.textContent = text;
    return out;
  }

  function icon(id, cls = "i") {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    const use = document.createElementNS(ns, "use");
    svg.setAttribute("class", cls);
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "#" + id);
    svg.append(use);
    return svg;
  }

  function toast(message) {
    const target = $("toast");
    (document.querySelector("dialog[open]") || document.body).append(target);
    target.textContent = message;
    target.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { target.hidden = true; }, 2400);
  }

  function goToSource(ref) {
    const field = $(ref.source);
    if (field === $("pantry")) $("stock").open = true;
    const lines = field.value.split("\n");
    const start = lines.slice(0, ref.line - 1).reduce((n, s) => n + s.length + 1, 0);
    field.focus();
    field.setSelectionRange(start, start + lines[ref.line - 1].length);
    field.scrollIntoView({ block: "center" });
  }

  function sourceLink(ref) {
    const button = el("button", "source");
    const title = labels[ref.source] + " · 第 " + ref.line + " 行";
    const raw = (ref.dish ? ref.dish + " · " : "") + ref.raw;
    button.append(el("span", "", title), el("bdi", "", raw));
    button.title = "选中对应的原文行";
    button.onclick = () => goToSource(ref);
    return button;
  }

  function entry(row) {
    const details = el("details", "entry");
    const head = el("summary", "row");
    const name = el("span", "name");
    const food = foods.get(row.name);
    name.append(food ? icon(food, "food") : icon("cart", "i food"), row.name);
    const need = row.kind === "extra" || row.kind === "stock" ? "—" :
      row.kind === "review" ? "待定" : row.buy;
    const badge = el("span", "badge " + row.kind, row.message);
    if (row.kind === "ok") badge.prepend(icon("check"));
    head.append(name, el("span", "", need), el("span", "", row.listed), badge, icon("down"));
    head.setAttribute("aria-label", row.name + "，需购买 " + need + "，AI 清单 " +
      row.listed + "，" + row.message + "。查看用量来源");
    const body = el("div", "detail");
    let explanation = "菜谱合计 " + row.recipe;
    if (row.hasPantry) explanation += "，家里已有 " + row.home;
    if (row.kind === "extra") explanation = "菜谱里没找到这项，请确认是否另有用途。";
    else if (row.kind === "stock") explanation = "只有库存里提到这项，无需加入购物清单。";
    else if (row.kind === "review") explanation += "。" + row.reason;
    else explanation += "，需购买 " + row.buy + "。";
    body.append(el("p", "", explanation), ...row.refs.map(sourceLink));
    details.append(head, body);
    return details;
  }

  function render() {
    $("rows").replaceChildren();
    $("notice").replaceChildren();
    $("table").hidden = $("filters").hidden = true;
    $("take").disabled = true;
    $("hint").textContent = "点开食材查看用量来源";
    if (!result) return;
    if (result.loose.length) {
      const warning = el("div", "alert");
      warning.append(el("strong", "", result.loose.length + " 处未计入，以下数量可能不完整"));
      for (const ref of result.loose) {
        warning.append(sourceLink(ref), el("small", "", ref.reason));
      }
      $("notice").append(warning);
    }
    if (!result.recipeCount) {
      const message = $("recipes").value.trim() ?
        "还没识别到菜谱用料。试试「番茄炒蛋：番茄 300克，鸡蛋 3个」。" :
        "先粘贴每道菜的用料，再对照 AI 的买菜清单。";
      $("notice").append(el("p", "empty", message));
      $("summary").textContent = message;
      $("hint").textContent = "可用示例试一试";
      return;
    }
    if (!$("list").value.trim()) {
      $("notice").append(el("p", "alert", "还没填 AI 清单，暂按空清单核对。"));
    }
    $("filters").hidden = false;
    $("all").querySelector("span").textContent = result.rows.length;
    $("attention").querySelector("span").textContent = result.flagged;
    $("all").setAttribute("aria-pressed", String(!flaggedOnly));
    $("attention").setAttribute("aria-pressed", String(flaggedOnly));
    $("summary").textContent = "共 " + result.rows.length + " 项，需留意 " + result.flagged +
      " 项，另有 " + result.loose.length + " 处未计入。";
    const visible = flaggedOnly ? result.rows.filter(attention) : result.rows;
    $("table").hidden = !visible.length;
    if (!visible.length) $("notice").append(el("p", "empty", "已识别的食材没有差额。"));
    $("rows").append(...visible.map(entry));
    $("take").disabled = false;
    if (result.loose.length || result.rows.some(r => r.kind === "review")) {
      $("hint").textContent = "待确认内容将单独列出";
    }
  }

  function update() {
    checked.clear();
    $("manual").hidden = true;
    $("manualText").value = "";
    $("shoppingRows").replaceChildren();
    items = undefined;
    const input = Object.fromEntries(fields.map(key => [key, $(key).value]));
    isDemo = fields.every(key => input[key] === sample[key]);
    $("demo").hidden = !isDemo;
    $("reset").textContent = isDemo ? "换成我的" : "载入示例";
    $("clearAll").disabled = fields.every(key => !input[key]);
    $("stock").querySelector("span").textContent = input.pantry.trim() ? "已填写" : "选填";
    try {
      result = audit(input);
    } catch (err) {
      result = null;
      render();
      $("notice").append(el("p", "alert", err.message));
      $("summary").textContent = err.message;
      return;
    }
    render();
  }

  function fill(data) {
    for (const key of fields) $(key).value = data[key] || "";
    $("stock").open = !!data.pantry;
    flaggedOnly = false;
    update();
  }

  function clear() {
    if (!isDemo && !window.confirm("清空当前输入和勾选记录？")) return;
    fill({});
    $("recipes").focus();
  }

  $("reset").onclick = () => {
    if (isDemo) return clear();
    if (!$("clearAll").disabled && !window.confirm("用示例替换当前输入和勾选记录？")) return;
    fill(sample);
  };
  $("clearAll").onclick = clear;
  $("all").onclick = () => { flaggedOnly = false; render(); };
  $("attention").onclick = () => { flaggedOnly = true; render(); };
  for (const key of fields) $(key).addEventListener("input", update);
  $("recipes").addEventListener("paste", event => {
    if (!isDemo && fields.some(key => $(key).value.trim())) return;
    const text = event.clipboardData?.getData("text/plain");
    if (!text || text.length > 36000) return;
    const data = splitAnswer(text);
    if (!data && !duplicateHeading(text)) return;
    event.preventDefault();
    if (!data) return fill({ recipes: text });
    fill(data);
    toast("已分开填入用料和清单");
  });

  function checkItem(text) {
    const field = el("input");
    field.type = "checkbox";
    field.checked = checked.has(text);
    field.onchange = () => {
      if (field.checked) checked.add(text);
      else checked.delete(text);
      $("manualText").value = shoppingText(items, checked);
    };
    const label = el("label");
    label.append(field, el("span", "", text));
    return label;
  }

  $("take").onclick = () => {
    items = basket(result);
    const content = $("shoppingRows");
    content.replaceChildren();
    if (items.review.length) {
      const alert = el("div", "alert");
      alert.append(el("strong", "", "待确认，未计入下方数量"), ...items.review.map(s => el("div", "", s)));
      content.append(alert);
    }
    if (items.buy.length) content.append(...items.buy.map(checkItem));
    else content.append(el("p", "", items.review.length ? "没有可确定的采购量。" : "家里已有的量足够。"));
    if (items.extras.length) {
      content.append(el("h3", "", "仅原清单有，按需选购"), ...items.extras.map(checkItem));
    }
    $("manual").hidden = true;
    $("shopping").showModal();
  };

  async function copy(text, fallback) {
    try {
      await navigator.clipboard.writeText(text);
      toast("已复制");
    } catch {
      if (fallback === $("manualText")) $("manual").hidden = false;
      fallback.value = text;
      fallback.focus();
      fallback.select();
      toast("请手动复制已选文字");
    }
  }

  $("copyPrompt").onclick = () => copy($("promptText").value, $("promptText"));
  $("copyList").onclick = () => copy(shoppingText(items, checked), $("manualText"));
  $("save").onclick = () => {
    const text = "\uFEFF" + shoppingText(items, checked) + "\n";
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = el("a");
    link.href = url;
    link.download = "买菜清单.txt";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  $("showHelp").onclick = () => $("info").showModal();
  $("showPrompt").onclick = () => $("promptBox").showModal();
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.querySelector(".x").onclick = () => dialog.close();
    dialog.onclose = () => { $("toast").hidden = true; };
  }
  fill(sample);
})();
