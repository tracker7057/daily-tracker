/* lang.js — the language program.
   All of its content (name, dialogues, dates, texts, AI prompt) comes from a private
   JSON file that is imported in Settings and kept only on the phone (Store.data.lang).
   Nothing about the program itself is written in this public code.

   Saved data:
     Store.data.lang = { program, start, end,
                         dlg: { id: { vocab, text, draft: [..], tests: [{ date, score, pass, items }] } },
                         khassni: [{ id, date }] }
     day.lang = { steps: { "10:15": [true, ..] }, timer: { "10:15": { run, acc } },
                  review: { id: "daz" | "no" }, rec: { seconds, pauses, sentences },
                  sentences, bnadem, final: [ids] }
     day.track.lang = focus of the whole language day (it9an + tarkiz)
   Audio recordings stay in the phone's IndexedDB (not in the JSON backup). */

/* ================= Data ================= */
function LD() { return Store.data.lang; }
function langProg() { return Store.data.lang.program; }
function langName() { const p = langProg(); return (p && p.name) || PROGRAM.lang.defaultName; }
function dlgInfo(id) { const p = langProg(); return (p && p.dialogues.find(d => d.id === id)) || { id, title: id, darija: "", unit: "" }; }
function dlgData(id) { return LD().dlg[id] || {}; }
function dlgLevel(id) { return String(id).split("-")[0]; }
function langLevels() { const p = langProg(); return p ? [...new Set(p.dialogues.map(d => dlgLevel(d.id)))] : []; }
function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }

/* ================= Time zone: the one in Settings, else the phone's ================= */
function tzName() {
  const tz = Store.settings.tz;
  if (!tz) return undefined;
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return tz; } catch (e) { return undefined; }
}
// Now in that zone: { date: "YYYY-MM-DD", min: minutes since midnight (with seconds) }
function nowParts() {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tzName(), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const p = {};
  f.formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
  return { date: p.year + "-" + p.month + "-" + p.day, min: Number(p.hour) * 60 + Number(p.minute) + Number(p.second) / 60 };
}
// Real time (ms) of a date + minute in that zone
function zoneMs(date, min) {
  const n = nowParts(), [ny, nm, nd] = n.date.split("-").map(Number);
  const offset = Date.UTC(ny, nm - 1, nd) + n.min * 60000 - Date.now();
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) + min * 60000 - offset;
}
function langToday() { return nowParts().date; }

/* ================= Days ================= */
function inLangPeriod(date) { const l = LD(); return !!langProg() && !!l.start && !!l.end && date >= l.start && date <= l.end; }
function langDayData(date) { const p = langProg(); return p ? p.days.find(d => d.date === date) || null : null; }
// Language day = in the period, not a Sunday, not a rest day
function isLangDay(date) { return inLangPeriod(date) && weekday(date) !== 0 && (langDayData(date) || {}).type !== "rest"; }
function workingDays() { const p = langProg(); return p ? p.days.filter(d => d.type !== "rest").map(d => d.date).sort() : []; }
function firstWorkingDay() { return workingDays()[0]; }
function introDate(id) { const p = langProg(), d = p && p.days.find(x => (x.new || []).includes(id)); return d ? d.date : null; }
// The last review of a dialogue (the "+7 days" one)
function lastReviewDate(id) {
  const p = langProg();
  if (!p) return null;
  const list = p.days.filter(x => (x.review || []).includes(id)).map(x => x.date).sort();
  return list[list.length - 1] || null;
}
// Dialogues of the day (a practice day works on the "Khassni n3awd" list)
function todayDialogues(date) {
  const d = langDayData(date) || {};
  return d.type === "practice" ? LD().khassni.map(e => e.id) : (d.new || []);
}

