/* app.js — the screens.
   How it works:
   - render() draws the current screen into <main id="view">.
   - Inputs have data-bind="where|path" and save themselves on every key press.
       d|DATE|path  → the day record of DATE
       s|path       → settings
       m|key        → monthly test results
       b|key        → baselines (in settings)
   - Buttons have data-action="..." and are handled in onClick(). */

const UI = {
  tab: "lyoum",          // lyoum | simana | tests | brnamaj
  date: todayStr(),      // day shown in Lyoum
  week: null,            // Saturday of the week shown in Simana
  detail: null           // open page: { kind, id } or null
};

/* ================= Small helpers ================= */
const $ = sel => document.querySelector(sel);
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2200);
}

// Read / write a value from a data-bind string
function bindRoot(bind) {
  const parts = bind.split("|");
  switch (parts[0]) {
    case "d": return { obj: Store.day(parts[1]), path: parts[2], date: parts[1] };
    case "s": return { obj: Store.settings, path: parts[1] };
    case "m": return { obj: Store.data.monthly, path: parts[1] };
    case "b": return { obj: Store.settings.baselines, path: parts[1] };
  }
}
function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function setPath(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  keys.slice(0, -1).forEach((k, i) => {
    if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    o = o[k];
  });
  o[keys[keys.length - 1]] = value;
}
function getBound(bind) {
  const parts = bind.split("|");
  if (parts[0] === "d") return getPath(Store.peekDay(parts[1]), parts[2]); // reading never creates a day
  const r = bindRoot(bind);
  return getPath(r.obj, r.path);
}
function setBound(bind, value) {
  const r = bindRoot(bind);
  // Training data remembers which training week it was done in
  if (r.date && r.path.startsWith("training.")) {
    const w = trainingWeekFor(r.date);
    setPath(r.obj, "training.week", w);
  }
  // Tracking data remembers the planned time and the task name
  const tm = r.date && r.path.match(/^track\.(\w+)\./);
  if (tm) {
    const it = buildDay(r.date).find(x => x.id === tm[1]);
    if (it) { setPath(r.obj, "track." + it.id + ".plan", it.time); setPath(r.obj, "track." + it.id + ".task", taskName(it)); }
  }
  setPath(r.obj, r.path, value);
  snapshotTimes();
  Store.save();
}

// HTML for inputs that save themselves
function inp(bind, opts = {}) {
  const v = getBound(bind);
  const type = opts.type || "text";
  const extra = (opts.min != null ? ` min="${opts.min}"` : "") + (opts.max != null ? ` max="${opts.max}"` : "") +
    (opts.step != null ? ` step="${opts.step}"` : "") + (opts.ph != null ? ` placeholder="${esc(opts.ph)}"` : "") +
    (type === "number" ? ` inputmode="decimal"` : "") + (opts.rerender ? ` data-rerender="1"` : "");
  return `<input class="inp ${opts.cls || ""}" type="${type}" data-bind="${esc(bind)}" value="${esc(v)}"${extra}>`;
}
function area(bind, ph) {
  return `<textarea class="inp" rows="2" data-bind="${esc(bind)}" placeholder="${esc(ph || "")}">${esc(getBound(bind))}</textarea>`;
}
function field(label, html) { return `<label class="field"><span>${esc(label)}</span>${html}</label>`; }
// A toggle button that flips true/false
function tog(bind, label, cls) {
  const on = !!getBound(bind);
  return `<button class="tog ${on ? "on" : ""} ${cls || ""}" data-action="tog" data-bind="${esc(bind)}" aria-pressed="${on}"><span class="box">${on ? "✓" : ""}</span>${label ? `<span>${esc(label)}</span>` : ""}</button>`;
}
// A row of choice buttons (sets one value)
function choices(bind, list, cls) {
  const cur = getBound(bind);
  return `<div class="choices ${cls || ""}">` + list.map(([v, label]) =>
    `<button class="choice ${String(cur) === String(v) ? "on" : ""}" data-action="setv" data-bind="${esc(bind)}" data-v="${esc(v)}">${esc(label)}</button>`).join("") + `</div>`;
}
function stepper(bind, step) {
  return `<div class="stepper"><button class="btn" data-action="inc" data-bind="${esc(bind)}" data-step="-${step}" aria-label="−">−</button>${inp(bind, { type: "number", min: 0 })}<button class="btn" data-action="inc" data-bind="${esc(bind)}" data-step="${step}" aria-label="+">+</button></div>`;
}
function card(title, body, cls) { return `<section class="card ${cls || ""}">${title ? `<h2>${esc(title)}</h2>` : ""}${body}</section>`; }
function ytLink(label, query) {
  const url = "https://www.youtube.com/results?search_query=" + encodeURIComponent(query);
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
}

