"use strict";
/* Edző – saját edzés- és étkezésnapló. Minden adat a telefonon, localStorage-ban. */

const EX = {};
EXERCISES_RAW.forEach(([id, name, muscle, equip, type, tip]) => (EX[id] = { id, name, muscle, equip, type, tip }));

// ---- Program (edzesprogram-v1) ----
const PROGRAM = [
  { key: "UA", name: "Felsőtest A", items: [
    ["bench", 3, 6, 8], ["cs_row", 3, 8, 10], ["incl_db", 3, 8, 12], ["lat_pd", 3, 8, 12],
    ["lat_raise", 3, 12, 15], ["ez_curl", 2, 10, 12, "A"], ["tri_pd", 2, 10, 12, "A"]] },
  { key: "LA", name: "Alsótest A", items: [
    ["squat", 3, 6, 8], ["rdl", 3, 8, 10], ["leg_press", 2, 10, 12], ["lying_curl", 3, 10, 12],
    ["stand_calf", 3, 10, 15, "A"], ["cable_crunch", 3, 10, 15, "A"], ["plank", 2, 30, 60]] },
  { key: "UB", name: "Felsőtest B", items: [
    ["db_ohp", 3, 8, 10], ["pullup", 3, 6, 10], ["machine_press", 3, 8, 12], ["seated_row", 3, 10, 12],
    ["cable_lat", 2, 12, 15, "A"], ["rear_delt", 2, 12, 15, "A"], ["incl_curl", 2, 10, 12, "B"], ["oh_tri", 2, 10, 12, "B"]] },
  { key: "LB", name: "Alsótest B", items: [
    ["hip_thrust", 3, 8, 10], ["bulgarian", 3, 8, 10], ["leg_ext", 3, 12, 15], ["seated_curl", 3, 10, 12],
    ["seated_calf", 3, 12, 15, "A"], ["hanging_lr", 3, 8, 12, "A"], ["pallof", 2, 10, 12]] },
];
const LOWER = ["négyfejű", "combhajlító", "farizom"];

// ---- Állapot ----
const KEY = "edzo-v1";
const today = () => dkey(new Date());
function dkey(d) { const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); }
function addDays(k, n) { const d = new Date(k + "T12:00:00"); d.setDate(d.getDate() + n); return dkey(d); }
function defaults() {
  return {
    profile: null, targets: { kcal: 2200, p: 160, c: 220, f: 70, steps: 10000, water: 3000, gym: 4 },
    days: {}, sessions: [], active: null, swaps: {}, customEx: [], foods: [], nextIdx: 0,
    programStart: today(), tab: "ma",
  };
}
let S;
try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { S = defaults(); }
(S.customEx || []).forEach(e => (EX[e.id] = e));
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
function day(k = today()) { return (S.days[k] ||= { foods: [] }); }

// ---- Segédek ----
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r1 = n => Math.round(n * 10) / 10;
const fmt = n => Math.round(n).toLocaleString("hu-HU");
function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); }
function bar(v, max) { const p = Math.min(100, (v / max) * 100 || 0); return `<div class="bar ${v > max * 1.05 ? "over" : ""}"><i style="width:${p}%"></i></div>`; }
function e1rm(kg, reps) { return kg * (1 + reps / 30); }
function weekStart(k) { const d = new Date(k + "T12:00:00"); const wd = (d.getDay() + 6) % 7; return addDays(k, -wd); }
function sumFoods(k) { const t = { kcal: 0, p: 0, c: 0, f: 0 }; (S.days[k]?.foods || []).forEach(x => { t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.f += x.f; }); return t; }
function cycleWeek() { const days = Math.floor((new Date(today()) - new Date(S.programStart)) / 864e5); return (Math.floor(Math.max(0, days) / 7) % 6) + 1; }
function exOf(dayKey, i) { return EX[S.swaps[dayKey + ":" + i]] || EX[PROGRAM.find(p => p.key === dayKey).items[i][0]]; }
function lastPerf(exId) { for (let i = S.sessions.length - 1; i >= 0; i--) { const e = S.sessions[i].ex.find(x => x.id === exId); if (e && e.sets.some(s => s.done)) return e; } return null; }
function bestE1(exId, beforeIdx = S.sessions.length) { let b = 0; S.sessions.slice(0, beforeIdx).forEach(s => s.ex.filter(x => x.id === exId).forEach(x => x.sets.filter(z => z.done && z.kg > 0).forEach(z => (b = Math.max(b, e1rm(z.kg, z.reps)))))); return b; }

// ---- Célok számítása ----
function calcTargets(p) {
  const bmr = p.bf ? 370 + 21.6 * p.weight * (1 - p.bf / 100) : 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "f" ? -161 : 5);
  const tdee = (p.tdeeOverride || bmr * p.act);
  const kcal = Math.round(tdee * (1 - p.deficit / 100) / 10) * 10;
  // Fehérje: testzsír ismeretében a zsírmentes tömegből (2,4 g/kg), különben 2 g/testsúlykg
  const prot = Math.round(p.bf ? 2.4 * p.weight * (1 - p.bf / 100) : p.weight * 2), fat = Math.round(p.weight * 0.8);
  const carb = Math.max(50, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return { kcal, p: prot, c: carb, f: fat, tdee: Math.round(tdee), bmr: Math.round(bmr) };
}
// Adaptív energiaigény: testsúlytrend + bevitt kalória az utolsó 21 napból
function adaptiveTdee() {
  const ks = []; for (let i = 21; i >= 1; i--) ks.push(addDays(today(), -i));
  const w = ks.map((k, i) => [i, S.days[k]?.weight]).filter(x => x[1]);
  const kc = ks.map(k => sumFoods(k).kcal).filter(x => x > 800);
  if (w.length < 8 || kc.length < 14) return { ok: false, w: w.length, kc: kc.length };
  const n = w.length, mx = w.reduce((a, b) => a + b[0], 0) / n, my = w.reduce((a, b) => a + b[1], 0) / n;
  const slope = w.reduce((a, b) => a + (b[0] - mx) * (b[1] - my), 0) / w.reduce((a, b) => a + (b[0] - mx) ** 2, 0);
  const avg = kc.reduce((a, b) => a + b, 0) / kc.length;
  return { ok: true, tdee: Math.round(avg - slope * 7700), weekly: r1(slope * 7), avg: Math.round(avg) };
}

// ---- Navigáció ----
const TABS = [["ma", "🏠", "Ma"], ["edzes", "🏋️", "Edzés"], ["kaja", "🍽️", "Kaja"], ["halad", "📈", "Haladás"]];
function go(t) { S.tab = t; save(); render(); scrollTo(0, 0); }
function render() {
  if (!S.profile && S.tab !== "beall") S.tab = "beall";
  const focus = S.tab === "edzes" && S.active && wView === "today";
  $("#nav").style.display = focus ? "none" : "";
  $("#nav").innerHTML = TABS.map(([k, i, l]) => `<button class="${S.tab === k ? "on" : ""}" onclick="go('${k}')"><span>${i}</span>${l}</button>`).join("");
  $("#app").innerHTML = { ma: vToday, edzes: vWorkout, kaja: vFood, halad: vProgress, beall: vSettings }[S.tab]();
  renderTimer();
}