/* ================= Blocks (10:00 – 18:00) ================= */
function kindInfo(kind) { const p = langProg(); return (p && p.kinds && p.kinds[kind]) || { emoji: "", label: kind, steps: [] }; }
// "10:15-10:45 see 1" → { key, start, end, kind, slot, dlg }
function langBlocks(date) {
  const d = langDayData(date), p = langProg();
  if (!d || !isLangDay(date)) return [];
  const tpl = d.type === "practice" ? p.practiceTemplate : p.templates[d.type];
  if (!tpl) return [];
  return tpl.split("|").map(line => {
    const m = line.trim().match(/^(\d\d:\d\d)-(\d\d:\d\d)\s+(\w+)(?:\s+(\d+))?$/);
    if (!m) return null;
    const slot = m[4] ? Number(m[4]) : null;
    return { key: m[1], start: m[1], end: m[2], kind: m[3], slot, dlg: slot ? (d.new || [])[slot - 1] || null : null };
  }).filter(Boolean);
}
function blockLabel(b, date) {
  const k = kindInfo(b.kind), d = langDayData(date) || {}, e = k.emoji ? k.emoji + " " : "";
  let s = e + k.label;
  if (b.kind === "review") s = (d.review || []).length ? s + " · " + d.review.length + " 7iwar" : e + "Awal tsjil";
  if (b.dlg) s += " · " + b.dlg + " " + dlgInfo(b.dlg).title;
  return s;
}
function prayerLabel(date, p) { return weekday(date) === 5 && p === "dhuhr" ? PROGRAM.fridayExtras.dhuhrLabel : PROGRAM.prayerNames[p]; }
// Prayer pauses: adan → i9ama + 10 min (minutes of the day)
function prayerWindows(date) {
  const pt = prayerTimes(date) || {};
  return Object.keys(PROGRAM.prayerNames).filter(p => pt[p]).map(p => {
    const iq = iqamaTime(date, p), from = toMin(pt[p]);
    return { prayer: p, from, to: (iq ? toMin(iq) : from + 15) + 10 };
  });
}
// Prayers inside a block, and the minutes the block loses
function blockPauses(date, start, end) {
  const s = toMin(start), e = toMin(end);
  const list = prayerWindows(date).map(w => Object.assign({}, w, { overlap: Math.max(0, Math.min(e, w.to) - Math.max(s, w.from)) })).filter(w => w.overlap > 0);
  return { list, lost: list.reduce((a, w) => a + w.overlap, 0) };
}
// Day-list items for the blocks of a date
function langBlockItems(date) {
  const p = langProg();
  return langBlocks(date).map(b => {
    const pz = blockPauses(date, b.start, b.end);
    let note = b.start + " → " + b.end;
    if (pz.list.length) note += " · 🕌 " + pz.list.map(w => prayerLabel(date, w.prayer)).join(", ") + (pz.lost > 10 && b.kind !== "break" ? " · t9ss" : "");
    return {
      id: "lb" + b.key.replace(":", ""), type: "lblock", key: b.key, time: b.start, end: b.end, kind: b.kind, dlg: b.dlg,
      label: blockLabel(b, date), note, source: p.id, eid: p.id + ":" + date + ":" + b.key.replace(":", "-")
    };
  });
}
function blockSteps(date, key) { return ((Store.peekDay(date).lang || {}).steps || {})[key] || []; }
// A block is done when all its checklist lines are ticked
function langBlockDone(it, date) {
  const n = kindInfo(it.kind).steps.length, s = blockSteps(date, it.key);
  for (let i = 0; i < n; i++) if (!s[i]) return false;
  return n > 0;
}

/* ================= Timer (stops by itself during a prayer) ================= */
function timerOf(date, key) { return ((Store.peekDay(date).lang || {}).timer || {})[key] || {}; }
// Milliseconds between two moments, without the prayer pauses of that date
function activeMs(date, from, to) {
  let ms = to - from;
  prayerWindows(date).forEach(w => {
    const a = Math.max(from, zoneMs(date, w.from)), b = Math.min(to, zoneMs(date, w.to));
    if (b > a) ms -= b - a;
  });
  return Math.max(0, ms);
}
function elapsedMs(date, key) { const t = timerOf(date, key); return (num(t.acc) || 0) + (t.run ? activeMs(date, t.run, Date.now()) : 0); }
function inPrayerNow(date) { const n = nowParts(); return n.date === date && prayerWindows(date).some(w => n.min >= w.from && n.min < w.to); }
function timerText(date, it) {
  const left = (toMin(it.end) - toMin(it.time)) * 60000 - elapsedMs(date, it.key);
  const s = Math.floor(Math.abs(left) / 1000);
  let txt = (left < 0 ? "+" : "") + String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  if (timerOf(date, it.key).run && inPrayerNow(date)) txt += " · 🕌 w9ef";
  return txt;
}
function timerHtml(date, it) {
  const t = timerOf(date, it.key), a = `data-date="${esc(date)}" data-key="${esc(it.key)}"`;
  return `<div class="timer"><span class="clock" data-timer="1" ${a} data-start="${esc(it.time)}" data-end="${esc(it.end)}">${esc(timerText(date, it))}</span>
    <span class="timerbtns">${t.run ? `<button class="btn" data-action="lTimerPause" ${a}>⏸ W9ef</button>` : `<button class="btn primary" data-action="lTimerStart" ${a}>▶ Bda</button>`}
    <button class="btn" data-action="lTimerReset" ${a} aria-label="Reset">↺</button></span></div>`;
}