/* ================= Small line chart (inline SVG) ================= */
function lineChart(points, unit) {
  if (points.length === 0) return `<p class="muted">Ma kayn 7tta qiyas bach.</p>`;
  const W = 320, H = 140, P = 28;
  const ys = points.map(p => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const x = i => points.length === 1 ? W / 2 : P + i * (W - 2 * P) / (points.length - 1);
  const y = v => H - P - (v - min) / (max - min) * (H - 2 * P);
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="chart">
    <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" class="axis"/>
    <polyline points="${line}" class="line"/>
    ${points.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="4" class="dot"/>
      <text x="${x(i).toFixed(1)}" y="${(y(p.y) - 9).toFixed(1)}" class="val">${esc(p.y)}</text>
      <text x="${x(i).toFixed(1)}" y="${H - 8}" class="lab">${esc(p.label)}</text>`).join("")}
  </svg><p class="muted small">${esc(unit)}</p>`;
}

/* ================= Derived texts (updated while typing) ================= */
const DERIVED = {
  wakeInfo(date) {
    const day = Store.peekDay(date), pt = prayerTimes(date), ok = wakeOnTime(date), h = sleepHours(day);
    let s = pt && pt.fajr ? "Fajr: " + pt.fajr : PROGRAM.noCityText;
    if (ok === true) s += " · Fe9t qbel l-fajr ✓";
    if (ok === false) s += " · Ma fe9tich qbel l-fajr ✗";
    if (h != null) s += " · N3est " + round1(h) + " h";
    return s;
  },
  reasonNeed(date) { return needsReason(date) ? "Khassek tkteb s-sabab bach n-nhar ysdd." : ""; },
  // Reminder: the task was done but its number (minutes or pages) is still empty
  needCount(arg) {
    const [date, id] = arg.split("|");
    const it = buildDay(date).find(x => x.id === id);
    const when = ((Store.peekDay(date).track || {})[id] || {}).when;
    return it && (when === "ontime" || when === "late") && !itemDone(it, date) ? "Kteb l-3adad lfo9 bach yt7seb." : "";
  },
  projTotal(date) { return "Total dyal lyoum: " + projectMinutes(Store.peekDay(date)) + " d"; },
  reactAvg(date) { const a = reactionAvg(Store.peekDay(date)); return "Moyenne: " + (a == null ? "-" : a + " ms"); },
  techTotal(date) { const t = techTotal(Store.peekDay(date)); return "Total: " + (t == null ? "-" : t) + "/10"; },
  report(start) { return buildReport(start); },
  farq(key) { const t = PROGRAM.monthlyTests.find(x => x.key === key); return "Farq: " + diffText(baselineValue(t), nowValue(t)); }
};
function derived(name, arg) { return `<span data-derived="${name}" data-arg="${esc(arg)}">${esc(DERIVED[name](arg))}</span>`; }
function refreshDerived() {
  document.querySelectorAll("[data-derived]").forEach(el => { el.textContent = DERIVED[el.dataset.derived](el.dataset.arg); });
}

/* ================= Screen: Lyoum ================= */
function dayTypeText(date) {
  if (isNoClass(date)) return "Bla qraya";
  return Store.settings.classTime === "sba7" ? "Qraya f s-sba7" : "Qraya f l-3chiya";
}
function weekText(date) {
  const idx = dayIndex(date);
  const w = programWeek(date);
  let s;
  if (idx < 1) s = "Qbel l-brnamaj (kaybda " + shortDate(PROGRAM.startDate) + ")";
  else if (idx > PROGRAM.totalDays) s = "Nhar " + idx + " · men ba3d l-brnamaj (S" + PROGRAM.afterEndTraining + ")";
  else s = "Nhar " + idx + "/" + PROGRAM.totalDays + " · " + (w ? w.label : "");
  const tw = trainingWeekFor(date);
  if (tw !== calendarTraining(date)) s += " · Tadrib S" + tw;
  return s;
}
// " · 8/10" after a value when the focus was rated
function focusText(it, date) {
  const f = num(((Store.peekDay(date).track || {})[it.id] || {}).focus);
  return f == null ? "" : " · " + f + "/10";
}
function itemStatus(it, date) {
  const day = Store.peekDay(date);
  const b = p => "d|" + date + "|" + p;
  switch (it.type) {
    case "wake": {
      if (!day.wakeAt) return "";
      const ok = wakeOnTime(date);
      return ok === false ? `<span class="bad">✗ ${esc(day.wakeAt)}</span>` : (ok === true ? "✓ " : "") + esc(day.wakeAt);
    }
    case "prayer": {
      const p = (day.prayers || {})[it.prayer];
      if (!p || !p.done) return "";
      return "✓" + (p.onTime ? " wqt" : "") + (p.jamaa ? " · J" : "");
    }
    case "quran": { const v = num((day.counts || {}).quran); return v ? v + " sf7a" + focusText(it, date) : ""; }
    case "book": { const v = num((day.counts || {})[it.id]); return v ? v + " sf7a" + focusText(it, date) : ""; }
    case "check": case "school": return tog(b("checks." + it.id), it.type === "school" ? "7dert" : "", "small");
    case "minutes": { const v = num((day.minutes || {})[it.id]); return v ? v + "/" + it.planned + " d" + focusText(it, date) : ""; }
    case "session": { const m = (day.training || {}).mode; return m === "full" ? "Kamla" : m === "mini" ? "Sghira" : m === "none" ? "Ma dertch" : ""; }
    case "tests": return testsDoneOn(date) ? "✓" : "";
    case "log": { const m = num((day.log || {}).mood); return m != null ? "Mood " + m : ""; }
    case "fridayTests": { const w = num((day.friday || {}).weight); return w != null ? w + " kg" : ""; }
    case "review": return itemDone(it, date) ? "✓" : "";
  }
  return "";
}
function renderLyoum() {
  const date = UI.date;
  const items = buildDay(date);
  const counted = items.map(it => itemDone(it, date)).filter(v => v != null);
  const done = counted.filter(Boolean).length;
  const pct = counted.length ? Math.round(done / counted.length * 100) : 0;
  const hasTimes = hasAllTimes(date);
  let h = `<div class="dayhead">
    <button class="icon-btn" data-action="prevDay" aria-label="Nhar li fat">‹</button>
    <div class="daytitle"><div class="date">${esc(longDate(date))}</div>
      <div class="sub">${esc(weekText(date))}</div><div class="sub">${esc(dayTypeText(date))}</div></div>
    <button class="icon-btn" data-action="nextDay" aria-label="Nhar jay">›</button>
  </div>`;
  if (date !== todayStr()) h += `<button class="btn link" data-action="today">Rja3 l lyoum</button>`;
  // Friday reminder to export a backup
  if (weekday(todayStr()) === 5 && date === todayStr() && Store.settings.lastExport !== todayStr()) {
    h += `<div class="notice">Lyoum l-jem3a: dir Export dyal backup. <button class="btn small" data-action="export">Export</button></div>`;
  }
  if (needsReason(date)) h += `<div class="notice danger">Ma fe9tich qbel l-fajr: kteb s-sabab bach n-nhar ysdd. <button class="btn small" data-action="open" data-id="wake">Kteb</button></div>`;
  if (!hasTimes) h += `<div class="notice">${esc(PROGRAM.noCityText)} <button class="btn small" data-action="settings">Settings</button></div>`;
  h += `<div class="progress" aria-label="progress"><div class="bar" style="width:${pct}%"></div></div>
    <p class="muted small">${done}/${counted.length} dert</p><ul class="list">`;
  items.forEach(it => {
    const d = itemDone(it, date);
    const sub = it.note ? `<span class="note">${esc(it.note)}</span>` : "";
    h += `<li class="row ${d ? "done" : ""} ${it.type === "info" ? "info" : ""}" data-action="open" data-id="${esc(it.id)}">
      <span class="time">${esc(it.time || "—")}</span>
      <span class="label">${esc(it.label)}${sub}</span>
      <span class="status">${itemStatus(it, date)}</span></li>`;
  });
  return h + `</ul>`;
}

/* ================= Item detail pages ================= */
function renderDetail() {
  const date = UI.date;
  const it = buildDay(date).find(x => x.id === UI.detail.id);
  if (!it) { UI.detail = null; return renderLyoum(); }
  const b = p => "d|" + date + "|" + p;
  let h = `<div class="detailhead"><button class="btn" data-action="back">‹ Rja3</button>
    <div><div class="date">${esc(it.label)}</div><div class="sub">${esc(longDate(date))} · ${esc(it.time || "—")}</div></div></div>`;

  switch (it.type) {
    case "wake":
      h += card("", field("N3est m3a (l-bare7 f l-lil)", inp(b("sleepAt"), { type: "time" })) +
        field("Fe9t m3a", inp(b("wakeAt"), { type: "time" })) +
        `<p class="muted">${derived("wakeInfo", date)}</p>` +
        field("S-sabab (ila ma fe9tich qbel l-fajr)", area(b("missReason"))) +
        `<p class="warn">${derived("reasonNeed", date)}</p>`);
      break;
    case "prayer": {
      const p = "prayers." + it.prayer + ".";
      h += card("", `<p class="big">${esc(it.time ? "Adan " + it.time : "—")}</p><p class="muted">${esc(it.note)}</p>
        <div class="stack">${tog(b(p + "done"), "Salit")}${tog(b(p + "onTime"), "F l-wqt")}${tog(b(p + "jamaa"), "F jama3a")}</div>`);
      break;
    }
    case "quran":
      h += card("", field("Ch7al mn sf7a qriti?", stepper(b("counts.quran"), 1)));
      break;
    case "book":
      h += card("", field("Ch7al mn sf7a qriti?", stepper(b("counts." + it.id), 1)));
      h += card("Note dyal l-qraya (wa7da f n-nhar)",
        field("Fikra", area(b("note.idea"))) + field("Wach 3ndha dalil?", area(b("note.evidence"))) +
        field("Kifach ghadi nttab9ha", area(b("note.apply"))));
      break;
    case "check": case "school": {
      let extra = "";
      if (it.type === "school") { const ct = Store.settings.classTimes[Store.settings.classTime]; extra = `<p class="muted">${esc(ct.start)} → ${esc(ct.end)}</p>`; }
      h += card("", extra + tog(b("checks." + it.id), it.type === "school" ? "7dert" : "Dert", "wide"));
      break;
    }
    case "minutes":
      h += card("", field("Ch7al mn d9i9a khdemti? (mbrmja: " + it.planned + " d)", stepper(b("minutes." + it.id), 5)) +
        `<p class="muted">${derived("projTotal", date)}</p>`);
      h += card("Rapport dyal l-khedma", field("Ach dert?", area(b("work." + it.id + ".done"))) +
        field("Ach ma dertch, w 3lach?", area(b("work." + it.id + ".not"))));
      break;
    case "session": return h + renderSession(it, date) + renderTrack(it, date);
    case "tests": return h + renderTestDay(date);
    case "log":
      h += card("", field("Sa3at dyal telephone (Screen Time / Digital Wellbeing)", inp(b("log.phone"), { type: "number", min: 0, max: 24, step: 0.25 })) +
        `<div class="field"><span>Mood (1–10)</span>${choices(b("log.mood"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, n]))}</div>` +
        field("Note", area(b("log.note"))));
      if (wakeOnTime(date) === false) h += card("Fi9", field("S-sabab (ma fe9tich qbel l-fajr)", area(b("missReason"))));
      break;
    case "fridayTests":
      h += renderFridayForm(date);
      break;
    case "info":
      h += card("", `<p>${esc(it.label)}</p>`);
      break;
  }
  return isTracked(it) ? h + renderTrack(it, date) : h;
}

/* ================= "Wach dertha f l-we9t?" + it9an + tarkiz ================= */
function renderTrack(it, date) {
  const b = p => "d|" + date + "|track." + it.id + "." + p;
  const x = (Store.peekDay(date).track || {})[it.id] || {};
  const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, n]);
  const when = [["ontime", "F l-we9t (" + (it.time || "—") + ")"], ["late", "F we9t akhor"]];
  if (it.type !== "session") when.push(["no", "Ma dertch"]); // a session already has its own "Ma dertch"
  let h = card("Wach dertha f l-we9t?", choices(b("when"), when) +
    (x.when === "late" ? field("Imta bditi?", inp(b("at"), { type: "time" })) : "") +
    (["quran", "book", "minutes"].includes(it.type) ? `<p class="warn">${derived("needCount", date + "|" + it.id)}</p>` : ""));
  if (!isFocusItem(it) || x.when === "no") return h;
  h += card("It9an w tarkiz",
    `<div class="field"><span>Ch7al kant met9ona? (/10)</span>${choices(b("quality"), ten)}</div>` +
    `<div class="field"><span>Ch7al kenti mrekkez? (/10)</span>${choices(b("focus"), ten)}</div>` +
    (isLowFocus(x) ? `<div class="field"><span>3lach ma kentich mrekkez?</span>${choices(b("why"), PROGRAM.tracking.reasons.map(r => [r, r]), "words")}</div>` +
      field("Chr7 ktar (ikhtiyari)", area(b("reason"))) : ""));
  return h;
}

