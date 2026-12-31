const $ = (id) => document.getElementById(id),
  colors = ["#61c6ff", "#ff8164", "#cca4ff", "#e5d79a"];
let s = Sea.start(),
  a = 2,
  b = 7,
  busy = false,
  zoom = 1;
function island(p) {
  const shown = Sea.visible(s, 0, p.id),
    men = shown ? Sea.count(p) : "?",
    c = colors[p.owner],
    points =
      "-100,0 -77,-30 -32,-37 -10,-46 43,-33 71,-35 99,-9 92,14 60,27 21,31 -12,42 -77,25";
  return `<g role="button" tabindex="0" data-id="${p.id}" data-owner="${p.owner}" aria-label="${p.name}, ${men} troops" transform="translate(${p.x} ${p.y})" color="${c}" style="cursor:pointer">
 <ellipse rx="117" ry="63" cy="9" fill="#55c7bf" opacity=".25"/><ellipse rx="107" ry="53" cy="10" fill="#76daca" opacity=".4"/>
 <polygon points="${points}" transform="translate(0 15)" fill="#6c5640" stroke="#d3f3df" stroke-width="4"/><polygon points="${points}" transform="translate(0 7)" fill="#b99764"/><polygon points="${points}" fill="#8ca759" stroke="#ebd698" stroke-width="6"/>
 <path d="M-84 1l38-26 29 4-45 34Z" fill="#bec268"/><path d="M-12 -25L27 -66 64 -11 34 -4Z" fill="#645e50"/><path d="M-12 -25L27 -66 19 -25 34 -4Z" fill="#aa936b"/><path fill="#efebd2" d="M3-40L27-66 46-38 29-46 25-39 19-48Z"/>
 ${[-68, -51, -36, 42, 61, 75].map((x, i) => `<use href="#pine" x="${x}" y="${(i % 3) * 8 - 7}"/>`).join("")}
 <ellipse rx="44" ry="9" cy="6" fill="#344131" opacity=".5"/><use href="#keep" transform="translate(-9 0) scale(${p.crown ? 1.25 : 0.8})"/><use href="#keep" transform="translate(13 8) scale(.7)"/>
 <path d="M-9 -48V-97" stroke="#33281a" stroke-width="3"/><path d="M-9 -97l38 5-12 7 8 6-34-3Z" fill="${c}" stroke="#222"/>
 ${shown && Sea.has(p, "Dock") ? '<path d="M60 13l44 23M74 6l44 23" stroke="#573c24" stroke-width="12"/><path d="M60 13l44 23M74 6l44 23" stroke="#e2ac69" stroke-dasharray="5 2" stroke-width="9"/>' : ""}
 <rect x="-90" y="21" width="180" height="54" rx="9" fill="#102331" stroke="${p.id === a ? "#ffdd76" : p.id === b ? "white" : c}" stroke-width="${[a, b].includes(p.id) ? 5 : 2}"/>
 <text y="44" font-size="20" fill="white" text-anchor="middle">${p.crown ? "♛ " : Sea.gates.includes(p.id) ? "◆ " : ""}${p.name}</text><text y="65" font-size="16" fill="${c}" text-anchor="middle">⚔ ${men} ${shown ? fleet(p) : "Fog"} ${shown && Sea.has(p, "Dock") ? "⚓" : ""}</text>${shown && p.block >= s.round ? '<text y="-70" fill="#ffac92" font-size="18">BLOCKED</text>' : ""}</g>`;
}
const fleet = (p) =>
    Object.entries(p.fleet)
      .filter(([, v]) => v)
      .map(([k, v]) => k[0] + v)
      .join(" "),
  pan = $("pan"),
  slot = "vv.sea.v1";
let audio,
  muted = true;