// Figura: állókép; nagy nézetben elhúzható a kiinduló és a végpozíció között (lapozás)
function fig(id, cls = "") {
  const f = FIG[id];
  if (!f) return `<div class="fig ${cls} nofig"><span>🏋️</span></div>`;
  if (!/bigfig|herofig/.test(cls) || /herofig/.test(cls)) return `<div class="fig ${cls}"><img class="f1" src="fig/${f.s}-1.svg" alt=""></div>`;
  return `<div class="fig ${cls} swipe"><div class="track" onscroll="figDots(this)">${[1, 3].map(i => `<img src="fig/${f.s}-${i}.svg" alt="">`).join("")}</div><div class="fdots"><i class="on"></i><i></i></div><div class="fhint">‹ húzd ›</div></div>`;
}
function figDots(t) { const n = Math.round(t.scrollLeft / t.clientWidth); t.parentNode.querySelectorAll(".fdots i").forEach((d, i) => d.classList.toggle("on", i === n)); const h = t.parentNode.querySelector(".fhint"); if (h) h.remove(); }
// ---- Izomtérkép (saját rajz): elöl és hátul, fő izom piros, segítő narancs ----
const MUSC_FROM_WG = { Core: ["abs", "obliques"], Glutes: ["glutes"], Quads: ["quads"], Chest: ["chest"], Shoulders: ["shoulders"], Back: ["lats", "traps"], Lats: ["lats"], "Upper Back": ["traps", "reardelts"], Triceps: ["triceps"], Hamstrings: ["hamstrings"], Biceps: ["biceps"], Calves: ["calves"], Forearms: ["forearms"], "Rear Delts": ["reardelts"], "Lower Back": ["lowerback"], Legs: ["quads"], "Posterior Chain": ["hamstrings", "glutes", "lowerback"], Adductors: ["adductors"], Hips: ["glutes"], Grip: ["forearms"] };
const MUSC_FROM_HU = { mell: ["chest"], hát: ["lats", "traps"], váll: ["shoulders"], bicepsz: ["biceps"], tricepsz: ["triceps"], négyfejű: ["quads"], combhajlító: ["hamstrings"], farizom: ["glutes"], vádli: ["calves"], has: ["abs", "obliques"] };
const MUSC_HU = { abs: "has", obliques: "ferde has", glutes: "farizom", quads: "combfeszítő", chest: "mell", shoulders: "váll", lats: "széles hát", traps: "csuklyás", triceps: "tricepsz", hamstrings: "combhajlító", biceps: "bicepsz", calves: "vádli", forearms: "alkar", reardelts: "hátsó váll", lowerback: "alsó hát", adductors: "combközelítő" };
function musclesOf(id) {
  const ex = EX[id], w = typeof FIG !== "undefined" && FIG[id];
  const prim = new Set(w && w.p !== "Mobility" ? (MUSC_FROM_WG[w.p] || MUSC_FROM_HU[ex.muscle] || []) : (MUSC_FROM_HU[ex.muscle] || []));
  const sec = new Set(); (w?.sec || []).forEach(s => (MUSC_FROM_WG[s] || []).forEach(k => !prim.has(k) && sec.add(k)));
  return { prim: [...prim], sec: [...sec] };
}
function bodyMap(id, cls = "") {
  const { prim, sec } = musclesOf(id);
  const c = k => prim.includes(k) ? "#ef4444" : sec.includes(k) ? "#f59e0b" : "#3b4552";
  const m = (dx, k, shapes) => shapes.map(s => s.replace("<", `<g transform="translate(${dx})"><`).replace(/\/>$/, ` fill="${c(k)}"/></g>`)).join("");
  const sym = (k, l, r) => m(0, k, [l, r]);
  const base = dx => `<g transform="translate(${dx})" fill="#262d36"><circle cx="50" cy="13" r="9"/><rect x="45" y="20" width="10" height="9" rx="3"/>
    <path d="M33 31 Q50 26 67 31 L71 46 L64 58 L63 84 L66 99 L34 99 L37 84 L36 58 L29 46 Z"/><ellipse cx="42" cy="142" rx="6" ry="6"/><ellipse cx="58" cy="142" rx="6" ry="6"/>
    <circle cx="20" cy="91" r="4"/><circle cx="80" cy="91" r="4"/><ellipse cx="41" cy="185" rx="6" ry="3"/><ellipse cx="59" cy="185" rx="6" ry="3"/></g>`;
  const front = base(0) +
    m(0, "traps", ['<path d="M40 28 L60 28 L66 33 L34 33 Z"/>']) +
    sym("shoulders", '<ellipse cx="30" cy="38" rx="7" ry="7.5"/>', '<ellipse cx="70" cy="38" rx="7" ry="7.5"/>') +
    sym("chest", '<path d="M49.5 34 L37 36 Q33 46 38 52 L49.5 52 Z"/>', '<path d="M50.5 34 L63 36 Q67 46 62 52 L50.5 52 Z"/>') +
    sym("biceps", '<ellipse cx="26.5" cy="53" rx="5" ry="10"/>', '<ellipse cx="73.5" cy="53" rx="5" ry="10"/>') +
    sym("forearms", '<ellipse cx="22.5" cy="75" rx="4.5" ry="11"/>', '<ellipse cx="77.5" cy="75" rx="4.5" ry="11"/>') +
    m(0, "abs", ['<rect x="43" y="54" width="6.5" height="8" rx="2"/>', '<rect x="50.5" y="54" width="6.5" height="8" rx="2"/>', '<rect x="43" y="63.5" width="6.5" height="8" rx="2"/>', '<rect x="50.5" y="63.5" width="6.5" height="8" rx="2"/>', '<rect x="43" y="73" width="6.5" height="10" rx="2"/>', '<rect x="50.5" y="73" width="6.5" height="10" rx="2"/>']) +
    sym("obliques", '<path d="M37 55 L42 55 L42 84 L38.5 83 Q36 70 37 55 Z"/>', '<path d="M63 55 L58 55 L58 84 L61.5 83 Q64 70 63 55 Z"/>') +
    sym("quads", '<ellipse cx="41.5" cy="118" rx="7.5" ry="19"/>', '<ellipse cx="58.5" cy="118" rx="7.5" ry="19"/>') +
    sym("adductors", '<ellipse cx="47.5" cy="106" rx="2.6" ry="9"/>', '<ellipse cx="52.5" cy="106" rx="2.6" ry="9"/>') +
    sym("calves", '<ellipse cx="40.5" cy="162" rx="4.5" ry="15"/>', '<ellipse cx="59.5" cy="162" rx="4.5" ry="15"/>');
  const B = 100;
  const back = base(B) +
    m(B, "traps", ['<path d="M50 23 L63 31 L50 50 L37 31 Z"/>']) +
    sym2(B, "reardelts", '<ellipse cx="30" cy="38" rx="7" ry="7.5"/>', '<ellipse cx="70" cy="38" rx="7" ry="7.5"/>') +
    sym2(B, "triceps", '<ellipse cx="26.5" cy="53" rx="5" ry="10"/>', '<ellipse cx="73.5" cy="53" rx="5" ry="10"/>') +
    sym2(B, "forearms", '<ellipse cx="22.5" cy="75" rx="4.5" ry="11"/>', '<ellipse cx="77.5" cy="75" rx="4.5" ry="11"/>') +
    sym2(B, "lats", '<path d="M37 40 L48 51 L46.5 70 Q38 64 35 50 Z"/>', '<path d="M63 40 L52 51 L53.5 70 Q62 64 65 50 Z"/>') +
    m(B, "lowerback", ['<rect x="44" y="64" width="12" height="18" rx="4"/>']) +
    sym2(B, "glutes", '<ellipse cx="43" cy="92" rx="7.5" ry="8"/>', '<ellipse cx="57" cy="92" rx="7.5" ry="8"/>') +
    sym2(B, "hamstrings", '<ellipse cx="42" cy="120" rx="7" ry="17"/>', '<ellipse cx="58" cy="120" rx="7" ry="17"/>') +
    sym2(B, "calves", '<ellipse cx="41" cy="158" rx="6" ry="13"/>', '<ellipse cx="59" cy="158" rx="6" ry="13"/>');
  function sym2(dx, k, l, r) { return m(dx, k, [l, r]); }
  return `<svg class="bodymap ${cls}" viewBox="0 0 200 202" aria-label="Izomtérkép"><text x="50" y="199" text-anchor="middle">elöl</text><text x="150" y="199" text-anchor="middle">hátul</text>${front}${back}</svg>`;
}
function muscleLegend(id) {
  const { prim, sec } = musclesOf(id);
  return `<div class="legend"><span><i style="background:#ef4444"></i>${prim.map(k => MUSC_HU[k]).join(", ") || "–"}</span>${sec.length ? `<span><i style="background:#f59e0b"></i>${sec.map(k => MUSC_HU[k]).join(", ")}</span>` : ""}</div>`;
}

function ring(v, max, color, label, val, sub, onclick) {
  const p = Math.min(1, v / max || 0), R = 34, C = 2 * Math.PI * R;
  return `<div class="ring" onclick="${onclick}"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="${R}" stroke="#252c35" stroke-width="8" fill="none"/>
    <circle cx="40" cy="40" r="${R}" stroke="${color}" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" transform="rotate(-90 40 40)"/></svg>
    <div class="rv"><b>${val}</b><small>${sub}</small></div><div class="rl">${label}</div></div>`;
}

// ---- MA ----
function vToday() {
  const d = day(), t = S.targets, f = sumFoods(today());
  const ws = weekStart(today()), gymWeek = S.sessions.filter(s => s.date >= ws).length;
  const p = S.active ? PROGRAM[S.active.idx] : PROGRAM[S.nextIdx % 4];
  const first = exOf(p.key, 0).id, cw = cycleWeek();
  const dn = new Date().toLocaleDateString("hu-HU", { weekday: "long", month: "long", day: "numeric" });
  return `<div class="row between"><div><div class="mute cap">${dn}</div><h1>Szia! 👋</h1></div><button class="icon" onclick="go('beall')">⚙️</button></div>
  <div class="hero" onclick="go('edzes')">${fig(first, "herofig")}<div class="heroin">
    <div class="pill">${S.active ? "Folyamatban" : "Mai edzés"}${cw === 6 ? " · deload hét" : ""}</div>
    <h2>${p.name}</h2><div class="mute2">${p.items.length} gyakorlat · ~50 perc</div>
    <button class="pri big">${S.active ? "Folytatás ▶" : "Kezdés ▶"}</button></div></div>
  <div class="card"><div class="row between"><h3>Heti edzések</h3><span class="mute">${gymWeek} / ${t.gym}</span></div>
    <div class="dots">${Array.from({ length: t.gym }, (_, i) => `<i class="${i < gymWeek ? "on" : ""}">${i < gymWeek ? "✓" : i + 1}</i>`).join("")}</div></div>
  <div class="rings">
    ${ring(f.kcal, t.kcal, "#4ade80", "Kalória", fmt(f.kcal), "/ " + fmt(t.kcal), "go('kaja')")}
    ${ring(d.water || 0, t.water, "#38bdf8", "Víz", r1((d.water || 0) / 1000) + " L", "/ " + t.water / 1000 + " L", "water(250)")}
    ${ring(d.steps || 0, t.steps, "#fbbf24", "Lépés", d.steps ? r1(d.steps / 1000) + "k" : "0", "/ " + t.steps / 1000 + "k", "askSteps()")}
  </div>
  <div class="quick"><button onclick="water(250)">💧<span>+ pohár víz</span></button><button onclick="askSteps()">👟<span>Lépések</span></button><button onclick="askWeight()">⚖️<span>${d.weight ? d.weight + " kg" : "Súly"}</span></button><button onclick="go('kaja')">🍽️<span>Étel</span></button></div>
  <div class="card"><div class="row between"><h3>Fehérje</h3><span class="mute">${Math.round(f.p)} / ${t.p} g</span></div>${bar(f.p, t.p)}
    <div class="mute" style="margin-top:8px">${trendText() || "Mérd magad reggel, ébredés után, a súly gombbal."}</div></div>
  ${weekScore()}`;
}
function water(n) { const d = day(); d.water = Math.max(0, (d.water || 0) + n); save(); render(); if (n > 0) toast(`+${n} ml víz 💧`); }
function setDay(f, v) { const d = day(); d[f] = v === "" ? undefined : parseFloat(String(v).replace(",", ".")); save(); render(); }
function askSteps() { const d = day(); modal(`<h3>👟 Mai lépésszám</h3><input id="qv" type="number" inputmode="numeric" value="${d.steps ?? ""}" placeholder="pl. 9500" autofocus><div class="row" style="margin-top:12px"><button onclick="closeModal()">Mégse</button><button class="pri grow" onclick="setDay('steps',$('#qv').value);closeModal()">Mentés</button></div>`); setTimeout(() => $("#qv")?.focus(), 50); }
function askWeight() { const d = day(); modal(`<h3>⚖️ Reggeli testsúly (kg)</h3><input id="qv" type="number" inputmode="decimal" step="0.1" value="${d.weight ?? ""}" placeholder="pl. 84.6"><div class="mute" style="margin-top:6px">Ébredés és WC után, evés előtt mérd. A napi ingadozás normális, az app a 7 napos átlagot figyeli.</div><div class="row" style="margin-top:12px"><button onclick="closeModal()">Mégse</button><button class="pri grow" onclick="setDay('weight',$('#qv').value);closeModal()">Mentés</button></div>`); setTimeout(() => $("#qv")?.focus(), 50); }
function trendText() {
  const a = avgWeight(today(), 7), b = avgWeight(addDays(today(), -7), 7);
  if (!a) return "";
  return `Súly 7 napos átlag: ${a} kg${b ? ` (${a - b > 0 ? "+" : ""}${r1(a - b)} kg az előző héthez)` : ""}`;
}
function avgWeight(end, n) { const v = []; for (let i = 0; i < n; i++) { const w = S.days[addDays(end, -i)]?.weight; if (w) v.push(w); } return v.length ? r1(v.reduce((a, b) => a + b, 0) / v.length) : null; }
function weekScore() {
  const wk = weekStart(today()), ws = S.startDate && S.startDate > wk ? S.startDate : wk; const n = Math.floor((new Date(today()) - new Date(ws)) / 864e5) + 1;
  let pts = 0, max = 0;
  for (let i = 0; i < n; i++) { const d = S.days[addDays(ws, i)] || {}; max += 3; if ((d.steps || 0) >= 8000) pts++; if ((d.water || 0) >= S.targets.water * 0.9) pts++; const k = sumFoods(addDays(ws, i)).kcal; if (k > 0 && k <= S.targets.kcal * 1.05) pts++; }
  const gym = S.sessions.filter(s => s.date >= ws).length; pts += gym * 2; max += Math.max(1, Math.round(S.targets.gym * n / 7)) * 2; pts = Math.min(pts, max);
  const p = Math.round((pts / max) * 100);
  return `<div class="card"><div class="row between"><h3>Heti teljesítés</h3><b style="color:var(--acc)">${p}%</b></div>${bar(pts, max)}<div class="mute" style="margin-top:6px">80% felett már nagyon jól haladsz. Egy kihagyott nap nem nulláz le semmit.</div></div>`;
}