/* ================= Training session page ================= */
function renderSets(exercises, date, week, extraCls) {
  const t = "d|" + date + "|training.";
  return exercises.map(ex => {
    const p = parsePresc(ex.presc[week - 1]);
    if (!p) return `<div class="ex off"><div class="exname">${esc(ex.name)}</div><div class="muted small">— ma kaynch had s-simana</div></div>`;
    let rows = "";
    for (let i = 0; i < p.sets; i++) {
      rows += `<div class="setrow">${tog(t + "sets." + ex.key + "." + i + ".d", "Set " + (i + 1), "small")}` +
        (ex.noReps ? "" : inp(t + "sets." + ex.key + "." + i + ".r", { type: "number", min: 0, ph: p.target.replace(/\D/g, "") || "reps", cls: "reps" })) + `</div>`;
    }
    return `<div class="ex ${extraCls || ""}"><div class="exname">${esc(p.name || ex.name)} <span class="presc">${esc(p.text)}</span></div>${rows}</div>`;
  }).join("");
}
function renderBlock(bl, date, week) {
  const t = "d|" + date + "|training.";
  switch (bl.type) {
    case "warmup":
      return card(PROGRAM.warmup.title, `<ol>${PROGRAM.warmup.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>` + tog(t + "checks.warmup", "Dert l-warm-up"));
    case "sets":
      return card(bl.title, (bl.note ? `<p class="muted">${esc(bl.note)}</p>` : "") +
        (bl.link ? `<p>${ytLink(bl.link, bl.link)}</p>` : "") + renderSets(bl.exercises, date, week));
    case "tawazon":
      return card(PROGRAM.tawazon.title, renderSets(PROGRAM.tawazon.exercises, date, week) +
        (bl.saveBest ? field(PROGRAM.tawazon.bestLabel, inp(t + "extra.balanceBest", { type: "number", min: 0, max: 60 })) : ""));
    case "checks":
      return card(bl.title, `<div class="stack">${bl.items.map(x => tog(t + "checks." + x.replace(/[.|]/g, ""), x)).join("")}</div>`);
    case "text":
      return card(bl.title || "", bl.lines.map(l => `<p>${esc(l)}</p>`).join(""));
    case "technique": {
      const groups = PROGRAM.techniques[week] || {};
      let h = "";
      Object.keys(groups).forEach(g => {
        h += `<h3>${esc(g)}</h3><div class="stack">`;
        groups[g].forEach(x => {
          const name = Array.isArray(x) ? x[0] : x;
          const q = (Array.isArray(x) ? x[1] : x) + PROGRAM.youtubeSuffix;
          h += `<div class="techrow">${tog(t + "extra.techniques." + name.replace(/[.|]/g, ""), "", "small")}${ytLink(name, q)}</div>`;
        });
        h += `</div>`;
      });
      return card(bl.title, h);
    }
    case "conditioning": {
      const c = PROGRAM.conditioning[week];
      return card(bl.title, `<p>${esc(c.text)}</p>` +
        renderSets([{ key: "condTours", name: "Tour", presc: [1, 2, 3, 4].map(w => PROGRAM.conditioning[w].tours + "×"), noReps: true }], date, week));
    }
    case "techScore": {
      const ts = PROGRAM.techScore;
      let h = `<p class="muted">${esc(ts.intro)}</p>`;
      ts.items.forEach((x, i) => {
        h += `<div class="field"><span>${i + 1}. ${esc(x)}</span>${choices(t + "extra.tech." + i, [[0, "0"], [1, "1"], [2, "2"]])}</div>`;
      });
      h += `<p class="big">${derived("techTotal", date)}</p>` + field(ts.mistakeLabel, area(t + "extra.mistake")) +
        `<p class="muted">${esc(ts.note)}</p>`;
      const pts = Object.keys(Store.data.days).sort().filter(d => techTotal(Store.peekDay(d)) != null)
        .map(d => ({ label: shortDate(d), y: techTotal(Store.peekDay(d)) }));
      h += `<h3>Trend</h3>` + lineChart(pts, "/10");
      return card(ts.title, h);
    }
    case "swimTest":
      if (!bl.weeks.includes(week)) return "";
      return card("Test", field(PROGRAM.swimTestLabel, inp(t + "extra.swimTest", { type: "number", min: 0 })));
    case "broadJump":
      if (week < 2) return "";
      return card("Broad jump", field(PROGRAM.broadJumpLabel, inp(t + "extra.broadJump", { type: "number", min: 0 })));
  }
  return "";
}
function renderSession(it, date) {
  const s = PROGRAM.sessions[it.sessionId];
  const day = Store.peekDay(date);
  const mode = (day.training || {}).mode || "";
  const week = trainingWeekFor(date);
  const t = "d|" + date + "|training.";
  let h = `<p class="muted">Simana dyal t-tadrib: S${week} · ${s.minutes} d</p>`;
  h += choices(t + "mode", [["full", "Kamla"], ["mini", "Version sghira"], ["none", "Ma dertch"]]);
  h += card("", PROGRAM.safety.map(x => `<p>⚠ ${esc(x)}</p>`).join(""), "safety");
  if (mode === "mini") {
    h += renderBlock({ type: "warmup" }, date, week);
    h += card(PROGRAM.mini.title, `<p>${esc(PROGRAM.mini.text)}</p>` + renderSets(PROGRAM.mini.exercises, date, week) +
      `<p class="muted small">Version sghira = nos session.</p>`);
  } else {
    s.blocks.forEach(bl => { h += renderBlock(bl, date, week); });
  }
  h += card("Men ba3d t-tadrib",
    field("Minutes", inp(t + "minutes", { type: "number", min: 0 })) +
    `<div class="field"><span>RPE (1–10)</span>${choices(t + "rpe", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, n]))}</div>` +
    `<div class="field"><span>Wja3 f rjel (0–10)</span>${choices(t + "pain", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, n]))}</div>` +
    field("Note", area(t + "note")));
  return h;
}