/* ================= Dialogue status and tests ================= */
const LANG_STATUS = { mazal: "Mazal", khddam: "Khddam 3lih", m7fod: "M7fod", tabet: "Tabet" };
function firstPass(id) { const t = (dlgData(id).tests || []).filter(x => x.pass).map(x => x.date).sort(); return t[0] || null; }
function reviewResult(date, id) { return ((Store.peekDay(date).lang || {}).review || {})[id] || ""; }
// mazal → khddam 3lih → m7fod (test passed) → tabet (the last review also passed)
function dlgStatus(id) {
  if (firstPass(id)) { const last = lastReviewDate(id); return last && reviewResult(last, id) === "daz" ? "tabet" : "m7fod"; }
  const x = dlgData(id), intro = introDate(id);
  return x.vocab || x.text || (x.tests || []).length || (intro && intro <= langToday()) ? "khddam" : "mazal";
}
function isPassed(id) { const s = dlgStatus(id); return s === "m7fod" || s === "tabet"; }
function bestScore(id) { const t = dlgData(id).tests || []; return t.length ? Math.max(...t.map(x => x.score)) : null; }
function statusPill(id) { const s = dlgStatus(id); return `<span class="st st-${s}">${LANG_STATUS[s]}</span>`; }
function draftScore(id) {
  const p = langProg(), draft = dlgData(id).draft || [];
  const score = p.test.criteria.reduce((a, c, i) => a + (draft[i] ? c.points : 0), 0);
  const pass = score >= p.test.pass && p.test.criteria.every((c, i) => !c.required || draft[i]);
  return { score, pass, items: p.test.criteria.map((c, i) => !!draft[i]) };
}
function saveTest(id) {
  const r = draftScore(id), x = LD().dlg[id] = LD().dlg[id] || {};
  x.tests = (x.tests || []).concat([{ date: langToday(), score: r.score, pass: r.pass, items: r.items }]);
  x.draft = [];
  // Failed → "Khassni n3awd". Passed → out of the list.
  if (r.pass) LD().khassni = LD().khassni.filter(e => e.id !== id);
  else if (!LD().khassni.some(e => e.id === id)) LD().khassni.push({ id, date: langToday() });
  Store.save();
  toast(r.pass ? "Daz ✓ (" + r.score + "/10)" : "Ma dazch (" + r.score + "/10): tzad l \"Khassni n3awd\"");
}
function lastTestText(id, date) {
  const t = (dlgData(id).tests || []).filter(x => x.date === date), l = t[t.length - 1];
  return l ? l.score + "/10 " + (l.pass ? "✓" : "✗") : "";
}
function aiPromptText(id) {
  const p = langProg(), x = dlgData(id), d = dlgInfo(id);
  const fill = (s, k, v) => s.split("{" + k + "}").join(v);
  return fill(fill(fill(fill(p.aiPrompt, "level", dlgLevel(id)), "title", d.title), "vocabulary", x.vocab || ""), "dialogue", x.text || "");
}

/* ================= Progress ================= */
// Dialogues that should be passed by now, minus those passed
function planDiff() {
  const p = langProg(), n = nowParts(), endMin = toMin(PROGRAM.lang.blocksTo);
  const should = p.days.filter(d => d.date < n.date || (d.date === n.date && n.min >= endMin)).reduce((a, d) => a + (d.new || []).length, 0);
  return should - p.dialogues.filter(d => isPassed(d.id)).length;
}
function planText() { const x = planDiff(); return x > 0 ? "M3ettel b " + x + " 7iwar" : "Nta m3a l plan"; }
// A working day is complete when every new dialogue of that day got a test that day
function dayComplete(date) {
  const news = (langDayData(date) || {}).new || [];
  if (news.length) return news.every(id => (dlgData(id).tests || []).some(t => t.date === date));
  const chk = langBlockItems(date).find(it => it.kind === "check");
  return !!chk && langBlockDone(chk, date);
}
// Working days completed in a row (Sundays are not working days, so they never break it)
function langStreak() {
  const today = langToday();
  let n = 0;
  for (const d of workingDays().filter(x => x <= today).reverse()) {
    if (dayComplete(d)) n++;
    else if (d === today) continue; // today is not over yet
    else break;
  }
  return n;
}
function testsIn(from, to) {
  const out = [];
  Object.values(LD().dlg).forEach(x => (x.tests || []).forEach(t => { if (t.date >= from && t.date <= to) out.push(t.score); }));
  return out;
}
// Recordings (the numbers typed after each recording)
function recordings() {
  return Object.keys(Store.data.days).sort().map(d => ({ date: d, r: (Store.peekDay(d).lang || {}).rec || {} }))
    .map(x => ({ date: x.date, seconds: num(x.r.seconds), pauses: num(x.r.pauses), sentences: num(x.r.sentences) }))
    .filter(x => x.seconds != null || x.pauses != null || x.sentences != null);
}
// Week numbers for the score: dialogues planned in the week, and dialogues first passed in the week
function langWeek(dates) {
  const p = langProg();
  if (!p) return null;
  const ld = dates.filter(isLangDay);
  if (!ld.length) return null;
  const planned = new Set();
  ld.forEach(d => ((langDayData(d) || {}).new || []).forEach(id => planned.add(id)));
  const from = dates[0], to = dates[dates.length - 1];
  const passed = p.dialogues.filter(d => { const f = firstPass(d.id); return f && f >= from && f <= to; }).length;
  return { planned: planned.size, passed };
}
function langReportLines(st) {
  const p = langProg();
  if (!p || !st.lang) return [];
  const all = p.dialogues.map(d => d.id);
  const lv = langLevels().map(l => { const ids = all.filter(i => dlgLevel(i) === l); return l + " " + ids.filter(isPassed).length + "/" + ids.length; }).join(", ");
  const recs = recordings(), upTo = recs.filter(r => r.date <= st.end), last = upTo[upTo.length - 1], first = recs[0];
  return ["", "RAPPORT " + String(p.name).toUpperCase(),
    "Had s-simana: " + st.lang.passed + "/" + st.lang.planned + " 7iwar",
    "Kollchi: " + all.filter(isPassed).length + "/" + all.length + " (" + lv + ")",
    "Plan: " + planText(),
    "Moyen dyal t-tests: " + show(avg(testsIn(st.start, st.end)), 1) + "/10",
    "Tsjil: " + (last ? show(last.seconds) + " s hdert, " + show(last.pauses) + " w9fat, " + show(last.sentences) + " jomal" : "-") +
      (first ? " (l-awwal: " + show(first.seconds) + " s, " + show(first.pauses) + ", " + show(first.sentences) + ")" : ""),
    "Khassni n3awd: " + (LD().khassni.map(e => e.id).join(", ") || "-")];
}

