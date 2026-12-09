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
  const prot = Math.round(p.weight * 2), fat = Math.round(p.weight * 0.8);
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
const TABS = [["ma", "🏠", "Ma"], ["edzes", "🏋️", "Edzés"], ["kaja", "🍽️", "Kaja"], ["halad", "📈", "Haladás"], ["beall", "⚙️", "Beállítás"]];
function go(t) { S.tab = t; save(); render(); scrollTo(0, 0); }
function render() {
  if (!S.profile && S.tab !== "beall") S.tab = "beall";
  $("#nav").innerHTML = TABS.map(([k, i, l]) => `<button class="${S.tab === k ? "on" : ""}" onclick="go('${k}')"><span>${i}</span>${l}</button>`).join("");
  $("#app").innerHTML = { ma: vToday, edzes: vWorkout, kaja: vFood, halad: vProgress, beall: vSettings }[S.tab]();
  renderTimer();
}

// ---- MA ----
function vToday() {
  const d = day(), t = S.targets, f = sumFoods(today());
  const ws = weekStart(today()), gymWeek = S.sessions.filter(s => s.date >= ws).length;
  const next = PROGRAM[S.nextIdx % 4];
  const cw = cycleWeek();
  return `<h1>Szia! 👋</h1>
  <div class="card"><div class="row between"><div><h3>${S.active ? "Folyamatban: " + esc(S.active.name) : "Következő edzés: " + next.name}</h3>
    <div class="mute">Ezen a héten: ${gymWeek} / ${t.gym} edzés · ciklus ${cw}. hét${cw === 6 ? " (deload)" : ""}</div></div>
    <button class="pri" onclick="go('edzes')">${S.active ? "Folytatás" : "Indítás"}</button></div></div>
  <div class="card"><div class="row between"><h3>Kalória</h3><span class="mute">${fmt(f.kcal)} / ${fmt(t.kcal)} kcal</span></div>${bar(f.kcal, t.kcal)}
    <div class="row" style="margin-top:10px;gap:14px">${[["Fehérje", f.p, t.p], ["Szénhidrát", f.c, t.c], ["Zsír", f.f, t.f]].map(([n, v, m]) => `<div class="grow"><div class="mute">${n}</div><b>${Math.round(v)}</b><span class="mute">/${m} g</span>${bar(v, m)}</div>`).join("")}</div>
    <button class="sm" style="margin-top:12px" onclick="go('kaja')">+ Étel hozzáadása</button></div>
  <div class="card"><div class="row between"><h3>💧 Víz</h3><span class="mute">${r1((d.water || 0) / 1000)} / ${t.water / 1000} L</span></div>${bar(d.water || 0, t.water)}
    <div class="row" style="margin-top:10px"><button class="sm" onclick="water(-250)">−250</button><button class="sm grow" onclick="water(250)">+250 ml</button><button class="sm grow" onclick="water(500)">+500 ml</button></div></div>
  <div class="card"><div class="row between"><h3>👟 Lépés</h3><span class="mute">cél: 8–12 ezer</span></div>${bar(d.steps || 0, t.steps)}
    <div class="row" style="margin-top:10px"><input type="number" inputmode="numeric" placeholder="pl. 9500" value="${d.steps ?? ""}" onchange="setDay('steps',this.value)"></div></div>
  <div class="card"><div class="row between"><h3>⚖️ Reggeli testsúly</h3><span class="mute">${trendText()}</span></div>
    <div class="row" style="margin-top:8px"><input type="number" inputmode="decimal" step="0.1" placeholder="kg, ébredés után" value="${d.weight ?? ""}" onchange="setDay('weight',this.value)"></div></div>
  ${weekScore()}`;
}
function water(n) { const d = day(); d.water = Math.max(0, (d.water || 0) + n); save(); render(); }
function setDay(f, v) { const d = day(); d[f] = v === "" ? undefined : parseFloat(String(v).replace(",", ".")); save(); render(); }
function trendText() {
  const a = avgWeight(today(), 7), b = avgWeight(addDays(today(), -7), 7);
  if (!a) return "";
  return `7 napos átlag: ${a} kg${b ? ` (${a - b > 0 ? "+" : ""}${r1(a - b)})` : ""}`;
}
function avgWeight(end, n) { const v = []; for (let i = 0; i < n; i++) { const w = S.days[addDays(end, -i)]?.weight; if (w) v.push(w); } return v.length ? r1(v.reduce((a, b) => a + b, 0) / v.length) : null; }
function weekScore() {
  const wk = weekStart(today()), ws = S.startDate && S.startDate > wk ? S.startDate : wk; const n = Math.floor((new Date(today()) - new Date(ws)) / 864e5) + 1;
  let pts = 0, max = 0;
  for (let i = 0; i < n; i++) { const d = S.days[addDays(ws, i)] || {}; max += 3; if ((d.steps || 0) >= 8000) pts++; if ((d.water || 0) >= S.targets.water * 0.9) pts++; const k = sumFoods(addDays(ws, i)).kcal; if (k > 0 && k <= S.targets.kcal * 1.05) pts++; }
  const gym = S.sessions.filter(s => s.date >= ws).length; pts += gym * 2; max += Math.max(1, Math.round(S.targets.gym * (8 - Math.max(1, 8 - n)) / 7)) * 2; pts = Math.min(pts, max);
  const p = Math.round((pts / max) * 100);
  return `<div class="card"><h3>Heti teljesítés: ${p}%</h3><div class="mute">Nem kell tökéletesnek lenni: a heti 80% felett már nagyon jól haladsz. Egy kihagyott nap nem nulláz le semmit.</div>${bar(pts, max)}</div>`;
}