/* ================= Friday tests form ================= */
function renderFridayForm(date) {
  const b = p => "d|" + date + "|friday." + p;
  let r = "";
  for (let i = 0; i < 5; i++) r += inp(b("reaction." + i), { type: "number", min: 0, ph: "#" + (i + 1), cls: "reps" });
  return card("Tests dyal l-jem3a · " + shortDate(date),
    field("Wazen (kg, qbel l-ftor)", inp(b("weight"), { type: "number", min: 0, step: 0.1 })) +
    `<div class="field"><span>Reaction (ms), 5 merrat — humanbenchmark.com/tests/reactiontime</span><div class="row5">${r}</div></div>` +
    `<p class="muted">${derived("reactAvg", date)}</p>` +
    field("Khasr (cm, ikhtiyari; khit + wr9a A4 = 29.7 cm)", inp(b("waist"), { type: "number", min: 0, step: 0.5 })));
}

/* ================= Monthly tests (one card per test) ================= */
function testCard(test) {
  const base = baselineValue(test);
  const now = test.auto ? `<b>${esc(nowValue(test) == null ? "-" : nowValue(test))}</b>` : inp("m|" + test.key, { type: "number", min: 0, step: "any", cls: "reps" });
  return `<div class="test">
    <div class="exname">${esc(test.name)} <span class="muted small">${esc(shortDate(test.day))}</span></div>
    <div class="testline"><span>Qbel: <b>${esc(base == null ? "-" : base)}</b></span><span>→ Daba: ${now}</span></div>
    <div class="testline"><span>${derived("farq", test.key)}</span><span class="muted">Hadaf: ${esc(targetText(test, base))}</span></div>
  </div>`;
}
function renderTestDay(date) {
  const list = PROGRAM.monthlyTests.filter(t => t.day === date);
  return card(PROGRAM.testDayLabel, list.map(testCard).join("") +
    `<p class="muted small">L-qiyasat dyal "Qbel" katbeddelhom f Settings → Qiyasat l-bidaya.</p>`);
}