// ---- EDZÉS ----
let wView = "today";
function vWorkout() {
  if (S.active && wView === "today") return focusView();
  const seg = `<div class="seg">${[["today", "Edzés"], ["prog", "Program"], ["lib", "Gyakorlatok"], ["hist", "Napló"]].map(([k, l]) => `<button class="${wView === k ? "on" : ""}" onclick="wView='${k}';render()">${l}</button>`).join("")}</div>`;
  return `<h1>Edzés</h1>${seg}${{ today: wPick, prog: wProg, lib: wLib, hist: wHist }[wView]()}`;
}
let pickIdx = null;
function wPick() {
  const i = pickIdx ?? S.nextIdx % 4, p = PROGRAM[i], cw = cycleWeek();
  return `<div class="chips">${PROGRAM.map((q, j) => `<button class="${j === i ? "on" : ""}" onclick="pickIdx=${j};render()">${q.name}${j === S.nextIdx % 4 ? " •" : ""}</button>`).join("")}</div>
  ${cw === 6 ? `<div class="card warn">Deload hét: fele annyi sorozat, kb. 10%-kal kisebb súly. Az app ezt automatikusan beállítja.</div>` : ""}
  <div class="exlist">${p.items.map((it, j) => { const x = exOf(p.key, j); return `<div class="exrow" onclick="showTip('${x.id}')">${fig(x.id, "thumb")}<div class="grow"><b>${esc(x.name)}</b><div class="mute">${it[1]} × ${it[2]}–${it[3]}${SECONDS_EXERCISES.includes(x.id) ? " mp" : ""} · ${x.muscle}${it[4] ? ` · <span class="ss">párban ${it[4]}</span>` : ""}</div></div></div>`; }).join("")}</div>
  <button class="pri big full" onclick="startWorkout(${i})">Kezdés ▶</button>`;
}
function suggest(item, ex) {
  const last = lastPerf(ex.id); if (!last) return null;
  const done = last.sets.filter(s => s.done); if (!done.length) return null;
  const kg = Math.max(...done.map(s => s.kg || 0));
  const allTop = done.length >= item.sets && done.every(s => s.reps >= item.max);
  const inc = ex.type === "c" && LOWER.includes(ex.muscle) ? 5 : 2.5;
  return { kg: allTop && kg > 0 ? kg + inc : kg, up: allTop && kg > 0, last: done.map(s => `${s.kg || 0}×${s.reps}`).join(", ") };
}
function startWorkout(i) {
  const p = PROGRAM[i], deload = cycleWeek() === 6;
  S.active = { idx: i, key: p.key, name: p.name, start: Date.now(), date: today(), cur: 0, ex: p.items.map((it, j) => {
    const ex = exOf(p.key, j), item = { sets: it[1], min: it[2], max: it[3] };
    const sg = suggest(item, ex); const n = deload ? Math.max(1, Math.ceil(it[1] / 2)) : it[1];
    const kg = sg ? (deload ? Math.round(sg.kg * 0.9 / 2.5) * 2.5 : sg.kg) : undefined;
    return { id: ex.id, slot: j, min: it[2], max: it[3], ss: it[4], sug: sg && deload ? { ...sg, kg, up: false } : sg, sets: Array.from({ length: n }, () => ({ kg, reps: it[3], done: false })) };
  }) };
  wView = "today"; pickIdx = null; save(); render(); scrollTo(0, 0);
}
// Fókusz mód: egyszerre egy gyakorlat, nagy gombokkal
function focusView() {
  const a = S.active, i = a.cur, e = a.ex[i], ex = EX[e.id], secs = SECONDS_EXERCISES.includes(e.id);
  const j = e.sets.findIndex(s => !s.done), allDone = a.ex.every(x => x.sets.every(s => s.done));
  const s = e.sets[j] ?? e.sets[e.sets.length - 1];
  const mins = Math.round((Date.now() - a.start) / 6e4);
  const partner = e.ss && a.ex.find((x, k) => k !== i && x.ss === e.ss);
  return `<div class="ftop"><button class="icon" onclick="wView='prog';render()" title="Program">☰</button>
    <div class="grow"><div class="prog">${a.ex.map((x, k) => `<i class="${x.sets.every(z => z.done) ? "done" : k === i ? "cur" : ""}" onclick="gotoEx(${k})"></i>`).join("")}</div>
    <div class="mute" style="text-align:center;margin-top:4px">${esc(a.name)} · ${i + 1}/${a.ex.length} gyakorlat · ${mins} perc</div></div>
    <button class="icon" onclick="finishWorkout()" title="Befejezés">🏁</button></div>
  <div class="figwrap">${fig(e.id, "bigfig")}<div class="mapbox">${bodyMap(e.id)}</div></div>${muscleLegend(e.id)}
  <div class="fhead"><h2>${esc(ex.name)}</h2>
    <div class="mute">${e.sets.length} × ${e.min}–${e.max}${secs ? " mp" : " ismétlés"} · ${ex.muscle}${partner ? ` · <span class="ss">párban: ${esc(EX[partner.id].name)}</span>` : ""}</div>
    ${e.sug ? `<div class="hint">Legutóbb: ${e.sug.last}${e.sug.up ? ` → <b>emelj ${e.sug.kg} kg-ra! 💪</b>` : ""}</div>` : `<div class="hint">Első alkalom: válassz olyan súlyt, amivel még 2–3 ismétlés menne.</div>`}
    <div class="row" style="justify-content:center;gap:16px;margin-top:6px"><button class="ghost sm" onclick="showTip('${e.id}')">ℹ️ Technika</button><button class="ghost sm" onclick="openSwap(${i})">🔄 Csere</button></div></div>
  <div class="setdots">${e.sets.map((z, k) => `<i class="${z.done ? "done" : k === j ? "cur" : ""}" onclick="undoSet(${i},${k})">${z.done ? `${z.kg ?? 0}×${z.reps}` : k + 1 + ". sorozat"}</i>`).join("")}<i class="add" onclick="addSet(${i})">+</i></div>
  ${j >= 0 ? `<div class="steppers">
    <div class="stepper"><label>Súly (kg)</label><div class="row"><button onclick="bump(${i},${j},'kg',-2.5)">−</button><input type="number" inputmode="decimal" step="0.5" value="${s.kg ?? ""}" placeholder="0" onchange="setSet(${i},${j},'kg',this.value)"><button onclick="bump(${i},${j},'kg',2.5)">+</button></div></div>
    <div class="stepper"><label>${secs ? "Másodperc" : "Ismétlés"}</label><div class="row"><button onclick="bump(${i},${j},'reps',${secs ? -5 : -1})">−</button><input type="number" inputmode="numeric" value="${s.reps ?? ""}" onchange="setSet(${i},${j},'reps',this.value)"><button onclick="bump(${i},${j},'reps',${secs ? 5 : 1})">+</button></div></div></div>
    <button class="pri huge" onclick="doneSet(${i},${j})">✓ ${j + 1}. sorozat kész</button>`
    : allDone ? `<button class="pri huge" onclick="finishWorkout()">🏁 Edzés befejezése</button>` : `<button class="pri huge" onclick="gotoNext()">Következő gyakorlat ›</button>`}
  <div class="row between fnav"><button onclick="gotoEx(${i - 1})" ${i === 0 ? "disabled" : ""}>‹ Előző</button><button onclick="gotoEx(${i + 1})" ${i === a.ex.length - 1 ? "disabled" : ""}>Következő ›</button></div>
  <div style="text-align:center"><button class="ghost sm danger" onclick="cancelWorkout()">Edzés elvetése</button></div>`;
}
function gotoEx(k) { if (k < 0 || k >= S.active.ex.length) return; S.active.cur = k; save(); render(); scrollTo(0, 0); }
function gotoNext() { const a = S.active; const k = a.ex.findIndex((x, n) => n > a.cur && x.sets.some(s => !s.done)); const k2 = k >= 0 ? k : a.ex.findIndex(x => x.sets.some(s => !s.done)); if (k2 >= 0) gotoEx(k2); else render(); }
function bump(i, j, f, d) { const s = S.active.ex[i].sets[j]; s[f] = Math.max(0, r1((s[f] || 0) + d)); if (f === "kg") S.active.ex[i].sets.forEach((z, k) => { if (k > j && !z.done) z.kg = s.kg; }); save(); render(); }
function setSet(i, j, f, v) {
  const sets = S.active.ex[i].sets, val = v === "" ? undefined : parseFloat(v.replace(",", "."));
  sets[j][f] = val;
  if (f === "kg") for (let k = j + 1; k < sets.length; k++) if (!sets[k].done) sets[k].kg = val;
  save(); render();
}
function undoSet(i, k) { const s = S.active.ex[i].sets[k]; if (s.done && confirm("Visszavonod ezt a sorozatot, hogy javítsd?")) { s.done = false; s.pr = false; save(); render(); } }
function doneSet(i, j) {
  const a = S.active, e = a.ex[i], s = e.sets[j];
  s.done = true; if (s.reps == null) s.reps = e.max; if (s.kg == null) s.kg = 0;
  const best = bestE1(e.id); s.pr = s.kg > 0 && best > 0 && e1rm(s.kg, s.reps) > best;
  if (s.pr) toast("🏆 Új egyéni rekord!");
  const ex = EX[e.id]; let rest = ex.type === "c" ? (e.slot === 0 ? 150 : 120) : 75;
  // Szuperszett: A1 után azonnal A2, utána pihenő
  const pi = e.ss ? a.ex.findIndex((x, k) => k !== i && x.ss === e.ss) : -1;
  let next = null;
  if (pi >= 0 && a.ex[pi].sets.some(z => !z.done)) { next = pi; if (pi > i) rest = 15; }
  else if (e.sets.some(z => !z.done)) next = i;
  else { const k = a.ex.findIndex((x, n) => n > i && x.sets.some(z => !z.done)); next = k >= 0 ? k : a.ex.findIndex(x => x.sets.some(z => !z.done)); }
  if (next != null && next >= 0) a.cur = next;
  const allDone = a.ex.every(x => x.sets.every(z => z.done));
  if (!allDone) startTimer(rest, next != null && next >= 0 ? EX[a.ex[next].id].name : "");
  save(); render(); scrollTo(0, 0);
}
function addSet(i) { const e = S.active.ex[i]; const l = e.sets[e.sets.length - 1]; e.sets.push({ kg: l?.kg, reps: l?.reps ?? e.max, done: false }); save(); render(); }
function finishWorkout() {
  const a = S.active; const doneSets = a.ex.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  const total = a.ex.reduce((n, e) => n + e.sets.length, 0);
  if (doneSets < total && !confirm(`${total - doneSets} sorozat még hátra van. Biztosan befejezed?`)) return;
  const prs = a.ex.reduce((n, e) => n + e.sets.filter(s => s.pr).length, 0);
  const vol = a.ex.reduce((n, e) => n + e.sets.filter(s => s.done).reduce((m, s) => m + (s.kg || 0) * (s.reps || 0), 0), 0);
  const mins = Math.round((Date.now() - a.start) / 6e4);
  S.sessions.push({ date: a.date, key: a.key, name: a.name, mins, ex: a.ex.map(e => ({ id: e.id, sets: e.sets.filter(s => s.done).map(s => ({ kg: s.kg || 0, reps: s.reps || 0, done: true })) })) });
  S.nextIdx = a.idx + 1; S.active = null; stopTimer(); save();
  const ws = weekStart(today()), wk = S.sessions.filter(s => s.date >= ws).length;
  go("ma");
  modal(`<div style="text-align:center"><div style="font-size:56px">🎉</div><h2>Szép munka!</h2>
    <div class="stats" style="margin:14px 0"><div class="stat"><span class="mute">Idő</span><b>${mins} perc</b></div><div class="stat"><span class="mute">Sorozat</span><b>${doneSets}</b></div>
    <div class="stat"><span class="mute">Megmozgatott súly</span><b>${fmt(vol)} kg</b></div><div class="stat"><span class="mute">Új rekord</span><b>${prs} 🏆</b></div></div>
    <div class="mute">Ezen a héten ez a ${wk}. edzésed a ${S.targets.gym}-ből.</div><button class="pri big full" style="margin-top:14px" onclick="closeModal()">Szuper</button></div>`);
}
function cancelWorkout() { if (confirm("Elveted a mai edzést? A beírt adatok elvesznek.")) { S.active = null; stopTimer(); save(); render(); } }

