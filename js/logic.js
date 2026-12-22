/* logic.js — calculations only (no screen code):
   dates, prayer times, the day list, the weekly score and the report. */

/* ================= Dates ================= */
// Dates are strings "YYYY-MM-DD". We use noon to avoid daylight-saving problems.
function parseDate(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); }
function fmtDate(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function todayStr() { return fmtDate(new Date()); }
function addDays(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return fmtDate(d); }
function diffDays(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 86400000); }
function weekday(s) { return parseDate(s).getDay(); } // 0 = l-7ed ... 6 = s-sebt
function shortDate(s) { return s.slice(8, 10) + "/" + s.slice(5, 7); }

const DAY_NAMES = ["L-7ed", "T-tnin", "T-tlat", "L-arb3", "L-khmis", "L-jem3a", "S-sebt"];
const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
function longDate(s) { const d = parseDate(s); return DAY_NAMES[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear(); }

/* ================= Times ================= */
function toMin(t) { if (!t) return null; const [h, m] = t.split(":").map(Number); return h * 60 + m; }
function fromMin(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
// Bedtime: a time before 12:00 means "after midnight" (00:30 → 24:30)
function bedMin(t) { const m = toMin(t); return m == null ? null : (m < 720 ? m + 1440 : m); }
function num(v) { return v === "" || v == null || isNaN(Number(v)) ? null : Number(v); }
function round1(x) { return Math.round(x * 10) / 10; }

/* ================= Program position ================= */
function dayIndex(date) { return diffDays(PROGRAM.startDate, date) + 1; }

// The program week (S1..S4 / Tests) that contains this date, or null
function programWeek(date) { return PROGRAM.weeks.find(w => date >= w.start && date <= w.end) || null; }

// Training week from the calendar (1..4)
function calendarTraining(date) {
  const w = programWeek(date);
  if (w) return w.training;
  return date < PROGRAM.startDate ? 1 : PROGRAM.afterEndTraining;
}

// Training week used for a day's session (saved > Settings > calendar)
function trainingWeekFor(date) {
  const t = Store.peekDay(date).training;
  if (t && t.week) return t.week;
  const s = Store.settings.trainingWeek;
  return s && s !== "auto" ? Number(s) : calendarTraining(date);
}

function isTestDay(date) { return PROGRAM.monthlyTests.some(t => t.day === date); }

/* ================= Prayer times =================
   1. The fixed times typed in Settings come first.
   2. A prayer without a fixed time uses the adhan library (if a city is set). */
// Fixed times for a date. Past days keep the times they had (saved in day.times).
function fixedTimes(date) {
  const day = Store.peekDay(date);
  return (date < todayStr() && day.times) || Store.settings.prayers;
}
// Copies the fixed times into today's record, so later changes do not touch past days
function snapshotTimes() {
  const t = Store.data.days[todayStr()];
  if (t) t.times = JSON.parse(JSON.stringify(Store.settings.prayers));
}
function iqamaTime(date, p) {
  const f = fixedTimes(date);
  if (p === "dhuhr" && weekday(date) === 5 && (f.jumua || {}).iqama) return f.jumua.iqama; // Friday: Jumu'a
  return (f[p] || {}).iqama || null;
}
// Returns { fajr: "HH:MM" or null, dhuhr, asr, maghrib, isha }, or null if all are unknown
function prayerTimes(date) {
  const fixed = fixedTimes(date), calc = computedTimes(date) || {}, out = {};
  Object.keys(PROGRAM.prayerNames).forEach(p => { out[p] = (fixed[p] || {}).adhan || calc[p] || null; });
  return Object.values(out).some(Boolean) ? out : null;
}
function hasAllTimes(date) { const pt = prayerTimes(date); return !!pt && Object.values(pt).every(Boolean); }

const _ptCache = {};
function hasCity() {
  const s = Store.settings;
  return num(s.lat) != null && num(s.lng) != null && s.lat !== "" && s.lng !== "";
}
// Calculated times: { fajr: "HH:MM", dhuhr, asr, maghrib, isha } or null
function computedTimes(date) {
  if (!hasCity()) return null;
  const s = Store.settings;
  const key = date + "|" + s.lat + "|" + s.lng + "|" + s.tz + "|" + s.method;
  if (_ptCache[key]) return _ptCache[key];
  try {
    const [y, m, d] = date.split("-").map(Number);
    const coords = new adhan.Coordinates(Number(s.lat), Number(s.lng));
    const methodFn = adhan.CalculationMethod[s.method] || adhan.CalculationMethod.Turkey;
    const pt = new adhan.PrayerTimes(coords, new Date(y, m - 1, d), methodFn());
    let fmt;
    try {
      fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: s.tz || undefined });
    } catch (e) { // wrong time zone name → phone's time zone
      fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    }
    const f = x => fmt.format(x);
    const out = { fajr: f(pt.fajr), dhuhr: f(pt.dhuhr), asr: f(pt.asr), maghrib: f(pt.maghrib), isha: f(pt.isha) };
    _ptCache[key] = out;
    return out;
  } catch (e) {
    return null;
  }
}
function clearPrayerCache() { for (const k in _ptCache) delete _ptCache[k]; }