// ---- EDZÉS ----
let wView = "today";
function vWorkout() {
  const seg = `<div class="seg">${[["today", "Mai edzés"], ["prog", "Program"], ["lib", "Könyvtár"], ["hist", "Napló"]].map(([k, l]) => `<button class="${wView === k ? "on" : ""}" onclick="wView='${k}';render()">${l}</button>`).join("")}</div>`;
  return `<h1>Edzés</h1>${seg}${{ today: wToday, prog: wProg, lib: wLib, hist: wHist }[wView]()}`;
}
function wToday() {
  if (!S.active) {
    const cw = cycleWeek();
    return `<div class="card"><h3>Válaszd ki a mai edzést</h3>${cw === 6 ? `<div class="mute" style="color:var(--warn)">6. hét: deload. Fele annyi sorozat, kb. 10%-kal kisebb súly.</div>` : ""}
    <div class="list">${PROGRAM.map((p, i) => `<div class="row between"><div><b>${p.name}</b>${i === S.nextIdx % 4 ? ' <span class="tag acc">következő</span>' : ""}<div class="mute">${p.items.map((_, j) => exOf(p.key, j).name).slice(0, 3).join(", ")}…</div></div><button class="${i === S.nextIdx % 4 ? "pri" : ""} sm" onclick="startWorkout(${i})">Indítás</button></div>`).join("")}</div></div>`;
  }
  const a = S.active, mins = Math.round((Date.now() - a.start) / 6e4);
  return `<div class="row between"><h2 style="margin:0">${esc(a.name)}</h2><span class="mute">${mins} perc</span></div>
  ${a.ex.map((e, i) => exCard(e, i)).join("")}
  <div class="row" style="margin:16px 0"><button class="danger" onclick="cancelWorkout()">Elvetés</button><button class="pri grow" onclick="finishWorkout()">Edzés befejezése ✓</button></div>`;
}
function suggest(item, ex) {
  const last = lastPerf(ex.id); if (!last) return null;
  const done = last.sets.filter(s => s.done); if (!done.length) return null;
  const kg = Math.max(...done.map(s => s.kg || 0));
  const allTop = done.length >= item.sets && done.every(s => s.reps >= item.max);
  const inc = ex.type === "c" && LOWER.includes(ex.muscle) ? 5 : 2.5;
  return { kg: allTop && kg > 0 ? kg + inc : kg, up: allTop && kg > 0, last: done.map(s => `${s.kg || 0}×${s.reps}`).join(", ") };
}
function exCard(e, i) {
  const ex = EX[e.id], secs = SECONDS_EXERCISES.includes(e.id);
  const sg = e.sug;
  return `<div class="card"><div class="row between"><div><b>${e.ss ? `<span class="tag acc">SS-${e.ss}</span>` : ""}${esc(ex.name)}</b>
    <div class="mute">${e.sets.length} × ${e.min}–${e.max}${secs ? " mp" : ""} · ${ex.muscle}</div></div>
    <button class="ghost sm" onclick="openSwap(${i})">Csere</button></div>
    ${sg ? `<div class="mute" style="margin-top:4px">Legutóbb: ${sg.last}${sg.up ? ` · <span style="color:var(--acc)">Emelj: ${sg.kg} kg</span>` : ""}</div>` : ""}
    <div class="set mute" style="margin-top:8px"><span class="n">#</span><span class="n">kg</span><span class="n">${secs ? "mp" : "ism."}</span><span></span></div>
    ${e.sets.map((s, j) => `<div class="set"><span class="n">${j + 1}</span>
      <input type="number" inputmode="decimal" step="0.5" value="${s.kg ?? ""}" placeholder="${sg ? sg.kg : "kg"}" onchange="setSet(${i},${j},'kg',this.value)">
      <input type="number" inputmode="numeric" value="${s.reps ?? ""}" placeholder="${e.max}" onchange="setSet(${i},${j},'reps',this.value)">
      <button class="chk ${s.done ? "on" : ""}" onclick="doneSet(${i},${j})">✓</button></div>${s.pr ? '<div class="pr" style="margin-left:34px">🏆 Új rekord!</div>' : ""}`).join("")}
    <div class="row" style="margin-top:6px"><button class="ghost sm" onclick="addSet(${i})">+ sorozat</button>${e.sets.length > 1 ? `<button class="ghost sm" onclick="delSet(${i})">− sorozat</button>` : ""}
    <span class="grow"></span><button class="ghost sm" onclick="showTip('${e.id}')">Technika</button></div></div>`;
}
function startWorkout(i) {
  const p = PROGRAM[i], deload = cycleWeek() === 6;
  S.active = { idx: i, key: p.key, name: p.name, start: Date.now(), date: today(), ex: p.items.map((it, j) => {
    const ex = exOf(p.key, j), item = { sets: it[1], min: it[2], max: it[3] };
    const sg = suggest(item, ex); const n = deload ? Math.max(1, Math.ceil(it[1] / 2)) : it[1];
    const kg = sg ? (deload ? Math.round(sg.kg * 0.9 / 2.5) * 2.5 : sg.kg) : undefined;
    return { id: ex.id, slot: j, min: it[2], max: it[3], ss: it[4], sug: sg && deload ? { ...sg, kg, up: false } : sg, sets: Array.from({ length: n }, () => ({ kg, done: false })) };
  }) };
  save(); render();
}
function setSet(i, j, f, v) {
  const sets = S.active.ex[i].sets, val = v === "" ? undefined : parseFloat(v.replace(",", "."));
  const old = sets[j][f]; sets[j][f] = val;
  if (f === "kg") for (let k = j + 1; k < sets.length; k++) if (!sets[k].done && (sets[k].kg == null || sets[k].kg === old)) sets[k].kg = val;
  save(); render();
}
function doneSet(i, j) {
  const e = S.active.ex[i], s = e.sets[j];
  s.done = !s.done;
  if (s.done) {
    if (s.reps == null) s.reps = e.max;
    if (s.kg == null && e.sug) s.kg = e.sug.kg;
    const best = bestE1(e.id); s.pr = s.kg > 0 && best > 0 && e1rm(s.kg, s.reps) > best;
    const ex = EX[e.id]; let rest = ex.type === "c" ? (e.slot === 0 ? 150 : 120) : 75;
    const partner = e.ss && S.active.ex.find((x, k) => k !== i && x.ss === e.ss);
    if (partner && e.ss && S.active.ex.indexOf(partner) > i) rest = 15;
    startTimer(rest);
  } else s.pr = false;
  save(); render();
}
function addSet(i) { const e = S.active.ex[i]; const l = e.sets[e.sets.length - 1]; e.sets.push({ kg: l?.kg, done: false }); save(); render(); }
function delSet(i) { S.active.ex[i].sets.pop(); save(); render(); }
function finishWorkout() {
  const a = S.active; const doneSets = a.ex.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  if (!doneSets && !confirm("Egy sorozatot sem jelöltél késznek. Biztosan befejezed?")) return;
  S.sessions.push({ date: a.date, key: a.key, name: a.name, mins: Math.round((Date.now() - a.start) / 6e4), ex: a.ex.map(e => ({ id: e.id, sets: e.sets.filter(s => s.done).map(s => ({ kg: s.kg || 0, reps: s.reps || 0, done: true })) })) });
  S.nextIdx = a.idx + 1; S.active = null; stopTimer(); save();
  toast(`Szép munka! ${doneSets} sorozat kész 💪`); render();
}
function cancelWorkout() { if (confirm("Elveted a mai edzést? A beírt adatok elvesznek.")) { S.active = null; stopTimer(); save(); render(); } }