// Csere
function openSwap(i) {
  const e = S.active.ex[i], m = EX[e.id].muscle;
  const opts = Object.values(EX).filter(x => x.muscle === m && x.id !== e.id);
  modal(`<h3>Csere: ${esc(EX[e.id].name)}</h3><div class="mute">Ugyanerre az izomra (${m}) ható gyakorlatok</div>
  <div class="exlist">${opts.map(x => `<div class="exrow">${fig(x.id, "thumb")}<div class="grow"><b>${esc(x.name)}</b><div class="mute">${x.equip}</div>
    <div class="row" style="margin-top:6px"><button class="sm" onclick="doSwap(${i},'${x.id}',false)">Csak ma</button><button class="sm pri" onclick="doSwap(${i},'${x.id}',true)">Végleg</button></div></div></div>`).join("")}</div>`);
}
function doSwap(i, id, perm) {
  const e = S.active.ex[i]; e.id = id; const sg = suggest({ sets: e.sets.length, min: e.min, max: e.max }, EX[id]); e.sug = sg;
  e.sets = e.sets.map(s => s.done ? s : ({ kg: sg?.kg, reps: e.max, done: false }));
  if (perm) S.swaps[S.active.key + ":" + e.slot] = id;
  closeModal(); save(); render();
}
function showTip(id) { const x = EX[id]; modal(`<div class="figwrap">${fig(id, "bigfig")}<div class="mapbox">${bodyMap(id)}</div></div>${muscleLegend(id)}<h3 style="margin-top:12px">${esc(x.name)}</h3><div class="mute">${x.muscle} · ${x.equip} · ${x.type === "c" ? "összetett" : "izolációs"}</div><p>${esc(x.tip)}</p><button class="full" onclick="closeModal()">Bezár</button>`); }

function wProg() {
  return (S.active ? `<button class="pri big full" style="margin-bottom:12px" onclick="wView='today';render()">▶ Vissza az edzéshez</button>` : "")
    + PROGRAM.map(p => `<div class="card"><h3>${p.name}</h3><div class="exlist">${p.items.map((it, j) => { const x = exOf(p.key, j); const sw = S.swaps[p.key + ":" + j];
    return `<div class="exrow">${fig(x.id, "thumb")}<div class="grow"><b>${esc(x.name)}</b><div class="mute">${it[1]} × ${it[2]}–${it[3]}${it[4] ? ` · <span class="ss">párban ${it[4]}</span>` : ""}${sw ? " · cserélve" : ""}</div>${sw ? `<button class="ghost sm" onclick="unswap('${p.key}',${j})">Eredeti vissza</button>` : ""}</div></div>`; }).join("")}</div></div>`).join("")
    + `<div class="card mute">Szabályok: 1–3 ismétlés tartalékkal dolgozz. Ha minden sorozatban eléred a tartomány tetejét, az app következő alkalommal emelést javasol. Minden 6. hét könnyített (deload). A „párban” jelölt gyakorlatokat felváltva csináld.</div>`;
}
function unswap(k, j) { delete S.swaps[k + ":" + j]; save(); render(); }

let libFilter = "";
function wLib() {
  const list = Object.values(EX).filter(x => !libFilter || x.muscle === libFilter);
  return `<div class="chips"><button class="${!libFilter ? "on" : ""}" onclick="libFilter='';render()">mind</button>${MUSCLES.map(m => `<button class="${libFilter === m ? "on" : ""}" onclick="libFilter='${m}';render()">${m}</button>`).join("")}</div>
  <div class="grid">${list.map(x => { const b = bestE1(x.id); return `<div class="tile" onclick="showTip('${x.id}')">${fig(x.id, "tilefig")}<b>${esc(x.name)}</b><div class="mute">${x.equip}${b ? ` · 1RM ${r1(b)} kg` : ""}</div></div>`; }).join("")}</div>
  <div class="card"><h3>Saját gyakorlat</h3><input id="cxn" placeholder="Név"><div class="row" style="margin-top:8px"><select id="cxm">${MUSCLES.map(m => `<option>${m}</option>`).join("")}</select><select id="cxt"><option value="c">összetett</option><option value="i">izolációs</option></select></div>
  <button class="sm" style="margin-top:8px" onclick="addCustomEx()">Hozzáadás</button></div>`;
}
function addCustomEx() {
  const n = $("#cxn").value.trim(); if (!n) return;
  const e = { id: "cx" + Date.now(), name: n, muscle: $("#cxm").value, equip: "saját", type: $("#cxt").value, tip: "Saját gyakorlat." };
  S.customEx.push(e); EX[e.id] = e; save(); toast("Hozzáadva, a Csere listában is megjelenik"); render();
}
function wHist() {
  if (!S.sessions.length) return `<div class="card mute">Még nincs rögzített edzés.</div>`;
  return S.sessions.slice().reverse().map(s => `<div class="card"><div class="row between"><b>${s.name}</b><span class="mute">${s.date} · ${s.mins} perc</span></div>
    ${s.ex.filter(e => e.sets.length).map(e => `<div class="mute">${esc(EX[e.id]?.name || e.id)}: ${e.sets.map(z => `${z.kg}×${z.reps}`).join(", ")}</div>`).join("")}</div>`).join("");
}

