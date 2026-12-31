const Sea = (() => {
  const names =
    "Gullwatch,Brine,Port Azure,Lark,Windward,Shell Cay,Blue Hook,The Narrows,Pearl,Whisper,Red Sands,Falcon,Ember Keep,Hearth,Saffron,Spice Cay,Flint,Fire Strait,Cinder,Smuggler,Northstar,Heather,Violet Hall,Iris,Starlight,Frost Cay,Garnet,Moon Gate,Seal Rock,Veil".split(
      ",",
    );
  const realms = ["Azure League", "Ember Crown", "Violet Fleet", "Free ports"],
    units = { Infantry: 1, Archers: 2, Heavy: 3, Marines: 2 },
    ships = { Transport: 3, Frigate: 3, Galleon: 5 },
    buildings = {
      Dock: 3,
      Shipyard: 5,
      Lighthouse: 3,
      Fortress: 5,
      Market: 4,
      Repair: 3,
    };
  const lanes = [],
    gates = [7, 17, 27];
  for (let i = 0; i < 30; i++) {
    if (i % 5 !== 4)
      lanes.push([
        i,
        i + 1,
        i % 10 === 1 ? "land" : i % 10 === 6 ? "reef" : "coast",
      ]);
    if (i < 25)
      lanes.push([
        i,
        i + 5,
        i % 10 < 5 ? "coast" : i % 5 === 2 ? "strait" : "ocean",
      ]);
  }
  const near = (i) =>
    lanes
      .filter(([a, b]) => a === i || b === i)
      .map(([a, b]) => (a === i ? b : a));
  const lane = (i, j) =>
    lanes.find(([a, b]) => (a === i && b === j) || (a === j && b === i))?.[2];
  const count = (p) => Object.values(p.army).reduce((a, b) => a + b, 0);
  function start(seed = Math.floor(Math.random() * 100000)) {
    return {
      version: 1,
      seed,
      round: 1,
      orders: 4,
      result: "",
      trades: [],
      log: [],
      factions: realms
        .slice(0, 3)
        .map((name, id) => ({
          name,
          id,
          gold: 12,
          food: 12,
          iron: 7,
          streak: 0,
          commerce: 0,
        })),
      ports: names.map((name, id) => {
        const n = id % 10,
          crown = n === 2,
          owner = [1, 2, 3].includes(n) ? Math.floor(id / 10) : 3,
          side = n === (seed % 2 ? 1 : 3);
        return {
          id,
          name,
          crown,
          owner,
          x: 165 + (id % 5) * 315,
          y: 158 + Math.floor(id / 5) * 265,
          cove: n === 9,
          army: {
            Infantry: crown
              ? 4
              : owner === 3
                ? 1 + ((seed + n) % 2)
                : side
                  ? 4
                  : 2,
            Archers: crown ? 1 : 0,
            Heavy: crown ? 1 : 0,
            Marines: crown ? 2 : 0,
          },
          fleet: {
            Transport: crown ? 3 : 0,
            Frigate: crown ? 3 : 0,
            Galleon: 0,
          },
          works: crown ? ["Dock", "Shipyard"] : [],
          stores: 3,
          block: -1,
        };
      }),
    };
  }
  const has = (p, k) => p.works.includes(k),
    power = (p) =>
      Object.entries(p.army).reduce((n, [k, v]) => n + units[k] * v, 0) +
      (has(p, "Fortress") ? 4 : 0);
  function lose(p, n) {
    for (const k of Object.keys(units)) {
      const lost = Math.min(n, p.army[k]);
      p.army[k] -= lost;
      n -= lost;
    }
  }
  const no = (msg) => ({ ok: false, msg }),
    yes = (msg) => ({ ok: true, msg });
  const seaLanes = lanes.filter((l) => l[2] !== "land");
  function weather(s) {
    return {
      high: s.round % 2 === 1,
      fog: s.round % 4 === 0,
      wind: (s.seed + s.round) % 2 ? -1 : 1,
      storm: seaLanes[(s.seed + 7 * s.round) % seaLanes.length],
    };
  }
  function visible(s, id, b) {
    const q = s.ports[b];
    return (
      q.owner === id ||
      s.ports.some(
        (p) =>
          p.owner === id &&
          ((has(p, "Lighthouse") &&
            (near(p.id).includes(b) ||
              near(p.id).some((i) => near(i).includes(b)))) ||
            (near(p.id).includes(b) &&
              ((!weather(s).fog && !q.cove) ||
                p.fleet.Frigate ||
                lane(p.id, b) === "land"))),
      )
    );
  }
  function passage(s, p, q) {
    const r = lane(p.id, q.id),
      w = weather(s);
    if (r === "land") return "";
    if (s.round > 1 && w.storm.includes(p.id) && w.storm.includes(q.id))
      return "Storm • closed this round.";
    if (r === "strait" && !w.high) return "Wait for high tide.";
    if (["ocean", "strait"].includes(r) && !has(p, "Dock"))
      return "Build a deep-water dock first.";
    return "";
  }
  function preview(s, id, o) {
    return resolve(structuredClone(s), id, o);
  }
  function resolve(s, id, { a, b, kind, unit, n, item }) {
    const f = s.factions[id],
      p = s.ports[a],
      q = s.ports[b];
    if (!f || !p || p.owner !== id || !s.orders || s.result)
      return no("No orders available.");
    const route = lane(a, b),
      land = route === "land",
      friendly = q?.owner === id;
    if (kind === "Build" || kind === "Hire" || kind === "Launch") {
      const build = kind === "Build",
        hire = kind === "Hire",
        prices = build
          ? buildings
          : hire
            ? { Infantry: 2, Archers: 3, Heavy: 4, Marines: 3 }
            : { Transport: 3, Frigate: 4, Galleon: 6 };
      if (!Object.hasOwn(prices, item)) return no("Unknown order.");
      const gold = prices[item],
        food = hire ? 2 : 0,
        iron = build
          ? 1
          : hire
            ? item === "Heavy"
              ? 2
              : 0
            : item === "Galleon"
              ? 3
              : 2;
      const cost = `${gold} gold${food ? " · 2 food" : ""}${iron ? ` · ${iron} iron` : ""}`;
      if (build && has(p, item)) return no("Already built.");
      if (!build && !hire && (!has(p, "Shipyard") || p.fleet[item]))
        return no("Need a shipyard and an empty berth of that class.");
      if (f.gold < gold || f.food < food || f.iron < iron)
        return no("Need " + cost);
      f.gold -= gold;
      f.food -= food;
      f.iron -= iron;
      if (build) p.works.push(item);
      else if (hire) p.army[item] += 2;
      else p.fleet[item] = ships[item];
      return yes(`${kind} ${hire ? "2 " : ""}${item} · ${cost}`);
    }
    const mid =
      (Math.abs(a - b) === 2 && p.y === q?.y) || Math.abs(a - b) === 10
        ? (a + b) / 2
        : null;
    const dash =
      kind === "Frigate" &&
      mid !== null &&
      s.ports[mid].owner === id &&
      Math.sign(b - a) === weather(s).wind &&
      ![lane(a, mid), lane(mid, b)].includes("land");
    if (!route && !dash) return no("Select a connected destination.");
    const closed = dash
      ? passage(s, p, s.ports[mid]) || passage(s, s.ports[mid], q)
      : passage(s, p, q);
    if (closed) return no(closed);
    if (!visible(s, id, b))
      return no("Hidden • station a frigate or build a lighthouse.");
    const reef = route === "reef" ? 1 : 0;
    if (kind === "Frigate" || kind === "Galleon") {
      const frig = kind === "Frigate",
        damage = frig ? 0 : reef;
      if (land || p.fleet[kind] <= damage)
        return no("Need a seaworthy " + kind + " and a sea lane.");
      if (friendly) {
        if (q.fleet[kind]) return no("Berth occupied.");
        q.fleet[kind] = p.fleet[kind] - damage;
        p.fleet[kind] = 0;
        if (frig) q.block = -1;
        return yes("Sail to " + q.name + (damage ? " · reef −1 hull" : ""));
      }
      if (!frig) {
        if (count(q) <= 1 && !has(q, "Fortress"))
          return no("Last defender must face a landing.");
        p.fleet.Galleon -= 1 + damage;
        if (has(q, "Fortress")) {
          q.works = q.works.filter((k) => k !== "Fortress");
          return yes("Breach fortress · garrison sheltered");
        }
        const dead = Math.min(3, count(q) - 1);
        lose(q, dead);
        return yes(`Bombard ${q.name} · −${dead} defenders`);
      }
      if (q.fleet.Frigate) {
        p.fleet.Frigate--;
        q.fleet.Frigate = 0;
        return yes("Sink intercepting frigate · −1 hull");
      }
      if (q.owner === 3 || q.block >= s.round)
        return no("Choose an unblocked rival port.");
      q.block = s.round + 2;
      p.fleet.Frigate--;
      return yes("Blockade " + q.name + " · 3 rounds · −1 hull");
    }
    if (kind === "Trade") {
      if (
        !friendly ||
        land ||
        !p.fleet.Transport ||
        p.fleet.Transport <= reef ||
        s.trades.some((t) => [t.a, t.b].includes(a) && [t.a, t.b].includes(b))
      )
        return no(
          "Need two friendly sea ports, an unused lane and a healthy transport.",
        );
      p.fleet.Transport = 0;
      s.trades.push({ a, b });
      return yes("Assign transport · +2 gold, +2 food, +1 iron each round");
    }
    if (!land && !friendly && q.fleet.Frigate)
      return no("Intercepted • clear their frigate first.");
    if (!land && p.fleet.Transport <= reef)
      return no(reef ? "Reef • need 2 hull." : "Transport required.");
    if (kind !== (land ? "March" : "Transport"))
      return no(land ? "March overland." : "Use a transport.");
    if (
      !Object.hasOwn(units, unit) ||
      !Number.isInteger(n) ||
      n < 1 ||
      p.army[unit] < n ||
      count(p) <= n
    )
      return no("Choose available troops and leave a guard.");
    if (
      !land &&
      (!p.fleet.Transport || (q.fleet.Transport && friendly) || n > 10)
    )
      return no("Need a transport, a free berth and at most 10 troops.");
    const strength = n * (units[unit] + (!land && unit === "Marines" ? 1 : 0)),
      def = power(q);
    if (!friendly && strength <= def)
      return no(`Attack ${strength} vs ${def} • send more troops.`);
    p.army[unit] -= n;
    if (!friendly) {
      lose(q, count(q));
      q.owner = id;
      q.stores = 2;
      q.block = -1;
      for (const k of Object.keys(ships)) q.fleet[k] = 0;
      s.trades = s.trades.filter((t) => t.a !== b && t.b !== b);
    }
    const left = friendly ? n : n - Math.ceil(def / (strength / n));
    q.army[unit] += Math.max(1, left);
    if (!land) {
      q.fleet.Transport = p.fleet.Transport - reef;
      p.fleet.Transport = 0;
      q.stores = 3;
    }
    return yes(
      `${friendly ? "Reinforce" : land ? "Take" : "Land at"} ${q.name} · ${unit} survivors: ${Math.max(1, left)}${friendly ? "" : ` (${strength} vs ${def})`}`,
    );
  }
  function play(s, id, o) {
    const r = resolve(s, id, o);
    if (r.ok) {
      s.orders--;
      victory(s);
    }
    return r;
  }

  function active(s, t) {
    const p = s.ports[t.a],
      q = s.ports[t.b];
    return p.block < s.round && q.block < s.round && !passage(s, p, q);
  }
  function victory(s) {
    if (s.result) return;
    for (const f of s.factions) {
      const path = s.ports.filter((p) => p.crown).every((p) => p.owner === f.id)
        ? "Conquest"
        : f.streak >= 5
          ? "Naval supremacy"
          : f.commerce >= 80 &&
              s.trades.filter(
                (t) => s.ports[t.a].owner === f.id && active(s, t),
              ).length >= 4
            ? "Trade empire"
            : "";
      if (path) {
        s.result = `${f.id ? "Defeat" : "Victory"} · ${f.name} · ${path}`;
        return;
      }
    }
    if (!s.ports.some((p) => !p.owner)) s.result = "Defeat · Last port lost";
  }
  function settle(s) {
    for (const f of s.factions) {
      const own = s.ports.filter((p) => p.owner === f.id),
        supplied = new Set();
      for (const t of s.trades)
        if (s.ports[t.a].owner === f.id && active(s, t)) {
          supplied.add(t.a);
          supplied.add(t.b);
          f.gold += 2;
          f.food += 2;
          f.iron++;
          f.commerce += 2;
        }
      for (const p of own) {
        const open = p.block < s.round;
        if (open) {
          f.gold += 1 + (has(p, "Market") ? 3 : 0);
          f.food++;
          if (p.crown || has(p, "Shipyard")) f.iron++;
          if (has(p, "Repair"))
            for (const k of Object.keys(ships))
              if (p.fleet[k] && p.fleet[k] < ships[k]) p.fleet[k]++;
        }
        if (
          open &&
          (p.crown ||
            supplied.has(p.id) ||
            p.fleet.Transport ||
            near(p.id).some(
              (i) =>
                lane(p.id, i) === "land" &&
                s.ports[i].owner === f.id &&
                s.ports[i].crown &&
                s.ports[i].block < s.round,
            ))
        )
          p.stores = 3;
        else if (p.stores) p.stores--;
        else if (count(p) > 1) lose(p, 1);
      }
      f.streak = gates.every(
        (i) => s.ports[i].owner === f.id && s.ports[i].block < s.round,
      )
        ? f.streak + 1
        : 0;
    }
    victory(s);
  }
  // Captains use the same legal orders as the player, including sight restrictions.
  function captain(s, id) {
    const own = s.ports.filter((p) => p.owner === id),
      choices = [];
    function offer(o, score) {
      choices.push([o, score]);
    }
    for (const p of own) {
      const a = p.id;
      for (const b of near(a)) {
        const q = s.ports[b],
          land = lane(a, b) === "land";
        if (!visible(s, id, b)) continue;
        if (q.owner === id) {
          if (p.fleet.Transport && own.length > 3 && has(p, "Shipyard"))
            offer({ kind: "Trade", a, b }, 62);
          continue;
        }
        const score = q.crown
          ? 110
          : q.owner !== 3
            ? 90
            : gates.includes(b)
              ? 82
              : 75;
        for (const unit of ["Marines", "Heavy", "Infantry", "Archers"]) {
          const n = Math.min(p.army[unit], count(p) - 1, 10);
          if (n && (land || p.fleet.Transport))
            offer({ kind: land ? "March" : "Transport", unit, n, a, b }, score);
        }
        if (!land && q.owner !== 3) {
          if (p.fleet.Frigate)
            offer({ kind: "Frigate", a, b }, q.fleet.Frigate ? 80 : 55);
          if (p.fleet.Galleon) offer({ kind: "Galleon", a, b }, 69);
        }
      }
      const frontier = near(a).some(
        (i) => s.ports[i].owner !== id && lane(a, i) !== "land",
      );
      if (!frontier) continue;
      if (!has(p, "Dock")) offer({ kind: "Build", a, item: "Dock" }, 48);
      if (!has(p, "Shipyard"))
        offer({ kind: "Build", a, item: "Shipyard" }, 40);
      for (const item of ["Transport", "Frigate", "Galleon"])
        if (!p.fleet[item] && has(p, "Shipyard"))
          offer(
            { kind: "Launch", a, item },
            item === "Transport" ? 54 : item === "Frigate" ? 51 : 43,
          );
      if (p.army.Marines < 6)
        offer(
          { kind: "Hire", a, item: "Marines" },
          p.fleet.Transport ? 60 : 45,
        );
      if (p.crown && !has(p, "Fortress"))
        offer({ kind: "Build", a, item: "Fortress" }, 42);
    }
    for (const [o] of choices.sort((a, b) => b[1] - a[1])) {
      const seen = o.b === undefined ? visible(s, 0, o.a) : visible(s, 0, o.b);
      const r = play(s, id, o);
      if (r.ok) {
        if (seen)
          s.log.push(
            realms[id] +
              " · " +
              (o.b === undefined
                ? s.ports[o.a].name + " develops"
                : r.msg.split(" ·")[0]),
          );
        return true;
      }
    }
    return false;
  }
  function end(s) {
    if (s.result) return;
    s.log = [];
    for (const f of s.factions.slice(1)) {
      s.orders = 2;
      while (s.orders && !s.result && captain(s, f.id)) {}
      if (s.result) return;
    }
    settle(s);
    if (!s.result) {
      s.round++;
      s.orders = 4;
    }
  }
  function restore(raw) {
    const d = JSON.parse(raw),
      check = (x) => {
        if (!x) throw Error("Invalid chart");
      },
      num = (x, max = 1e7, min = 0) => {
        check(Number.isInteger(x) && x >= min && x <= max);
        return x;
      };
    check(d.version === 1 && !d.result);
    const s = start(num(d.seed));
    s.round = num(d.round, 1e6, 1);
    s.orders = num(d.orders, 4);
    check(d.ports.length === 30 && d.factions.length === 3);
    for (const f of s.factions)
      for (const k of ["gold", "iron", "food", "commerce", "streak"])
        f[k] = num(d.factions[f.id][k]);
    for (const p of s.ports) {
      const v = d.ports[p.id];
      check(v.id === p.id);
      p.owner = num(v.owner, 3);
      p.block = num(v.block, s.round + 2, -1);
      p.stores = num(v.stores, 3);
      for (const k of Object.keys(units)) p.army[k] = num(v.army[k]);
      check(count(p) > 0);
      for (const k of Object.keys(ships))
        p.fleet[k] = num(v.fleet[k], ships[k]);
      check(
        Array.isArray(v.works) &&
          v.works.every(
            (k) => typeof k === "string" && Object.hasOwn(buildings, k),
          ) &&
          new Set(v.works).size === v.works.length,
      );
      p.works = v.works;
    }
    check(
      Array.isArray(d.log) &&
        d.log.length <= 4 &&
        d.log.every((x) => typeof x === "string" && x.length < 150),
    );
    s.log = d.log;
    for (const { a, b } of d.trades) {
      check(
        lane(num(a, 29), num(b, 29)) &&
          lane(a, b) !== "land" &&
          s.ports[a].owner === s.ports[b].owner &&
          s.ports[a].owner !== 3 &&
          !s.trades.some(
            (t) => [t.a, t.b].includes(a) && [t.a, t.b].includes(b),
          ),
      );
      s.trades.push({ a, b });
    }
    return s;
  }
  return {
    start,
    count,
    near,
    lane,
    lanes,
    realms,
    units,
    ships,
    buildings,
    gates,
    play,
    has,
    power,
    weather,
    visible,
    passage,
    preview,
    active,
    settle,
    end,
    restore,
    victory,
  };
})();
if (typeof module !== "undefined") module.exports = Sea;