/* ================= The day list ================= */
function sessionIdFor(date) { return PROGRAM.weekdaySession[weekday(date)] || null; }

// Normal day from the sales start date: the last 45 min of the first project block become sales
function addSales(items) {
  const S = PROGRAM.sales, out = [];
  items.forEach(it => {
    if (it.id !== S.splitId) { out.push(it); return; }
    const rest = it.planned - S.min;
    out.push(Object.assign({}, it, { planned: rest, label: "Khedma: project (" + rest + " d)" }));
    out.push({ t: fromMin(toMin(it.t) + rest), id: "sales", type: "minutes", sales: true, short: "Sales", planned: S.min, label: S.label + " (" + S.min + " d)" });
  });
  return out;
}

// Returns the list of items for a date, sorted by time
function buildDay(date) {
  const wd = weekday(date);
  const isFriday = wd === 5;
  const lang = isLangDay(date);
  const times = prayerTimes(date);
  let items = (lang ? PROGRAM.langDay : PROGRAM.day).map(x => Object.assign({}, x));
  if (!lang && date >= PROGRAM.sales.from) items = addSales(items);

  // Friday: "Wqt 7orr" becomes "Review dyal s-simana"
  if (isFriday) items = items.map(it => PROGRAM.fridayExtras.replace[it.id] ? Object.assign({ t: it.t }, PROGRAM.fridayExtras.replace[it.id]) : it);

  let prevEnd = null; // end (minutes) of the last item that has a duration
  items = items.map(it => {
    if (it.type === "session") {
      const sid = sessionIdFor(date);
      if (isTestDay(date)) { it.type = "tests"; it.label = PROGRAM.testDayLabel; if (it.afterIqama) it.dur = 60; }
      else if (sid) {
        it.sessionId = sid; it.label = "Tadrib: " + PROGRAM.sessions[sid].title;
        if (it.afterIqama) it.dur = PROGRAM.sessions[sid].minutes;
        if (lang && /^swim/.test(sid)) it.note = PROGRAM.lang.swimNote;
      }
    }
    if (it.type === "prayer") {
      it.label = (isFriday && it.prayer === "dhuhr") ? PROGRAM.fridayExtras.dhuhrLabel : PROGRAM.prayerNames[it.prayer];
      it.time = times ? times[it.prayer] : null;
      const iq = iqamaTime(date, it.prayer);
      it.note = iq ? "I9ama " + iq : (it.time ? PROGRAM.prayerNote : PROGRAM.noCityText);
    } else {
      // Times that follow the prayers or the item before
      let t = it.t;
      if (it.afterIqama) { const iq = iqamaTime(date, it.afterIqama); if (iq) t = fromMin(toMin(iq) + it.plus); }
      if (it.afterPrev && prevEnd != null) t = fromMin(prevEnd);
      if (it.notBeforePrev && prevEnd != null && prevEnd > toMin(t)) t = fromMin(prevEnd);
      it.time = t;
      if (it.until) { it.planned = Math.max(0, toMin(it.until) - toMin(t)); it.dur = it.planned; it.label = "Khedma: project (" + it.planned + " d)"; }
      if (it.dur != null) { prevEnd = toMin(t) + it.dur; it.end = fromMin(prevEnd); }
    }
    if ((wd === 0 || wd === 6) && it.noteWeekend) it.note = it.noteWeekend;
    return it;
  });
  items = items.filter(it => !(it.until && it.planned === 0)); // a morning block with no time left disappears
  if (lang) items = items.concat(langBlockItems(date));

  // Sort keys: prayers without a time keep their place in the list
  let last = 0;
  items.forEach((it, i) => { it.order = i; it.sortKey = it.time ? toMin(it.time) : last + 0.01; last = it.sortKey; });

  if (isFriday) PROGRAM.fridayExtras.add.concat(lang ? PROGRAM.fridayExtras.langAdd : []).forEach(x => {
    // "before": 5 minutes before another item
    const ref = x.before && items.find(i => i.id === x.before);
    const time = ref ? fromMin(toMin(ref.time) - 5) : x.t;
    items.push(Object.assign({}, x, { time, sortKey: toMin(time), order: 99 }));
  });

  items.sort((a, b) => a.sortKey - b.sortKey || a.order - b.order);
  return items;
}

