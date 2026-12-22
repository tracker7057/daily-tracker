/* store.js — saves everything in the phone's localStorage.
   Nothing is ever sent to a server. */

const STORE_KEY = "dailyTracker.v1";

const Store = {
  data: null,

  // Empty data for a new phone
  empty() {
    return {
      settings: {
        city: "", lat: "", lng: "", tz: "", method: PROGRAM.defaults.method,
        // Fixed prayer times typed by the user: { fajr: { adhan: "HH:MM", iqama: "HH:MM" }, ... }
        prayers: { fajr: {}, dhuhr: {}, asr: {}, maghrib: {}, isha: {}, jumua: {} },
        trainingWeek: "auto",     // "auto" or 1..4
        baselines: {},            // typed or overridden baselines
        firstRunDone: false,
        lastExport: ""
      },
      days: {},      // "YYYY-MM-DD" -> day record
      monthly: {},   // monthly test results ("Daba")
      // Private language program (imported from a file on the phone) and its progress
      lang: { program: null, start: "", end: "", dlg: {}, khassni: [] }
    };
  },

  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      this.data = raw ? JSON.parse(raw) : this.empty();
    } catch (e) {
      this.data = this.empty();
    }
    // Fill missing keys (after an app update)
    const base = this.empty();
    this.data.settings = Object.assign(base.settings, this.data.settings || {});
    this.data.days = this.data.days || {};
    this.data.monthly = this.data.monthly || {};
    this.data.lang = Object.assign(base.lang, this.data.lang || {});
    return this.data;
  },

  save() {
    localStorage.setItem(STORE_KEY, JSON.stringify(this.data));
  },

  get settings() { return this.data.settings; },

  // Day record (created empty if needed)
  day(date) {
    if (!this.data.days[date]) this.data.days[date] = {};
    return this.data.days[date];
  },
  // Day record without creating it
  peekDay(date) { return this.data.days[date] || {}; },

  // ---- Backup ----
  exportFile() {
    const text = JSON.stringify(this.data, null, 1);
    const blob = new Blob([text], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "backup-" + todayStr() + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    this.data.settings.lastExport = todayStr();
    this.save();
  },

  // Returns true if the file was valid
  importText(text) {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== "object" || !obj.settings || !obj.days) return false;
    this.data = obj;
    this.save();
    this.load();
    return true;
  },

  reset() {
    localStorage.removeItem(STORE_KEY);
    this.data = this.empty();
    this.save();
  }
};