/* ================= Screen: Simana ================= */
function renderSimana() {
  if (!UI.week) UI.week = weekStart(UI.date);
  const st = weekStats(UI.week);
  let h = `<div class="dayhead">
    <button class="icon-btn" data-action="prevWeek" aria-label="Simana li fatet">‹</button>
    <div class="daytitle"><div class="date">Simana S${st.n}</div><div class="sub">${shortDate(st.start)} → ${shortDate(st.end)}</div></div>
    <button class="icon-btn" data-action="nextWeek" aria-label="Simana jaya">›</button></div>`;
  h += `<section class="card score ${st.status.color}"><div class="scorebig">${Math.round(st.score)}%</div>
    <div class="pill">${esc(st.status.name)}</div><p>${esc(st.status.text)}</p></section>`;
  let bars = "";
  st.cats.forEach((c, i) => {
    const a = c.key === "project" ? round1(c.actual / 60) + " h / " + round1(c.target / 60) + " h" : round1(c.actual) + "/" + c.target + (c.unit ? " " + c.unit : "");
    bars += `<div class="cat"><div class="catline"><span>${i + 1}. ${esc(c.label)}</span><span>${esc(a)}</span></div>
      <div class="progress thin"><div class="bar" style="width:${Math.round(c.pct)}%"></div></div>
      ${c.key === "prayers" ? `<div class="muted small">F jama3a: ${st.jamaa}</div>` : ""}</div>`;
  });
  h += card("L-categories", bars);
  st.flags.forEach(f => {
    h += `<section class="card flag ${f.kind}"><p>${esc(f.text)}</p>${f.kind === "training" ? `<button class="btn small" data-action="settings">Settings</button>` : ""}</section>`;
  });
  h += renderFocusCard(st.dates);
  const fri = st.end, r = p => "d|" + fri + "|friday.reflection." + p;
  h += card("Reflection dyal l-jem3a (" + shortDate(fri) + ")",
    field("Ach mcha mzyan?", area(r("good"))) + field("Ach ma mchach?", area(r("bad"))) +
    field("3lach?", area(r("why"))) + field("Ach ghadi nbeddel?", area(r("change"))));
  h += `<button class="btn primary wide" data-action="copyReport">Copy rapport l Claude</button>
    <pre class="report">${derived("report", UI.week)}</pre>`;
  return h;
}