/* ================= Day values ================= */
// Wake before Fajr? true / false / null (unknown)
function wakeOnTime(date) {
  const day = Store.peekDay(date);
  if (!day.wakeAt) return null;
  const pt = prayerTimes(date);
  if (!pt || !pt.fajr) return null;
  return toMin(day.wakeAt) < toMin(pt.fajr);
}
function sleepHours(day) {
  if (!day.sleepAt || !day.wakeAt) return null;
  return (toMin(day.wakeAt) + 1440 - bedMin(day.sleepAt)) / 60;
}
function bookPages(day) { const c = day.counts || {}; return (num(c.ktab) || 0) + (num(c.ktab2) || 0); }
function projectMinutes(day) { const m = day.minutes || {}; return Object.values(m).reduce((a, v) => a + (num(v) || 0), 0); }
function trainingValue(date) {
  const day = Store.peekDay(date);
  if (isTestDay(date)) return testsDoneOn(date) ? 1 : 0;
  const mode = day.training && day.training.mode;
  return mode === "full" ? 1 : mode === "mini" ? 0.5 : 0;
}
function testsDoneOn(date) {
  return PROGRAM.monthlyTests.some(t => t.day === date && num(Store.data.monthly[t.key]) != null);
}
function needsReason(date) { return wakeOnTime(date) === false && !Store.peekDay(date).missReason; }

// Is an item done? (for the progress bar). null = not counted (info items)
function itemDone(it, date) {
  const day = Store.peekDay(date);
  switch (it.type) {
    case "info": return null;
    case "wake": return !!day.wakeAt && !needsReason(date);
    case "prayer": return !!(day.prayers && day.prayers[it.prayer] && day.prayers[it.prayer].done);
    case "quran": return (num((day.counts || {}).quran) || 0) > 0;
    case "book": return (num((day.counts || {})[it.id]) || 0) > 0;
    case "check": return !!(day.checks && day.checks[it.id]);
    case "minutes": return (num((day.minutes || {})[it.id]) || 0) > 0;
    case "session": return !!(day.training && day.training.mode);
    case "tests": return testsDoneOn(date);
    case "log": return num((day.log || {}).mood) != null;
    case "fridayTests": return num((day.friday || {}).weight) != null;
    case "review": { const r = (day.friday || {}).reflection || {}; return !!(r.good || r.bad || r.why || r.change); }
    case "lblock": return langBlockDone(it, date);
  }
  return null;
}

