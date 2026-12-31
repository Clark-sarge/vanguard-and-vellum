const test = require("node:test"),
  assert = require("node:assert/strict"),
  S = require("../js/sea.js");
test("three connected seas, equal starts and reciprocal routes", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = S.start(seed);
    assert.equal(s.ports.length, 30);
    let reach = new Set([0]);
    for (const i of reach)
      for (const j of S.near(i)) {
        assert(S.near(j).includes(i));
        reach.add(j);
      }
    assert.equal(reach.size, 30);
    for (const f of s.factions) {
      const own = s.ports.filter((p) => p.owner === f.id);
      assert.equal(own.length, 3);
      assert.equal(
        own.reduce((n, p) => n + S.count(p), 0),
        14,
      );
    }
  }
});
const move = { kind: "Transport", a: 2, b: 7, unit: "Marines", n: 2 };
test("landing leaves a guard, moves the transport and establishes a beachhead", () => {
  const s = S.start(1),
    before = structuredClone(s);
  assert(!S.play(s, 0, { ...move, n: 3 }).ok);
  assert.deepEqual(s, before);
  assert(S.play(s, 0, move).ok);
  assert.equal(s.ports[7].owner, 0);
  assert.equal(s.ports[7].fleet.Transport, 3);
  assert.equal(s.ports[2].fleet.Transport, 0);
  assert.equal(s.orders, 3);
  assert.equal(S.count(s.ports[7]), 1);
});
test("strait needs high tide; reef costs hull; frigates intercept until cleared", () => {
  const s = S.start(1);
  S.play(s, 0, move);
  const p = s.ports[7],
    q = s.ports[12];
  p.army.Heavy = 9;
  p.works.push("Dock");
  s.round = 2;
  const o = { ...move, a: 7, b: 12, unit: "Heavy", n: 8 };
  assert.match(S.preview(s, 0, o).msg, /tide/);
  s.round = 1;
  assert.match(S.preview(s, 0, o).msg, /intercept/i);
  p.fleet.Frigate = 3;
  assert(S.play(s, 0, { ...o, kind: "Frigate" }).ok);
  assert.equal(q.fleet.Frigate, 0);
  assert(S.play(s, 0, { ...o, b: 6 }).ok);
  assert.equal(s.ports[6].fleet.Transport, 2);
});
test("convoys pay, blockade starves, repair restores, five consecutive patrols win", () => {
  const s = S.start(1);
  S.play(s, 0, move);
  const p = s.ports[7];
  p.army.Infantry = 5;
  p.works.push("Repair");
  p.fleet.Frigate = 1;
  assert(S.play(s, 0, { kind: "Trade", a: 7, b: 2 }).ok);
  S.settle(s);
  assert.equal(s.factions[0].commerce, 2);
  assert.equal(p.fleet.Frigate, 2);
  p.block = 9;
  for (let i = 0; i < 4; i++) S.settle(s);
  assert.equal(s.factions[0].commerce, 2);
  assert(S.count(p) < 6);
  for (const i of S.gates) {
    s.ports[i].owner = 0;
    s.ports[i].block = -1;
  }
  for (let i = 0; i < 4; i++) S.settle(s);
  assert(!s.result);
  S.settle(s);
  assert.match(s.result, /supremacy/);
});
test("rival turns expand both fleets and valid saves rebuild static data", () => {
  const s = S.start(1);
  S.end(s);
  assert.equal(s.round, 2);
  for (const id of [1, 2])
    assert(s.ports.filter((p) => p.owner === id).length > 3);
  assert.deepEqual(S.restore(JSON.stringify(s)), s);
  s.ports[0].name = "<bad>";
  assert.equal(S.restore(JSON.stringify(s)).ports[0].name, "Gullwatch");
  s.ports[0].army.Heavy = -1;
  assert.throws(() => S.restore(JSON.stringify(s)));
});
test("economic win through four active routes, separate conquest and defeat", () => {
  let s = S.start(1);
  for (const [a, b] of [
    [2, 7],
    [1, 6],
    [3, 8],
    [6, 5],
  ]) {
    s.ports[b].owner = 0;
    s.ports[a].fleet.Transport = 3;
    assert(S.play(s, 0, { kind: "Trade", a, b }).ok);
  }
  for (let i = 0; i < 10; i++) S.settle(s);
  assert.match(s.result, /Trade empire/);
  s = S.start(2);
  s.ports[12].owner = s.ports[22].owner = 0;
  S.victory(s);
  assert.match(s.result, /Conquest/);
  s = S.start(2);
  for (const p of s.ports) if (!p.owner) p.owner = 1;
  S.victory(s);
  assert.match(s.result, /Defeat/);
});
test("fog, beacon, wind dash, storm, shipbuilding, recruitment and fortress salvo", () => {
  const s = S.start(2);
  s.round = 4;
  s.ports[2].fleet.Frigate = 0;
  assert(!S.visible(s, 0, 7));
  assert(S.play(s, 0, { kind: "Build", item: "Lighthouse", a: 2 }).ok);
  assert(S.visible(s, 0, 7));
  assert(S.play(s, 0, { kind: "Launch", item: "Galleon", a: 2 }).ok);
  assert(S.play(s, 0, { kind: "Hire", item: "Infantry", a: 2 }).ok);
  s.ports[7].works.push("Fortress");
  assert(S.play(s, 0, { kind: "Galleon", a: 2, b: 7 }).ok);
  assert(!S.has(s.ports[7], "Fortress"));
  const [a, b] = S.weather(s).storm;
  assert.match(S.passage(s, s.ports[a], s.ports[b]), /Storm/);
  s.round = 2;
  s.orders = 4;
  for (const i of [5, 6, 7]) s.ports[i].owner = 0;
  s.ports[5].fleet.Frigate = 3;
  assert(S.play(s, 0, { kind: "Frigate", a: 5, b: 7 }).ok);
});
test("playable campaign link and 30-port chart", () => {
  const fs = require("node:fs");
  assert(
    fs.readFileSync("index.html", "utf8").includes('href="archipelago.html"'),
  );
  assert(fs.existsSync("archipelago.html"));
});

test("complete conquest from a fresh chart with both AI captains active", () => {
  const s = S.start(1);
  function issue(kind, a, b, item = "Marines", n = 2) {
    const r = S.play(s, 0, { kind, a, b, item, n, unit: item });
    assert(r.ok, r.msg);
  }
  function end() {
    S.end(s);
  }
  issue("Hire", 2, 0);
  issue("Hire", 2, 0);
  issue("Transport", 2, 7, "Marines", 6);
  issue("Build", 7, 0, "Dock");
  end();
  issue("Hire", 7, 0);
  issue("Hire", 7, 0);
  issue("Frigate", 2, 7);
  end();
  issue("Frigate", 7, 12);
  issue("Transport", 7, 12, "Marines", 8);
  issue("Hire", 12, 0);
  issue("Frigate", 7, 12);
  end();
  issue("Hire", 12, 0);
  issue("Transport", 12, 17, "Marines", 5);
  issue("Build", 17, 0, "Dock");
  issue("Frigate", 12, 17);
  end();
  issue("Frigate", 17, 22);
  issue("Hire", 17, 0);
  issue("Transport", 17, 22, "Marines", 5);
  assert.match(s.result, /Victory.*Conquest/);
});