// ---- Pihenő-számláló (teljes képernyős) ----
let T = null;
function startTimer(sec, next) { T = { end: Date.now() + sec * 1000, total: sec, next }; tick(); }
function stopTimer() { T = null; renderTimer(); }
function tick() { renderTimer(); if (!T) return; if (Date.now() >= T.end) { navigator.vibrate?.([300, 150, 300]); T = null; renderTimer(); toast("Pihenő vége, jöhet a következő!"); return; } setTimeout(tick, 250); }
function renderTimer() {
  let el = $("#timer"); if (!T) { el?.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "timer"; el.className = "restov"; document.body.appendChild(el); }
  const ms = Math.max(0, T.end - Date.now()), s = Math.ceil(ms / 1000), R = 90, C = 2 * Math.PI * R, p = ms / (T.total * 1000);
  el.innerHTML = `<div class="mute2">PIHENŐ</div><div class="bigring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="${R}" stroke="#1f2a33" stroke-width="10" fill="none"/><circle cx="100" cy="100" r="${R}" stroke="#38bdf8" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" transform="rotate(-90 100 100)"/></svg>
    <b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</b></div>${T.next ? `<div class="mute2">Következik: <b style="color:#fff">${esc(T.next)}</b></div>` : ""}
    <div class="row" style="gap:12px;margin-top:20px"><button onclick="T.end+=30000;T.total+=30;renderTimer()">+30 mp</button><button class="pri" onclick="stopTimer()">Kezdem ▶</button></div>`;
}

// ---- KAJA ----
// Termékek: S.foods [{id,name,kcal,p,c,f (100 g-ra),barcode,lastG,used}]
// Ételeim: S.meals [{id,e,name,items:[{name,g,kcal,p,c,f}]|null, kcal,p,c,f, used}]
const SEED_MEALS = [
  { e: "🥣", name: "Zabkása skyrrel", kcal: 519, p: 36, c: 58, f: 15 },
  { e: "🍗", name: "Csirke-rizs-brokkoli", kcal: 633, p: 50, c: 69, f: 19 },
  { e: "🍝", name: "Bolognai tésztával", kcal: 610, p: 44, c: 62, f: 20 },
  { e: "🍌", name: "Túró banánnal, dióval", kcal: 418, p: 38, c: 37, f: 15 },
  { e: "🥚", name: "Tojásos tál", kcal: 386, p: 29, c: 32, f: 15 },
  { e: "🌯", name: "Pulykás wrap", kcal: 471, p: 46, c: 33, f: 16 },
  { e: "🥗", name: "Tonhalas krumplisaláta", kcal: 547, p: 45, c: 49, f: 19 },
];
if (!S.meals) { S.meals = SEED_MEALS.map((m, i) => ({ id: "m" + i, items: null, ...m })); }
S.foods.forEach((x, i) => (x.id ||= "p" + Date.now() + i));
save();
const uid = () => Math.random().toString(36).slice(2, 9);
function mealTotals(m) {
  if (!m.items) return { kcal: m.kcal, p: m.p, c: m.c, f: m.f };
  const t = { kcal: 0, p: 0, c: 0, f: 0 }; m.items.forEach(x => { for (const k in t) t[k] += x[k] * x.g / 100; }); return t;
}
let foodDay = null;
function vFood() {
  const k = foodDay || today(), d = day(k), f = sumFoods(k), t = S.targets;
  const meals = S.meals.slice().sort((a, b) => (b.used || 0) - (a.used || 0));
  const prods = S.foods.slice().sort((a, b) => (b.used || 0) - (a.used || 0));
  return `<div class="row between"><button class="ghost" onclick="foodDay=addDays('${k}',-1);render()">‹</button><h1 style="margin:0">${k === today() ? "Ma" : k}</h1><button class="ghost" onclick="foodDay=addDays('${k}',1);render()" ${k >= today() ? "disabled" : ""}>›</button></div>
  <div class="card"><div class="row between"><b style="font-size:20px">${fmt(f.kcal)} <span class="mute">/ ${fmt(t.kcal)} kcal</span></b><span class="mute">${t.kcal - f.kcal >= 0 ? "maradt " + fmt(t.kcal - f.kcal) : "+" + fmt(f.kcal - t.kcal) + " felett"}</span></div>${bar(f.kcal, t.kcal)}
   <div class="macros">${[["Fehérje", f.p, t.p], ["Szénhidrát", f.c, t.c], ["Zsír", f.f, t.f]].map(([n, v, m]) => `<div><span class="mute">${n}</span><b>${Math.round(v)}<small>/${m} g</small></b>${bar(v, m)}</div>`).join("")}</div></div>
  <div class="actions"><button class="pri" onclick="openScan('log')"><span>📷</span>Vonalkód</button><button onclick="openProduct({},'log')"><span>➕</span>Új termék</button><button onclick="openBuilder()"><span>🍳</span>Új étel</button></div>
  <h2>Ételeim <span class="mute">· koppints, és rögzítve</span></h2>
  <div class="meals">${meals.map(m => { const x = mealTotals(m); return `<button onclick="logMeal('${m.id}')"><span>${m.e || "🍽️"}</span><b>${esc(m.name)}</b><small>${Math.round(x.kcal)} kcal · ${Math.round(x.p)} g F</small></button>`; }).join("")}</div>
  ${prods.length ? `<h2>Termékeim <span class="mute">· koppints, add meg a grammot</span></h2><div class="chipsw">${prods.map(x => `<button onclick="askGrams('${x.id}')">${esc(x.name)}</button>`).join("")}</div>` : ""}
  <h2>${k === today() ? "Mai" : "A nap"} napló</h2><div class="card list">${d.foods.length ? d.foods.map((x, i) => `<div class="row between"><div>${esc(x.name)}${x.meal ? (x.portion && x.portion !== 1 ? ` <span class="mute">×${x.portion}</span>` : "") : ` <span class="mute">${x.g} g</span>`}<div class="mute">${fmt(x.kcal)} kcal · F ${Math.round(x.p)} · Sz ${Math.round(x.c)} · Zs ${Math.round(x.f)}</div></div><button class="ghost danger" onclick="delFood('${k}',${i})">✕</button></div>`).join("") : '<div class="mute">Még üres. Koppints egy ételre fent.</div>'}</div>
  <details class="card"><summary><b>Ételek és termékek szerkesztése</b></summary>
    <h3 style="margin-top:12px">Ételeim</h3><div class="list">${S.meals.map(m => `<div class="row between"><span>${m.e || "🍽️"} ${esc(m.name)}</span><span class="row"><button class="ghost sm" onclick="openBuilder('${m.id}')">Szerkeszt</button><button class="ghost sm danger" onclick="delMeal('${m.id}')">Töröl</button></span></div>`).join("")}</div>
    <h3 style="margin-top:12px">Termékeim</h3><div class="list">${S.foods.length ? S.foods.map(x => `<div class="row between"><span>${esc(x.name)} <span class="mute">${Math.round(x.kcal)} kcal/100 g${x.barcode ? " · 📷" : ""}</span></span><span class="row"><button class="ghost sm" onclick="openProduct(S.foods.find(z=>z.id==='${x.id}'),'edit')">Szerkeszt</button><button class="ghost sm danger" onclick="delProduct('${x.id}')">Töröl</button></span></div>`).join("") : '<div class="mute">Még nincs termék. Olvass be egy vonalkódot, vagy add hozzá kézzel.</div>'}</div>
  </details>`;
}
function delFood(k, i) { S.days[k].foods.splice(i, 1); save(); render(); }
function logEntry(e) { day(foodDay || today()).foods.push(e); save(); render(); }
function logMeal(id, portion = 1) {
  const m = S.meals.find(x => x.id === id), t = mealTotals(m); m.used = (m.used || 0) + 1;
  logEntry({ name: (m.e || "🍽️") + " " + m.name, meal: true, portion, g: 0, kcal: t.kcal * portion, p: t.p * portion, c: t.c * portion, f: t.f * portion });
  toast(`${m.name} rögzítve ✓`);
}
function delMeal(id) { if (confirm("Törlöd ezt az ételt?")) { S.meals = S.meals.filter(x => x.id !== id); save(); render(); } }
function delProduct(id) { if (confirm("Törlöd ezt a terméket?")) { S.foods = S.foods.filter(x => x.id !== id); save(); render(); } }