/* ================= Tracking: when, how well, how focused =================
   Saved in day.track[itemId] = {
     when: "ontime" | "late" | "no",  at: "HH:MM" (real start if "late"),
     quality: 1-10, focus: 1-10, why: reason button, reason: free text,
     plan: planned time, task: short name }  (plan and task are saved by the app) */
function isTracked(it) { return ["check", "quran", "book", "minutes", "session"].includes(it.type); }
function isFocusItem(it) { return !!it.focus || PROGRAM.tracking.focusTypes.includes(it.type); }
function taskName(it) { return it.short || PROGRAM.tracking.names[it.type] || it.label; }
function isLowFocus(x) { const f = num(x && x.focus); return f != null && f <= PROGRAM.tracking.lowFocus; }
function oneLine(s) { return String(s || "").replace(/\s+/g, " ").trim(); }

// The part of the day (index in PROGRAM.tracking.periods) of a time "HH:MM"
function periodIndex(time) {
  let m = toMin(time);
  const list = PROGRAM.tracking.periods;
  if (m < toMin(list[0].from)) m += 1440; // after midnight = still the night before
  let idx = 0;
  list.forEach((p, i) => { if (m >= toMin(p.from)) idx = i; });
  return idx;
}

// All tracking numbers for a list of dates
function trackStats(dates) {
  const rows = [];
  dates.forEach(d => {
    const tr = Store.peekDay(d).track || {};
    Object.keys(tr).forEach(id => {
      const x = tr[id];
      // Real start time. Unknown if "late" but no time was typed.
      const start = x.when === "late" ? (x.at || null) : x.plan;
      rows.push(Object.assign({}, x, { date: d, id, start, focus: num(x.focus), quality: num(x.quality) }));
    });
  });
  const did = rows.filter(r => r.when !== "no");
  const rated = did.filter(r => r.focus != null);
  const group = (key, label) => {
    const list = rated.filter(key);
    return { label, n: list.length, avg: avg(list.map(r => r.focus)) };
  };
  const late = rows.filter(r => r.when === "late");
  // Minutes between the planned and the real time
  const gaps = late.filter(r => r.at && r.plan).map(r => {
    let g = Math.abs(toMin(r.at) - toMin(r.plan));
    return g > 720 ? 1440 - g : g;
  });
  const low = rated.filter(isLowFocus);
  const reasons = {};
  low.forEach(r => { if (r.why) reasons[r.why] = (reasons[r.why] || 0) + 1; });
  return {
    n: rated.length,
    focusAvg: avg(rated.map(r => r.focus)),
    qualityAvg: avg(did.map(r => r.quality)),
    periods: PROGRAM.tracking.periods.map((p, i) => group(r => r.start && periodIndex(r.start) === i, p.label)),
    tasks: [...new Set(rated.map(r => r.task))].map(t => group(r => r.task === t, t)).sort((a, b) => b.avg - a.avg),
    reasons: Object.keys(reasons).map(k => ({ why: k, n: reasons[k] })).sort((a, b) => b.n - a.n),
    low: low.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.plan).localeCompare(String(b.plan))),
    onTime: rows.filter(r => r.when === "ontime").length,
    late: late.length,
    lateAvg: avg(gaps),
    no: rows.filter(r => r.when === "no").length
  };
}

// Project blocks of a list of dates, with what was done and not done (sales: what was learned)
function workRows(dates) {
  const rows = [];
  dates.forEach(d => {
    const day = Store.peekDay(d);
    buildDay(d).filter(it => it.type === "minutes").forEach(it => {
      const w = (day.work || {})[it.id] || {}, min = num((day.minutes || {})[it.id]) || 0;
      const a = oneLine(it.sales ? w.learned : w.done), b = oneLine(it.sales ? w.apply : w.not);
      if (min || a || b) rows.push({ date: d, time: it.time, min, sales: !!it.sales, a, b });
    });
  });
  return rows;
}
// Project target of one day (minutes)
function dayTarget(date) { return isLangDay(date) ? PROGRAM.langProjectTarget : PROGRAM.projectTarget; }