// Focus of the week, then focus by time of day since the first day
function focusBars(list) {
  return list.filter(x => x.n).map(x => `<div class="cat"><div class="catline"><span>${esc(x.label)} <span class="muted small">(${x.n})</span></span><span>${round1(x.avg)}/10</span></div>
    <div class="progress thin"><div class="bar" style="width:${Math.round(x.avg * 10)}%"></div></div></div>`).join("");
}
function renderFocusCard(dates) {
  const t = trackStats(dates), all = trackStats(Object.keys(Store.data.days).sort());
  let h = `<p>F l-we9t: <b>${t.onTime}</b> · F we9t akhor: <b>${t.late}</b>${t.lateAvg == null ? "" : ` (far9 ${Math.round(t.lateAvg)} d)`} · Ma dertch: <b>${t.no}</b></p>`;
  if (t.n) {
    h += `<p>Tarkiz moyen: <b>${round1(t.focusAvg)}/10</b>${t.qualityAvg == null ? "" : ` · It9an: <b>${round1(t.qualityAvg)}/10</b>`}</p>
      <h3>7sab l-we9t</h3>${focusBars(t.periods)}<h3>7sab l-mouhimma</h3>${focusBars(t.tasks)}`;
    if (t.reasons.length) h += `<h3>3lach ma kentich mrekkez</h3><ul>${t.reasons.map(x => `<li>${esc(x.why)} ×${x.n}</li>`).join("")}</ul>`;
  } else h += `<p class="muted">Mazal ma 3titi 7tta no9ta dyal t-tarkiz had s-simana.</p>`;
  if (all.n > t.n) h += `<h3>Men n-nhar l-lowl: 7sab l-we9t</h3>${focusBars(all.periods)}`;
  return card("Tarkiz", h);
}

/* ================= Screen: Tests ================= */
function renderTests() {
  // The Friday of the current week (or the Friday of the day shown)
  const fri = weekDates(weekStart(UI.date))[6];
  let h = renderFridayForm(fri);
  const fridays = Object.keys(Store.data.days).sort().filter(d => weekday(d) === 5);
  const wPts = fridays.filter(d => num((Store.peekDay(d).friday || {}).weight) != null).map(d => ({ label: shortDate(d), y: num(Store.peekDay(d).friday.weight) }));
  const rPts = fridays.filter(d => reactionAvg(Store.peekDay(d)) != null).map(d => ({ label: shortDate(d), y: reactionAvg(Store.peekDay(d)) }));
  h += card("Wazen", lineChart(wPts, "kg"));
  h += card("Reaction", lineChart(rPts, "ms (moyenne)"));
  h += card("Tests dyal l-chher (" + shortDate(PROGRAM.monthlyTests[0].day) + " → " + shortDate(PROGRAM.monthlyTests[PROGRAM.monthlyTests.length - 1].day) + ")",
    PROGRAM.monthlyTests.map(testCard).join("") + `<button class="btn" data-action="baselines">Qiyasat l-bidaya</button>`);
  return h;
}

/* ================= Screen: Brnamaj ================= */
function renderBrnamaj() {
  let h = card("Qawa3id", `<ol>${PROGRAM.rules.map(r => `<li>${esc(r)}</li>`).join("")}</ol>`);
  const order = [6, 0, 1, 2, 3, 4, 5];
  h += card("T-tadrib f s-simana", `<table class="tbl"><tr><th>Nhar</th><th>Session</th><th>d</th></tr>` +
    order.map(d => { const s = PROGRAM.sessions[PROGRAM.weekdaySession[d]]; return `<tr><td>${DAY_NAMES[d]}</td><td>${esc(s.title)}</td><td>${s.minutes}</td></tr>`; }).join("") + `</table>`);
  PROGRAM.cards.forEach(c => { h += card(c.title, `<ul>${c.lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>`); });
  return h;
}

