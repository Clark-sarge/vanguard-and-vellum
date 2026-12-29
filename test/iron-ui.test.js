// Browser regressions: provide playwright-core via NODE_PATH and CHROMIUM_PATH if needed.
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const E = require('../js/iron');
let chromium, browser;
try { ({chromium} = require('playwright-core')); }
catch (err) { if (err.code !== 'MODULE_NOT_FOUND') throw err; }
before(async () => {
  if (chromium) browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
});
after(() => browser?.close());
function scenario(name, check) {
  test(name, {skip: !chromium && 'requires playwright-core'}, async t => {
    const page = await browser.newPage({reducedMotion:'reduce'});
    t.after(async () => page.context().close());
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(pathToFileURL(require.resolve('../iron.html')).href);
    await check(page);
    assert.deepEqual(errors, []);
  });
}
async function resume(page, record) {
  return page.evaluate(data => {
    localStorage.setItem('vv.iron.1', JSON.stringify(data));
    document.getElementById('resume').click();
    return document.getElementById('report').textContent;
  }, record);
}
scenario('Resume rebuilds trusted definitions and preserves live campaign data', async page => {
  const s = E.create(3);
  for (const type of ['build','recruit','attack']) {
    const kind = type === 'build' ? 'foundry' : 'archers';
    assert.ok(E.act(s,{type,kind,from:'p3',to:'p4'}).ok);
  }
  const dirty = structuredClone(s);
  dirty.factions[0].strokeColor = 'red"><i id="injected"></i><span style="';
  Object.assign(dirty.provinces[0], {terrain:'<b>bog</b>',neighbors:[],yield:{gold:999}});
  assert.equal(await resume(page,{s:dirty,journal:['<i id="fake">log</i>']}),'Campaign resumed.');
  assert.equal(await page.locator('#injected,#fake').count(),0);
  await page.click('#save');
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('vv.iron.1')).s),s);
});
scenario('Resume rejects invalid dynamic data without replacing the campaign', async page => {
  await page.click('#save');
  const original = await page.evaluate(() => JSON.parse(localStorage.getItem('vv.iron.1')).s);
  for (const [path,value] of Object.entries({
    's.turn':0, 's.rng':2**32, 's.active':'karas', 's.winner':'valoria', 's.reason':123,
    's.factions.1.id':'valoria', 's.factions.0.resources.gold':-1, 's.factions.1.resources.food':1.5,
    's.factions.0.resources.extra':1, 's.factions.0.morale':0, 's.factions.0.streak':3,
    's.provinces.1.id':'p1', 's.provinces.1.ownerId':'unknown', 's.provinces.0.units.heavy':'<b>',
    's.provinces.1.units':{infantry:0,archers:0,heavy:0}, 's.provinces.0.units.archers':2**53,
    's.provinces.0.buildings.granary':3, 's.provinces.0.buildings.extra':1,
    's.provinces.0.construction.type':'<b>', 's.provinces.0.construction.left':0,
    's.provinces.0.construction.total':3, 's.provinces.0.recruited':2, 's.provinces.0.attacked':1,
    journal:[{}]
  })) {
    const record = {s:E.create(4),journal:[]};
    E.act(record.s,{type:'build',kind:'foundry',from:'p1'});
    const keys = path.split('.'), key = keys.pop();
    keys.reduce((obj,k) => obj[k],record)[key] = value;
    assert.equal(await resume(page,record),'Could not restore this save.',path);
  }
  await page.click('#save');
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('vv.iron.1')).s),original);
});
scenario('March dropdown highlights the selected destination', async page => {
  await page.click('[data-tab="march"]');
  await page.selectOption('#dest','p3');
  assert.equal(await page.locator('.cell.aim').count(),1);
  assert.equal(await page.locator('.cell.aim').getAttribute('data-province'),'p3');
  await page.selectOption('#dest','p1');
  assert.equal(await page.locator('.cell.aim').getAttribute('data-province'),'p1');
});
scenario('March map retarget preserves troop type and count for the actual move', async page => {
  await page.click('[data-tab="march"]');
  await page.selectOption('#kind','archers');
  await page.fill('#amount','2');
  await page.click('[data-province="p3"] .rim');
  assert.equal(await page.inputValue('#dest'),'p3');
  assert.equal(await page.inputValue('#kind'),'archers');
  assert.equal(await page.inputValue('#amount'),'2');
  await page.click('#move button');
  assert.equal(await page.textContent('#report'),'Moved 2 archers to Westford.');
});
