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