/* ================= Training helpers ================= */
// "3×6" → { sets: 3, target: "6" } ; "—" → null ; { p, name } → with a new name
function parsePresc(p) {
  let name = null;
  if (p && typeof p === "object") { name = p.name; p = p.p; }
  if (!p || p === "—") return null;
  const m = String(p).match(/^(\d+)×\s*(.*)$/);
  if (!m) return { sets: 1, target: p, text: p, name };
  return { sets: Number(m[1]), target: m[2], text: p, name };
}
// Best reps (or seconds) in one set for an exercise during a list of dates
function bestSet(dates, key) {
  let best = null;
  dates.forEach(d => {
    const t = Store.peekDay(d).training;
    const sets = t && t.sets && t.sets[key];
    if (sets) sets.forEach(x => { const r = num(x && x.r); if (r != null && (best == null || r > best)) best = r; });
  });
  return best;
}
function techTotal(day) {
  const t = day.training && day.training.extra && day.training.extra.tech;
  if (!t || !t.some(v => num(v) != null)) return null;
  return t.reduce((a, v) => a + (num(v) || 0), 0);
}
function reactionAvg(day) {
  const r = (day.friday || {}).reaction || [];
  const vals = r.map(num).filter(v => v != null);
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
}

/* ================= Weeks ================= */
// Saturday that starts the week of this date
function weekStart(date) { return addDays(date, -((weekday(date) + 1) % 7)); }
function weekDates(start) { return [0, 1, 2, 3, 4, 5, 6].map(i => addDays(start, i)); }
function weekNumber(start) { return Math.floor(diffDays(PROGRAM.startDate, start) / 7) + 1; }

function avg(list) { const v = list.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }

// All numbers of one week
function weekStats(start) {
  const dates = weekDates(start);
  const days = dates.map(d => Store.peekDay(d));
  const st = { start, end: dates[6], dates, n: weekNumber(start) };

  // 1. Wake before Fajr
  st.wake = dates.filter(d => wakeOnTime(d) === true).length;
  st.missedWakes = dates.filter(d => wakeOnTime(d) === false).map(d => ({ date: d, reason: Store.peekDay(d).missReason || "" }));
  st.wakeUnknown = dates.filter(d => Store.peekDay(d).wakeAt && wakeOnTime(d) == null).length;

  // 2. Prayers on time + jama'a
  st.prayers = 0; st.jamaa = 0;
  days.forEach(day => Object.keys(PROGRAM.prayerNames).forEach(p => {
    const x = (day.prayers || {})[p];
    if (x && x.done && x.onTime) st.prayers++;
    if (x && x.done && x.jamaa) st.jamaa++;
  }));

  // 3-4. Pages
  st.quran = days.reduce((a, day) => a + (num((day.counts || {}).quran) || 0), 0);
  st.book = days.reduce((a, day) => a + bookPages(day), 0);

  // 5. Training
  st.training = dates.reduce((a, d) => a + trainingValue(d), 0);
  st.mini = days.filter(day => day.training && day.training.mode === "mini").length;
  st.trainMinutes = days.reduce((a, day) => a + (num((day.training || {}).minutes) || 0), 0);
  st.rpeAvg = avg(days.map(day => num((day.training || {}).rpe)));
  const pains = days.map(day => num((day.training || {}).pain)).filter(v => v != null);
  st.painMax = pains.length ? Math.max(...pains) : null;

  // 6. Project
  st.projectMin = days.reduce((a, day) => a + projectMinutes(day), 0);
  st.projectTargetMin = dates.reduce((a, d) => a + dayTarget(d), 0);

  // 7. Sleep
  const limit = toMin(PROGRAM.score.sleepBy);
  st.sleep = days.filter(day => day.sleepAt && bedMin(day.sleepAt) <= limit).length;
  st.bedAvg = avg(days.map(day => bedMin(day.sleepAt)));
  st.wakeAvg = avg(days.map(day => toMin(day.wakeAt)));
  st.hoursAvg = avg(days.map(sleepHours));

  // 8. Phone
  st.phone = days.filter(day => { const h = num((day.log || {}).phone); return h != null && h <= PROGRAM.score.phoneMaxHours; }).length;
  st.phoneAvg = avg(days.map(day => num((day.log || {}).phone)));

  // 9-10. Family call and food
  st.family = days.filter(day => (day.checks || {}).appel).length;
  st.food = days.reduce((a, day) => a + ((day.checks || {}).ftor ? 1 : 0) + ((day.checks || {}).dinner ? 1 : 0), 0);

  // Mood
  const moods = days.map(day => num((day.log || {}).mood)).filter(v => v != null);
  st.moodAvg = avg(moods);
  st.moodMin = moods.length ? Math.min(...moods) : null;
  st.moodMax = moods.length ? Math.max(...moods) : null;

  // Friday numbers
  const fri = Store.peekDay(dates[6]);
  st.weight = num((fri.friday || {}).weight);
  st.prevWeight = num((Store.peekDay(addDays(dates[6], -7)).friday || {}).weight);
  st.prev2Weight = num((Store.peekDay(addDays(dates[6], -14)).friday || {}).weight);
  st.reaction = reactionAvg(fri);
  st.reflection = (fri.friday || {}).reflection || {};

  // Best sets
  st.bestPushups = bestSet(dates, "pushups");
  st.bestInvrow = bestSet(dates, "invrow");
  st.bestPlank = bestSet(dates, "plank");

  // Technique (Saturday = first day)
  const sat = Store.peekDay(dates[0]);
  st.tech = techTotal(sat);
  st.mistake = ((sat.training || {}).extra || {}).mistake || "";

  // Reading ideas
  st.ideas = dates.filter(d => (Store.peekDay(d).note || {}).idea).map(d => ({ date: d, idea: Store.peekDay(d).note.idea }));

  // ---- Score ----
  const actual = {
    wake: st.wake, prayers: st.prayers, quran: st.quran, book: st.book, training: st.training,
    project: st.projectMin, sleep: st.sleep, phone: st.phone, family: st.family, food: st.food
  };
  st.cats = PROGRAM.score.categories.map(c => {
    const target = c.key === "project" ? st.projectTargetMin : c.target;
    const pct = target ? Math.min(100, actual[c.key] / target * 100) : 0;
    return Object.assign({}, c, { actual: actual[c.key], target, pct });
  });
  // 11. Language program, only in a week that has language days
  st.lang = langWeek(dates);
  if (st.lang && st.lang.planned) st.cats.push({ key: "lang", label: langName(), unit: "7iwar", actual: st.lang.passed, target: st.lang.planned, pct: Math.min(100, st.lang.passed / st.lang.planned * 100) });
  st.score = st.cats.reduce((a, c) => a + c.pct, 0) / st.cats.length;
  st.status = PROGRAM.score.status.find(x => Math.round(st.score) >= x.min);

  // ---- Flags ----
  const f = PROGRAM.score.flags;
  const tadribPct = st.cats.find(c => c.key === "training").pct;
  st.flags = [];
  st.flags.push({ kind: "training", text: (tadribPct >= 85 && (st.painMax == null || st.painMax <= 3)) ? f.nextWeek : f.repeatWeek });
  if (st.painMax != null && st.painMax > 3) st.flags.push({ kind: "danger", text: f.footPain });
  if (st.weight != null && st.prevWeight != null && st.prev2Weight != null &&
      st.prevWeight - st.weight > 1 && st.prev2Weight - st.prevWeight > 1) st.flags.push({ kind: "danger", text: f.weightDrop });
  if (st.moodAvg != null && st.moodAvg <= 4) st.flags.push({ kind: "danger", text: f.lowMood });
  return st;
}