function chime() {
  if (muted || !audio) return;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.connect(g);
  g.connect(audio.destination);
  o.frequency.value = 392;
  g.gain.value = 0.1;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.4);
  o.start();
  o.stop(audio.currentTime + 0.41);
}
$("sound").onclick = () => {
  if (window.AudioContext) audio ??= new AudioContext();
  muted = !muted;
  $("sound").textContent = muted ? "Sound off" : "Sound on";
  chime();
};
function routes() {
  const w = Sea.weather(s);
  return Sea.lanes
    .map(([i, j, k]) => {
      const p = s.ports[i],
        q = s.ports[j],
        x = (p.x + q.x) / 2,
        y = (p.y + q.y) / 2,
        focus = [i, j].includes(a) && [i, j].includes(b),
        t = s.trades.find(
          (t) =>
            [i, j].includes(t.a) && [i, j].includes(t.b) && !s.ports[t.a].owner,
        ),
        storm = s.round > 1 && w.storm[0] === i && w.storm[1] === j,
        land = k === "land",
        color = storm
          ? "#ff806b"
          : t
            ? Sea.active(s, t)
              ? "#6bffc6"
              : "#ef9771"
            : focus
              ? "#ffe293"
              : k === "reef"
                ? "#ecb477"
                : "#99ccdb";
      return `<path d="M${p.x} ${p.y}L${q.x} ${q.y}" stroke="${land ? "#c8b070" : color}" stroke-width="${land ? 49 : focus || t ? 5 : 2}" stroke-dasharray="${land || t ? "none" : "8 6"}"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="16" fill="${color}" stroke="#0c3043" stroke-width="6" paint-order="stroke">${storm ? "STORM" : t ? (Sea.active(s, t) ? "TRADE" : "PAUSED") : k === "strait" && !w.high ? "LOW" : k}</text>`;
    })
    .join("");
}
function map() {
  $("routes").innerHTML = routes();
  $("ports").innerHTML = s.ports.map(island).join("");
  $("mini").innerHTML =
    s.ports
      .map(
        (p) =>
          `<circle cx="${p.x}" cy="${p.y}" r="${p.crown ? 64 : 43}" fill="${colors[p.owner]}"/>`,
      )
      .join("") +
    '<rect id="frame" stroke="#fff" stroke-width="18" fill="none"/>';
  frame();
}
function frame() {
  for (const label of $("routes").querySelectorAll("text")) {
    const x = label.x.baseVal[0].value * zoom - pan.scrollLeft;
    label.style.visibility =
      x < 38 || x > pan.clientWidth - 38 ? "hidden" : "visible";
  }
  const r = $("frame");
  if (!r) return;
  for (const [k, v] of Object.entries({
    x: pan.scrollLeft,
    y: pan.scrollTop,
    width: pan.clientWidth,
    height: pan.clientHeight,
  }))
    r.setAttribute(k, v / zoom);
}
function center(p) {
  pan.scrollTo(
    p.x * zoom - pan.clientWidth / 2,
    p.y * zoom - pan.clientHeight / 2,
  );
  frame();
}
function scale(delta, x = pan.clientWidth / 2, y = pan.clientHeight / 2) {
  const old = zoom;
  zoom = Math.min(1.65, Math.max(0.6, zoom + delta));
  $("map").style.width = 1590 * zoom + "px";
  pan.scrollTo(
    ((pan.scrollLeft + x) * zoom) / old - x,
    ((pan.scrollTop + y) * zoom) / old - y,
  );
  frame();
}
pan.onscroll = window.onresize = frame;
$("mini").onclick = (e) => {
  const r = $("mini").getBoundingClientRect();
  center({
    x: ((e.clientX - r.left) * 1590) / r.width,
    y: ((e.clientY - r.top) * 1590) / r.height,
  });
};
$("plus").onclick = () => scale(0.15);
$("minus").onclick = () => scale(-0.15);
$("home").onclick = () => {
  scale(1 - zoom);
  center({ ...s.ports[a], y: s.ports[a].y + 115 });
};
pan.onwheel = (e) => {
  if (e.ctrlKey) return;
  e.preventDefault();
  const r = pan.getBoundingClientRect();
  scale(-0.1 * Math.sign(e.deltaY), e.clientX - r.left, e.clientY - r.top);
};
window.onkeydown = (e) => {
  if (e.target.closest("input,select,dialog")) return;
  const d = {
    ArrowUp: [0, -100],
    ArrowDown: [0, 100],
    ArrowLeft: [-100, 0],
    ArrowRight: [100, 0],
  }[e.key];
  if (d) {
    e.preventDefault();
    pan.scrollBy(...d);
  }
  if (e.key === "Home") $("home").click();
};
function describe(p) {
  if (!Sea.visible(s, 0, p.id))
    return (
      Sea.realms[p.owner] + " · " + (p.cove ? "Hidden cove" : "Out of sight")
    );
  return `${Sea.realms[p.owner]} · Defense ${Sea.power(p)} · ${Object.entries(
    p.army,
  )
    .filter(([, v]) => v)
    .map(([k, v]) => v + " " + k)
    .join(
      ", ",
    )} · ${fleet(p) || "No ships"} · ${p.works.join(", ") || "Undeveloped"}${!p.owner ? " · Stores " + p.stores : ""}${p.block >= s.round ? " · Blockaded" : ""}`;
}
function order() {
  return {
    a,
    b,
    kind: $("kind").value,
    item: $("item").value,
    unit: $("item").value,
    n: +$("num").value,
  };
}
function forecast() {
  const r = Sea.preview(s, 0, order());
  $("forecast").textContent =
    s.result || (!s.orders ? "Orders spent · end round" : r.msg);
  $("issue").disabled = busy || !r.ok;
}
function fields() {
  const k = $("kind").value,
    troops = ["Transport", "March"].includes(k),
    old = $("item").value,
    items =
      { Build: Sea.buildings, Hire: Sea.units, Launch: Sea.ships }[k] ||
      (troops ? Sea.units : {});
  $("item").replaceChildren(
    ...Object.keys(items).map(
      (i) => new Option(i + (troops ? " · " + s.ports[a].army[i] : ""), i),
    ),
  );
  if (Object.hasOwn(items, old)) $("item").value = old;
  else if (troops)
    $("item").value = s.ports[a].army.Marines ? "Marines" : "Infantry";
  $("num").hidden = !troops;
  $("cargo").hidden = !Object.keys(items).length;
  forecast();
}
function draw() {
  const f = s.factions[0],
    w = Sea.weather(s),
    p = s.ports[a],
    q = s.ports[b];
  $("bar").textContent =
    s.result ||
    `Round ${s.round}　 •　 ${s.orders} orders　 /　 ${f.gold} gold　 ${f.food} food　 ${f.iron} iron`;
  $("sky").textContent =
    `${w.high ? "High" : "Low"} tide · Wind ${w.wind > 0 ? "↘" : "↖"} · ${w.fog ? "Fog" : "Clear"}${
      s.round > 1
        ? " · Storm: " +
          w.storm
            .slice(0, 2)
            .map((i) => s.ports[i].name)
            .join("–")
        : ""
    }`;
  $("score").textContent =
    `♛ ${s.ports.filter((p) => p.crown && !p.owner).length}/3 capitals　 ◆ ${f.streak}/5 rounds　 •　 ${f.commerce}/80 trade gold · ${s.trades.filter((t) => !s.ports[t.a].owner && Sea.active(s, t)).length}/4 active`;
  $("log").textContent =
    s.log.join(" • ") || "Azure League · Ember Crown · Violet Fleet";
  $("origin").replaceChildren(
    ...s.ports.filter((p) => !p.owner).map((p) => new Option(p.name, p.id)),
  );
  $("origin").value = a;
  $("target").replaceChildren(
    ...s.ports
      .filter((p) => p.id !== a)
      .sort((x, y) => Number(!Sea.lane(a, x.id)) - Number(!Sea.lane(a, y.id)))
      .map(
        (p) =>
          new Option(p.name + " · " + (Sea.lane(a, p.id) || "distant"), p.id),
      ),
  );
  $("target").value = b;
  $("base").textContent = describe(p);
  $("info").textContent = describe(q);
  $("take").hidden = !!q.owner;
  for (const el of document.querySelectorAll(
    "aside button,aside input,aside select,#save,#restart,#resume",
  ))
    el.disabled =
      busy || (!!s.result && !["restart", "resume"].includes(el.id));
  map();
  fields();
}
function origin(i) {
  if (busy || s.ports[i].owner) return;
  const prev = a;
  a = i;
  b = Sea.near(a).includes(prev) ? prev : Sea.near(a)[0];
  draw();
  center(s.ports[a]);
}
function target(i) {
  if (busy || i === a) return;
  b = i;
  draw();
}
$("origin").onchange = (e) => origin(+e.target.value);
$("take").onclick = () => origin(b);
$("target").onchange = (e) => {
  target(+e.target.value);
  center(s.ports[b]);
};
$("ports").onclick = (e) => {
  const el = e.target.closest("[data-id]");
  if (el) target(+el.dataset.id);
};
$("ports").onkeydown = (e) => {
  if (["Enter", " "].includes(e.key)) {
    e.preventDefault();
    target(+e.target.dataset.id);
  }
};
$("kind").onchange = fields;
$("item").onchange = $("num").oninput = forecast;
$("issue").onclick = async () => {
  if (busy) return;
  const o = order(),
    r = Sea.play(s, 0, o);
  if (!r.ok) return;
  busy = true;
  document
    .querySelectorAll(
      "aside button,aside select,aside input,#save,#resume,#restart",
    )
    .forEach((e) => (e.disabled = true));
  try {
    chime();
    if (
      ["Frigate", "Transport", "Galleon", "Trade"].includes(o.kind) &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      $("fleet").innerHTML = '<use href="#ship"/>';
      const anim = $("fleet").firstElementChild.animate(
        [s.ports[a], s.ports[b]].map((p) => ({
          transform: `translate(${p.x}px,${p.y}px)`,
        })),
        { duration: 650, easing: "ease-in-out" },
      );
      await Promise.race([
        anim.finished,
        new Promise((done) => setTimeout(done, 810)),
      ]);
    }
  } finally {
    $("fleet").replaceChildren();
    busy = false;
    $("notice").textContent = r.msg;
    draw();
  }
};
function reset(next, msg) {
  s = next;
  a =
    s.ports.find((p) => !p.owner && p.crown)?.id ??
    s.ports.find((p) => !p.owner)?.id ??
    2;
  b = a === 2 ? 7 : Sea.near(a)[0];
  $("kind").value = "Transport";
  $("num").value = 2;
  $("item").replaceChildren();
  $("notice").textContent = msg;
  draw();
  $("home").click();
}
$("end").onclick = () => {
  if (busy) return;
  Sea.end(s);
  if (s.ports[a].owner) reset(s, "Command port lost.");
  else {
    $("notice").textContent = "New orders ready.";
    draw();
  }
};
$("help").onclick = () => $("helpBox").showModal();
$("restart").onclick = () => {
  if (!busy && confirm("Start a fresh campaign? Your manual save will remain."))
    reset(Sea.start(), "New chart.");
};
$("save").onclick = () => {
  if (busy) return;
  try {
    localStorage.setItem(slot, JSON.stringify(s));
    $("notice").textContent = "Saved in this browser.";
  } catch {
    $("notice").textContent = "Storage unavailable.";
  }
};
$("resume").onclick = () => {
  if (busy) return;
  try {
    reset(Sea.restore(localStorage.getItem(slot)), "Campaign restored.");
  } catch {
    $("notice").textContent = "No valid Level 3 save in this browser.";
  }
};
reset(s, "Tip: hire twice and send six Marines to hold The Narrows.");