/* ================= "Nhar t-ta3wid" ================= */
// The next working day becomes practice; every later day moves one working day forward
function ta3widPlan() {
  const p = langProg(), today = langToday();
  const wd = p.days.filter(d => d.type !== "rest").sort(byDate);
  const idx = wd.findIndex(d => d.date > today);
  if (idx < 0) return null;
  let end = addDays(wd[wd.length - 1].date, 1);
  if (weekday(end) === 0) end = addDays(end, 1);
  return { wd, idx, first: wd[idx].date, end };
}
function applyTa3wid() {
  const p = langProg(), pl = ta3widPlan();
  if (!pl) return;
  const last = pl.wd[pl.wd.length - 1];
  if (weekday(addDays(last.date, 1)) === 0) p.days.push({ date: addDays(last.date, 1), type: "rest", new: [], review: [] });
  const added = { date: pl.end, type: last.type, new: [], review: [] };
  p.days.push(added);
  pl.wd.push(added);
  for (let i = pl.wd.length - 1; i > pl.idx; i--) {
    pl.wd[i].type = pl.wd[i - 1].type; pl.wd[i].new = pl.wd[i - 1].new; pl.wd[i].review = pl.wd[i - 1].review;
  }
  Object.assign(pl.wd[pl.idx], { type: "practice", new: [], review: [] });
  p.days.sort(byDate);
  LD().end = pl.end;
  Store.save();
}
function pickFinal(date) {
  const p = langProg(), pick = [];
  langLevels().forEach(lv => {
    const ids = p.dialogues.filter(d => dlgLevel(d.id) === lv).map(d => d.id);
    for (let i = 0; i < 3 && ids.length; i++) pick.push(ids.splice(Math.floor(Math.random() * ids.length), 1)[0]);
  });
  setBound("d|" + date + "|lang.final", pick);
}