// Csere
function openSwap(i) {
  const e = S.active.ex[i], m = EX[e.id].muscle;
  const opts = Object.values(EX).filter(x => x.muscle === m && x.id !== e.id);
  modal(`<h3>Csere: ${esc(EX[e.id].name)}</h3><div class="mute">Ugyanerre az izomra (${m}) ható gyakorlatok</div>
  <div class="list">${opts.map(x => `<div class="row between"><div>${esc(x.name)}<div class="mute">${x.equip}</div></div><div class="row"><button class="sm" onclick="doSwap(${i},'${x.id}',false)">Csak ma</button><button class="sm pri" onclick="doSwap(${i},'${x.id}',true)">Végleg</button></div></div>`).join("")}</div>`);
}
function doSwap(i, id, perm) {
  const e = S.active.ex[i]; e.id = id; const sg = suggest({ sets: e.sets.length, min: e.min, max: e.max }, EX[id]); e.sug = sg;
  e.sets = e.sets.map(() => ({ kg: sg?.kg, done: false }));
  if (perm) S.swaps[S.active.key + ":" + e.slot] = id;
  closeModal(); save(); render();
}
function showTip(id) { const x = EX[id]; modal(`<h3>${esc(x.name)}</h3><div class="mute">${x.muscle} · ${x.equip} · ${x.type === "c" ? "összetett" : "izolációs"}</div><p>${esc(x.tip)}</p><button onclick="closeModal()">Bezár</button>`); }