// Gramm megadása egy termékhez (napló vagy étel összeállítás)
function askGrams(id, target = "log") {
  const x = S.foods.find(z => z.id === id), g = x.lastG || 100;
  modal(`<h3>${esc(x.name)}</h3><div class="mute">${Math.round(x.kcal)} kcal · F ${r1(x.p)} · Sz ${r1(x.c)} · Zs ${r1(x.f)} / 100 g</div>
  <div class="stepper" style="margin:14px 0"><label>Mennyiség (g)</label><div class="row"><button onclick="gStep(-10)">−</button><input id="gq" type="number" inputmode="decimal" value="${g}" oninput="gPrev()"><button onclick="gStep(10)">+</button></div></div>
  <div class="row wrap" style="gap:6px">${[50, 100, 150, 200, 250].map(v => `<button class="sm" onclick="$('#gq').value=${v};gPrev()">${v} g</button>`).join("")}</div>
  <div id="gprev" class="hint" data-id="${id}"></div>
  <button class="pri huge" onclick="confirmGrams('${id}','${target}')">${target === "meal" ? "Hozzáadás az ételhez" : "Rögzítés ✓"}</button>`);
  gPrev();
}
function gStep(d) { const i = $("#gq"); i.value = Math.max(0, (parseFloat(i.value) || 0) + d); gPrev(); }
function gPrev() { const id = $("#gprev").dataset.id, x = S.foods.find(z => z.id === id), g = parseFloat($("#gq").value) || 0, m = g / 100; $("#gprev").innerHTML = `<b>${Math.round(x.kcal * m)} kcal</b> · F ${r1(x.p * m)} g · Sz ${r1(x.c * m)} g · Zs ${r1(x.f * m)} g`; }
function confirmGrams(id, target) {
  const x = S.foods.find(z => z.id === id), g = parseFloat($("#gq").value) || 0; if (!g) return;
  x.lastG = g; x.used = (x.used || 0) + 1;
  if (target === "meal") { draft.items.push({ name: x.name, g, kcal: x.kcal, p: x.p, c: x.c, f: x.f }); save(); return renderBuilder(); }
  const m = g / 100; closeModal(); logEntry({ name: x.name, g, kcal: x.kcal * m, p: x.p * m, c: x.c * m, f: x.f * m }); toast(`${x.name} ${g} g rögzítve ✓`);
}

// Termék (új / szerkesztés). target: log | meal | edit
function openProduct(pre = {}, target = "log") {
  modal(`<h3>${pre.id ? "Termék szerkesztése" : "Új termék"}</h3>
  <label>Név</label><div class="row"><input id="fn" value="${esc(pre.name || "")}" placeholder="pl. Zabpehely"><button class="sm" onclick="searchFood()" title="Keresés az adatbázisban">🔍</button></div>
  <div id="fres"></div>
  <div class="mute" style="margin-top:10px">Tápérték 100 g-ra (a csomagolás hátulján):</div>
  <div class="row"><div class="grow"><label>kcal</label><input id="fk" type="number" inputmode="decimal" value="${pre.kcal != null ? r1(pre.kcal) : ""}"></div><div class="grow"><label>Fehérje</label><input id="fp" type="number" inputmode="decimal" value="${pre.p != null ? r1(pre.p) : ""}"></div></div>
  <div class="row"><div class="grow"><label>Szénhidrát</label><input id="fc" type="number" inputmode="decimal" value="${pre.c != null ? r1(pre.c) : ""}"></div><div class="grow"><label>Zsír</label><input id="ff" type="number" inputmode="decimal" value="${pre.f != null ? r1(pre.f) : ""}"></div></div>
  <input id="fb" type="hidden" value="${esc(pre.barcode || "")}">${pre.barcode ? `<div class="mute" style="margin-top:6px">📷 Vonalkód: ${esc(pre.barcode)}</div>` : ""}
  <button class="pri huge" onclick="saveProduct('${pre.id || ""}','${target}')">${target === "edit" ? "Mentés" : target === "meal" ? "Mentés és hozzáadás az ételhez" : "Mentés és rögzítés"}</button>
  <button class="full" style="margin-top:8px" onclick="${target === "meal" ? "renderBuilder()" : "closeModal()"}">Mégse</button>`);
}
const num = id => parseFloat(($(id).value || "0").replace(",", ".")) || 0;
function saveProduct(id, target) {
  const name = $("#fn").value.trim(); if (!name) return toast("Adj meg egy nevet");
  if (!$("#fk").value) return toast("Add meg a kalóriát 100 g-ra");
  const data = { name, kcal: num("#fk"), p: num("#fp"), c: num("#fc"), f: num("#ff"), barcode: $("#fb").value || undefined };
  let x = id && S.foods.find(z => z.id === id);
  if (!x) x = S.foods.find(z => (data.barcode && z.barcode === data.barcode) || z.name.toLowerCase() === name.toLowerCase());
  if (x) Object.assign(x, data); else { x = { id: "p" + uid(), ...data }; S.foods.push(x); }
  save();
  if (target === "edit") { closeModal(); render(); return toast("Mentve"); }
  askGrams(x.id, target);
}
async function searchFood() {
  const q = $("#fn").value.trim(); if (!q) return; const box = $("#fres"); box.innerHTML = '<div class="mute">Keresés…</div>';
  try {
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=15&fields=product_name,brands,nutriments,code`);
    const j = await r.json(); window._fr = (j.products || []).map(offMap).filter(Boolean);
  } catch { window._fr = []; }
  box.innerHTML = window._fr.length ? `<div class="list">${window._fr.map((x, i) => `<div onclick="pickFood(${i})"><b>${esc(x.name)}</b><div class="mute">${Math.round(x.kcal)} kcal · F ${r1(x.p)} · Sz ${r1(x.c)} · Zs ${r1(x.f)} /100 g</div></div>`).join("")}</div>` : '<div class="mute">Nincs találat. Írd be kézzel a csomagolásról.</div>';
}
function offMap(p) {
  const n = p.nutriments || {}; const kcal = n["energy-kcal_100g"] ?? (n["energy_100g"] ? n["energy_100g"] / 4.184 : null);
  if (kcal == null || !p.product_name) return null;
  return { name: p.product_name + (p.brands ? ` (${p.brands.split(",")[0]})` : ""), kcal: +kcal, p: +(n.proteins_100g || 0), c: +(n.carbohydrates_100g || 0), f: +(n.fat_100g || 0), barcode: p.code };
}
function pickFood(i) { const x = window._fr[i]; $("#fn").value = x.name; $("#fk").value = r1(x.kcal); $("#fp").value = r1(x.p); $("#fc").value = r1(x.c); $("#ff").value = r1(x.f); if (!$("#fb").value) $("#fb").value = x.barcode || ""; $("#fres").innerHTML = ""; }

// Vonalkód: saját termék -> gramm; különben Open Food Facts -> új termék előtöltve
async function lookupBarcode(code, target) {
  code = String(code || "").trim(); if (!code) return;
  const own = S.foods.find(x => x.barcode === code); if (own) return askGrams(own.id, target);
  modal(`<h3>Keresés…</h3><div class="mute">Vonalkód: ${esc(code)}</div>`);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,code`);
    const j = await r.json(); const m = j.product && offMap({ ...j.product, code });
    if (m) { openProduct(m, target); return toast("Megtaláltam! Ellenőrizd és mentsd."); }
  } catch {}
  openProduct({ barcode: code }, target); toast("Nincs az adatbázisban, írd be a csomagolásról");
}
let stream = null, zx = null;
function loadZXing() { return window.ZXing ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "zxing.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
async function openScan(target = "log") {
  modal(`<h3>📷 Vonalkód beolvasása</h3><div class="scanbox"><video id="vid" playsinline muted autoplay></video><i></i></div>
  <div class="mute" id="scanmsg" style="margin:8px 0;text-align:center">Tartsd a vonalkódot a keretbe.</div>
  <label>Vagy írd be a számot</label><div class="row"><input id="bc" inputmode="numeric"><button class="pri sm" onclick="lookupBarcode($('#bc').value,'${target}')">Keres</button></div>
  <button class="full" style="margin-top:12px" onclick="${target === "meal" ? "renderBuilder()" : "closeModal()"}">Mégse</button>`);
  const v = $("#vid"); let done = false;
  const hit = code => { if (done) return; done = true; navigator.vibrate?.(80); stopScan(); lookupBarcode(code, target); };
  try {
    if ("BarcodeDetector" in window) {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      v.srcObject = stream; await v.play();
      const det = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
      const loop = async () => { if (!stream || done) return; try { const c = await det.detect(v); if (c.length) return hit(c[0].rawValue); } catch {} requestAnimationFrame(loop); };
      loop();
    } else {
      await loadZXing();
      const hints = new Map(); hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.UPC_A, ZXing.BarcodeFormat.UPC_E]);
      zx = new ZXing.BrowserMultiFormatReader(hints);
      await zx.decodeFromConstraints({ video: { facingMode: "environment" } }, v, res => { if (res) hit(res.getText()); });
    }
  } catch (e) { const m = $("#scanmsg"); if (m) m.textContent = "A kamerát nem sikerült elindítani. Engedélyezd a kamerát a böngészőnek, vagy írd be a számot."; }
}
function stopScan() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if (zx) { try { zx.reset(); } catch {} zx = null; } }