/* ================= Report for the coach ================= */
function show(v, digits) {
  if (v == null) return "-";
  return digits != null ? String(Math.round(v * Math.pow(10, digits)) / Math.pow(10, digits)) : String(v);
}
function buildReport(start) {
  const st = weekStats(start);
  const c = k => st.cats.find(x => x.key === k);
  const missed = st.missedWakes.length
    ? st.missedWakes.map(m => shortDate(m.date) + " (" + (m.reason || "-") + ")").join("; ")
    : "walo";
  const r = st.reflection;
  const lines = [
    "RAPPORT SIMANA S" + st.n + " (" + shortDate(st.start) + " → " + shortDate(st.end) + ")",
    "Score: " + Math.round(st.score) + "% (" + st.status.name + ")",
    "1. Fi9 l-fajr: " + st.wake + "/7 (fatouni: " + missed + ")",
    "2. Salawat f l-wqt: " + st.prayers + "/35 | jama3a: " + st.jamaa,
    "3. Quran: " + st.quran + "/21 sf7a",
    "4. Ktab: " + st.book + "/70 sf7a",
    "5. Tadrib: " + show(st.training) + "/7 (sghira: " + st.mini + ") | minutes: " + st.trainMinutes +
      " | RPE moyen: " + show(st.rpeAvg, 1) + " | wja3 rjel max: " + show(st.painMax) + "/10",
    "6. Project: " + show(st.projectMin / 60, 1) + " h / " + show(st.projectTargetMin / 60, 1) + " h",
    "7. N-n3as qbel " + PROGRAM.score.sleepBy + ": " + st.sleep + "/7 | n3as moyen: " + (st.bedAvg == null ? "-" : fromMin(st.bedAvg)) +
      " | fi9 moyen: " + (st.wakeAvg == null ? "-" : fromMin(st.wakeAvg)) + " | sa3at moyen: " + show(st.hoursAvg, 1),
    "8. Telephone ≤ " + PROGRAM.score.phoneMaxHours + " h: " + st.phone + "/7 | moyen: " + show(st.phoneAvg, 1) + " h",
    "9. Appel l-3a2ila: " + st.family + "/7",
    "10. Makla: " + st.food + "/14",
    ...(st.cats[10] ? ["11. " + st.cats[10].label + ": " + st.cats[10].actual + "/" + st.cats[10].target + " 7iwar"] : []),
    "Mood moyen: " + show(st.moodAvg, 1) + "/10 (min " + show(st.moodMin) + ", max " + show(st.moodMax) + ")",
    "Wazen: " + show(st.weight) + " kg (simana li fatet: " + show(st.prevWeight) + ") | Reaction: " + show(st.reaction) + " ms",
    "Best sets: pompes " + show(st.bestPushups) + ", inverted row " + show(st.bestInvrow) + ", plank " + show(st.bestPlank) + " s",
    "Technique: " + show(st.tech) + "/10 | Ghalat: " + (st.mistake || "-"),
    "Qraya (fikrat):" + (st.ideas.length ? "" : " -")
  ];
  st.ideas.forEach(x => lines.push("- " + shortDate(x.date) + ": " + x.idea.replace(/\s+/g, " ")));
  lines.push("Reflection: Mzyan: " + (r.good || "-") + " | Ma mchach: " + (r.bad || "-") + " | 3lach: " + (r.why || "-") + " | Ghadi nbeddel: " + (r.change || "-"));
  return lines.concat(trackLines(st.dates), workLines(st.dates), langReportLines(st)).join("\n");
}

