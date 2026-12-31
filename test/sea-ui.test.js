const test = require("node:test"),
  assert = require("node:assert/strict");
let chromium;
try {
  chromium = require("playwright-core").chromium;
} catch {}
test(
  "Admiralty: land, supply, save, cycle, resume, pan, restart",
  { skip: !chromium },
  async () => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
    try {
      for (const width of [1320, 390]) {
        const p = await browser.newPage({
            viewport: { width, height: 844 },
            reducedMotion: width === 390 ? "reduce" : "no-preference",
          }),
          errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        p.setDefaultTimeout(4000);
        await p.goto(
          process.env.SEA_URL ||
            require("url").pathToFileURL(process.cwd() + "/archipelago.html")
              .href,
        );
        assert.equal(await p.locator("[data-id]").count(), 30);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        assert(
          await p.evaluate(
            () =>
              document.querySelector("#mini").getBoundingClientRect().top >=
              document.querySelector("#pan").getBoundingClientRect().bottom,
          ),
        );
        await p.click("#sound");
        await p.click("#issue");
        await p.waitForSelector('[data-id="7"][data-owner="0"]');
        await p.click("#take");
        await p.selectOption("#target", "2");
        await p.selectOption("#kind", "Trade");
        await p.click("#issue");
        await p.waitForSelector("#save:enabled");
        await p.click("#save");
        await p.click("#end");
        assert.match(await p.innerText("#bar"), /Round 2/);
        await p.reload();
        await p.click("#resume");
        assert.match(await p.innerText("#bar"), /2 orders/);
        assert.equal(
          await p.locator('[data-id="7"]').getAttribute("data-owner"),
          "0",
        );
        await p.click("#mini", { position: { x: 40, y: 72 } });
        assert(
          await p.evaluate(
            () => document.querySelector("#pan").scrollTop > 300,
          ),
        );
        await p.click("#home");
        await p.click("#plus");
        p.on("dialog", (d) => d.accept());
        await p.click("#restart");
        assert.equal(
          await p.locator('[data-id="7"]').getAttribute("data-owner"),
          "3",
        );
        assert.deepEqual(errors, []);
        await p.close();
      }
    } finally {
      await browser.close();
    }
  },
);