function wProg() {
  return PROGRAM.map(p => `<div class="card"><h3>${p.name}</h3><div class="list">${p.items.map((it, j) => { const x = exOf(p.key, j); const sw = S.swaps[p.key + ":" + j];
    return `<div class="row between"><div>${it[4] ? `<span class="tag acc">SS-${it[4]}</span>` : ""}${esc(x.name)} <span class="mute">${it[1]}×${it[2]}–${it[3]}</span>${sw ? '<div class="mute">(cserélve)</div>' : ""}</div>${sw ? `<button class="ghost sm" onclick="unswap('${p.key}',${j})">Eredeti</button>` : ""}</div>`; }).join("")}</div></div>`).join("")
    + `<div class="card mute">Szabályok: 1–3 ismétlés tartalékkal dolgozz. Ha minden sorozatban eléred a tartomány tetejét, az app következő alkalommal emelést javasol. Minden 6. hét könnyített (deload).</div>`;
}
function unswap(k, j) { delete S.swaps[k + ":" + j]; save(); render(); }

let libFilter = "";
function wLib() {
  const list = Object.values(EX).filter(x => !libFilter || x.muscle === libFilter);
  return `<div class="row wrap" style="margin-bottom:10px"><span class="tag ${!libFilter ? "acc" : ""}" onclick="libFilter='';render()">mind</span>${MUSCLES.map(m => `<span class="tag ${libFilter === m ? "acc" : ""}" onclick="libFilter='${m}';render()">${m}</span>`).join("")}</div>
  <div class="card list">${list.map(x => { const b = bestE1(x.id); return `<div onclick="showTip('${x.id}')"><b>${esc(x.name)}</b><div class="mute">${x.muscle} · ${x.equip}${b ? ` · becsült 1RM: ${r1(b)} kg` : ""}</div></div>`; }).join("")}</div>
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

// ---- Pihenő-számláló ----
let T = null;
function startTimer(sec) { T = { end: Date.now() + sec * 1000 }; tick(); }
function stopTimer() { T = null; renderTimer(); }
function tick() { renderTimer(); if (!T) return; if (Date.now() >= T.end) { navigator.vibrate?.([300, 150, 300]); T = null; renderTimer(); toast("Pihenő vége, jöhet a következő sorozat!"); return; } setTimeout(tick, 500); }
function renderTimer() {
  let el = $("#timer"); if (!T) { el?.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "timer"; el.className = "timer"; document.body.appendChild(el); }
  const s = Math.max(0, Math.ceil((T.end - Date.now()) / 1000));
  el.innerHTML = `<span>⏱ Pihenő: ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</span><span class="row"><button class="sm" onclick="T.end+=30000;renderTimer()">+30</button><button class="sm" onclick="stopTimer()">Kihagy</button></span>`;
}

// ---- KAJA ----
let foodDay = null;
function vFood() {
  const k = foodDay || today(), d = day(k), f = sumFoods(k), t = S.targets;
  const recent = S.foods.slice().sort((a, b) => (b.used || 0) - (a.used || 0)).slice(0, 12);
  return `<div class="row between"><button class="ghost" onclick="foodDay=addDays('${k}',-1);render()">‹</button><h1 style="margin:0">${k === today() ? "Ma" : k}</h1><button class="ghost" onclick="foodDay=addDays('${k}',1);render()" ${k >= today() ? "disabled" : ""}>›</button></div>
  <div class="card"><div class="row between"><b>${fmt(f.kcal)} / ${fmt(t.kcal)} kcal</b><span class="mute">maradt: ${fmt(t.kcal - f.kcal)}</span></div>${bar(f.kcal, t.kcal)}
   <div class="mute" style="margin-top:6px">F ${Math.round(f.p)}/${t.p} g · Sz ${Math.round(f.c)}/${t.c} g · Zs ${Math.round(f.f)}/${t.f} g</div></div>
  <div class="row" style="margin-bottom:12px"><button class="pri grow" onclick="openAddFood()">+ Étel</button><button class="grow" onclick="openScan()">📷 Vonalkód</button></div>
  ${recent.length ? `<h2>Gyakori ételek</h2><div class="row wrap">${recent.map(x => `<span class="tag" onclick="quickFood(${S.foods.indexOf(x)})">${esc(x.name)} · ${x.lastG || 100} g</span>`).join("")}</div>` : ""}
  <h2>Napló</h2><div class="card list">${d.foods.length ? d.foods.map((x, i) => `<div class="row between"><div>${esc(x.name)} <span class="mute">${x.g} g</span><div class="mute">${fmt(x.kcal)} kcal · F ${r1(x.p)} · Sz ${r1(x.c)} · Zs ${r1(x.f)}</div></div><button class="ghost danger" onclick="delFood('${k}',${i})">✕</button></div>`).join("") : '<div class="mute">Még üres.</div>'}</div>`;
}
function delFood(k, i) { S.days[k].foods.splice(i, 1); save(); render(); }
function openAddFood(pre = {}) {
  modal(`<h3>Étel hozzáadása</h3>
  <label>Keresés (Open Food Facts) vagy saját név</label><div class="row"><input id="fn" value="${esc(pre.name || "")}" placeholder="pl. zabpehely, csirkemell"><button class="sm" onclick="searchFood()">🔍</button></div>
  <div id="fres"></div>
  <div class="mute" style="margin-top:10px">Tápérték 100 g-ra:</div>
  <div class="row"><div class="grow"><label>kcal</label><input id="fk" type="number" inputmode="decimal" value="${pre.kcal ?? ""}"></div><div class="grow"><label>Fehérje</label><input id="fp" type="number" inputmode="decimal" value="${pre.p ?? ""}"></div></div>
  <div class="row"><div class="grow"><label>Szénhidrát</label><input id="fc" type="number" inputmode="decimal" value="${pre.c ?? ""}"></div><div class="grow"><label>Zsír</label><input id="ff" type="number" inputmode="decimal" value="${pre.f ?? ""}"></div></div>
  <label>Mennyiség (g)</label><input id="fg" type="number" inputmode="decimal" value="${pre.lastG || 100}">
  <input id="fb" type="hidden" value="${esc(pre.barcode || "")}">
  <div class="row" style="margin-top:14px"><button onclick="closeModal()">Mégse</button><button class="pri grow" onclick="saveFood()">Hozzáadás</button></div>`);
}
const num = id => parseFloat(($(id).value || "0").replace(",", ".")) || 0;
function saveFood() {
  const name = $("#fn").value.trim(); if (!name) return toast("Adj meg egy nevet");
  const per = { name, kcal: num("#fk"), p: num("#fp"), c: num("#fc"), f: num("#ff"), barcode: $("#fb").value }, g = num("#fg") || 100;
  logFood(per, g); closeModal();
}
function logFood(per, g) {
  const k = foodDay || today(), m = g / 100;
  day(k).foods.push({ name: per.name, g, kcal: per.kcal * m, p: per.p * m, c: per.c * m, f: per.f * m });
  let s = S.foods.find(x => x.name.toLowerCase() === per.name.toLowerCase());
  if (!s) { s = { ...per }; S.foods.push(s); } else Object.assign(s, { kcal: per.kcal, p: per.p, c: per.c, f: per.f });
  s.used = (s.used || 0) + 1; s.lastG = g; save(); render(); toast(`${per.name} hozzáadva`);
}
function quickFood(i) { openAddFood(S.foods[i]); }
async function searchFood() {
  const q = $("#fn").value.trim(); if (!q) return; const box = $("#fres"); box.innerHTML = '<div class="mute">Keresés…</div>';
  const local = S.foods.filter(x => x.name.toLowerCase().includes(q.toLowerCase()));
  try {
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=15&fields=product_name,brands,nutriments,code`);
    const j = await r.json(); window._fr = [...local.map(x => ({ ...x, src: "saját" })), ...(j.products || []).map(offMap).filter(Boolean)];
  } catch { window._fr = local.map(x => ({ ...x, src: "saját" })); }
  box.innerHTML = window._fr.length ? `<div class="list">${window._fr.map((x, i) => `<div onclick="pickFood(${i})"><b>${esc(x.name)}</b><div class="mute">${Math.round(x.kcal)} kcal · F ${r1(x.p)} · Sz ${r1(x.c)} · Zs ${r1(x.f)} /100 g ${x.src ? "· " + x.src : ""}</div></div>`).join("")}</div>` : '<div class="mute">Nincs találat. Írd be kézzel a tápértéket a csomagolásról.</div>';
}
function offMap(p) {
  const n = p.nutriments || {}; const kcal = n["energy-kcal_100g"] ?? (n["energy_100g"] ? n["energy_100g"] / 4.184 : null);
  if (kcal == null || !p.product_name) return null;
  return { name: p.product_name + (p.brands ? ` (${p.brands.split(",")[0]})` : ""), kcal: +kcal, p: +(n.proteins_100g || 0), c: +(n.carbohydrates_100g || 0), f: +(n.fat_100g || 0), barcode: p.code };
}
function pickFood(i) { const x = window._fr[i]; ["fn", "fk", "fp", "fc", "ff"].forEach((id, j) => ($("#" + id).value = j ? r1([x.kcal, x.p, x.c, x.f][j - 1]) : x.name)); $("#fb").value = x.barcode || ""; $("#fres").innerHTML = ""; if (x.lastG) $("#fg").value = x.lastG; }
async function lookupBarcode(code) {
  const own = S.foods.find(x => x.barcode === code); if (own) return openAddFood(own);
  toast("Keresés: " + code);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,code`);
    const j = await r.json(); const m = j.product && offMap({ ...j.product, code });
    if (m) return openAddFood(m);
  } catch {}
  toast("Nem találtam, add meg kézzel"); openAddFood({ barcode: code });
}
let stream = null;
async function openScan() {
  modal(`<h3>Vonalkód</h3><video id="vid" playsinline muted></video><div class="mute" id="scanmsg" style="margin:8px 0">Tartsd a kamerát a vonalkódra.</div>
  <label>Vagy írd be a számot</label><div class="row"><input id="bc" inputmode="numeric"><button class="pri sm" onclick="closeModal();lookupBarcode($('#bc').value.trim())">Keres</button></div>
  <button style="margin-top:12px" onclick="closeModal()">Bezár</button>`);
  if (!("BarcodeDetector" in window)) { $("#vid").style.display = "none"; $("#scanmsg").textContent = "Ez a böngésző nem támogatja a kamerás olvasást (iPhone-on ez gyakori). Írd be a vonalkód számát."; return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const v = $("#vid"); v.srcObject = stream; await v.play();
    const det = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
    const loop = async () => { if (!stream) return; try { const c = await det.detect(v); if (c.length) { const code = c[0].rawValue; closeModal(); return lookupBarcode(code); } } catch {} requestAnimationFrame(loop); };
    loop();
  } catch { $("#scanmsg").textContent = "A kamerát nem sikerült elindítani. Írd be a számot."; }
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
  return `<h1>${S.profile ? "Beállítások" : "Üdv az Edzőben! 💪"}</h1>${S.profile ? "" : '<div class="card mute">Add meg az adataidat, és az app kiszámolja a napi kalória- és makrócélodat.</div>'}
  <div class="card"><h3>Adataid</h3>
  <div class="row"><div class="grow"><label>Nem</label><select id="ps"><option value="m" ${p.sex === "m" ? "selected" : ""}>férfi</option><option value="f" ${p.sex === "f" ? "selected" : ""}>nő</option></select></div><div class="grow"><label>Életkor</label><input id="pa" type="number" value="${p.age}"></div></div>
  <div class="row"><div class="grow"><label>Magasság (cm)</label><input id="ph" type="number" value="${p.height}"></div><div class="grow"><label>Testsúly (kg)</label><input id="pw" type="number" step="0.1" value="${p.weight}"></div></div>
  <label>Testzsír % (ha tudod, pontosabb lesz)</label><input id="pb" type="number" step="0.1" value="${p.bf ?? ""}">
  <label>Aktivitás (az edzéssel és a lépésekkel együtt)</label><select id="pact">${[[1.375, "Enyhe (heti 2–3 edzés, kevés séta)"], [1.55, "Közepes (heti 4 edzés + 8–12k lépés)"], [1.725, "Magas (napi edzés vagy fizikai munka)"]].map(([v, l]) => `<option value="${v}" ${+p.act === v ? "selected" : ""}>${l}</option>`).join("")}</select>
  <label>Deficit</label><select id="pdef">${[[10, "10% – lassú, izomépítésre jobb"], [15, "15%"], [20, "20% – javasolt"], [25, "25% – gyors, nehezebb"]].map(([v, l]) => `<option value="${v}" ${+p.deficit === v ? "selected" : ""}>${l}</option>`).join("")}</select>
  <button class="pri" style="margin-top:14px;width:100%" onclick="saveProfile()">Mentés és célok számítása</button></div>
  ${t ? `<div class="card"><h3>Napi célok</h3><div class="stats"><div class="stat"><span class="mute">Kalória</span><b>${fmt(S.targets.kcal)}</b></div><div class="stat"><span class="mute">Fehérje</span><b>${S.targets.p} g</b></div><div class="stat"><span class="mute">Szénhidrát</span><b>${S.targets.c} g</b></div><div class="stat"><span class="mute">Zsír</span><b>${S.targets.f} g</b></div></div>
   <div class="mute" style="margin-top:8px">Alapanyagcsere ~${fmt(t.bmr)} kcal, becsült napi szükséglet ~${fmt(t.tdee)} kcal${S.profile.tdeeOverride ? " (valós adataidból)" : ""}. Várható fogyás ~${r1(t.tdee * S.profile.deficit / 100 * 7 / 7700)} kg/hét.</div>
   <div class="row"><div class="grow"><label>Víz (ml)</label><input type="number" value="${S.targets.water}" onchange="S.targets.water=+this.value;save()"></div><div class="grow"><label>Lépés</label><input type="number" value="${S.targets.steps}" onchange="S.targets.steps=+this.value;save()"></div></div></div>` : ""}
  <div class="card"><h3>Program</h3><label>Ciklus kezdete (a 6. hét deload)</label><input type="date" value="${S.programStart}" onchange="S.programStart=this.value;save()"></div>
  <div class="card"><h3>Biztonsági mentés</h3><div class="mute">Az adataid csak ezen a telefonon vannak. Havonta ments le egy fájlt (pl. Google Drive-ra), hogy telefoncserénél se vesszen el semmi.</div>
   <div class="row" style="margin-top:10px"><button class="grow" onclick="exportData()">⬇️ Mentés fájlba</button><button class="grow" onclick="$('#imp').click()">⬆️ Visszatöltés</button></div>
   <input type="file" id="imp" accept=".json" style="display:none" onchange="importData(this.files[0])"></div>`;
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
function closeModal() { $("#modal")?.remove(); if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
render();