/* ================= Audio (IndexedDB, only on the phone) ================= */
const AudioDB = {
  _db: null,
  db() {
    if (!this._db) this._db = new Promise((res, rej) => {
      const r = indexedDB.open("tracker-audio", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("clips");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return this._db;
  },
  async run(mode, fn) {
    const db = await this.db();
    return new Promise((res, rej) => {
      const tx = db.transaction("clips", mode), req = fn(tx.objectStore("clips"));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
    });
  },
  put(k, v) { return this.run("readwrite", s => s.put(v, k)); },
  get(k) { return this.run("readonly", s => s.get(k)); },
  del(k) { return this.run("readwrite", s => s.delete(k)); },
  keys() { return this.run("readonly", s => s.getAllKeys()); }
};
const Rec = { mr: null, key: null, chunks: [], stream: null };
function canRecord() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && window.indexedDB); }
// key "dlg:ID:" → keeps the last 3 recordings of a dialogue; key "rec:DATE" → one recording per day
async function saveClip(key, blob) {
  if (key.startsWith("dlg:")) {
    await AudioDB.put(key + Date.now(), blob);
    const old = (await AudioDB.keys()).filter(k => String(k).startsWith(key)).sort().reverse().slice(3);
    for (const k of old) await AudioDB.del(k);
  } else await AudioDB.put(key, blob);
}
async function recStart(key) {
  if (!canRecord()) { toast("T-telephone ma kaysme7ch b t-tsjil"); return; }
  try {
    Rec.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    Rec.mr = new MediaRecorder(Rec.stream);
    Rec.chunks = []; Rec.key = key;
    Rec.mr.ondataavailable = e => { if (e.data && e.data.size) Rec.chunks.push(e.data); };
    Rec.mr.onstop = async () => {
      const blob = new Blob(Rec.chunks, { type: Rec.mr.mimeType || "audio/webm" }), k = Rec.key;
      Rec.stream.getTracks().forEach(t => t.stop());
      Rec.mr = null; Rec.key = null;
      try { await saveClip(k, blob); toast("Tsjjel ✓"); } catch (e) { toast("Ma tsjjelch"); }
      render(true);
    };
    Rec.mr.start();
    render(true);
  } catch (e) { Rec.mr = null; Rec.key = null; toast("Ma 9dertch n7ell l-micro"); }
}
function recButtons(key) {
  if (!canRecord()) return `<p class="muted small">T-telephone ma kaysme7ch b t-tsjil.</p>`;
  return Rec.key === key ? `<button class="btn danger wide" data-action="lRecStop">⏹ W9ef t-tsjil</button>`
    : `<button class="btn wide" data-action="lRecStart" data-key="${esc(key)}" ${Rec.mr ? "disabled" : ""}>🎙 Sjjel</button>`;
}
// After each render: put the saved recordings into the page
let _audioUrls = [];
async function afterRender() {
  _audioUrls.forEach(u => URL.revokeObjectURL(u));
  _audioUrls = [];
  const lists = [...document.querySelectorAll("[data-clips]")], singles = [...document.querySelectorAll("audio[data-clip]")];
  if ((!lists.length && !singles.length) || !window.indexedDB) return;
  let keys;
  try { keys = (await AudioDB.keys()).map(String); } catch (e) { return; }
  const url = async k => { const blob = await AudioDB.get(k); if (!blob) return null; const u = URL.createObjectURL(blob); _audioUrls.push(u); return u; };
  for (const el of lists) {
    const ks = keys.filter(k => k.startsWith(el.dataset.clips)).sort().reverse();
    let h = "";
    for (const k of ks) {
      const u = await url(k);
      if (u) h += `<div class="clip"><span class="muted small">${esc(new Date(Number(k.split(":").pop())).toLocaleString())}</span><audio controls preload="none" src="${u}"></audio></div>`;
    }
    el.innerHTML = h || `<p class="muted small">Ma kayn 7tta tsjil.</p>`;
  }
  for (const el of singles) {
    const u = keys.includes(el.dataset.clip) ? await url(el.dataset.clip) : null;
    if (u) el.src = u; else el.remove();
  }
}

/* ================= Screens ================= */
function dlgLink(id, extra) {
  const d = dlgInfo(id);
  return `<button class="dlgrow" data-action="lOpenDlg" data-id="${esc(id)}"><span><b>${esc(id)}</b> ${esc(d.title)}<span class="note">${esc(d.darija)}</span></span>
    <span class="dlgside">${extra ? `<span class="small">${esc(extra)}</span>` : ""}${statusPill(id)}</span></button>`;
}
function copyBtn(id) {
  const has = !!dlgData(id).text;
  return `<button class="btn wide" data-action="lCopyPrompt" data-id="${esc(id)}" data-copy="${esc(id)}" ${has ? "" : "disabled"}>Copier l prompt d l AI</button>` +
    `<p class="muted small" data-copynote="${esc(id)}" ${has ? "hidden" : ""}>Lssa9 l 7iwar l awal</p>`;
}
// Recording form: the same subject every time, so the results can be compared
function renderRecForm(date, title) {
  const p = langProg(), b = k => "d|" + date + "|lang.rec." + k, first = recordings()[0];
  let h = `<p><b>${esc(p.recording.topic)}</b></p><p class="muted small">${esc(p.recording.minutes)} d9ay9, bla wra9.</p>` +
    recButtons("rec:" + date) + `<audio controls preload="none" data-clip="rec:${esc(date)}"></audio>` +
    `<div class="three">${field("Hdert (s)", inp(b("seconds"), { type: "number", min: 0 }))}${field("W9fat > 2 s", inp(b("pauses"), { type: "number", min: 0 }))}${field("Jomal", inp(b("sentences"), { type: "number", min: 0 }))}</div>`;
  if (first && first.date !== date) h += `<p class="muted small">L-awwal (${shortDate(first.date)}): ${show(first.seconds)} s, ${show(first.pauses)} w9fat, ${show(first.sentences)} jomal</p><audio controls preload="none" data-clip="rec:${esc(first.date)}"></audio>`;
  return card(title, h);
}
function langFocusCard(date) {
  const b = k => "d|" + date + "|track.lang." + k, x = (Store.peekDay(date).track || {}).lang || {};
  const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, n]);
  return card("Tarkiz d nhar · " + langName(),
    `<div class="field"><span>Tarkiz (/10)</span>${choices(b("focus"), ten)}</div>` +
    `<div class="field"><span>It9an (/10)</span>${choices(b("quality"), ten)}</div>` +
    (isLowFocus(x) ? `<div class="field"><span>3lach ma kentich mrekkez?</span>${choices(b("why"), PROGRAM.tracking.reasons.map(r => [r, r]), "words")}</div>` +
      field("Chr7 ktar (ikhtiyari)", area(b("reason"))) : ""));
}
// Detail page of a block
function renderLangBlock(it, date) {
  if (!langProg()) return "";
  const d = langDayData(date) || {}, k = kindInfo(it.kind), pz = blockPauses(date, it.time, it.end);
  let h = "";
  if (pz.list.length) h += `<div class="notice"><span>${pz.list.map(w => "🕌 " + esc(prayerLabel(date, w.prayer)) + " " + fromMin(w.from) + " → " + fromMin(w.to)).join("<br>")}` +
    `<br>L-we9t kayw9ef f sala.${pz.lost > 10 && it.kind !== "break" ? `<br><b>T9ss</b> b ${pz.lost} d (bla 3i9ab).` : ""}</span></div>`;
  h += card("", timerHtml(date, it));
  h += card("Checklist", `<div class="stack">${k.steps.map((s, i) => tog("d|" + date + "|lang.steps." + it.key + "." + i, s)).join("")}</div>`);
  switch (it.kind) {
    case "see": case "repeat": case "swap":
      if (it.dlg) h += card("L-7iwar", dlgLink(it.dlg));
      break;
    case "review":
      h += (d.review || []).length
        ? card("Moraja3a", d.review.map(id => `<div class="revrow">${dlgLink(id)}${choices("d|" + date + "|lang.review." + id, [["daz", "Daz"], ["no", "Ma dazch"]])}</div>`).join(""))
        : renderRecForm(date, "Awal tsjil");
      break;
    case "ai":
      h += card("L-7iwarat", todayDialogues(date).map(id => dlgLink(id) + copyBtn(id)).join("") || `<p class="muted">Walo.</p>`);
      break;
    case "check":
      h += card("Test d nhar", todayDialogues(date).map(id => dlgLink(id, lastTestText(id, date))).join("") || `<p class="muted">Walo.</p>`);
      h += langFocusCard(date);
      h += card("5 jomal 3la nharek", area("d|" + date + "|lang.sentences"));
      if (weekday(date) === 6) h += renderRecForm(date, "T-tsjil d simana");
      break;
    case "catchup": {
      const k2 = LD().khassni.slice().sort(byDate);
      const low = Object.keys(LD().dlg).filter(id => bestScore(id) != null && !k2.some(e => e.id === id)).sort((a, b) => bestScore(a) - bestScore(b)).slice(0, 5);
      h += card("Khassni n3awd", k2.map(e => dlgLink(e.id, shortDate(e.date))).join("") || `<p class="muted">Walo.</p>`);
      h += card("A9all n9ta", low.map(id => dlgLink(id, bestScore(id) + "/10")).join("") || `<p class="muted">Walo.</p>`);
      break;
    }
    case "final": {
      const pick = (Store.peekDay(date).lang || {}).final;
      h += card("9 d l-7iwarat", pick && pick.length ? pick.map(id => dlgLink(id, lastTestText(id, date))).join("")
        : `<button class="btn primary wide" data-action="lPickFinal" data-date="${esc(date)}">Khtar 9 d l-7iwarat</button>`);
      h += renderRecForm(date, "T-tsjil l-akhir");
      break;
    }
  }
  return h;
}
// Card on top of Lyoum on a language day
let _curKey = null;
function renderLangToday(date) {
  if (!isLangDay(date)) return "";
  const items = langBlockItems(date), n = nowParts(), d = langDayData(date) || {};
  let h = "";
  if (n.date === date) {
    const cur = items.find(it => n.min >= toMin(it.time) && n.min < toMin(it.end));
    const next = items.find(it => toMin(it.time) > n.min);
    const pr = prayerWindows(date).find(w => n.min >= w.from && n.min < w.to);
    _curKey = cur ? cur.key : "";
    if (pr) h += `<div class="notice">🕌 Sala daba: ${esc(prayerLabel(date, pr.prayer))} (7tta ${fromMin(pr.to)})</div>`;
    if (cur) h += `<button class="curblock" data-action="open" data-id="${esc(cur.id)}"><span class="muted small">Daba · ${cur.time} → ${cur.end}</span><b>${esc(cur.label)}</b></button>` + timerHtml(date, cur);
    if (next) h += `<p class="small">Men b3d (${next.time}): ${esc(next.label)}</p>`;
  }
  if ((d.new || []).length) h += `<h3>7iwarat d lyoum</h3>` + d.new.map(id => dlgLink(id)).join("");
  if ((d.review || []).length) h += `<h3>Moraja3a (${d.review.length})</h3>` + d.review.map(id => dlgLink(id, reviewResult(date, id) === "daz" ? "Daz" : reviewResult(date, id) === "no" ? "Ma dazch" : "")).join("");
  if (date !== firstWorkingDay() && langProg().bnadem) h += tog("d|" + date + "|lang.bnadem", langProg().bnadem, "wide");
  return card(langName(), h || `<p class="muted">Walo lyoum.</p>`);
}
// One page per dialogue
function renderDialogue() {
  const id = UI.detail.id, d = dlgInfo(id), x = dlgData(id), p = langProg();
  if (!p) { UI.detail = null; return renderLyoum(); }
  const b = k => "L|dlg." + id + "." + k, best = bestScore(id), r = draftScore(id);
  let h = `<div class="detailhead"><button class="btn" data-action="back">‹ Rja3</button>
    <div><div class="date">${esc(d.title)}</div><div class="sub">${esc(id)} · ${esc(dlgLevel(id))} · ${esc(d.unit)}</div></div></div>`;
  h += card("", `<p>${esc(d.darija)}</p><p>${statusPill(id)}${best != null ? ` <span class="muted small">A7san test: ${best}/10</span>` : ""}</p>`);
  h += card("N-nass", `<button class="btn wide" data-action="lHide">${UI.hideText ? "👁 Werri n-nass" : "🙈 Khebbi n-nass"}</button>` +
    (UI.hideText ? `<p class="muted">N-nass mkhbbi: gol l-7iwar mn rasek.</p>`
      : field("L kalimat", `<textarea class="inp" rows="6" data-bind="${esc(b("vocab"))}">${esc(x.vocab || "")}</textarea>`) +
        field("L 7iwar", `<textarea class="inp" rows="10" data-bind="${esc(b("text"))}">${esc(x.text || "")}</textarea>`)));
  h += card("AI", copyBtn(id));
  h += card("Test (" + p.test.pass + "/10 bach ydouz)", `<div class="stack">${p.test.criteria.map((c, i) =>
      tog(b("draft." + i), c.points + " · " + c.text + (c.required ? " (darouri)" : ""))).join("")}</div>
    <p class="big">${r.score}/10 ${r.pass ? "✓" : ""}</p><button class="btn primary wide" data-action="lSaveTest" data-id="${esc(id)}">Sjjel n-natija</button>` +
    ((x.tests || []).length ? `<h3>L-historique</h3><ul class="plain">${x.tests.slice().reverse().map(t => `<li><span>${esc(shortDate(t.date))}</span><span>${t.score}/10 ${t.pass ? "Daz ✓" : "Ma dazch ✗"}</span></li>`).join("")}</ul>` : ""));
  h += card("Sjjel rasek (akhir 3)", recButtons("dlg:" + id + ":") + `<div data-clips="dlg:${esc(id)}:"></div>`);
  return h;
}
// Progress tab
function langBar(label, x, n) {
  return `<div class="cat"><div class="catline"><span>${esc(label)}</span><span>${x}/${n}</span></div><div class="progress thin"><div class="bar" style="width:${n ? Math.round(x / n * 100) : 0}%"></div></div></div>`;
}
function renderLangTab() {
  const p = langProg(), importBtn = `<label class="btn primary filebtn">Import program d ${esc(langName())}<input type="file" data-langfile="1" hidden></label>`;
  if (!p) return card(langName(), `<p>Mazal ma dkhelti l-fichier dyal l-brnamaj.</p>` + importBtn);
  const all = p.dialogues.map(d => d.id), done = all.filter(isPassed);
  let h = card("Ta9addom", `<div class="scorebig">${done.length}/${all.length}</div>` +
    langLevels().map(lv => { const ids = all.filter(i => dlgLevel(i) === lv); return langBar(lv, ids.filter(isPassed).length, ids.length); }).join("") +
    `<p><b>${esc(planText())}</b></p><p>Iyam mtab3in: <b>${langStreak()}</b></p>`);
  // Average test score of each week
  let weeks = "";
  if (LD().start) for (let w = weekStart(LD().start); w <= (LD().end || LD().start); w = addDays(w, 7)) {
    const sc = testsIn(w, addDays(w, 6));
    weeks += `<li><span>${shortDate(w)} → ${shortDate(addDays(w, 6))}</span><span>${sc.length ? round1(avg(sc)) + "/10 (" + sc.length + ")" : "-"}</span></li>`;
  }
  h += card("Moyen dyal t-tests", `<ul class="plain">${weeks}</ul>`);
  const recs = recordings(), first = recs[0], last = recs[recs.length - 1];
  h += card("T-tsjil", lineChart(recs.filter(r => r.seconds != null).map(r => ({ label: shortDate(r.date), y: r.seconds })), "s hdert") +
    lineChart(recs.filter(r => r.pauses != null).map(r => ({ label: shortDate(r.date), y: r.pauses })), "w9fat > 2 s") +
    (first ? `<p class="small">L-awwal (${shortDate(first.date)})</p><audio controls preload="none" data-clip="rec:${esc(first.date)}"></audio>` : "") +
    (last && last !== first ? `<p class="small">L-akhir (${shortDate(last.date)})</p><audio controls preload="none" data-clip="rec:${esc(last.date)}"></audio>` : ""));
  const k = LD().khassni.slice().sort(byDate), pl = k.length > 3 && ta3widPlan();
  h += card("Khassni n3awd (" + k.length + ")", (k.map(e => dlgLink(e.id, shortDate(e.date))).join("") || `<p class="muted">Walo.</p>`) +
    (pl ? `<button class="btn primary wide" data-action="lTa3wid">Nhar t-ta3wid</button>` : ""));
  h += card("Ga3 l-7iwarat", langLevels().map(lv => `<h3>${esc(lv)}</h3>` + all.filter(i => dlgLevel(i) === lv).map(id => dlgLink(id)).join("")).join(""));
  return h;
}
// Settings card
function langSettingsCard() {
  const p = langProg();
  let h = p ? `<p>Mdkhel: <b>${esc(p.name)}</b> · ${p.dialogues.length} 7iwar · ${p.days.length} nhar</p>` : `<p class="muted">Mazal ma dkhelti l-fichier dyal l-brnamaj.</p>`;
  h += `<label class="btn filebtn">Import program d ${esc(langName())}<input type="file" data-langfile="1" hidden></label>`;
  if (p) h += `<div class="two">${field("Bdya", inp("L|start", { type: "date", rerender: true }))}${field("Sala", inp("L|end", { type: "date", rerender: true }))}</div>`;
  const perm = "Notification" in window ? Notification.permission : "none";
  h += `<h3>Notification f l-adan</h3><p class="muted small">Katkhdem ghir ila kanet l-app m7loula.</p>` +
    (perm === "granted" ? `<p>✓ Mkhdouma</p>` : perm === "none" ? `<p class="muted">T-telephone ma kaysme7ch.</p>` : `<button class="btn" data-action="lNotify">Khlli l-app tsifet notification</button>`);
  return card("Fatra dyal " + langName(), h);
}
function langItemStatus(it, date) { return langBlockDone(it, date) ? "✓" : timerOf(date, it.key).run ? "▶" : ""; }

