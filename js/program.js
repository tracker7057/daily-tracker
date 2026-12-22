/* =====================================================================
   program.js — L-BRNAMAJ DYAL L-CHHER
   ---------------------------------------------------------------------
   Had l-fichier fih GA3 l-content dyal l-brnamaj: dates, jadwal,
   sessions, techniques, targets w n-nousous.
   Kol chher: beddel GHIR had l-fichier b l-version jdida.

   Ma t7ett hna 7tta 7aja chakhsiya (smiya, mdina, coordonnées,
   wazen, qiyasat...). Dakchi kaytkteb ghir f l-app, f telephone.

   Format dyal l-wqt: "HH:MM". Format dyal t-tarikh: "YYYY-MM-DD".
   Iyam s-simana (b7al JavaScript): 0 = l-7ed, 1 = t-tnin, 2 = t-tlat,
   3 = l-arb3, 4 = l-khmis, 5 = l-jem3a, 6 = s-sebt.
   ===================================================================== */

const PROGRAM = {
  version: "2026-12d",

  /* ---------- Dates ---------- */
  startDate: "2026-12-19", // Nhar 1 (s-sebt)
  totalDays: 31,           // Nhar 31 = 2027-01-18
  // S-simana katbda s-sebt w katsala l-jem3a.
  weeks: [
    { label: "S1", start: "2026-12-19", end: "2026-12-25", training: 1 },
    { label: "S2", start: "2026-12-26", end: "2027-01-01", training: 2 },
    { label: "S3", start: "2027-01-02", end: "2027-01-08", training: 3 },
    { label: "S4", start: "2027-01-09", end: "2027-01-15", training: 4, note: "deload, khfif" },
    { label: "Tests", start: "2027-01-16", end: "2027-01-18", training: 4 }
  ],
  afterEndTraining: 4, // men ba3d Nhar 31: kankhdmo b S4 7tta yji program.js jdid

  /* ---------- Settings par défaut ---------- */
  defaults: {
    method: "Turkey"    // CalculationMethod dyal adhan
  },

  /* ---------- Target dyal project (minutes f n-nhar) ---------- */
  projectTarget: 240,       // nhar 3adi (fih sales 45 d)
  langProjectTarget: 110,   // nhar l-logha: 1h50 (fih sales 40 d)

  /* ---------- Sales (kat7seb f l-khedma) ---------- */
  sales: {
    from: "2026-12-23",     // men had n-nhar
    splitId: "proj1",       // f nhar 3adi: akhir 45 d men had l-bloc
    min: 45,
    label: "📈 Ta3allom sales"
  },

  /* ---------- Brnamaj dyal l-logha ----------
     L-content (smiya, 7iwarat, tawarikh, nousous) kayji men fichier private
     li katdkhlo f Settings. Hna kayn ghir jadwal n-nhar. */
  lang: {
    defaultName: "Logha",
    swimNote: "Ila l-piscine msdouda f l-lil, dir mchi 40 d f blastha.",
    blocksFrom: "10:00", blocksTo: "18:00"
  },

  /* ---------- Jadwal dyal n-nhar (wa7ed l ga3 l-iyam) ----------
     Kol item:
       t: "HH:MM"  wla  prayer: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha"
       id: smiya wa7da f n-nhar
       type: wake | prayer | quran | book | check | minutes |
             session | info | log | fridayTests | review
       planned: minutes mbrmjin (l type "minutes")
       dur: ch7al kayakhod (d)  → l-item li men b3do y9der ybda m3a l-akhir dyalo
       afterIqama: "fajr" + plus: 20 → l-wqt = i9ama + 20 d (men Settings)
       afterPrev: true  → kaybda m3a l-akhir dyal l-item li 9bel (li fih dur)
       notBeforePrev: true → l-wqt "t", wla l-akhir dyal li 9bel ila kan mt2ekhkher
       until: "09:10"  → kaysala f had l-wqt (l-mudda katsghor ila bda m3ettel)
       sales: true      → mouhimma dyal sales (kat7seb f l-khedma)
       focus: true → l-app katswwel 3la l-it9an w t-tarkiz (/10)
       short: smiya 9sira f r-rapport
       note / noteWeekend: ktba sghira ta7t l-label (noteWeekend = s-sebt w l-7ed)
  */
  day: [
    { t: "06:15", id: "wake", type: "wake", label: "Fi9 + woudou (OBLIGATOIRE)" },
    { t: "06:35", id: "quran", type: "quran", label: "Quran (3 sf7at b l-ma3na)" },
    { prayer: "fajr", id: "fajr", type: "prayer" },
    { t: "07:50", id: "mchi", type: "check", label: "Mchi 15 d + mobility 5 d" },
    { t: "08:10", id: "logha", type: "check", focus: true, short: "Logha", label: "Ta3alom logha (1 sa3a)" },
    { t: "09:15", id: "ftor", type: "check", label: "Ftor", note: "Kayn mn 08:00 l 11:00", noteWeekend: "Kayn mn 09:00 l 13:00" },
    { t: "10:00", id: "proj1", type: "minutes", planned: 90, label: "Khedma: project (1h30)" },
    { t: "11:35", id: "tadrib", type: "session", label: "Tadrib" },
    { t: "12:40", id: "douch", type: "info", label: "Douch" },
    { prayer: "dhuhr", id: "dhuhr", type: "prayer" },
    { t: "13:20", id: "qaylola", type: "info", label: "Ra7a, qaylola max 20 d" },
    { t: "13:50", id: "proj2", type: "minutes", planned: 75, label: "Khedma: project (1h15)" },
    { prayer: "asr", id: "asr", type: "prayer" },
    { t: "15:50", id: "proj3", type: "minutes", planned: 75, label: "Khedma: project (1h15)" },
    { t: "17:05", id: "free2", type: "info", label: "Wqt 7orr / mchi" },
    { prayer: "maghrib", id: "maghrib", type: "prayer" },
    { t: "18:00", id: "dinner", type: "check", label: "3cha (m3a s7abek)", note: "Kayn mn 18:00 l 21:00" },
    { t: "18:30", id: "appel", type: "check", label: "Appel l-3a2ila" },
    { prayer: "isha", id: "isha", type: "prayer" },
    { t: "19:30", id: "proj9", type: "minutes", planned: 60, label: "Khedma: project (1h)" },
    { t: "20:40", id: "ktab", type: "book", label: "Qraya: ktab (30 d)" },
    { t: "21:10", id: "free", type: "info", label: "Wqt 7orr bla scrolling" },
    { t: "21:50", id: "log", type: "log", label: "Log dyal n-nhar + wjjed ghda (telephone b3id 3la l-frach)" },
    { t: "22:00", id: "bed", type: "info", label: "Frach. Dw mtfi 22:15" }
  ],

  // Nhar l-logha (tnin → sebt f l-fatra li f Settings). Blocs dyal 10:00–18:00 kayjiw men l-fichier private.
  langDay: [
    { t: "06:00", id: "wake", type: "wake", label: "Fi9 + woudou (OBLIGATOIRE)" },
    { t: "06:10", id: "projA", type: "minutes", planned: 50, dur: 50, label: "Khedma: project (50 d)" },
    { t: "07:00", id: "masjid", type: "info", label: "Mchi l l-masjid" },
    { prayer: "fajr", id: "fajr", type: "prayer" },
    { t: "07:50", afterIqama: "fajr", plus: 20, id: "quran", type: "quran", dur: 20, label: "Quran (3 sf7at b l-ma3na, 20 d)" },
    { t: "08:10", afterPrev: true, id: "sales", type: "minutes", sales: true, short: "Sales", planned: 40, dur: 40, label: "📈 Ta3allom sales (40 d)" },
    { t: "08:50", afterPrev: true, id: "projB", type: "minutes", until: "09:10", label: "Khedma: project" },
    { t: "09:15", id: "ftor", type: "check", label: "Ftor", note: "Kayn mn 08:00 l 11:00", noteWeekend: "Kayn mn 09:00 l 13:00" },
    { t: "09:45", id: "mchi", type: "check", label: "Mchi 10 d + wjjed l-7iwarat d lyoum (lsse9 l kalimat w l 7iwar)" },
    { prayer: "dhuhr", id: "dhuhr", type: "prayer" },
    { prayer: "asr", id: "asr", type: "prayer" },
    { prayer: "maghrib", id: "maghrib", type: "prayer" },
    { t: "18:00", id: "dinner", type: "check", label: "3cha (m3a s7abek)", note: "Kayn mn 18:00 l 21:00" },
    { t: "18:30", id: "appel", type: "check", label: "Appel l-3a2ila (20 d)" },
    { prayer: "isha", id: "isha", type: "prayer" },
    { t: "19:30", afterIqama: "isha", plus: 20, id: "tadrib", type: "session", label: "Tadrib" },
    { t: "20:30", afterPrev: true, id: "douch", type: "info", dur: 15, label: "Douch" },
    { t: "20:45", afterPrev: true, id: "ktab", type: "book", dur: 30, label: "Qraya: ktab (30 d)" },
    { t: "21:15", notBeforePrev: true, id: "log", type: "log", label: "Log dyal n-nhar" },
    { t: "21:30", id: "free", type: "info", label: "Wjjed ghda, telephone b3id 3la l-frach" },
    { t: "22:00", id: "bed", type: "info", label: "Frach. Dw mtfi 22:15" }
  ],

  /* Zyadat dyal l-jem3a */
  fridayExtras: {
    add: [
      // before: 5 d qbel l-item "ftor"
      { before: "ftor", id: "fridayTests", type: "fridayTests", label: "Tests dyal l-jem3a: wazen (qbel l-ftor) + reaction" }
    ],
    replace: { free: { id: "review", type: "review", label: "Review dyal s-simana" } },
    // Nhar l-logha: review f blasst "Wjjed ghda", w "Wjjed ghda" kayji men b3d
    langAdd: [{ t: "21:45", id: "ghda", type: "info", label: "Wjjed ghda, telephone b3id 3la l-frach" }],
    dhuhrLabel: "Jumu'a"
  },

  prayerNames: { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" },
  prayerNote: "Chouf l-wqt s-s7i7 f l-application dyal l-wqat",
  noCityText: "7ett aw9at sala f Settings",

  /* ---------- T-tarkiz: ch7al, imta, w 3lach ---------- */
  tracking: {
    // Had l-anwa3 (+ kol item fih focus: true) kaytswwlo 3la l-it9an w t-tarkiz
    focusTypes: ["quran", "book", "minutes", "session"],
    names: { quran: "Quran", book: "Ktab", minutes: "Khedma", session: "Tadrib" },
    lowFocus: 6, // tarkiz 6/10 wla 9el → l-app katswwel 3la s-sabab
    reasons: ["Telephone", "3ya / n3as", "Tfkir f 7aja okhra", "Sda3", "Jo3", "L-mouhimma s3iba", "Ma kanch plan wade7"],
    periods: [
      { from: "04:00", label: "Sba7 bekri (qbel 09:30)" },
      { from: "09:30", label: "Qbel Dhuhr (09:30 - 13:00)" },
      { from: "13:00", label: "3chiya (13:00 - 17:30)" },
      { from: "17:30", label: "Lil (men 17:30)" }
    ]
  },

  /* ---------- T-tadrib ---------- */
  // Session dyal kol nhar (0 = l-7ed ... 6 = s-sebt)
  weekdaySession: { 6: "fonounSat", 0: "swimLong", 1: "qowaA", 2: "fonounTue", 3: "swimEasy", 4: "qowaB", 5: "rest" },

  safety: [
    "Rejlek: ila l-wja3 fat 3/10, 7bes l-qfiz w s-sprint, w goul l Claude.",
    "7bes dghya ila jak wja3 f sderk, dokha qwiya, wla nefs machi 3adi."
  ],

  warmup: {
    title: "Warm-up (8 d)",
    steps: [
      "Jumping jacks 1 d",
      "Skipping f blastek 1 d",
      "Dawrat l-mfassel (ras, ktaf, weskh, rkab, kaab) 2 d",
      "10 squats + 10 lunges",
      "5 pompes sahla",
      "Shadow khfif 2 d"
    ]
  },

  // Version sghira = nos session
  mini: {
    title: "Version sghira (15 d)",
    text: "3 tours: 8 pompes + 15 squats + 30 s plank + 1 round shadow (2 d).",
    exercises: [{ key: "miniTour", name: "Tour", presc: ["3×", "3×", "3×", "3×"], noReps: true }]
  },

  /* Blocs dyal session:
     warmup | sets | checks | text | technique | techScore | swimTest |
     balanceBest | broadJump
     presc: wa7ed l kol simana [S1, S2, S3, S4]. "3×6" = 3 sets × 6.
     "—" = ma kaynch had s-simana. {p:"4×12", name:"..."} = tamrin akhor had s-simana. */
  sessions: {
    qowaA: {
      title: "Qowa A + reaction", minutes: 60,
      blocks: [
        { type: "warmup" },
        {
          type: "sets", title: "Qowa A",
          note: "Ra7a 90 s bin s-sets. Dima 7bes w b9aw lik 2 reps.",
          exercises: [
            { key: "pushups", name: "Pompes", presc: ["3×6", "4×6", "4×8", "2×6"] },
            { key: "squats", name: "Squats (pause 2 s l-te7t)", presc: ["3×15", "4×15", { p: "4×12", name: "Bulgarian split squat (kursi) / rjel" }, "2×10"] },
            { key: "pike", name: "Pike push-ups", presc: ["3×5", "3×6", "4×6", "2×5"] },
            { key: "bridge", name: "Glute bridge", presc: ["3×12", "3×15", { p: "3×10", name: "Glute bridge single-leg / rjel" }, "2×10"] },
            { key: "plank", name: "Plank (s)", presc: ["3×40 s", "3×45 s", "3×50 s", "2×40 s"] },
            { key: "sidePlank", name: "Side plank / jiha (s)", presc: ["2×20 s", "2×25 s", "3×30 s", "2×20 s"] }
          ]
        },
        {
          type: "sets", title: "Reaction (10 d)",
          note: "Shadowboxing m3a vidéo YouTube \"boxing combo caller\". Sme3 r-raqm w drob dghya.",
          link: "boxing combo caller",
          exercises: [{ key: "reactionRounds", name: "Round", presc: ["4×2 d", "4×2 d", "4×2 d", "4×2 d"], noReps: true }]
        },
        { type: "tawazon", saveBest: true }
      ]
    },

    qowaB: {
      title: "Qowa B + sor3a w qfiz", minutes: 55,
      blocks: [
        { type: "warmup" },
        {
          type: "sets", title: "Sor3a w qfiz (15 d)",
          note: "Ra7a kamla 60–90 s. Kol rep b jhd kaml. Bla tbdil dyal l-ittijah.",
          exercises: [
            { key: "pogo", name: "Pogo hops", presc: ["3×15", "3×20", "3×20", "2×15"] },
            { key: "squatJump", name: "Squat jump", presc: ["3×4", "3×5", "4×5", "2×3"] },
            { key: "broadJump", name: "Broad jump", presc: ["—", "3×3", "4×3", "2×3"] },
            { key: "sprint", name: "Sprint 15 m, f khat mostaqim (80–90%)", presc: ["—", "4×", "6×", "3×"], noReps: true }
          ]
        },
        { type: "broadJump" },
        {
          type: "sets", title: "Qowa",
          note: "* Jerreb t-tabla qbel: ma khasshach tt7errek. Ila ma kaynach tabla qwiya, dir ghir backpack row.",
          exercises: [
            { key: "invrow", name: "Inverted row ta7t tabla qwiya*", presc: ["3×6", "4×6", "4×8", "2×6"] },
            { key: "bagRow", name: "Backpack row (sak fih ktob / qra3i dyal l-ma)", presc: ["3×12", "4×12", "4×15", "2×10"] },
            { key: "revLunge", name: "Reverse lunges / rjel", presc: ["3×10", "4×10", "4×12", "2×8"] },
            { key: "slRdl", name: "Single-leg RDL (b s-sak) / rjel", presc: ["3×8", "3×10", "4×10", "2×8"] },
            { key: "deadBug", name: "Dead bug / jiha", presc: ["3×8", "3×10", "3×12", "2×8"] },
            { key: "hollow", name: "Hollow hold (s)", presc: ["3×15 s", "3×20 s", "3×25 s", "2×15 s"] }
          ]
        },
        {
          type: "sets", title: "Ikhtiyari: ila l9iti barra dyal pull-up",
          exercises: [
            { key: "negatives", name: "Negatives (5 s l-te7t)", presc: ["4×3", "4×3", "4×3", "4×3"] },
            { key: "deadHang", name: "Dead hang (s)", presc: ["3×20 s", "3×20 s", "3×20 s", "3×20 s"] }
          ]
        },
        { type: "tawazon" }
      ]
    },

    fonounTue: {
      title: "Fonoun qitaliya + conditioning", minutes: 50,
      blocks: [
        { type: "text", title: "L-ajza2", lines: ["Warm-up 8 d", "Technique dyal s-simana 12 d", "Shadowboxing 5 rounds", "Grappling drills solo 5 d", "Conditioning 8 d", "Stretch 5 d"] },
        { type: "warmup" },
        { type: "technique", title: "Technique dyal s-simana (bchwiya, f l-mraya wla vidéo) — 12 d" },
        {
          type: "sets", title: "Shadowboxing rounds (2 d khedma / 1 d ra7a)",
          exercises: [{ key: "shadowRounds", name: "Round", presc: ["5×2 d", "5×2 d", "5×2 d", "5×2 d"], noReps: true }]
        },
        { type: "checks", title: "Grappling drills solo (5 d)", items: ["Grappling drills solo 5 d"] },
        { type: "conditioning", title: "Conditioning (8 d)" },
        { type: "checks", title: "Stretch (5 d)", items: ["Stretch 5 d"] }
      ]
    },

    fonounSat: {
      title: "Fonoun qitaliya (twila) + grappling", minutes: 65,
      blocks: [
        { type: "text", title: "L-ajza2", lines: ["Warm-up 8 d", "Technique dyal s-simana 15 d", "Shadowboxing 6 rounds (S1: 4)", "Grappling drills solo 12 d", "Conditioning 10 d", "Stretch 5 d"] },
        { type: "warmup" },
        { type: "technique", title: "Technique dyal s-simana (bchwiya, f l-mraya wla vidéo) — 15 d" },
        {
          type: "sets", title: "Shadowboxing rounds (2 d khedma / 1 d ra7a)",
          exercises: [{ key: "shadowRounds", name: "Round", presc: ["4×2 d", "6×2 d", "6×2 d", "6×2 d"], noReps: true }]
        },
        { type: "checks", title: "Grappling drills solo (12 d)", items: ["Grappling drills solo 12 d"] },
        { type: "conditioning", title: "Conditioning (10 d)" },
        { type: "checks", title: "Stretch (5 d)", items: ["Stretch 5 d"] },
        { type: "techScore" }
      ]
    },

    swimLong: {
      title: "Sba7a twila (wla mchi 60 d)", minutes: 60,
      blocks: [
        { type: "warmup" },
        { type: "swimTest", weeks: [1] },
        { type: "checks", title: "Sba7a 40 d", items: ["5 d sahla", "8× toul sri3 / toul sahel", "5 d sahla"] },
        { type: "text", lines: ["Ma tdirch 7abs n-nefs ta7t l-ma. 3oum m3a sa7bek."] }
      ]
    },

    swimEasy: {
      title: "Sba7a sahla + mobility", minutes: 40,
      blocks: [
        { type: "warmup" },
        { type: "checks", title: "Sba7a", items: ["25–30 d sahla (jhd 5/10), t9der thder. M3a sa7bek.", "Mobility"] },
        { type: "text", lines: ["Ma tdirch 7abs n-nefs ta7t l-ma. 3oum m3a sa7bek."] },
        { type: "tawazon" }
      ]
    },

    rest: {
      title: "Ra7a: mchi 20 d + mobility", minutes: 20,
      blocks: [
        { type: "warmup" },
        { type: "checks", title: "Ra7a", items: ["Mchi 20 d", "Mobility"] }
      ]
    }
  },

  // Tawazon (5 d): l-tnin, l-arb3, l-khmis
  tawazon: {
    title: "Tawazon (5 d)",
    exercises: [
      { key: "balEyes", name: "Rjel wa7da, 3inik mghmmdin: 30 s / rjel", presc: ["3×", "3×", "3×", "3×"], noReps: true },
      { key: "balTowel", name: "Rjel wa7da 3la ghta mtwi: 30 s / rjel", presc: ["3×", "3×", "3×", "3×"], noReps: true },
      { key: "balShadow", name: "Shadow b 3inin mghmmdin: 1 round bchwiya, f blassa khawya", presc: ["1×", "1×", "1×", "1×"], noReps: true }
    ],
    bestLabel: "A7san wqt: rjel wa7da, 3inik mghmmdin (s, max 60)"
  },

  // Technique dyal s-simana: [smiya, recherche YouTube (ikhtiyari)]
  techniques: {
    1: {
      "Boxing": ["Stance", "Guard", "Step-drag", "Pivot", "Jab (1)", "Cross (2)", "1-2", "1-1-2", "High guard"],
      "Muay Thai / Kickboxing": ["Teep"],
      "Grappling solo": ["Sprawl", "Shrimp (hip escape)", "Bridge (upa)", "Technical stand-up"]
    },
    2: {
      "Boxing": ["Lead hook (3)", "Rear hook (4)", "Slip", "Roll (bob and weave)", "1-2-3", "Slip-2", "1-2 roll 2"],
      "Muay Thai / Kickboxing": ["Low kick", "Check"],
      "Grappling solo": ["Level change", "Penetration step", "Forward roll"]
    },
    3: {
      "Boxing": ["Lead uppercut (5)", "Rear uppercut (6)", "Body jab", "Body hook", "Parry", "Pull back", "1-2-3-2", "2-3-2", "1-6-3-2"],
      "Muay Thai / Kickboxing": ["Body kick", "Straight knee", "Horizontal elbow"],
      "Grappling solo": [["Back breakfall (ushiro ukemi) 3la frach rteb", "Back breakfall ushiro ukemi"], "Sit-out"]
    },
    4: {
      "Boxing": ["Slip-2", "Roll-3", "Parry-2", ["Combos m3a footwork", "Boxing combos with footwork"]],
      "Muay Thai / Kickboxing": ["1-2-low kick", "1-2-3-body kick", "Teep-2"],
      "Grappling solo": [["Circuit: sprawl → stand-up → shrimp → bridge", "sprawl technical stand-up shrimp bridge drill"]]
    }
  },
  youtubeSuffix: " tutorial",

  conditioning: {
    1: { tours: 3, text: "3 tours: 20 s sprawls / 40 s ra7a / 20 s shadow sri3 / 40 s ra7a." },
    2: { tours: 4, text: "4 tours: 20 s sprawls / 40 s ra7a / 20 s shadow sri3 / 40 s ra7a." },
    3: { tours: 4, text: "4 tours: 30 s khedma / 30 s ra7a." },
    4: { tours: 3, text: "3 tours: 20 s khedma / 40 s ra7a." }
  },

  techScore: {
    title: "Technique score (s-sebt)",
    intro: "Sowwer 1 round dyal shadow, w 3ti l kol 7aja 0–2 (0 = ma kaynch, 1 = merrat, 2 = dima).",
    items: [
      "Yeddik kayrj3o l l-guard men ba3d kol drba",
      "D9nek mkhbbi",
      "Rjlik f stance men ba3d kol combo",
      "Katdrab b l-weskh w r-rjel, machi ghir b d-dra3",
      "Katkhrej n-nefs m3a kol drba"
    ],
    mistakeLabel: "Ghalat wa7d nkhddem 3lih s-simana l-jaya",
    note: "Bo7dek katt3llem l-form w l-condition. Timing, distance w defense ta7t daght kaykhssom partner w coach."
  },

  swimTestLabel: "Test 10 d: 3dd l-touls",
  broadJumpLabel: "Broad jump: a7san wa7ed men 3 (cm)",

  /* ---------- Score dyal s-simana ---------- */
  score: {
    categories: [
      { key: "wake", label: "Fi9 l l-fajr (OBLIGATOIRE)", target: 7 },
      { key: "prayers", label: "Salawat f l-wqt", target: 35 },
      { key: "quran", label: "Quran", target: 21, unit: "sf7a" },
      { key: "book", label: "Ktab", target: 70, unit: "sf7a" },
      { key: "training", label: "Tadrib", target: 7 },
      { key: "project", label: "Khedma: project", target: null, unit: "h" }, // target = majmou3 dyal target dyal kol nhar
      { key: "sleep", label: "N-n3as", target: 7 },
      { key: "phone", label: "Telephone", target: 7 },
      { key: "family", label: "Appel l-3a2ila", target: 7 },
      { key: "food", label: "Makla", target: 14 }
    ],
    sleepBy: "22:30",
    phoneMaxHours: 3,
    status: [
      { min: 85, name: "KHDAR", color: "green", text: "Mzyan. S-simana l-jaya: zid b7al ma mktoub f l-brnamaj." },
      { min: 60, name: "SFAR", color: "yellow", text: "3awed nafs s-simana dyal t-tadrib, w qelleb 3la s-sbab." },
      { min: 0, name: "7MAR", color: "red", text: "S-simana l-jaya: version sghira f t-tadrib, w rkkez ghir 3la l-fi9, s-salat w n-n3as." }
    ],
    flags: {
      nextWeek: "Tadrib ≥ 85% w wja3 rjel max ≤ 3: t9der tdouz l s-simana li jaya dyal t-tadrib (2kked f Settings).",
      repeatWeek: "3awed nafs s-simana dyal t-tadrib (2kked f Settings).",
      footPain: "7bes l-qfiz w s-sprint, w goul l Claude.",
      weightDrop: "Nqesti bzerba. Kol ktar w goul l Claude.",
      lowMood: "L-mood nazel had s-simana. Hder m3a chi wa7ed teq fih, wla m3a Psikolojik Danışma f l-jami3a. Ila jatk afkar t2di rasek, 3ayet l 112."
    }
  },

  /* ---------- Tests dyal l-chher ----------
     baseline:
       "typed" → katktebha f "Qiyasat l-bidaya"
       { from: ... } → katji wa7dha men l-logs (w t9der tbeddelha)
     target: { pct: 50 } | { add: 30 } | { value: 7 } | { text: "..." } */
  monthlyTests: [
    { key: "pushups", name: "Pompes max (form n9iya)", day: "2027-01-16", baseline: "typed", target: { pct: 50 } },
    { key: "invrow", name: "Inverted row max", day: "2027-01-16", baseline: { from: "maxReps", exercise: "invrow", week: 1, weekday: 4 }, target: { pct: 30 } },
    { key: "pullups", name: "Pull-ups max (ila l9iti barra)", day: "2027-01-16", baseline: "typed", target: { text: "+1 → +2" } },
    { key: "plank", name: "Plank (s)", day: "2027-01-16", baseline: "typed", target: { add: 30 } },
    { key: "broad", name: "Broad jump (a7san f 3, cm)", day: "2027-01-16", baseline: { from: "broadJump", week: 2, weekday: 4 }, target: { text: "+3–5%" } },
    { key: "swim", name: "Sba7a 10 d (touls)", day: "2027-01-17", baseline: { from: "swimTest", week: 1, weekday: 0 }, target: { pct: 10 } },
    { key: "tech", name: "Technique score (/10)", day: "2027-01-17", baseline: { from: "techScore", week: 1, weekday: 6 }, target: { value: 7 } },
    { key: "balance", name: "Tawazon 3inin mghmmdin (s, max 60)", day: "2027-01-17", baseline: { from: "balanceBest", week: 1, weekday: 1 }, target: { pct: 50 } },
    { key: "weight", name: "Wazen (kg)", day: "2027-01-18", baseline: { from: "weight", week: 1, weekday: 5 }, target: { add: -2, text: "−2 kg (ma tnqesch ktar men 0.7 kg f s-simana)" } },
    { key: "waist", name: "Khasr (cm; khit + wr9a A4 = 29.7 cm)", day: "2027-01-18", baseline: { from: "waist", week: 1 }, target: { add: -2 } },
    { key: "reaction", name: "Reaction (ms, moyenne dyal 5)", day: "2027-01-18", baseline: "typed", target: { text: "ghir tba3 t-tabdil" } },
    { key: "avgScore", name: "Moyenne dyal score dyal s-simana (%)", day: "2027-01-18", baseline: "none", target: { text: "≥ 80%" }, auto: "avgScore" }
  ],
  testDayLabel: "Tests dyal l-chher",

  /* ---------- Écran Brnamaj ---------- */
  rules: [
    "Fi9 l l-fajr: obligatoire, kol nhar.",
    "Ma kaynch nhar sifr: nhar s3ib = version sghira.",
    "Instagram mmsou7. YouTube ghir b recherche (Pause watch history, bla Shorts). WhatsApp ghir l-msajat.",
    "T-telephone ma ydkholch l l-frach.",
    "Kol jem3a: tests + review + rapport l Claude.",
    "Rejlek: wja3 > 3/10 → 7bes l-qfiz w s-sprint."
  ],
  cards: [
    {
      title: "Makla",
      lines: [
        "Ftor: bda b l-bid (4–6) w l-khodra. L-khobz chwiya.",
        "3cha: bda b l-protéine (l7em, djaj, bid, l3des), men ba3d l-khodra, men ba3d l-khobz/r-rouz.",
        "Ma tkhlli 7tta wa7da, 7ta bla chahiya.",
        "Ila msmou7: khod 2 bidat wla khobz men l-ftor l men ba3d t-tadrib.",
        "L-ma 2.5–3 L. Bla mcharib s-sokkar.",
        "Hadaf: ~0.5 kg f s-simana."
      ]
    },
    {
      title: "Quran",
      lines: [
        "3 sf7at kol nhar b l-ma3na (tafsir moyassar) = 1 juz2 f s-simana.",
        "Ikhtiyari: 7fd 1 aya men ba3d l-isha."
      ]
    },
    {
      title: "Ktab l-chher: «الإنسان يبحث عن المعنى» — Viktor Frankl",
      lines: [
        "3lach: kayhder 3la l-ma3na f l-7ayat, w kifach l-insan kayl9a sabab y3ich 3lih, 7ta f a9sa d-dourouf.",
        "Ach ghadi tt3llem: 3 masader dyal l-ma3na (l-khedma w l-intaj, l-3ala9at, w kifach katwajeh s-s3ib), w fikra \"l-faragh l-woujoudi\".",
        "L-mosdaqiya: Frankl tbib nafsani w a3sab, 3ach f mo3taqalat n-nazia, w asses \"logotherapy\".",
        "L-7oudoud: l-jiz2 l-lowl tajriba chakhsiya, machi bahth. Logotherapy fiha abhath qlal mqarna m3a 3ilajat okhra b7al CBT.",
        "30 d f n-nhar (~10 sf7at). Men ba3d kol qraya: Fikra / Wach 3ndha dalil? / Kifach ghadi nttab9ha."
      ]
    }
  ]
};