// Étel összeállítása termékekből
let draft = null;
const EMOJIS = ["🍽️", "🥣", "🍗", "🍝", "🥗", "🌯", "🍳", "🥪", "🍚", "🥩", "🐟", "🍌", "🥤"];
function openBuilder(id) {
  const m = id && S.meals.find(x => x.id === id);
  draft = m ? { id: m.id, e: m.e, name: m.name, items: m.items ? m.items.map(x => ({ ...x })) : [], fixed: m.items ? null : { kcal: m.kcal, p: m.p, c: m.c, f: m.f } } : { e: "🍽️", name: "", items: [] };
  renderBuilder();
}
function renderBuilder() {
  stopScan();
  const t = draft.items.length || !draft.fixed ? mealTotals({ items: draft.items }) : draft.fixed;
  modal(`<h3>${draft.id ? "Étel szerkesztése" : "Új étel összeállítása"}</h3>
  <label>Név</label><input id="mn" value="${esc(draft.name)}" placeholder="pl. Csirkés rizs" oninput="draft.name=this.value">
  <div class="emojis">${EMOJIS.map(e => `<button class="${draft.e === e ? "on" : ""}" onclick="draft.e='${e}';renderBuilder()">${e}</button>`).join("")}</div>
  <h3 style="margin-top:12px">Hozzávalók</h3>
  ${draft.fixed && !draft.items.length ? `<div class="mute">Ez egy kész étel fix tápértékkel. Ha hozzávalókat adsz hozzá, azokból számol.</div>` : ""}
  <div class="list">${draft.items.map((x, i) => `<div class="row between"><div class="grow">${esc(x.name)}<div class="mute">${Math.round(x.kcal * x.g / 100)} kcal</div></div><input type="number" inputmode="decimal" value="${x.g}" style="width:80px;text-align:center" onchange="draft.items[${i}].g=parseFloat(this.value)||0;renderBuilder()"><span class="mute" style="margin:0 6px">g</span><button class="ghost danger" onclick="draft.items.splice(${i},1);renderBuilder()">✕</button></div>`).join("")}</div>
  <div class="actions" style="margin-top:10px"><button onclick="openScan('meal')"><span>📷</span>Beolvasás</button><button onclick="pickProduct()"><span>📦</span>Termékeim</button><button onclick="openProduct({},'meal')"><span>➕</span>Új termék</button></div>
  <div class="hint" style="text-align:center"><b>${Math.round(t.kcal)} kcal</b> · F ${Math.round(t.p)} g · Sz ${Math.round(t.c)} g · Zs ${Math.round(t.f)} g</div>
  <button class="pri huge" onclick="saveMeal(true)">Mentés és rögzítés mára</button>
  <button class="full" style="margin-top:8px" onclick="saveMeal(false)">Csak mentés</button>`);
}
function pickProduct() {
  const list = S.foods.slice().sort((a, b) => (b.used || 0) - (a.used || 0));
  modal(`<h3>Válassz terméket</h3><input placeholder="Szűrés…" oninput="document.querySelectorAll('#pp>div').forEach(d=>d.style.display=d.textContent.toLowerCase().includes(this.value.toLowerCase())?'':'none')">
  <div class="list" id="pp">${list.length ? list.map(x => `<div onclick="askGrams('${x.id}','meal')"><b>${esc(x.name)}</b><div class="mute">${Math.round(x.kcal)} kcal/100 g</div></div>`).join("") : '<div class="mute">Még nincs terméked. Olvass be egyet, vagy add hozzá kézzel.</div>'}</div>
  <button class="full" style="margin-top:12px" onclick="renderBuilder()">Vissza</button>`);
}
function saveMeal(logIt) {
  draft.name = ($("#mn")?.value || draft.name).trim(); if (!draft.name) return toast("Adj nevet az ételnek");
  if (!draft.items.length && !draft.fixed) return toast("Adj hozzá legalább egy hozzávalót");
  const m = { id: draft.id || "m" + uid(), e: draft.e, name: draft.name, items: draft.items.length ? draft.items : null, ...(draft.items.length ? {} : draft.fixed) };
  const i = S.meals.findIndex(x => x.id === m.id); if (i >= 0) S.meals[i] = { ...S.meals[i], ...m, items: m.items }; else S.meals.unshift(m);
  save(); closeModal(); draft = null;
  if (logIt) logMeal(m.id); else { render(); toast("Étel elmentve"); }
}