/* ================= Events ================= */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const date = el.dataset.date, key = el.dataset.key, id = el.dataset.id, tb = "d|" + date + "|lang.timer." + key + ".";
  switch (el.dataset.action) {
    case "lOpenDlg": openDetail({ kind: "dialogue", id }); break;
    case "lTimerStart": setBound(tb + "run", Date.now()); render(true); break;
    case "lTimerPause": setBound(tb + "acc", elapsedMs(date, key)); setBound(tb + "run", null); render(true); break;
    case "lTimerReset": setBound(tb + "acc", 0); setBound(tb + "run", null); render(true); break;
    case "lHide": UI.hideText = !UI.hideText; render(true); break;
    case "lCopyPrompt": if (dlgData(id).text) copyText(aiPromptText(id), "Prompt tcopia"); else toast("Lssa9 l 7iwar l awal"); break;
    case "lSaveTest": saveTest(id); render(true); break;
    case "lRecStart": recStart(key); break;
    case "lRecStop": if (Rec.mr) Rec.mr.stop(); break;
    case "lPickFinal": pickFinal(date); render(true); break;
    case "lTa3wid": {
      const pl = ta3widPlan();
      if (pl && confirm("Nhar t-ta3wid: " + longDate(pl.first) + " ghadi ywelli nhar dyal \"Khassni n3awd\". Ga3 l-7iwarat jdad w l-moraja3at men b3dou kayt2ekhro b nhar khddam wa7ed.\nNhar l-akhir jdid: " + longDate(pl.end) + ".\nNkmmel?")) {
        applyTa3wid(); toast("Nhar l-akhir jdid: " + shortDate(pl.end)); render(true);
      }
      break;
    }
    case "lNotify": Notification.requestPermission().then(() => render(true)); break;
  }
});
// The AI button works as soon as the dialogue text is pasted
document.addEventListener("input", e => {
  const m = e.target.dataset && e.target.dataset.bind && e.target.dataset.bind.match(/^L\|dlg\.([^.]+)\.text$/);
  if (!m) return;
  const has = !!e.target.value.trim();
  document.querySelectorAll(`[data-copy="${m[1]}"]`).forEach(b => { b.disabled = !has; });
  document.querySelectorAll(`[data-copynote="${m[1]}"]`).forEach(n => { n.hidden = has; });
});
// Import of the private program file (the file inputs have no "accept" filter: Android greys out .json files with it; the content is checked here)
document.addEventListener("change", e => {
  const el = e.target;
  if (!el.dataset || !el.dataset.langfile || !el.files || !el.files[0]) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const obj = JSON.parse(reader.result);
      if (!obj || obj.format !== "lang-program-1" || !Array.isArray(obj.dialogues) || !Array.isArray(obj.days) || !obj.templates) { toast("Had l-fichier machi brnamaj dyal l-logha"); return; }
      if (langProg() && !confirm("Ghadi tbeddel l-brnamaj li kayn. T-ta9addom dyalek kayb9a. Ila kenti dert \"Nhar t-ta3wid\", l-plan kayrja3 kif kan. Nkmmel?")) return;
      LD().program = obj; LD().start = obj.start || ""; LD().end = obj.end || "";
      Store.save();
      toast("Dkhel ✓ " + obj.dialogues.length + " 7iwar, " + obj.days.length + " nhar");
      render();
    } catch (err) { toast("Had l-fichier ma tqrach"); }
  };
  reader.readAsText(el.files[0]);
  el.value = "";
});