/* ================= Settings ================= */
function renderSettings() {
  const s = Store.settings;
  const methods = Object.keys(adhan.CalculationMethod);
  let h = `<div class="detailhead"><button class="btn" data-action="back">‹ Rja3</button><div class="date">Settings</div></div>`;
  h += card("Aw9at sala", `<p class="muted small">Katb9a ghir f telephone dyalek. Ila tbeddel l-we9t, beddlo hna: l-iyam li fato ma kaytbeddloch.</p>
    <div class="ptrow muted small"><span></span><span>Adan</span><span>I9ama</span></div>` +
    Object.keys(PROGRAM.prayerNames).map(p => `<div class="ptrow"><span>${esc(PROGRAM.prayerNames[p])}</span>
      ${inp("s|prayers." + p + ".adhan", { type: "time" })}${inp("s|prayers." + p + ".iqama", { type: "time" })}</div>`).join(""));
  h += card("L-mdina (ikhtiyari)", `<p class="muted small">Ghir ila bghiti l-app t7seb l-adan li ma ktebtich lfo9.</p>` +
    field("Smiya dyal l-mdina", inp("s|city")) +
    field("Latitude", inp("s|lat", { type: "number", step: "any" })) +
    field("Longitude", inp("s|lng", { type: "number", step: "any" })) +
    field("Fuseau horaire (Region/City)", inp("s|tz")) +
    `<button class="btn small" data-action="useTz">Khod l-fuseau dyal t-telephone</button>` +
    `<label class="field"><span>Tari9a dyal l-7ssab</span><select class="inp" data-bind="s|method" data-rerender="1">${methods.map(m => `<option ${m === s.method ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></label>`);
  h += card("Qiyasat l-bidaya", `<button class="btn" data-action="baselines">7ell Qiyasat l-bidaya</button>`);
  const ct = s.classTime;
  h += card("Wqt l-qraya", choices("s|classTime", [["mazal", "Mazal ma bdat"], ["3chiya", "3chiya"], ["sba7", "Sba7"]]) + (ct === "mazal" ? "" :
    `<div class="two">${field("Bdya", inp("s|classTimes." + ct + ".start", { type: "time", rerender: true }))}${field("Sala", inp("s|classTimes." + ct + ".end", { type: "time", rerender: true }))}</div>` +
    field("Nhar li bdat fih l-madrasa (ikhtiyari)", inp("s|classFrom", { type: "date" }))));
  h += card("Iyam bla qraya", `<div class="two"><input class="inp" type="date" id="noClassInput"><button class="btn" data-action="addNoClass">Zid</button></div>` +
    `<ul class="plain">${s.noClassDates.slice().sort().map(d => `<li><span>${esc(longDate(d))}</span><button class="btn small" data-action="delNoClass" data-v="${esc(d)}">7yed</button></li>`).join("") || `<li class="muted">Walo</li>`}</ul>`);
  h += card("S-simana dyal t-tadrib", choices("s|trainingWeek", [["auto", "Auto (S" + calendarTraining(todayStr()) + ")"], [1, "S1"], [2, "S2"], [3, "S3"], [4, "S4"]]));
  h += card("Backup", `<p class="muted small">Akhir export: ${esc(s.lastExport || "walo")}</p>
    <div class="stack"><button class="btn" data-action="export">Export backup</button>
    <label class="btn filebtn">Import backup<input type="file" accept="application/json,.json" id="importFile" hidden></label></div>`);
  h += card("Reset", `<button class="btn danger" data-action="reset">Reset ga3 d-data</button>`);
  return h;
}

/* ================= Baselines ("Qiyasat l-bidaya") ================= */
function renderBaselines() {
  let h = `<div class="detailhead"><button class="btn" data-action="back">‹ Rja3</button><div class="date">Qiyasat l-bidaya</div></div>`;
  if (!Store.settings.firstRunDone) h += `<p class="muted">Kteb l-qiyasat li 3ndek daba. T9der tkmmelhom men ba3d f Settings. Kolchi kayb9a ghir f telephone.</p>`;
  let body = "";
  PROGRAM.monthlyTests.filter(t => t.baseline !== "none").forEach(t => {
    const auto = autoBaseline(t);
    const label = t.baseline === "typed" ? t.name : t.name + " — katji men l-logs (" + (auto == null ? "mazal" : auto) + "), t9der tbeddelha";
    body += field(label, inp("b|" + t.key, { type: "number", step: "any", ph: auto == null ? "" : String(auto) }));
  });
  h += card("", body);
  h += `<button class="btn primary wide" data-action="finishBaselines">Mzyan</button>`;
  return h;
}

/* ================= Render ================= */
function render(keepScroll) {
  const y = window.scrollY;
  let html, title;
  if (UI.detail && UI.detail.kind === "settings") { html = renderSettings(); title = "Settings"; }
  else if (UI.detail && UI.detail.kind === "baselines") { html = renderBaselines(); title = "Qiyasat l-bidaya"; }
  else if (UI.detail && UI.detail.kind === "item") { html = renderDetail(); title = "Lyoum"; }
  else if (UI.tab === "simana") { html = renderSimana(); title = "Simana"; }
  else if (UI.tab === "tests") { html = renderTests(); title = "Tests"; }
  else if (UI.tab === "brnamaj") { html = renderBrnamaj(); title = "Brnamaj"; }
  else { html = renderLyoum(); title = "Lyoum"; }
  $("#view").innerHTML = html;
  $("#title").textContent = title;
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === UI.tab && !UI.detail));
  window.scrollTo(0, keepScroll ? y : 0);
}

// Open a page on top (the phone's back button closes it)
function openDetail(d) { UI.detail = d; history.pushState({ d: 1 }, ""); render(); }
function closeDetail() { if (UI.detail) history.back(); }
window.addEventListener("popstate", () => { UI.detail = null; render(); });

/* ================= Events ================= */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const a = el.dataset.action;
  switch (a) {
    case "tab":
      UI.tab = el.dataset.tab;
      if (UI.tab === "simana") UI.week = weekStart(UI.date);
      if (UI.detail) history.back(); else render(); // back → "popstate" → render()
      break;
    case "settings": openDetail({ kind: "settings" }); break;
    case "baselines": openDetail({ kind: "baselines" }); break;
    case "back": closeDetail(); break;
    case "prevDay": UI.date = addDays(UI.date, -1); render(); break;
    case "nextDay": UI.date = addDays(UI.date, 1); render(); break;
    case "today": UI.date = todayStr(); render(); break;
    case "prevWeek": UI.week = addDays(UI.week, -7); render(); break;
    case "nextWeek": UI.week = addDays(UI.week, 7); render(); break;
    case "open": {
      const it = buildDay(UI.date).find(x => x.id === el.dataset.id);
      if (it && it.type === "review") { UI.tab = "simana"; UI.week = weekStart(UI.date); render(); }
      else openDetail({ kind: "item", id: el.dataset.id });
      break;
    }
    case "tog": {
      const bind = el.dataset.bind;
      setBound(bind, !getBound(bind));
      // Prayer: "f l-wqt" or "jama3a" means it was prayed
      // A task that is unticked is no longer "done on time / at another time"
      const cm = bind.match(/^(d\|[^|]+\|)checks\.(\w+)$/);
      if (cm && !getBound(bind) && ["ontime", "late"].includes(getBound(cm[1] + "track." + cm[2] + ".when"))) setBound(cm[1] + "track." + cm[2] + ".when", "");
      const m = bind.match(/^(d\|[^|]+\|prayers\.\w+)\.(onTime|jamaa)$/);
      if (m && getBound(bind)) setBound(m[1] + ".done", true);
      // Ticking a set chooses the training mode if it is still empty
      const sm = bind.match(/^d\|([^|]+)\|training\.sets\.(\w+)\./);
      if (sm && !getBound("d|" + sm[1] + "|training.mode")) setBound("d|" + sm[1] + "|training.mode", sm[2] === "miniTour" ? "mini" : "full");
      render(true);
      break;
    }
    case "setv": {
      let v = el.dataset.v;
      if (/^\d+$/.test(v)) v = Number(v);
      const bind = el.dataset.bind, cur = getBound(bind);
      if (bind === "s|classTime" && cur === "mazal" && v !== "mazal") Store.settings.classFrom = todayStr(); // class starts now: past days stay "bla qraya"
      setBound(bind, String(cur) === String(v) && !bind.startsWith("s|") ? "" : v); // tap again = clear
      // "When" also ticks (or unticks) the task's checkbox
      const wm = bind.match(/^d\|([^|]+)\|track\.(\w+)\.when$/);
      const it = wm && getBound(bind) && buildDay(wm[1]).find(x => x.id === wm[2]);
      if (it && (it.type === "check" || it.type === "school")) setBound("d|" + wm[1] + "|checks." + it.id, v !== "no");
      render(true);
      break;
    }
    case "inc": {
      const v = (num(getBound(el.dataset.bind)) || 0) + Number(el.dataset.step);
      setBound(el.dataset.bind, Math.max(0, v));
      render(true);
      break;
    }
    case "useTz":
      Store.settings.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      Store.save(); clearPrayerCache(); render(true);
      break;
    case "addNoClass": {
      const v = $("#noClassInput").value;
      if (v && !Store.settings.noClassDates.includes(v)) { Store.settings.noClassDates.push(v); Store.save(); }
      render(true);
      break;
    }
    case "delNoClass":
      Store.settings.noClassDates = Store.settings.noClassDates.filter(d => d !== el.dataset.v);
      Store.save(); render(true);
      break;
    case "export": Store.exportFile(); toast("Backup tsajjel f Downloads"); render(true); break;
    case "reset":
      if (confirm("Ghadi tmse7 GA3 d-data mn had t-telephone. Wach dert Export qbel?") &&
          confirm("Mt2ked? Had l-7aja ma katrja3ch.")) {
        Store.reset(); clearPrayerCache(); UI.detail = null; UI.tab = "lyoum"; render(); toast("D-data tmse7at");
      }
      break;
    case "copyReport": copyText(buildReport(UI.week)); break;
    case "finishBaselines":
      Store.settings.firstRunDone = true; Store.save();
      closeDetail();
      break;
  }
});

document.addEventListener("input", e => {
  const el = e.target.closest("[data-bind]");
  if (!el || el.tagName === "BUTTON" || el.tagName === "SELECT") return;
  setBound(el.dataset.bind, el.value);
  if (/^s\|(lat|lng|tz)/.test(el.dataset.bind)) clearPrayerCache();
  refreshDerived();
});
document.addEventListener("change", e => {
  const el = e.target;
  if (el.id === "importFile" && el.files[0]) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        if (!confirm("Import ghadi ybeddel d-data li kayna daba b d-data dyal l-fichier. Nkmmel?")) return;
        if (Store.importText(reader.result)) { clearPrayerCache(); toast("Backup trja3"); render(); }
        else toast("Had l-fichier machi backup dyal had l-app");
      } catch (err) { toast("Had l-fichier ma tqrach"); }
    };
    reader.readAsText(el.files[0]);
    return;
  }
  if (el.dataset && el.dataset.bind && el.tagName === "SELECT") { setBound(el.dataset.bind, el.value); clearPrayerCache(); render(true); return; }
  if (el.dataset && el.dataset.rerender) render(true);
});

function copyText(text) {
  const done = () => toast("Rapport tcopia");
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
  } else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement("textarea");
  ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); done(); } catch (e) { toast("Copy ma khdmatch"); }
  ta.remove();
}

/* ================= Start ================= */
Store.load();
history.replaceState(null, "");
render();
// First launch: ask for the starting measurements
if (!Store.settings.firstRunDone) openDetail({ kind: "baselines" });

// Offline support
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
