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

function isNoClass(date) {
  const wd = weekday(date);
  return wd === 0 || wd === 6 || Store.settings.noClassDates.includes(date);
}
function templateKey(date) {
  if (isNoClass(date)) return "C";
  return Store.settings.classTime === "sba7" ? "B" : "A";
}
function isTestDay(date) { return PROGRAM.monthlyTests.some(t => t.day === date); }

/* ================= Prayer times (adhan, offline) ================= */
const _ptCache = {};
function hasCity() {
  const s = Store.settings;
  return num(s.lat) != null && num(s.lng) != null && s.lat !== "" && s.lng !== "";
}
// Returns { fajr: "HH:MM", dhuhr, asr, maghrib, isha } or null
function prayerTimes(date) {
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

// Returns the list of items for a date, sorted by time
function buildDay(date) {
  const s = Store.settings;
  const wd = weekday(date);
  const isFriday = wd === 5;
  const times = prayerTimes(date);
  const classStart = (s.classTimes[s.classTime] || PROGRAM.defaults.classTimes[s.classTime]).start;
  let items = PROGRAM.templates[templateKey(date)].map(x => Object.assign({}, x));

  // Friday: "Wqt 7orr" becomes "Review dyal s-simana"
  if (isFriday) items = items.map(it => PROGRAM.fridayExtras.replace[it.id] ? Object.assign({ t: it.t }, PROGRAM.fridayExtras.replace[it.id]) : it);

  items = items.map(it => {
    if (it.type === "prayer") {
      it.label = (isFriday && it.prayer === "dhuhr") ? PROGRAM.fridayExtras.dhuhrLabel : PROGRAM.prayerNames[it.prayer];
      it.time = times ? times[it.prayer] : null;
    } else if (it.classStart) it.time = classStart;
    else if (it.walkToClass) it.time = fromMin(toMin(classStart) - PROGRAM.defaults.walkToClassMin);
    else it.time = it.t;

    if (it.type === "session") {
      const sid = sessionIdFor(date);
      if (isTestDay(date)) { it.type = "tests"; it.label = PROGRAM.testDayLabel; }
      else if (!sid && it.noSession) { const t = it.time; it = Object.assign({}, it.noSession, { time: t }); }
      else if (sid) { it.sessionId = sid; it.label = "Tadrib: " + PROGRAM.sessions[sid].title; }
    }
    return it;
  });

  // Sort keys: prayers without a time keep their place in the template
  let last = 0;
  items.forEach((it, i) => { it.order = i; it.sortKey = it.time ? toMin(it.time) : last + 0.01; last = it.sortKey; });

  if (isFriday) PROGRAM.fridayExtras.add.forEach(x => items.push(Object.assign({}, x, { time: x.t, sortKey: toMin(x.t), order: 99 })));

  items.sort((a, b) => a.sortKey - b.sortKey || a.order - b.order);
  return items;
}

/* ================= Day values ================= */
// Wake before Fajr? true / false / null (unknown)
function wakeOnTime(date) {
  const day = Store.peekDay(date);
  if (!day.wakeAt) return null;
  const pt = prayerTimes(date);
  if (!pt) return null;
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
    case "check": case "school": return !!(day.checks && day.checks[it.id]);
    case "minutes": return (num((day.minutes || {})[it.id]) || 0) > 0;
    case "session": return !!(day.training && day.training.mode);
    case "tests": return testsDoneOn(date);
    case "log": return num((day.log || {}).mood) != null;
    case "fridayTests": return num((day.friday || {}).weight) != null;
    case "review": { const r = (day.friday || {}).reflection || {}; return !!(r.good || r.bad || r.why || r.change); }
  }
  return null;
}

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
  st.projectTargetMin = dates.reduce((a, d) => a + (isNoClass(d) ? PROGRAM.projectTarget.noClassDay : PROGRAM.projectTarget.classDay), 0);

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
    "Mood moyen: " + show(st.moodAvg, 1) + "/10 (min " + show(st.moodMin) + ", max " + show(st.moodMax) + ")",
    "Wazen: " + show(st.weight) + " kg (simana li fatet: " + show(st.prevWeight) + ") | Reaction: " + show(st.reaction) + " ms",
    "Best sets: pompes " + show(st.bestPushups) + ", inverted row " + show(st.bestInvrow) + ", plank " + show(st.bestPlank) + " s",
    "Technique: " + show(st.tech) + "/10 | Ghalat: " + (st.mistake || "-"),
    "Qraya (fikrat):" + (st.ideas.length ? "" : " -")
  ];
  st.ideas.forEach(x => lines.push("- " + shortDate(x.date) + ": " + x.idea.replace(/\s+/g, " ")));
  lines.push("Reflection: Mzyan: " + (r.good || "-") + " | Ma mchach: " + (r.bad || "-") + " | 3lach: " + (r.why || "-") + " | Ghadi nbeddel: " + (r.change || "-"));
  return lines.join("\n");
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