/* ================= Clock: timers every second, prayers every 20 s ================= */
const _notified = new Set();
function notifyTick() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const n = nowParts(), pt = prayerTimes(n.date) || {};
  Object.keys(PROGRAM.prayerNames).forEach(p => {
    const k = n.date + p;
    if (!pt[p] || Math.floor(n.min) !== toMin(pt[p]) || _notified.has(k)) return;
    _notified.add(k);
    const title = "🕌 " + prayerLabel(n.date, p), body = "Adan " + pt[p];
    if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, { body })).catch(() => {});
    else { try { new Notification(title, { body }); } catch (err) { /* this phone needs the service worker */ } }
  });
}
setInterval(() => {
  document.querySelectorAll("[data-timer]").forEach(el => {
    el.textContent = timerText(el.dataset.date, { key: el.dataset.key, time: el.dataset.start, end: el.dataset.end });
  });
}, 1000);
setInterval(() => {
  notifyTick();
  // Lyoum: show the new block when it starts (never while typing)
  if (typeof UI === "undefined" || UI.tab !== "lyoum" || UI.detail || UI.date !== langToday() || !isLangDay(UI.date)) return;
  const n = nowParts(), cur = langBlockItems(UI.date).find(it => n.min >= toMin(it.time) && n.min < toMin(it.end));
  const a = document.activeElement;
  if ((cur ? cur.key : "") !== _curKey && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) render(true);
}, 20000);
