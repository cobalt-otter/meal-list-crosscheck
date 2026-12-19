const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, existsSync } = require("node:fs");
const { join } = require("node:path");

const project = join(__dirname, "..");
const read = name => readFileSync(join(project, name), "utf8");
const html = read("index.html");
const files = [...html.matchAll(/\b(?:src|href)="([^"#]+)"/g)].map(match => match[1]);

test("all entry resources resolve inside the offline folder", () => {
  assert.ok(files.includes("app.js"));
  for (const path of files) {
    assert.match(path, /^[\w-]+\.(svg|js|css)$/);
    assert.ok(existsSync(join(project, path)), path);
  }
});

test("offline page denies connections and uses no web storage or background requests", () => {
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /form-action 'none'/);
  const sources = [html, ...files.map(read)].join("\n").replaceAll("http://www.w3.org/2000/svg", "");
  assert.doesNotMatch(sources, /https?:\/\/|wss?:\/\/|fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/);
  assert.doesNotMatch(sources, /indexedDB|localStorage|sessionStorage|document\.cookie|serviceWorker|clipboard\.read/);
  assert.doesNotMatch(sources, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
});

test("relative README links work in the unzipped project", () => {
  const links = [...read("README.md").matchAll(/\]\(([^)]+)\)/g)];
  assert.ok(links.length >= 4);
  for (const [, ref] of links) {
    if (!/^(https?:|#)/.test(ref)) assert.ok(existsSync(join(project, ref)), ref);
  }
});

test("paste handler keeps a repeated-section reply intact and blocks export", () => {
  // Exercise app.js with inert field doubles. No browser or clipboard access.
  const elements = new Map();
  function element() {
    return {
      value: "", append() {}, prepend() {}, replaceChildren() {}, setAttribute() {},
      querySelector: element, focus() {},
      addEventListener(type, handler) { this[type] = handler; }
    };
  }
  function get(id) {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  }
  const document = {
    getElementById: get, createElement: element, createElementNS: element,
    querySelectorAll: () => [], querySelector: () => null, body: element()
  };
  const window = { MealCheck: require("../core.js"), example: require("../example.js"), confirm: () => true };
  require("node:vm").runInNewContext(read("app.js"), {
    document, window, clearTimeout() {}, setTimeout() {}
  });
  function paste(text) {
    let prevented = false;
    get("recipes").paste({
      clipboardData: { getData: () => text },
      preventDefault() { prevented = true; }
    });
    return prevented;
  }
  const valid = "用料\n鸡蛋 4个\n买菜清单\n鸡蛋 2个\n库存\n鸡蛋 2个";
  for (const [extra, warning] of [
    ["家里已有\n鸡蛋 2个", /库存.*重复.*第 5、7 行/],
    ["购物清单\n鸡蛋 2个", /清单.*重复.*第 3、7 行/]
  ]) {
    const raw = valid + "\n" + extra + "\n";
    assert.equal(paste(raw), true);
    assert.equal(get("recipes").value, raw);
    assert.equal(get("list").value, "");
    assert.equal(get("pantry").value, "");
    assert.match(get("summary").textContent, warning);
    assert.equal(get("take").disabled, true);
    assert.equal(paste(valid), false, "do not replace an edited field");
    get("clearAll").onclick();
  }
  assert.equal(paste(valid), true);
  assert.equal(get("pantry").value, "鸡蛋 2个");
  assert.equal(get("take").disabled, false);
});