// ---- HALADÁS ----
function vProgress() {
  const ad = adaptiveTdee();
  return `<h1>Haladás</h1>${weeklyCheckin()}
  <div class="card"><h3>Testsúly (90 nap)</h3>${weightChart()}<div class="mute">Pontok: napi mérés · vonal: 7 napos átlag</div></div>
  <div class="card"><h3>Valós energiaigény</h3>${ad.ok
    ? `<p>Az elmúlt 3 hét alapján az energiaigényed kb. <b>${fmt(ad.tdee)} kcal</b>. Átlagos bevitel: ${fmt(ad.avg)} kcal, súlyváltozás: ${ad.weekly > 0 ? "+" : ""}${ad.weekly} kg/hét.</p>
       <p class="mute">Ezzel a mostani ${S.profile.deficit}%-os deficittel a cél: ${fmt(Math.round(ad.tdee * (1 - S.profile.deficit / 100) / 10) * 10)} kcal.</p><button class="pri sm" onclick="applyAdaptive(${ad.tdee})">Cél frissítése</button>`
    : `<p class="mute">Ehhez kell legalább 14 nap kajanapló és 8 reggeli mérés az utolsó 3 hétből (most: ${ad.kc} nap kaja, ${ad.w} mérés). Utána az app a valós adataidból számol, nem képletből.</p>`}</div>
  <div class="card"><h3>Heti sorozatszám izomcsoportonként (utolsó 7 nap)</h3>${muscleVolume()}</div>
  <div class="card"><h3>Edzések hetente</h3>${gymWeeks()}</div>
  <div class="card"><h3>Erőfejlődés (becsült 1RM)</h3>${strength()}</div>`;
}
function applyAdaptive(t) { S.profile.tdeeOverride = t; S.targets = { ...S.targets, ...calcTargets(S.profile) }; save(); toast("Célok frissítve"); render(); }
function weeklyCheckin() {
  const ws = weekStart(today()), pws = addDays(ws, -7);
  const stat = (from) => { let st = 0, wa = 0, kc = 0, n = 0, nk = 0; for (let i = 0; i < 7; i++) { const k = addDays(from, i), d = S.days[k]; if (!d) continue; if (d.steps) { st += d.steps; n++; } wa += d.water || 0; const c = sumFoods(k).kcal; if (c) { kc += c; nk++; } } return { st: n ? st / n : 0, wa: wa / 7, kc: nk ? kc / nk : 0, gym: S.sessions.filter(s => s.date >= from && s.date < addDays(from, 7)).length, w: avgWeight(addDays(from, 6), 7) }; };
  if (!S.startDate || S.startDate > addDays(pws, 3)) return `<div class="card"><h3>📋 Heti check-in</h3><div class="mute">Az első teljes hét után itt kapsz összefoglalót és tanácsokat minden hétfőn.</div></div>`;
  const p = stat(pws);
  const tips = [];
  if (p.gym < S.targets.gym) tips.push(`Múlt héten ${p.gym}/${S.targets.gym} edzés volt. Írd be a naptáradba fix időpontként a 4 alkalmat.`);
  if (p.st && p.st < 8000) tips.push("A lépésszám 8000 alatt volt. Egy 20 perces séta ebéd után kb. 2500 lépés.");
  if (p.kc && p.kc > S.targets.kcal * 1.1) tips.push("A bevitel 10%-nál többel a cél fölött volt. Nézd meg a leggyakoribb ételeidet, hol lehet spórolni.");
  return `<div class="card"><h3>📋 Heti check-in (múlt hét)</h3><div class="stats">
    <div class="stat"><span class="mute">Edzés</span><b>${p.gym} / ${S.targets.gym}</b></div>
    <div class="stat"><span class="mute">Átlagsúly</span><b>${p.w ?? "–"} kg</b></div>
    <div class="stat"><span class="mute">Átlag lépés</span><b>${p.st ? fmt(p.st) : "–"}</b></div>
    <div class="stat"><span class="mute">Átlag kcal</span><b>${p.kc ? fmt(p.kc) : "–"}</b></div></div>
    ${tips.length ? `<div style="margin-top:10px">${tips.map(t => `<div class="mute">• ${t}</div>`).join("")}</div>` : `<div class="mute" style="margin-top:10px">${p.gym ? "Jó hét volt, így tovább! 💪" : "Az első teljes hét után itt látod az összefoglalót."}</div>`}</div>`;
}
function weightChart() {
  const pts = []; for (let i = 89; i >= 0; i--) { const k = addDays(today(), -i), w = S.days[k]?.weight; pts.push({ i: 89 - i, w, a: avgWeight(k, 7) }); }
  const ws = pts.filter(p => p.w); if (ws.length < 2) return '<div class="mute">Legalább 2 mérés kell a grafikonhoz.</div>';
  const vals = ws.map(p => p.w), lo = Math.min(...vals) - 0.5, hi = Math.max(...vals) + 0.5, W = 320, H = 140;
  const x = i => 24 + (i / 89) * (W - 30), y = v => 10 + (1 - (v - lo) / (hi - lo)) * (H - 25);
  const line = pts.filter(p => p.a && p.i >= ws[0].i).map(p => `${x(p.i)},${y(p.a)}`).join(" ");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%"><text x="0" y="14">${r1(hi)}</text><text x="0" y="${H - 12}">${r1(lo)}</text>
    ${ws.map(p => `<circle cx="${x(p.i)}" cy="${y(p.w)}" r="2" fill="#93a0ae" opacity=".6"/>`).join("")}
    <polyline points="${line}" fill="none" stroke="#4ade80" stroke-width="2.5"/></svg>`;
}
function muscleVolume() {
  const from = addDays(today(), -6), v = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  S.sessions.filter(s => s.date >= from).forEach(s => s.ex.forEach(e => { const m = EX[e.id]?.muscle; if (m) v[m] += e.sets.length; }));
  return MUSCLES.map(m => `<div class="row between" style="margin:4px 0"><span style="width:110px">${m}</span><div class="grow">${bar(v[m], 12)}</div><span class="mute" style="width:30px;text-align:right">${v[m]}</span></div>`).join("") + '<div class="mute" style="margin-top:6px">Cél: izmonként kb. 8–12 közvetlen sorozat hetente.</div>';
}
function gymWeeks() {
  const out = []; let ws = weekStart(today());
  for (let i = 0; i < 8; i++) { const n = S.sessions.filter(s => s.date >= ws && s.date < addDays(ws, 7)).length; out.unshift([ws.slice(5), n]); ws = addDays(ws, -7); }
  return `<div class="row" style="align-items:flex-end;height:90px;gap:6px">${out.map(([k, n]) => `<div class="grow" style="text-align:center"><div style="height:${(n / 5) * 70}px;background:${n >= S.targets.gym ? "var(--acc)" : "var(--acc2)"};border-radius:5px 5px 0 0;min-height:2px"></div><div class="mute" style="font-size:10px">${k}</div></div>`).join("")}</div>`;
}
function strength() {
  const ids = [...new Set(S.sessions.flatMap(s => s.ex.map(e => e.id)))].filter(id => EX[id]?.type === "c");
  if (!ids.length) return '<div class="mute">Az első edzések után itt látod, hogyan nő az erőd.</div>';
  return `<div class="list">${ids.map(id => { const h = S.sessions.map(s => { let b = 0; s.ex.filter(e => e.id === id).forEach(e => e.sets.forEach(z => z.kg > 0 && (b = Math.max(b, e1rm(z.kg, z.reps))))); return b; }).filter(Boolean);
    if (!h.length) return "";
    return `<div class="row between"><span>${esc(EX[id].name)}</span><span class="mute">${r1(h[0])} → <b style="color:var(--text)">${r1(h[h.length - 1])} kg</b></span></div>`; }).join("")}</div>`;
}

// ---- BEÁLLÍTÁS ----
function vSettings() {
  const p = S.profile || { sex: "m", age: "", height: "", weight: "", bf: "", act: 1.55, deficit: 20 };
  const t = S.profile ? calcTargets(S.profile) : null;
  return `${S.profile ? `<button class="ghost" onclick="go('ma')">‹ Vissza</button>` : ""}<h1>${S.profile ? "Beállítások" : "Üdv az Edzőben! 💪"}</h1>${S.profile ? "" : '<div class="card mute">Add meg az adataidat, és az app kiszámolja a napi kalória- és makrócélodat.</div>'}
  <div class="card"><h3>Adataid</h3>
  <div class="row"><div class="grow"><label>Nem</label><select id="ps"><option value="m" ${p.sex === "m" ? "selected" : ""}>férfi</option><option value="f" ${p.sex === "f" ? "selected" : ""}>nő</option></select></div><div class="grow"><label>Életkor</label><input id="pa" type="number" value="${p.age}"></div></div>
  <div class="row"><div class="grow"><label>Magasság (cm)</label><input id="ph" type="number" value="${p.height}"></div><div class="grow"><label>Testsúly (kg)</label><input id="pw" type="number" step="0.1" value="${p.weight}"></div></div>
  <label>Testzsír % (ha tudod, pontosabb lesz)</label><input id="pb" type="number" step="0.1" value="${p.bf ?? ""}">
  <label>Aktivitás (az edzéssel és a lépésekkel együtt)</label><select id="pact">${[[1.375, "Enyhe (heti 2–3 edzés, kevés séta)"], [1.55, "Közepes (heti 4 edzés + 8–12k lépés)"], [1.725, "Magas (napi edzés vagy fizikai munka)"]].map(([v, l]) => `<option value="${v}" ${+p.act === v ? "selected" : ""}>${l}</option>`).join("")}</select>
  <label>Deficit</label><select id="pdef">${[[10, "10% – lassú, izomépítésre jobb"], [15, "15%"], [20, "20% – javasolt"], [25, "25% – gyors, nehezebb"]].map(([v, l]) => `<option value="${v}" ${+p.deficit === v ? "selected" : ""}>${l}</option>`).join("")}</select>
  <button class="pri" style="margin-top:14px;width:100%" onclick="saveProfile()">Mentés és célok számítása</button></div>
  ${t ? `<div class="card"><h3>Napi célok</h3><div class="stats"><div class="stat"><span class="mute">Kalória</span><b>${fmt(S.targets.kcal)}</b></div><div class="stat"><span class="mute">Fehérje</span><b>${S.targets.p} g</b></div><div class="stat"><span class="mute">Szénhidrát</span><b>${S.targets.c} g</b></div><div class="stat"><span class="mute">Zsír</span><b>${S.targets.f} g</b></div></div>
   <h3 style="margin-top:14px">Miért ennyi?</h3><div class="why">
   <div><span>1</span><div><b>Alapanyagcsere: ${fmt(t.bmr)} kcal</b><div class="mute">Ennyit éget a tested nyugalomban. ${S.profile.bf ? "A zsírmentes tömegedből számolva (Katch–McArdle)." : "Korból, magasságból, súlyból (Mifflin–St Jeor). Testzsír %-kal pontosabb."}</div></div></div>
   <div><span>2</span><div><b>Napi szükséglet: ${fmt(t.tdee)} kcal</b><div class="mute">${S.profile.tdeeOverride ? "A valós súlytrendedből és kajanaplódból számolva." : `Alapanyagcsere × ${S.profile.act} (edzés + lépések).`}</div></div></div>
   <div><span>3</span><div><b>Cél: ${fmt(S.targets.kcal)} kcal (−${S.profile.deficit}%)</b><div class="mute">Kb. ${r1(t.tdee * S.profile.deficit / 100 * 7 / 7700)} kg fogyás hetente. Ennél nagyobb deficitnél már nehéz izmot építeni.</div></div></div>
   <div><span>4</span><div><b>Makrók</b><div class="mute">Fehérje ${S.profile.bf ? "2,4 g a zsírmentes tömeg minden kg-jára" : "2 g/testsúlykg"} (izommegtartás), zsír 0,8 g/kg (hormonok), a maradék szénhidrát (edzésenergia).</div></div></div></div>
   <div class="row"><div class="grow"><label>Víz (ml)</label><input type="number" value="${S.targets.water}" onchange="S.targets.water=+this.value;save()"></div><div class="grow"><label>Lépés</label><input type="number" value="${S.targets.steps}" onchange="S.targets.steps=+this.value;save()"></div></div></div>` : ""}
  <div class="card"><h3>Beállító kód</h3><div class="mute">Ha kaptál kódot az edződtől, ide másold be, és minden adat beállítódik.</div><div class="row" style="margin-top:8px"><input id="code" placeholder="pl. 93.2-32-184-24-m-1.55-25"><button class="pri sm" onclick="codeOK()">OK</button></div></div>
  <div class="card"><h3>Program</h3><label>Ciklus kezdete (a 6. hét deload)</label><input type="date" value="${S.programStart}" onchange="S.programStart=this.value;save()"></div>
  <div class="card"><h3>Biztonsági mentés</h3><div class="mute">Az adataid csak ezen a telefonon vannak. Havonta ments le egy fájlt (pl. Google Drive-ra), hogy telefoncserénél se vesszen el semmi.</div>
   <div class="row" style="margin-top:10px"><button class="grow" onclick="exportData()">⬇️ Mentés fájlba</button><button class="grow" onclick="$('#imp').click()">⬆️ Visszatöltés</button></div>
   <input type="file" id="imp" accept=".json" style="display:none" onchange="importData(this.files[0])"></div>
  <div class="mute" style="text-align:center;margin:10px 0 20px;font-size:12px">Gyakorlat-ábrák: <a href="https://github.com/bryllim/workout-guide" style="color:inherit">Workout Guide</a> (Bryl Lim) és Everkinetic, <a href="https://creativecommons.org/licenses/by-sa/4.0/" style="color:inherit">CC BY-SA 4.0</a>, átszínezve. Izomtérkép: saját rajz.</div>`;
}
function saveProfile() {
  const p = { sex: $("#ps").value, age: +$("#pa").value, height: +$("#ph").value, weight: +$("#pw").value, bf: +$("#pb").value || null, act: +$("#pact").value, deficit: +$("#pdef").value };
  if (!p.age || !p.height || !p.weight) return toast("Töltsd ki az életkort, magasságot és súlyt");
  if (S.profile?.tdeeOverride && (S.profile.act === p.act)) p.tdeeOverride = S.profile.tdeeOverride;
  const first = !S.profile; S.profile = p; S.startDate ||= today(); const t = calcTargets(p); S.targets = { ...S.targets, kcal: t.kcal, p: t.p, c: t.c, f: t.f };
  if (!day().weight) day().weight = p.weight;
  save(); toast("Célok kiszámolva"); if (first) go("ma"); else render();
}
function exportData() {
  const b = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }), a = document.createElement("a");
  a.href = URL.createObjectURL(b); a.download = `edzo-mentes-${today()}.json`; a.click(); S.lastBackup = today(); save();
}
function importData(f) {
  if (!f) return; const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!d.days || !d.sessions) throw 0; if (!confirm("Felülírja a mostani adatokat. Folytatod?")) return; S = Object.assign(defaults(), d); (S.customEx || []).forEach(e => (EX[e.id] = e)); save(); toast("Visszatöltve"); render(); } catch { toast("Hibás mentésfájl"); } };
  r.readAsText(f);
}

// ---- Modal ----
function modal(html) { closeModal(); const m = document.createElement("div"); m.className = "modal"; m.id = "modal"; m.innerHTML = `<div class="sheet">${html}</div>`; m.onclick = e => { if (e.target === m) closeModal(); }; document.body.appendChild(m); }
function closeModal() { $("#modal")?.remove(); stopScan(); }


function codeOK() { if (applyCode(document.getElementById("code").value)) render(); }
// Beállító kód: "súly-testzsír-magasság-kor-nem-aktivitás-deficit", pl. 93.2-32-184-24-m-1.55-25
function applyCode(code) {
  const m = String(code || "").trim().split(/[-_ ]/);
  const [w, bf, h, age, sex, act, def] = m; const n = x => parseFloat(String(x).replace(",", "."));
  if (m.length < 7 || !n(w) || !n(h) || !n(age)) { toast("Hibás kód"); return false; }
  const p = { sex: sex === "f" ? "f" : "m", age: n(age), height: n(h), weight: n(w), bf: n(bf) || null, act: n(act) || 1.55, deficit: n(def) || 20 };
  S.profile = p; S.startDate ||= today(); const t = calcTargets(p); S.targets = { ...S.targets, kcal: t.kcal, p: t.p, c: t.c, f: t.f };
  day().weight = p.weight; save(); toast(`Beállítva: ${fmt(t.kcal)} kcal, ${t.p} g fehérje`); return true;
}
if (location.hash.startsWith("#kod=")) { applyCode(decodeURIComponent(location.hash.slice(5))); history.replaceState(null, "", location.pathname); S.tab = "beall"; }
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
render();
