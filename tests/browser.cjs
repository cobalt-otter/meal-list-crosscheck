// Real file:// entry. Use a temporary browser profile and an isolated clipboard stub.
const assert = require("node:assert/strict");
const { readFile, mkdir } = require("node:fs/promises");
const { join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const url = pathToFileURL(resolve(__dirname, "../index.html")).href;
const screenshotDir = process.env.SCREENSHOT_DIR;
const shot = async (page, name) => {
  if (!screenshotDir) return;
  await mkdir(screenshotDir, { recursive: true });
  await page.screenshot({ path: join(screenshotDir, name + ".png"), fullPage: name !== "checklist" });
};

async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge", headless: true,
    args: ["--disable-background-networking", "--no-first-run"]
  });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1360, height: 920 }, locale: "zh-CN", offline: true,
      serviceWorkers: "block", acceptDownloads: true
    });
    const remote = [], pageRequests = [], errors = [];
    ctx.on("request", req => {
      // Edge opens its own internal edge://downloads-hub/ documents on download.
      // Watch the entire context for external traffic and the page for any nonlocal URL.
      if (/^(?:https?|wss?|ftp):/i.test(req.url())) remote.push(req.url());
    });
    await ctx.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: {
        writeText: async text => {
          if (window.simulateDenial) throw new Error("Clipboard disabled");
          window.testCopy = text;
        }
      } });
    });
    const page = await ctx.newPage();
    page.on("request", request => pageRequests.push(request.url()));
    page.on("websocket", ws => remote.push(ws.url()));
    page.setDefaultTimeout(4000);
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    const by = id => page.locator("#" + id);
    const row = name => page.locator("details.entry").filter({ has: page.locator(".name", { hasText: name }) });
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const paste = text => by("recipes").evaluate((target, text) => {
      const data = new DataTransfer();
      data.setData("text/plain", text);
      target.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, text);
    await page.goto(url);
    await shot(page, "desktop");
    assert.deepEqual(errors, []);
    assert.equal(await page.locator(".entry").count(), 7);
    assert.ok(await by("demo").isVisible());
    assert.ok(await fits());
    assert.equal(await page.evaluate(() => [...document.images].every(i => i.naturalWidth > 0)), true);
    assert.match(await row("番茄").innerText(), /少 200 克/);
    await by("attention").click();
    assert.equal(await page.locator(".entry").count(), 4);
    await row("番茄").locator("summary").click();
    assert.match(await row("番茄").innerText(), /西红柿 200克/);
    await row("番茄").locator(".source").nth(1).click();
    assert.match(await by("recipes").evaluate(e => e.value.slice(e.selectionStart, e.selectionEnd)), /^番茄牛肉汤/);
    await by("all").click();
    console.log("PASS  file entry, sample, filters, evidence and source navigation");
    await by("showHelp").click();
    assert.ok(await by("info").isVisible());
    await page.keyboard.press("Escape");
    await by("showPrompt").click();
    await by("copyPrompt").click();
    assert.match(await page.evaluate(() => window.testCopy), /【买菜清单】/);
    await by("promptBox").locator(".x").click();
    await by("reset").click();
    assert.equal(await by("recipes").inputValue(), "");
    assert.equal(await by("take").isDisabled(), true);
    await paste("【菜谱用料】\n蛋汤：番茄 300克，鸡蛋 3个\n炖牛肉：西红柿 200克，牛肉 100克\n【买菜清单】\n番茄 1斤，鸡蛋 3个，洋葱 1个");
    assert.equal(await by("list").inputValue(), "番茄 1斤，鸡蛋 3个，洋葱 1个");
    await by("stock").locator("summary").click();
    await by("pantry").fill("番茄 100克");
    assert.match(await row("番茄").innerText(), /多 100 克/);
    await by("take").click();
    assert.equal(await by("shoppingRows").locator("input").count(), 4);
    await by("shoppingRows").getByText("番茄 400 克").click();
    await by("copyList").click();
    const copied = await page.evaluate(() => window.testCopy);
    assert.match(copied, /☑ 番茄 400 克/);
    assert.match(copied, /☐ 牛肉 100 克/);
    assert.match(copied, /按需选购\n☐ 洋葱 1 个/);
    const [download] = await Promise.all([page.waitForEvent("download"), by("save").click()]);
    assert.equal(download.suggestedFilename(), "买菜清单.txt");
    assert.equal((await readFile(await download.path(), "utf8")).trim(), copied);
    await page.keyboard.press("Escape");
    await by("take").click();
    assert.equal(await by("shoppingRows").locator("input:checked").count(), 1);
    await page.evaluate(() => { window.simulateDenial = true; });
    await by("copyList").click();
    assert.ok(await by("manualText").isVisible());
    assert.equal(await by("manualText").inputValue(), copied);
    await page.keyboard.press("Escape");
    console.log("PASS  prompt, paste, pantry, checkmarks, copy fallback, actual TXT download");

    await by("recipes").fill("汤：牛奶 250ml，盐适量，鱼丸\n<测试> 7克");
    await by("list").fill("牛奶 1盒，盐 1克");
    await by("pantry").fill("");
    assert.match(await by("notice").innerText(), /2 处未计入/);
    assert.equal(await by("notice").locator("测试").count(), 0);
    assert.match(await row("牛奶").innerText(), /单位不同/);
    await by("take").click();
    assert.equal(await by("shoppingRows").locator("input:checked").count(), 0);
    assert.match(await by("shoppingRows").innerText(), /鱼丸/);
    assert.match(await by("shoppingRows").innerText(), /<测试> 7克/);
    await page.keyboard.press("Escape");
    await by("recipes").fill("番茄 500克\n【买菜清单】\n番茄 1斤");
    assert.match(await by("notice").innerText(), /分开/);
    assert.ok(await by("take").isDisabled());
    await by("recipes").fill("米1杯，".repeat(401));
    assert.match(await by("notice").innerText(), /分批/);
    assert.ok(await by("take").isDisabled());
    assert.equal(await page.locator(".entry").count(), 0);
    page.once("dialog", dialog => dialog.dismiss());
    await by("reset").click();
    assert.match(await by("notice").innerText(), /分批/);
    console.log("PASS  unclear inputs, unit conflicts, text rendering, limits, cancel replacement");

    await page.reload();
    assert.ok(await by("demo").isVisible());
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    for (const width of [320, 375, 390, 430, 768, 900, 1024]) {
      await page.setViewportSize({ width, height: 830 });
      await page.evaluate(() => {
        document.activeElement.blur();
        window.scrollTo(0, 0);
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));
      });
      assert.ok(await fits(), "page overflow at " + width);
      if (width === 390 || width === 900) await shot(page, "width-" + width);
      await by("take").click();
      assert.ok(await by("shopping").evaluate(e => e.scrollWidth <= e.clientWidth), "dialog overflow at " + width);
      if (width === 390) await shot(page, "checklist");
      await page.keyboard.press("Escape");
    }
    assert.deepEqual(errors, []);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.ok(await by("take").evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
    await shot(page, "laptop");
    assert.deepEqual(remote, []);
    assert.ok(pageRequests.includes(url));
    assert.deepEqual(pageRequests.filter(u => !/^(file:|blob:|data:)/.test(u)), []);
    console.log("Local page requests:", [...new Set(pageRequests.map(u => u.split("/").pop()))].join(", "));
    console.log("PASS  reload, screen widths 320–1366, no web requests, no web storage, no browser errors");
    console.log("Browser", browser.version());
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