// Report part: focus
function trackLines(dates) {
  const t = trackStats(dates);
  const list = a => a.filter(x => x.n).map(x => x.label + ": " + show(x.avg, 1) + "/10 (" + x.n + ")").join(" | ") || "-";
  const lines = ["", "TARKIZ",
    "Tarkiz moyen: " + show(t.focusAvg, 1) + "/10 | It9an moyen: " + show(t.qualityAvg, 1) + "/10",
    "F l-we9t: " + t.onTime + " | f we9t akhor: " + t.late + (t.lateAvg == null ? "" : " (far9 moyen " + Math.round(t.lateAvg) + " d)") + " | ma dertch: " + t.no,
    "7sab l-we9t: " + list(t.periods),
    "7sab l-mouhimma: " + list(t.tasks),
    "Asbab: " + (t.reasons.map(x => x.why + " x" + x.n).join(", ") || "-")];
  t.low.forEach(r => lines.push("- " + shortDate(r.date) + " " + r.task + " " + (r.start || "?") + " (" + r.focus + "/10): " +
    ([r.why, oneLine(r.reason)].filter(Boolean).join(", ") || "-")));
  return lines;
}
// Report part: project work
function workLines(dates) {
  const rows = workRows(dates);
  const sales = rows.filter(r => r.sales).reduce((a, r) => a + r.min, 0);
  return ["", "RAPPORT KHEDMA" + (rows.length ? "" : ": -"), "Sales: " + sales + " d"].concat(rows.map(r => r.sales
    ? "- " + shortDate(r.date) + " " + r.time + " Sales (" + r.min + " d) T3llemt: " + (r.a || "-") + " | F l-project: " + (r.b || "-")
    : "- " + shortDate(r.date) + " " + r.time + " (" + r.min + " d) Dert: " + (r.a || "-") + " | Ma dertch: " + (r.b || "-")));
}

/* ================= Monthly tests ================= */
// Value measured in the logs (S1/S2), used as an automatic baseline
function autoBaseline(test) {
  const b = test.baseline;
  if (!b || typeof b !== "object") return null;
  const w = PROGRAM.weeks[b.week - 1];
  if (!w) return null;
  let dates = [];
  for (let d = w.start; d <= w.end; d = addDays(d, 1)) dates.push(d);
  if (b.weekday != null) dates = dates.filter(d => weekday(d) === b.weekday);
  for (const d of dates) {
    const day = Store.peekDay(d);
    const ex = (day.training || {}).extra || {};
    let v = null;
    switch (b.from) {
      case "maxReps": v = bestSet([d], b.exercise); break;
      case "broadJump": v = num(ex.broadJump); break;
      case "swimTest": v = num(ex.swimTest); break;
      case "balanceBest": v = num(ex.balanceBest); break;
      case "techScore": v = techTotal(day); break;
      case "weight": v = num((day.friday || {}).weight); break;
      case "waist": v = num((day.friday || {}).waist); break;
    }
    if (v != null) return v;
  }
  return null;
}
function baselineValue(test) {
  const o = num(Store.settings.baselines[test.key]);
  if (o != null) return o;
  return autoBaseline(test);
}
// Average of the weekly scores of S1..S4
function avgProgramScore() {
  const list = PROGRAM.weeks.filter(w => w.label !== "Tests").map(w => {
    const st = weekStats(weekStart(w.start));
    return st.score;
  });
  return list.length ? Math.round(avg(list)) : null;
}
function nowValue(test) {
  if (test.auto === "avgScore") return avgProgramScore();
  return num(Store.data.monthly[test.key]);
}
function targetText(test, base) {
  const t = test.target;
  if (t.text) return t.text;
  if (t.pct != null) return "+" + t.pct + "%" + (base != null ? " (" + round1(base * (1 + t.pct / 100)) + ")" : "");
  if (t.add != null) return (t.add > 0 ? "+" : "") + t.add + (base != null ? " (" + round1(base + t.add) + ")" : "");
  if (t.value != null) return String(t.value);
  return "";
}
function diffText(base, now) {
  if (base == null || now == null) return "-";
  const d = round1(now - base);
  let s = (d > 0 ? "+" : "") + d;
  if (base) s += " (" + (d > 0 ? "+" : "") + Math.round(d / base * 100) + "%)";
  return s;
}
