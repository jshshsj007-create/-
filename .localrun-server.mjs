// tests/mock-blobs.mjs
var mem = /* @__PURE__ */ new Map();
var getStore = () => ({
  async get(k, opts) {
    if (!mem.has(k)) return null;
    const v = mem.get(k);
    return opts?.type === "json" ? JSON.parse(v) : v;
  },
  async set(k, v) {
    mem.set(k, typeof v === "string" ? v : String(v));
  },
  async setJSON(k, v) {
    mem.set(k, JSON.stringify(v));
  },
  async delete(k) {
    mem.delete(k);
  },
  async list(o) {
    return { blobs: [...mem.keys()].filter((k) => !o?.prefix || k.startsWith(o.prefix)).map((key) => ({ key })) };
  }
});

// netlify/functions/state.mjs
import crypto2 from "node:crypto";

// src/perms.js
var isAdmin = (u) => u?.role === "\u0645\u062F\u064A\u0631";
var allowed = (u, perm) => isAdmin(u) || (u?.permissions || []).includes(perm);
var canWrite = (u, perm) => allowed(u, perm) && (isAdmin(u) || !(u?.readOnly || []).includes(perm));
var READ_REPORTS = "\u0642\u0631\u0627\u0621\u0629 \u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0644\u064A\u0648\u0645";
var readsReports = (u) => allowed(u, READ_REPORTS);

// src/people.js
var AR_DIGITS = {
  "\u0660": "0",
  "\u0661": "1",
  "\u0662": "2",
  "\u0663": "3",
  "\u0664": "4",
  "\u0665": "5",
  "\u0666": "6",
  "\u0667": "7",
  "\u0668": "8",
  "\u0669": "9",
  "\u06F0": "0",
  "\u06F1": "1",
  "\u06F2": "2",
  "\u06F3": "3",
  "\u06F4": "4",
  "\u06F5": "5",
  "\u06F6": "6",
  "\u06F7": "7",
  "\u06F8": "8",
  "\u06F9": "9"
};
var normalizePhone = (raw) => {
  if (!raw) return "";
  const digits = String(raw).replace(/[٠-٩۰-۹]/g, (d) => AR_DIGITS[d] || d).replace(/\D/g, "");
  if (!digits) return "";
  let n = digits;
  if (n.startsWith("00966")) n = n.slice(5);
  else if (n.startsWith("966")) n = n.slice(3);
  if (n.startsWith("0")) n = n.replace(/^0+/, "");
  return n;
};
var isValidPhone = (raw) => /^5\d{8}$/.test(normalizePhone(raw));
var normalizeName = (raw) => String(raw || "").replace(/[ً-ْـ]/g, "").replace(/[أإآٱ]/g, "\u0627").replace(/ى/g, "\u064A").replace(/ة/g, "\u0647").replace(/\s+/g, " ").trim().toLowerCase();
var JOINERS = ["\u0639\u0628\u062F", "\u0627\u0628\u0648", "\u0627\u0645", "\u0628\u0646\u062A"];
var nameTokens = (raw) => {
  const parts = normalizeName(raw).split(" ").filter((t) => t && !["\u0628\u0646", "\u0627\u0628\u0646"].includes(t));
  const joined = [];
  for (let i = 0; i < parts.length; i++) {
    if (JOINERS.includes(parts[i]) && parts[i + 1]) {
      joined.push(parts[i] + parts[i + 1]);
      i++;
    } else joined.push(parts[i]);
  }
  return joined.map((t) => t.length > 3 ? t.replace(/^ال/, "") : t).filter(Boolean);
};
var guardianNameFrom = (studentName) => {
  const parts = String(studentName || "").trim().split(/\s+/).filter(Boolean);
  return parts.length >= 2 ? parts.slice(1).join(" ") : "";
};
var sameName = (a, b) => {
  const x = nameTokens(a);
  const y = nameTokens(b);
  return x.length > 0 && x.length === y.length && x.every((t, i) => t === y[i]);
};
var findGuardianByPhone = (guardians, phone) => {
  const n = normalizePhone(phone);
  if (!n) return null;
  return (guardians || []).find((g) => normalizePhone(g.phone) === n) || null;
};
var studentsOf = (students, guardianId) => (students || []).filter((s) => s.guardianId === guardianId);
var findStudent = (students, guardianId, name) => studentsOf(students, guardianId).find((s) => sameName(s.name, name)) || null;
var upsertRegistration = (db, { guardian, kids }, now = Date.now()) => {
  const guardians = [...db.guardians || []];
  const students = [...db.students || []];
  const newId = db.newId;
  const firstKid = (kids || []).find((k) => String(k?.name || "").trim());
  const naming = String(guardian.name || "").trim() || guardianNameFrom(firstKid?.name);
  let g = findGuardianByPhone(guardians, guardian.phone);
  let guardianIsNew = false;
  if (g) {
    const idx = guardians.indexOf(g);
    g = { ...g, name: g.name || naming, lastSeenAt: now };
    guardians[idx] = g;
  } else {
    guardianIsNew = true;
    g = {
      id: newId(),
      name: naming,
      phone: normalizePhone(guardian.phone),
      notes: "",
      createdAt: now,
      lastSeenAt: now
    };
    guardians.push(g);
  }
  const linked = [];
  for (const kid of kids || []) {
    if (!String(kid.name || "").trim()) continue;
    const existing = findStudent(students, g.id, kid.name);
    if (existing) {
      const idx = students.indexOf(existing);
      const merged = { ...existing };
      for (const k of ["age", "grade", "school", "health"]) {
        if (!merged[k] && kid[k]) merged[k] = kid[k];
      }
      if (String(kid.name).trim().length > String(merged.name).trim().length) merged.name = String(kid.name).trim();
      students[idx] = merged;
      linked.push({ student: merged, isNew: false });
    } else {
      const s = {
        id: newId(),
        guardianId: g.id,
        name: String(kid.name).trim(),
        age: kid.age || "",
        grade: kid.grade || "",
        school: kid.school || "",
        health: kid.health || "",
        createdAt: now
      };
      students.push(s);
      linked.push({ student: s, isNew: true });
    }
  }
  return { guardians, students, guardian: g, guardianIsNew, linked };
};
var mergeStudents = (db, keepId, dropId) => {
  const students = [...db.students || []];
  const keep = students.find((s) => s.id === keepId);
  const drop = students.find((s) => s.id === dropId);
  if (!keep || !drop || keepId === dropId) return { students: db.students, remap: {} };
  const merged = { ...keep };
  for (const k of ["age", "grade", "school", "health"]) if (!merged[k] && drop[k]) merged[k] = drop[k];
  if (String(drop.name).trim().length > String(merged.name).trim().length) merged.name = String(drop.name).trim();
  return {
    students: students.filter((s) => s.id !== dropId).map((s) => s.id === keepId ? merged : s),
    remap: { [dropId]: keepId }
  };
};
var mergeGuardians = (db, keepId, dropId) => {
  const guardians = [...db.guardians || []];
  let students = [...db.students || []];
  const keep = guardians.find((g) => g.id === keepId);
  const drop = guardians.find((g) => g.id === dropId);
  if (!keep || !drop || keepId === dropId) return { guardians: db.guardians, students: db.students, remap: {} };
  const ki = guardians.indexOf(keep);
  guardians[ki] = {
    ...keep,
    name: keep.name || drop.name,
    phone: keep.phone || drop.phone,
    altPhone: keep.altPhone || (normalizePhone(drop.phone) !== normalizePhone(keep.phone) ? drop.phone : ""),
    notes: [keep.notes, drop.notes].filter(Boolean).join(" \xB7 "),
    createdAt: Math.min(keep.createdAt || Infinity, drop.createdAt || Infinity) || keep.createdAt
  };
  guardians.splice(guardians.indexOf(drop), 1);
  const remap = {};
  for (const s of studentsOf(students, dropId)) {
    const twin = studentsOf(students, keepId).find((k) => sameName(k.name, s.name));
    if (twin) {
      const idx = students.indexOf(twin);
      const merged = { ...twin };
      for (const k of ["age", "grade", "school", "health"]) if (!merged[k] && s[k]) merged[k] = s[k];
      if (String(s.name || "").trim().length > String(merged.name || "").trim().length) merged.name = String(s.name).trim();
      students[idx] = merged;
      remap[s.id] = twin.id;
      students = students.filter((x) => x.id !== s.id);
    } else {
      students = students.map((x) => x.id === s.id ? { ...x, guardianId: keepId } : x);
    }
  }
  return { guardians, students, remap };
};
var dedupeByPhone = (db) => {
  let guardians = [...db.guardians || []];
  let students = [...db.students || []];
  const remap = {};
  let mergedGuardians = 0;
  let mergedStudents = 0;
  const byPhone = /* @__PURE__ */ new Map();
  for (const g of [...guardians].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))) {
    const key = normalizePhone(g.phone);
    if (!key) continue;
    const keep = byPhone.get(key);
    if (!keep) {
      byPhone.set(key, g);
      continue;
    }
    const res = mergeGuardians({ guardians, students }, keep.id, g.id);
    guardians = res.guardians;
    students = res.students;
    Object.assign(remap, res.remap);
    mergedGuardians++;
  }
  for (const g of guardians) {
    let kids = studentsOf(students, g.id);
    for (let i = 0; i < kids.length; i++) {
      for (let j = kids.length - 1; j > i; j--) {
        if (!sameName(kids[i].name, kids[j].name)) continue;
        const [keep, drop] = String(kids[i].name).length >= String(kids[j].name).length ? [kids[i], kids[j]] : [kids[j], kids[i]];
        const res = mergeStudents({ students }, keep.id, drop.id);
        students = res.students;
        Object.assign(remap, res.remap);
        mergedStudents++;
        kids = studentsOf(students, g.id);
        i = -1;
        break;
      }
    }
  }
  return { guardians, students, remap, mergedGuardians, mergedStudents };
};
var remapParticipants = (programs, remap) => {
  if (!Object.keys(remap || {}).length) return programs;
  const fix = (p) => remap[p.studentId] ? { ...p, studentId: remap[p.studentId] } : p;
  return (programs || []).map((prog) => ({
    ...prog,
    participants: (prog.participants || []).map(fix),
    weeks: (prog.weeks || []).map((w) => ({ ...w, participants: (w.participants || []).map(fix) }))
  }));
};

// src/receipt.js
var clean = (v) => String(v ?? "").trim();
var eachParticipant = (data, fn) => {
  for (const p of data?.programs || []) {
    for (const x of p.participants || []) fn(x, p, null);
    for (const w of p.weeks || []) for (const x of w.participants || []) fn(x, p, w);
  }
};
var refPrefix = (year) => `FA-${clean(year) || "0000"}-`;
var nextRef = (data, year) => {
  const pre = refPrefix(year);
  let max = 0;
  const eye = (r0) => {
    const r = clean(r0);
    if (!r.startsWith(pre)) return;
    const n = parseInt(r.slice(pre.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  };
  eachParticipant(data, (x) => eye(x.ref));
  for (const t of data?.trash || []) eachRef(t?.item, eye);
  return pre + String(max + 1).padStart(4, "0");
};
var eachRef = (item, fn) => {
  if (!item || typeof item !== "object") return;
  if (item.ref) fn(item.ref);
  for (const x of item.participants || []) if (x?.ref) fn(x.ref);
  for (const w of item.weeks || []) for (const x of w?.participants || []) if (x?.ref) fn(x.ref);
};
var yearOf = (termKey) => {
  const s = String(termKey || "");
  const i = s.indexOf("-");
  return i < 0 ? s : s.slice(0, i);
};

// src/signup.js
var makeToken = (rand = Math.random) => {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 8; i++) out += abc[Math.floor(rand() * abc.length)];
  return out;
};
var programByToken = (programs, token) => {
  if (!token) return null;
  return (programs || []).find((p) => p.signup?.enabled && p.signup?.token === token) || null;
};
var publicProgram = (data) => {
  const id = data?.publicLink?.programId;
  if (!id) return null;
  return (data.programs || []).find((p) => p.id === id && p.signup?.enabled) || null;
};
var programFor = (data, token) => token ? programByToken(data?.programs, token) : publicProgram(data);
var mapHref = (url) => {
  const u = String(url || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  return /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u) ? "https://" + u : "";
};
var placeOf = (data, program) => {
  const own = program?.signup?.place;
  const pick = String(own?.name || "").trim() ? own : data?.place;
  return {
    name: String(pick?.name || "").trim(),
    map: mapHref(pick?.map)
  };
};
var waGroupLink = (url) => {
  const u = String(url || "").trim().replace(/^https?:\/\//i, "");
  return /^(chat\.whatsapp\.com|wa\.me|api\.whatsapp\.com)\/\S+$/i.test(u) ? "https://" + u : "";
};
var contactUrl = (data, program) => {
  const c = program?.signup?.contact;
  const group = c?.mode === "group" ? waGroupLink(c?.link) : "";
  return group || waLink(data?.waNumber, "");
};
var ICON_AT_START = /^(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)\s*/u;
var parseChip = (line) => {
  const s = String(line || "").trim();
  const m = ICON_AT_START.exec(s);
  return m ? { icon: m[1], text: s.slice(m[0].length).trim() } : { icon: "", text: s };
};
var chipsOf = (text) => String(text || "").split("\n").map((l) => parseChip(l)).filter((c) => c.text || c.icon);
var factsOf = (s) => [
  { id: "day", label: "\u0627\u0644\u064A\u0648\u0645", value: String(s?.facts?.day || "").trim() },
  { id: "time", label: "\u0627\u0644\u0648\u0642\u062A", value: String(s?.facts?.time || "").trim() },
  { id: "age", label: "\u0627\u0644\u0639\u0645\u0631", value: String(s?.facts?.age || "").trim() }
].filter((f) => f.value);
var fieldsFor = (data, program) => [
  ...data?.signupFields || [],
  ...program?.signup?.extraFields || []
];
var DAY_STYLES = ["text", "number", "list"];
var dayLabel = (style, week, index, custom) => {
  const c = String(custom || "").trim();
  if (c) return c;
  if (style === "number") return `\u0627\u0644\u064A\u0648\u0645 ${index + 1}`;
  return week?.name || "";
};
var packTotal = (p, count) => {
  const total = Number(p?.price || 0);
  if (total > 0) return Math.max(0, Math.round(total));
  return Math.max(0, Math.round(Number(p?.perWeek || 0) * (Number(count) || 0)));
};
var packSpan = (p, fallback) => {
  const n = Number(p?.days || 0);
  if (n > 0) return Math.round(n);
  return Math.max(0, Math.round(Number(fallback) || 0));
};
var publicView = (data, program) => {
  const s = program.signup || {};
  const openIds = s.openWeeks || [];
  const names = s.dayNames || {};
  const dayStyle = DAY_STYLES.includes(s.dayStyle) ? s.dayStyle : "text";
  const days = (program.weeks || []).filter((w) => openIds.includes(w.id)).map((w, i) => ({ id: w.id, name: dayLabel(dayStyle, w, i, names[w.id]), date: w.date || "" }));
  const grouped = program.type === "\u0645\u062C\u0645\u0639";
  const packDays = (program.weeks || []).filter((w) => w.status !== "\u0645\u063A\u0644\u0642").map((w, i) => ({ id: w.id, name: dayLabel(dayStyle, w, i, names[w.id]), date: w.date || "" }));
  const packs = (s.packages || []).filter((p) => p.hidden !== true);
  const perDayPrice = Number(s.price || 0);
  const perDayOn = s.allowPerDay !== false && perDayPrice > 0 && days.length > 0;
  const packages = [
    ...perDayOn ? [{
      /**
       * اسمه يكتبه صاحب البرنامج: «يومي» تصلح لبرنامجٍ يتكرّر، وبرنامجُ يومٍ
       * بعينه أولى به تاريخُه — «الجمعة ٥ ربيع». وخيارٌ بلا اسمٍ ما يُختار،
       * فالفاضي يرجع إلى «يومي» ولا يختفي كبقيّة النصوص.
       */
      id: "__perday",
      name: String(s.texts?.perDayName || "").trim() || TEXTS.perDayName,
      // سطرٌ تحته بلونٍ أخفّ: تاريخُ اليوم غالبًا. والاسم فوقه هو ما يُقرأ أولًا
      note: String(s.texts?.perDayNote || "").trim(),
      price: perDayPrice,
      perDay: true
    }] : [],
    ...packDays.length ? packs.map((p) => ({
      id: p.id,
      name: p.name,
      perDay: false,
      price: packTotal(p, packDays.length),
      days: packSpan(p, packDays.length)
    })).filter((p) => p.price > 0) : []
  ];
  const usePackages = grouped ? packages.length > 0 : packages.some((p) => !p.perDay);
  const blocked = packages.length ? "" : days.length === 0 ? "no_days" : "no_packages";
  return {
    programId: program.id,
    programName: program.name,
    type: program.type || "\u0645\u0646\u0641\u0635\u0644",
    price: Number(s.price || 0),
    blocked,
    usePackages,
    packages,
    // أيام اليومي: ما فُتح للتسجيل. وأيام الباقة: ما لم يُقفل من الموسم
    days,
    packDays,
    dayStyle,
    /**
     * من يختار الأيام.
     *
     * اليوم الواحد ما يُسأل عنه أبدًا: سؤالٌ جوابه واحد ضغطةٌ بلا قرار،
     * وعرضُه يوهم ولي الأمر أن أمامه خيارًا. يُكتب له ويمشي.
     *
     * والباقة ما تُسأل عنها أصلًا — أيامها ما بقي من الموسم، لا اختيار فيه.
     * فهذا لليومي وحده.
     */
    pickDays: days.length > 1 && s.daysMode !== "fixed",
    accounts: (data.faidAccounts || []).filter((a) => (s.accounts || []).includes(a.id)).map((a) => ({
      id: a.id,
      // اسم يفهمه ولي الأمر؛ اسم الحساب عندك يبقى لك
      name: (a.publicName || "").trim() || a.name,
      transferInfo: a.transferInfo || "",
      // التحويل يحتاج إثباتًا؛ الكاش يُدفع عند الحضور فما فيه إيصال
      needsReceipt: !!a.needsReceipt
    })),
    fields: fieldsFor(data, program),
    // أول سؤالين عند ولي الأمر: «وين» و«متى». والثاني في التفاصيل، وهذا الأول
    place: placeOf(data, program),
    /* ------- المحتوى اللي يكتبه صاحب البرنامج: صور ونصوص، كلها اختيارية ------- */
    poster: s.poster || "",
    gallery: s.gallery || [],
    details: s.details || "",
    notice: s.notice || "",
    texts: s.texts || {},
    // الحقائق تُمسح بالعين، والأنشطة تُغري، وسطر الطمأنة يهمس — ثلاثة أدوار
    // مختلفة كانت في قائمة نقاطٍ واحدة، فما أدّى واحدٌ منها دوره
    facts: factsOf(s),
    chips: chipsOf(s.details),
    trust: String(s.trust || "").trim(),
    wa: {
      // رقم واحد للفريق كله، يُكتب مرة وحدة
      number: waIntl(data.waNumber),
      contact: s.waContact !== false,
      // وجهة زر «تواصل معنا»: رقم الفريق أو مجموعة هذا البرنامج
      contactUrl: contactUrl(data, program),
      redirect: s.waRedirect !== false,
      /**
       * وجهة التحويل بعد التسجيل: رقم الفريق أو مجموعة البرنامج.
       *
       * الرقم يجعل وليّ الأمر يرسل لك رسالةً فيها مرجعه — وهذي طريقتك في
       * معرفة أنه سجّل. والمجموعة تُدخله على الأهالي مباشرة، ورابطُها ما يحمل
       * رسالة، فما يُكتب معه شيء. والرابط الساقط يرجع للرقم فلا يبقى بلا وجهة.
       */
      redirectGroup: Boolean(s.redirect?.mode === "group" && waGroupLink(s.redirect?.link)),
      redirectUrl: s.redirect?.mode === "group" && waGroupLink(s.redirect?.link) || "",
      // نص هذا البرنامج، وإلا النص العام، وإلا المقترح
      template: String(s.waTemplate || data.waTemplate || DEFAULT_WA_TEMPLATE)
    }
  };
};
var TEXTS = {
  intro: "\u0627\u0644\u062A\u0633\u062C\u064A\u0644 \u0641\u064A",
  activities: "\u0648\u0634 \u064A\u0635\u064A\u0631 \u0641\u064A \u0627\u0644\u064A\u0648\u0645\u061F",
  goForm: "\u0633\u062C\u0651\u0644 \u0627\u0628\u0646\u0643 \u0627\u0644\u0622\u0646",
  moreFields: "\u062A\u0641\u0627\u0635\u064A\u0644 \u0625\u0636\u0627\u0641\u064A\u0629 \u2014 \u0627\u062E\u062A\u064A\u0627\u0631\u064A",
  priceLabel: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643",
  guardian: "\u0628\u064A\u0627\u0646\u0627\u062A \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631",
  guardianHint: "\u062C\u0648\u0627\u0644\u0643 \u0647\u0648 \u0627\u0644\u0644\u064A \u0646\u0639\u0631\u0641\u0643 \u0641\u064A\u0647 \u0644\u0648 \u0633\u062C\u0651\u0644\u062A \u0645\u0631\u0629 \u062B\u0627\u0646\u064A\u0629.",
  student: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0637\u0627\u0644\u0628",
  days: "\u0627\u0644\u0623\u064A\u0627\u0645",
  packageLabel: "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062A\u0633\u062C\u064A\u0644",
  perDayName: "\u064A\u0648\u0645\u064A",
  perDayNote: "",
  required: "\u0645\u0637\u0644\u0648\u0628",
  addKid: "\u0623\u0636\u0641 \u0627\u0628\u0646\u0627\u064B \u0622\u062E\u0631",
  dueLabel: "\u0627\u0644\u0645\u0628\u0644\u063A \u0627\u0644\u0645\u0633\u062A\u062D\u0642",
  payLabel: "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062F\u0641\u0639",
  submit: "\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u062A\u0633\u062C\u064A\u0644",
  contact: "\u062A\u0648\u0627\u0635\u0644 \u0645\u0639\u0646\u0627",
  share: "\u0634\u0627\u0631\u0643 \u0627\u0644\u0631\u0627\u0628\u0637",
  successTitle: "\u062A\u0645 \u062A\u0633\u062C\u064A\u0644\u0643",
  successSub: "\u0633\u062C\u0651\u0644\u0646\u0627 {\u0627\u0644\u0637\u0627\u0644\u0628} \u0641\u064A {\u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C}.",
  refLabel: "\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0645\u0631\u062C\u0639\u064A",
  redirectNote: "\u0646\u062D\u0648\u0651\u0644\u0643 \u0627\u0644\u0622\u0646 \u0644\u0648\u0627\u062A\u0633\u0627\u0628 \u0627\u0644\u0641\u0631\u064A\u0642\u2026",
  openWa: "\u0627\u0641\u062A\u062D \u0648\u0627\u062A\u0633\u0627\u0628"
};
var closureOf = (data, token) => {
  const programs = data?.programs || [];
  if (token) {
    const p2 = programs.find((x) => x.signup?.token === token);
    return p2 ? { why: "off", at: p2.signup?.switched?.at || 0, programName: p2.name || "" } : { why: "gone", at: 0, programName: "" };
  }
  const id = data?.publicLink?.programId;
  if (!id) return { why: "noTarget", at: 0, programName: "" };
  const p = programs.find((x) => x.id === id);
  return p ? { why: "off", at: p.signup?.switched?.at || 0, programName: p.name || "" } : { why: "gone", at: 0, programName: "" };
};
var txt = (view, key, vars = {}) => fillTemplate(view?.texts?.[key] ?? TEXTS[key] ?? "", vars);
var DEFAULT_WA_TEMPLATE = "\u0627\u0644\u0637\u0627\u0644\u0628: {\u0627\u0644\u0637\u0627\u0644\u0628}\n\u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C: {\u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C}\n\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0645\u0631\u062C\u0639\u064A: {\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0645\u0631\u062C\u0639\u064A}";
var waIntl = (raw) => {
  const d = String(raw || "").replace(/\D/g, "");
  if (/^05\d{8}$/.test(d)) return "966" + d.slice(1);
  if (/^5\d{8}$/.test(d)) return "966" + d;
  if (/^9665\d{8}$/.test(d)) return d;
  if (/^009665\d{8}$/.test(d)) return d.slice(2);
  return /^\d{10,15}$/.test(d) ? d : "";
};
var fillTemplate = (tpl, vars) => String(tpl || "").replace(/\{\s*([^}]+?)\s*\}/g, (_, k) => String(vars?.[k] ?? ""));
var waLink = (number, text) => {
  const n = waIntl(number);
  if (!n) return "";
  const t = String(text || "").trim();
  return `https://wa.me/${n}${t ? `?text=${encodeURIComponent(t)}` : ""}`;
};
var packageOf = (view, kid) => (view.packages || []).find((p) => p.id === kid?.packageId) || null;
var daysOf = (view, pkg) => (pkg && !pkg.perDay ? view?.packDays : view?.days) || [];
var GUARDIAN_FIELDS = ["gName", "gPhone"];
var isGuardianField = (f) => GUARDIAN_FIELDS.includes(f.id);
var normalizeSubmission = (view, body) => {
  const fix = (k) => {
    const pkg = view?.usePackages ? packageOf(view, k) : null;
    if (pkg && !pkg.perDay) return { ...k, days: (view.packDays || []).map((d) => d.id) };
    if (view?.pickDays === false) return { ...k, days: (view.days || []).map((d) => d.id) };
    return k;
  };
  const kids = (body?.kids || []).map(fix);
  return kids.every((k, i) => k === body.kids[i]) ? body : { ...body, kids };
};
var validateSubmission = (view, body) => {
  const errors = {};
  const kids = Array.isArray(body?.kids) ? body.kids : [];
  const need = txt(view, "required").trim() || TEXTS.required;
  if (view.blocked) return { ok: false, errors: { _: "\u0627\u0644\u062A\u0633\u062C\u064A\u0644 \u0645\u0648 \u0645\u062A\u0627\u062D \u062D\u0627\u0644\u064A\u064B\u0627 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C." } };
  for (const f of view.fields) {
    if (!isGuardianField(f)) continue;
    const v = String(body?.answers?.[f.id] ?? "").trim();
    if (f.required && !v) errors[f.id] = need;
    else if (f.id === "gPhone" && v && !isValidPhone(v)) errors[f.id] = "\u0631\u0642\u0645 \u062C\u0648\u0627\u0644 \u063A\u064A\u0631 \u0635\u062D\u064A\u062D";
  }
  if (!kids.length) errors.kids = "\u0623\u0636\u0641 \u0637\u0627\u0644\u0628\u064B\u0627 \u0648\u0627\u062D\u062F\u064B\u0627 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644";
  kids.forEach((kid, i) => {
    if (!String(kid?.name || "").trim()) errors[`kid${i}.name`] = need;
    for (const f of view.fields) {
      if (f.id === "name" || isGuardianField(f)) continue;
      const v = String(kid?.[f.id] ?? "").trim();
      if (f.required && !v) errors[`kid${i}.${f.id}`] = need;
      else if (f.type === "number" && v && !/^\d{1,3}$/.test(v)) errors[`kid${i}.${f.id}`] = "\u0627\u0643\u062A\u0628 \u0631\u0642\u0645\u064B\u0627";
    }
    const pkg = view.usePackages ? packageOf(view, kid) : null;
    if (view.usePackages && !pkg) {
      errors[`kid${i}.package`] = need;
    } else {
      const mine = daysOf(view, pkg);
      if (mine.length && !(kid?.days || []).length) errors[`kid${i}.days`] = need;
      for (const d of kid?.days || []) {
        if (!mine.some((x) => x.id === d)) errors[`kid${i}.days`] = "\u0641\u064A\u0647 \u064A\u0648\u0645 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D";
      }
    }
  });
  const acc = view.accounts.find((a) => a.id === body?.accountId);
  if (view.accounts.length && !acc) {
    errors.accountId = need;
  } else if (acc?.needsReceipt && !isReceipt(body?.receipt) && !isReceiptRef(body?.receipt)) {
    errors.receipt = "\u0623\u0631\u0641\u0642 \u0635\u0648\u0631\u0629 \u0627\u0644\u0625\u064A\u0635\u0627\u0644 \u0623\u0648 \u0627\u0644\u0645\u0633\u062A\u0646\u062F";
  }
  return { ok: Object.keys(errors).length === 0, errors };
};
var RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
var RECEIPT_MAX = 900 * 1024;
var isReceiptRef = (r) => Boolean(r && typeof r.ref === "string" && r.ref.length >= 6);
var isReceipt = (r) => {
  if (!r || typeof r.data !== "string") return false;
  if (!RECEIPT_TYPES.includes(r.type)) return false;
  if (!r.data.startsWith(`data:${r.type};base64,`)) return false;
  return r.data.length > 64 && r.data.length <= RECEIPT_MAX * 1.4;
};
var dueFor = (view, kid) => {
  if (view.usePackages) {
    const pkg = packageOf(view, kid);
    if (!pkg) return 0;
    return pkg.perDay ? Number(pkg.price || 0) * ((kid?.days || []).length || 0) : Number(pkg.price || 0);
  }
  const price = Number(view.price || 0);
  if (!price) return 0;
  if (!view.days.length) return price;
  return price * ((kid?.days || []).length || 0);
};
var shareAt = (total, span, index) => {
  const n = Math.max(1, Math.round(Number(span) || 0));
  const i = Math.round(Number(index) || 0);
  if (i < 0 || i >= n) return 0;
  const sum = Math.max(0, Math.round(Number(total) || 0));
  const each = Math.floor(sum / n);
  return each + (i === 0 ? sum - each * n : 0);
};
var splitLump = (total, ids, span) => {
  const list = ids || [];
  if (!list.length) return {};
  const n = Number(span) > 0 ? Math.round(Number(span)) : list.length;
  return Object.fromEntries(list.map((id, i) => [id, shareAt(total, n, i)]));
};
var orderedDays = (view, kid) => {
  const pkg = view?.usePackages ? packageOf(view, kid) : null;
  return daysOf(view, pkg).map((d) => d.id).filter((id) => (kid?.days || []).includes(id));
};
var weekShares = (view, kid) => {
  const ids = orderedDays(view, kid);
  const pkg = view?.usePackages ? packageOf(view, kid) : null;
  if (pkg && !pkg.perDay) return splitLump(Number(pkg.price || 0), ids, pkg.days);
  const per = Number((pkg ? pkg.price : view?.price) || 0);
  return Object.fromEntries(ids.map((id) => [id, per]));
};
var applySubmission = (data, program, view, body, { newId, now = Date.now() }) => {
  const answers = body.answers || {};
  const kids = body.kids || [];
  const res = upsertRegistration({ guardians: data.guardians, students: data.students, newId }, {
    guardian: { name: String(answers.gName || "").trim(), phone: answers.gPhone },
    kids: kids.map((k) => ({
      name: k.name,
      age: k.age || "",
      grade: k.grade || "",
      school: k.school || "",
      health: k.health || ""
    }))
  }, now);
  const extraIds = (program.signup?.extraFields || []).map((f) => f.id);
  const extras = {};
  for (const id of extraIds) if (answers[id] !== void 0) extras[id] = answers[id];
  const pre = refPrefix(yearOf(program.termKey));
  const first = parseInt(nextRef(data, yearOf(program.termKey)).slice(pre.length), 10);
  const refFor = (i) => pre + String(first + i).padStart(4, "0");
  const grouped = program.type === "\u0645\u062C\u0645\u0639";
  const newParts = res.linked.map(({ student }, i) => {
    const kid = kids[i] || {};
    const kidExtras = {};
    for (const id of extraIds) if (kid[id] !== void 0) kidExtras[id] = kid[id];
    return {
      id: newId(),
      ref: refFor(i),
      name: student.name,
      studentId: student.id,
      amount: dueFor(view, kid),
      accountId: body.accountId,
      attendance: "\u0645\u0639\u0644\u0642",
      pending: true,
      // ينتظر تأكيد وصول المبلغ
      source: "link",
      submittedAt: now,
      ...view.usePackages && packageOf(view, kid) ? { packageName: packageOf(view, kid).name } : {},
      // الإيصال يُحفظ مع أول ابن فقط — تحويل واحد للطلب كله
      ...i === 0 && (isReceipt(body.receipt) || isReceiptRef(body.receipt)) ? { receipt: body.receipt } : {},
      ...Object.keys({ ...extras, ...kidExtras }).length ? { answers: { ...extras, ...kidExtras } } : {},
      ...grouped ? { days: kid.days || [] } : {}
    };
  });
  const shares = kids.map((kid) => weekShares(view, kid));
  const subIds = kids.map(() => newId());
  const landed = [];
  let programs;
  if (grouped) {
    programs = data.programs.map((p) => p.id !== program.id ? p : { ...p, participants: [...p.participants || [], ...newParts] });
  } else {
    programs = data.programs.map((p) => {
      if (p.id !== program.id) return p;
      return {
        ...p,
        weeks: (p.weeks || []).map((w) => {
          const forWeek = newParts.map((part, i) => ({ part, i })).filter(({ i }) => (kids[i]?.days || []).includes(w.id));
          if (!forWeek.length) return w;
          const perWeek = forWeek.map(({ part, i }) => {
            const pkg = view.usePackages ? packageOf(view, kids[i]) : null;
            const order = orderedDays(view, kids[i]).indexOf(w.id);
            return {
              ...part,
              id: newId(),
              amount: shares[i]?.[w.id] ?? 0,
              // ختمُ الاشتراك: به تعرف الجمعةُ الجديدة من يستحق النزول فيها
              ...pkg && !pkg.perDay ? {
                sub: { id: subIds[i], packId: pkg.id, total: Number(pkg.price || 0), span: pkg.days, i: order }
              } : {}
            };
          });
          landed.push(...perWeek.map((x) => ({ ...x, weekId: w.id })));
          return { ...w, mode: "named", participants: [...w.participants || [], ...perWeek] };
        })
      };
    });
  }
  return {
    data: { ...data, guardians: res.guardians, students: res.students, programs },
    guardian: res.guardian,
    count: newParts.length,
    refs: newParts.map((p) => p.ref),
    /**
     * الصفوف كما نزلت — لدفترٍ يُكتب فيه ما وصل من الناس.
     * المجمّع صفٌّ لكل ابن، والمنفصل صفٌّ لكل يومٍ من أيامه.
     */
    rows: grouped ? newParts.map((p) => ({ ...p, weekId: "" })) : landed
  };
};
var PER_PHONE = 5;
var PER_HOUR = 300;
var rateLimited = (log, phone, now = Date.now()) => {
  const hour = 60 * 60 * 1e3;
  const recent = (log || []).filter((e) => now - e.at < hour);
  const mine = recent.filter((e) => e.phone === normalizePhone(phone));
  return { blocked: mine.length >= PER_PHONE || recent.length >= PER_HOUR, recent };
};

// src/club.js
var AR_DIGITS2 = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669";
var FA_DIGITS = "\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9";
var NUM_WORDS = {
  \u0635\u0641\u0631: "0",
  \u0648\u0627\u062D\u062F: "1",
  \u0627\u062D\u062F: "1",
  \u0648\u062D\u062F\u0647: "1",
  \u0627\u062B\u0646\u0627\u0646: "2",
  \u0627\u062B\u0646\u064A\u0646: "2",
  \u062B\u0646\u062A\u0627\u0646: "2",
  \u062B\u0646\u062A\u064A\u0646: "2",
  \u062B\u0644\u0627\u062B\u0647: "3",
  \u062B\u0644\u0627\u062B: "3",
  \u0627\u0631\u0628\u0639\u0647: "4",
  \u0627\u0631\u0628\u0639: "4",
  \u062E\u0645\u0633\u0647: "5",
  \u062E\u0645\u0633: "5",
  \u0633\u062A\u0647: "6",
  \u0633\u062A: "6",
  \u0633\u0628\u0639\u0647: "7",
  \u0633\u0628\u0639: "7",
  \u062B\u0645\u0627\u0646\u064A\u0647: "8",
  \u062B\u0645\u0627\u0646: "8",
  \u062B\u0645\u0627\u0646\u064A\u0627: "8",
  \u062A\u0633\u0639\u0647: "9",
  \u062A\u0633\u0639: "9",
  \u0639\u0634\u0631\u0647: "10",
  \u0639\u0634\u0631: "10",
  "\u0627\u062D\u062F \u0639\u0634\u0631": "11",
  "\u0627\u062D\u062F\u0639\u0634\u0631": "11",
  "\u0627\u062B\u0646\u0627 \u0639\u0634\u0631": "12",
  "\u0627\u062B\u0646\u064A \u0639\u0634\u0631": "12",
  "\u0627\u062B\u0646\u0627\u0639\u0634\u0631": "12",
  "\u062B\u0644\u0627\u062B\u0647 \u0639\u0634\u0631": "13",
  "\u062B\u0644\u0627\u062B \u0639\u0634\u0631\u0647": "13",
  "\u0627\u0631\u0628\u0639\u0647 \u0639\u0634\u0631": "14",
  "\u0627\u0631\u0628\u0639 \u0639\u0634\u0631\u0647": "14",
  "\u062E\u0645\u0633\u0647 \u0639\u0634\u0631": "15",
  "\u062E\u0645\u0633 \u0639\u0634\u0631\u0647": "15",
  "\u0633\u062A\u0647 \u0639\u0634\u0631": "16",
  "\u0633\u062A \u0639\u0634\u0631\u0647": "16",
  "\u0633\u0628\u0639\u0647 \u0639\u0634\u0631": "17",
  "\u0633\u0628\u0639 \u0639\u0634\u0631\u0647": "17",
  "\u062B\u0645\u0627\u0646\u064A\u0647 \u0639\u0634\u0631": "18",
  "\u062B\u0645\u0627\u0646 \u0639\u0634\u0631\u0647": "18",
  "\u062A\u0633\u0639\u0647 \u0639\u0634\u0631": "19",
  "\u062A\u0633\u0639 \u0639\u0634\u0631\u0647": "19",
  \u0639\u0634\u0631\u0648\u0646: "20",
  \u0639\u0634\u0631\u064A\u0646: "20"
};
var normalizeAnswer = (s) => {
  let t = String(s ?? "");
  t = t.replace(/[٠-٩]/g, (d) => String(AR_DIGITS2.indexOf(d)));
  t = t.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
  t = t.replace(/[ً-ْٰـ]/g, "");
  t = t.replace(/[أإآٱ]/g, "\u0627").replace(/[ىی]/g, "\u064A").replace(/ة/g, "\u0647").replace(/ؤ/g, "\u0648").replace(/ئ/g, "\u064A");
  t = t.toLowerCase();
  t = t.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  t = t.split(" ").map((w) => w.startsWith("\u0627\u0644") && w.length >= 5 ? w.slice(2) : w).join(" ");
  return t;
};
var numberOf = (s) => {
  const t = normalizeAnswer(s);
  if (!t) return "";
  if (/^\d+$/.test(t)) return String(Number(t));
  return NUM_WORDS[t] || "";
};
var editDistance = (a, b) => {
  if (a === b) return 0;
  if (!a.length || !b.length) return Math.max(a.length, b.length);
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
};
var judge = (given, correct, alsoOk = []) => {
  const g = normalizeAnswer(given);
  if (!g) return "no";
  const keys = [correct, ...alsoOk || []].map((k) => normalizeAnswer(k)).filter(Boolean);
  if (!keys.length) return "check";
  if (keys.includes(g)) return "ok";
  const gn = numberOf(given);
  if (gn && [correct, ...alsoOk || []].some((k) => numberOf(k) === gn)) return "ok";
  const near = keys.some((k) => editDistance(g, k) <= (Math.max(g.length, k.length) > 5 ? 2 : 1));
  return near ? "check" : "no";
};
var judgeChoice = (optionId, correctId) => optionId && optionId === correctId ? "ok" : "no";
var answerVerdict = (q, a) => {
  if (a?.mark === "ok" || a?.mark === "no") return a.mark;
  if (q?.mode === "choice") return judgeChoice(a?.optionId, q?.correctId);
  return judge(a?.text, q?.answer, q?.alsoOk);
};
var Q_ERRORS = {
  needStudent: "\u0627\u0643\u062A\u0628 \u0627\u0633\u0645 \u0627\u0628\u0646\u0643.",
  needAnswer: "\u0627\u0643\u062A\u0628 \u062C\u0648\u0627\u0628\u0643.",
  needChoice: "\u0627\u062E\u062A\u0631 \u062C\u0648\u0627\u0628\u064B\u0627."
};
var qError = (q, key) => {
  const raw = String((q?.texts || {})[key] ?? "").trim();
  return raw || Q_ERRORS[key];
};
var publicQuestion = (data) => {
  const id = data?.questionLink?.questionId;
  if (!id) return null;
  return (data?.questions || []).find((x) => x.id === id) || null;
};
var questionExpired = (q, now = Date.now()) => Boolean(q?.closesAt) && now >= Number(q.closesAt);
var questionView = (data, token, now = Date.now()) => {
  const q = token ? (data?.questions || []).find((x) => x.token && x.token === token) : publicQuestion(data);
  if (!q) return null;
  const p = q.thenProgramId ? (data?.programs || []).find((x) => x.id === q.thenProgramId) : null;
  const goToken = p?.signup?.enabled && p.signup.token ? p.signup.token : "";
  return {
    id: q.id,
    open: q.open !== false && !questionExpired(q, now),
    expired: questionExpired(q, now),
    closesAt: Number(q.closesAt || 0),
    text: String(q.text || ""),
    mode: q.mode === "choice" ? "choice" : "open",
    options: (q.options || []).map((o) => ({ id: o.id, text: o.text })),
    texts: q.texts || {},
    /**
     * و`auto` يقول: يُحوَّل من نفسه أم ينتظر ضغطة؟
     *
     * الزرُّ يحترم من قرأ «شكرًا لك» وأراد أن يقف عندها، والتحويلُ يأخذ من
     * لا يضغط — وأكثرُ الناس لا يضغط. فصار الاختيار لصاحب السؤال، لا لنا.
     */
    ...goToken ? { then: { token: goToken, name: p.name || "", auto: q.thenAuto !== false } } : {}
  };
};
var validateAnswer = (view, body) => {
  const errors = {};
  const student = String(body?.student || "").trim();
  if (student.length < 2) errors.student = qError(view, "needStudent");
  if (view?.mode === "choice") {
    const ok = (view.options || []).some((o) => o.id === body?.optionId);
    if (!ok) errors.answer = qError(view, "needChoice");
  } else if (!String(body?.text || "").trim()) {
    errors.answer = qError(view, "needAnswer");
  }
  return { ok: !Object.keys(errors).length, errors };
};
var answersRateLimited = (log, now = Date.now()) => {
  const hour = 60 * 60 * 1e3;
  const recent = (log || []).filter((e) => now - e.at < hour);
  return { blocked: recent.length >= 300, recent };
};
var pastWinners = (q) => (q?.draws || []).flatMap((d) => d?.winners || []);
var drawPoolMany = (questions, { pool = "ok", odds = "once", exclude = [] } = {}) => {
  const skip = new Set((exclude || []).map((n) => normalizeAnswer(n)).filter(Boolean));
  const seen = /* @__PURE__ */ new Map();
  const bag = [];
  for (const q of questions || []) {
    for (const a of q?.answers || []) {
      const name = String(a?.student || "").trim().replace(/\s+/g, " ");
      if (!name) continue;
      const key = normalizeAnswer(name);
      if (!key || skip.has(key)) continue;
      if (pool !== "all" && answerVerdict(q, a) !== "ok") continue;
      if (odds === "each") {
        bag.push(name);
        continue;
      }
      if (!seen.has(key)) seen.set(key, name);
    }
  }
  return odds === "each" ? bag : [...seen.values()];
};
var pastWinnersMany = (questions) => (questions || []).flatMap(pastWinners);
var SPARES = 5;
var makeDrawMany = (questions, opts = {}, { id, now = Date.now(), by = "", rand = Math.random } = {}) => {
  const skipPast = Boolean(opts.skipPast);
  const odds = opts.odds === "each" ? "each" : "once";
  const names = drawPoolMany(questions, {
    pool: opts.pool,
    odds,
    exclude: skipPast ? pastWinnersMany(questions) : []
  });
  if (!names.length) return null;
  const order = [];
  let bag = [...names];
  const heads = new Set(bag.map(normalizeAnswer)).size;
  const want = Math.min(Math.max(1, Number(opts.count) || 1), heads);
  const take = Math.min(heads, want + SPARES);
  for (let i = 0; i < take && bag.length; i++) {
    const [w] = pickWinners(bag, 1, rand);
    order.push(w);
    const key = normalizeAnswer(w);
    bag = bag.filter((n) => normalizeAnswer(n) !== key);
  }
  return {
    id,
    at: now,
    by,
    pool: opts.pool === "all" ? "all" : "ok",
    odds,
    skipPast,
    poolSize: names.length,
    over: (questions || []).map((q) => q.id),
    count: want,
    order,
    absent: [],
    winners: order.slice(0, want)
  };
};
var drawWinnersNow = (draw) => {
  const order = Array.isArray(draw?.order) ? draw.order : null;
  if (!order) return [...draw?.winners || []];
  const gone = new Set((draw.absent || []).map((n) => normalizeAnswer(n)).filter(Boolean));
  const want = Math.max(1, Number(draw.count) || (draw.winners || []).length || 1);
  const out = [];
  for (const n of order) {
    if (out.length >= want) break;
    if (gone.has(normalizeAnswer(n))) continue;
    out.push(n);
  }
  return out;
};
var applyDrawMany = (data, ids, draw) => {
  const set = new Set(ids || []);
  return {
    ...data,
    questions: (data?.questions || []).map((x) => set.has(x.id) ? { ...x, draws: [...x.draws || [], draw] } : x)
  };
};
var pickWinners = (names, count, rand = Math.random) => {
  const bag = [...names];
  const want = Math.min(Math.max(1, Number(count) || 1), bag.length);
  const out = [];
  for (let i = 0; i < want; i++) out.push(...bag.splice(Math.floor(rand() * bag.length), 1));
  return out;
};
var applyAnswer = (data, q, body, { id, now = Date.now() } = {}) => {
  const student = String(body?.student || "").trim().replace(/\s+/g, " ");
  const row = q.mode === "choice" ? { id, student, optionId: String(body.optionId), at: now } : { id, student, text: String(body.text || "").trim(), at: now };
  return {
    data: {
      ...data,
      questions: data.questions.map((x) => x.id === q.id ? { ...x, answers: [...x.answers || [], row] } : x)
    },
    student
  };
};

// src/adad.js
var UNITS = {
  minute: ["\u062F\u0642\u064A\u0642\u0629", "\u062F\u0642\u064A\u0642\u062A\u064A\u0646", "\u062F\u0642\u0627\u0626\u0642", "\u062F\u0642\u064A\u0642\u0629"],
  hour: ["\u0633\u0627\u0639\u0629", "\u0633\u0627\u0639\u062A\u064A\u0646", "\u0633\u0627\u0639\u0627\u062A", "\u0633\u0627\u0639\u0629"],
  day: ["\u064A\u0648\u0645", "\u064A\u0648\u0645\u064A\u0646", "\u0623\u064A\u0627\u0645", "\u064A\u0648\u0645\u064B\u0627"],
  week: ["\u0623\u0633\u0628\u0648\u0639", "\u0623\u0633\u0628\u0648\u0639\u064A\u0646", "\u0623\u0633\u0627\u0628\u064A\u0639", "\u0623\u0633\u0628\u0648\u0639\u064B\u0627"],
  month: ["\u0634\u0647\u0631", "\u0634\u0647\u0631\u064A\u0646", "\u0623\u0634\u0647\u0631", "\u0634\u0647\u0631\u064B\u0627"],
  friday: ["\u062C\u0645\u0639\u0629", "\u062C\u0645\u0639\u062A\u064A\u0646", "\u062C\u0645\u0639", "\u062C\u0645\u0639\u0629"],
  item: ["\u0628\u0646\u062F", "\u0628\u0646\u062F\u064A\u0646", "\u0628\u0646\u0648\u062F", "\u0628\u0646\u062F\u064B\u0627"],
  student: ["\u0637\u0627\u0644\u0628", "\u0637\u0627\u0644\u0628\u064A\u0646", "\u0637\u0644\u0627\u0628", "\u0637\u0627\u0644\u0628\u064B\u0627"],
  signup: ["\u062A\u0633\u062C\u064A\u0644", "\u062A\u0633\u062C\u064A\u0644\u064A\u0646", "\u062A\u0633\u062C\u064A\u0644\u0627\u062A", "\u062A\u0633\u062C\u064A\u0644\u064B\u0627"],
  record: ["\u0633\u062C\u0644", "\u0633\u062C\u0644\u064A\u0646", "\u0633\u062C\u0644\u0627\u062A", "\u0633\u062C\u0644\u064B\u0651\u0627"],
  photo: ["\u0635\u0648\u0631\u0629", "\u0635\u0648\u0631\u062A\u064A\u0646", "\u0635\u0648\u0631", "\u0635\u0648\u0631\u0629"],
  time: ["\u0645\u0631\u0629", "\u0645\u0631\u062A\u064A\u0646", "\u0645\u0631\u0627\u062A", "\u0645\u0631\u0629"],
  link: ["\u0631\u0627\u0628\u0637", "\u0631\u0627\u0628\u0637\u064A\u0646", "\u0631\u0648\u0627\u0628\u0637", "\u0631\u0627\u0628\u0637\u064B\u0627"],
  move: ["\u062D\u0631\u0643\u0629", "\u062D\u0631\u0643\u062A\u064A\u0646", "\u062D\u0631\u0643\u0627\u062A", "\u062D\u0631\u0643\u0629"],
  amount: ["\u0645\u0628\u0644\u063A", "\u0645\u0628\u0644\u063A\u064A\u0646", "\u0645\u0628\u0627\u0644\u063A", "\u0645\u0628\u0644\u063A\u064B\u0627"],
  ledger: ["\u062F\u0641\u062A\u0631", "\u062F\u0641\u062A\u0631\u064A\u0646", "\u062F\u0641\u0627\u062A\u0631", "\u062F\u0641\u062A\u0631\u064B\u0627"],
  number: ["\u0631\u0642\u0645", "\u0631\u0642\u0645\u064A\u0646", "\u0623\u0631\u0642\u0627\u0645", "\u0631\u0642\u0645\u064B\u0627"],
  member: ["\u0645\u0634\u062A\u0631\u0643", "\u0645\u0634\u062A\u0631\u0643\u064A\u0646", "\u0645\u0634\u062A\u0631\u0643\u064A\u0646", "\u0645\u0634\u062A\u0631\u0643\u064B\u0627"],
  season: ["\u0645\u0648\u0633\u0645", "\u0645\u0648\u0633\u0645\u064A\u0646", "\u0645\u0648\u0627\u0633\u0645", "\u0645\u0648\u0633\u0645\u064B\u0627"],
  part: ["\u062C\u0632\u0621", "\u062C\u0632\u0623\u064A\u0646", "\u0623\u062C\u0632\u0627\u0621", "\u062C\u0632\u0621\u064B\u0627"],
  face: ["\u0648\u062C\u0647", "\u0648\u062C\u0647\u064A\u0646", "\u0623\u0648\u062C\u0647", "\u0648\u062C\u0647\u064B\u0627"],
  answer: ["\u062C\u0648\u0627\u0628\u064C \u0648\u0627\u062D\u062F", "\u062C\u0648\u0627\u0628\u0627\u0646", "\u0623\u062C\u0648\u0628\u0629", "\u062C\u0648\u0627\u0628\u064B\u0627"],
  competition: ["\u0645\u0633\u0627\u0628\u0642\u0629", "\u0645\u0633\u0627\u0628\u0642\u062A\u064A\u0646", "\u0645\u0633\u0627\u0628\u0642\u0627\u062A", "\u0645\u0633\u0627\u0628\u0642\u0629"],
  report: ["\u062A\u0642\u0631\u064A\u0631", "\u062A\u0642\u0631\u064A\u0631\u064A\u0646", "\u062A\u0642\u0627\u0631\u064A\u0631", "\u062A\u0642\u0631\u064A\u0631\u064B\u0627"],
  notice: ["\u062A\u0646\u0628\u064A\u0647", "\u062A\u0646\u0628\u064A\u0647\u064A\u0646", "\u062A\u0646\u0628\u064A\u0647\u0627\u062A", "\u062A\u0646\u0628\u064A\u0647\u064B\u0627"],
  round: ["\u062C\u0648\u0644\u0629", "\u062C\u0648\u0644\u062A\u064A\u0646", "\u062C\u0648\u0644\u0627\u062A", "\u062C\u0648\u0644\u0629"],
  note: ["\u0645\u0644\u0627\u062D\u0638\u0629", "\u0645\u0644\u0627\u062D\u0638\u062A\u064A\u0646", "\u0645\u0644\u0627\u062D\u0638\u0627\u062A", "\u0645\u0644\u0627\u062D\u0638\u0629"],
  field: ["\u0627\u0644\u062E\u0627\u0646\u0629", "\u062E\u0627\u0646\u062A\u064A\u0646", "\u062E\u0627\u0646\u0627\u062A", "\u062E\u0627\u0646\u0629"],
  league: ["\u062F\u0648\u0631\u064A", "\u062F\u0648\u0631\u064A\u064A\u0646", "\u062F\u0648\u0631\u064A\u0627\u062A", "\u062F\u0648\u0631\u064A\u064B\u0627"],
  cup: ["\u0643\u0623\u0633", "\u0643\u0623\u0633\u064A\u0646", "\u0643\u0624\u0648\u0633", "\u0643\u0623\u0633\u064B\u0627"],
  question: ["\u0633\u0624\u0627\u0644", "\u0633\u0624\u0627\u0644\u064A\u0646", "\u0623\u0633\u0626\u0644\u0629", "\u0633\u0624\u0627\u0644\u064B\u0627"]
};
var say = (n, unit) => {
  const forms = Array.isArray(unit) ? unit : UNITS[unit];
  if (!forms) return String(n);
  const c = Math.abs(Math.round(Number(n) || 0));
  const [one, two, few, many] = forms;
  if (c === 1) return one;
  if (c === 2) return two;
  const tail = c % 100;
  return `${c.toLocaleString("en-US")} ${tail >= 3 && tail <= 10 ? few : many}`;
};

// netlify/lib/backup.mjs
var LETTER = ["\u062D\u0631\u0641", "\u062D\u0631\u0641\u064A\u0646", "\u0623\u062D\u0631\u0641", "\u062D\u0631\u0641\u064B\u0627"];
var SNAP = "snap:";
var SNAP_INDEX = "snapshots";
var STATUS = "backup:last";
var KEEP = 12;
var backupFile = (data, now) => JSON.stringify(
  { app: "Faydh", version: 1, savedAt: new Date(now).toISOString(), data },
  null,
  2
);
var stampOf = (now) => new Date(now).toISOString().slice(0, 10);
var KSA = 3 * 60 * 60 * 1e3;
var fileNameOf = (now) => {
  const t = new Date(now + KSA).toISOString();
  return `\u0641\u064A\u0636 ${t.slice(0, 10)} ${t.slice(11, 16).replace(":", "-")}.json`;
};
var toDrive = async (name, body, env) => {
  const url = env.DRIVE_HOOK_URL;
  if (!url) return "\u0645\u0648 \u0645\u0641\u0639\u0651\u0644";
  const secret = env.DRIVE_HOOK_SECRET || "";
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret, name, data: body })
    });
    const said = (await r.text()).trim();
    if (!r.ok) return `\u0631\u0641\u0636 \u0627\u0644\u062E\u0627\u062F\u0645 (${r.status})`;
    if (said.includes("\u062A\u0645")) return "\u062A\u0645";
    if (!secret) return "\u0631\u0641\u0636: \u0627\u0644\u0643\u0644\u0645\u0629 \u0645\u0627 \u0648\u0635\u0644\u062A \u0627\u0644\u062E\u0627\u062F\u0645 (\u0631\u0627\u062C\u0639 DRIVE_HOOK_SECRET)";
    return `\u0631\u0641\u0636: \u0627\u0644\u0643\u0644\u0645\u0629 \u0639\u0646\u062F\u0646\u0627 ${say(secret.length, LETTER)} \u0648\u0645\u0627 \u0637\u0627\u0628\u0642\u062A \u0627\u0644\u0633\u0643\u0631\u0628\u062A`;
  } catch {
    return "\u0645\u0627 \u0648\u0635\u0644 \u2014 \u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0631\u0627\u0628\u0637";
  }
};
var runBackup = async (store2, { now = Date.now(), env = process.env } = {}) => {
  const doc = await store2.get("state", { type: "json" });
  if (!doc?.data) return { ok: false, error: "\u0645\u0627 \u0641\u064A\u0647 \u0628\u064A\u0627\u0646\u0627\u062A \u0628\u0639\u062F" };
  const stamp = stampOf(now);
  const name = fileNameOf(now);
  const body = backupFile(doc.data, now);
  await store2.set(SNAP + stamp, body);
  const index = await store2.get(SNAP_INDEX, { type: "json" }) || [];
  const kept = [stamp, ...index.filter((x) => x !== stamp)].slice(0, KEEP);
  await store2.setJSON(SNAP_INDEX, kept);
  for (const old of index.filter((x) => !kept.includes(x))) {
    try {
      await store2.delete(SNAP + old);
    } catch {
    }
  }
  const drive = await toDrive(name, body, env);
  const status = { at: now, name, size: body.length, drive, snapshots: kept };
  await store2.setJSON(STATUS, status);
  return { ok: true, ...status };
};
var backupStatus = async (store2) => await store2.get(STATUS, { type: "json" }) || null;
var UNDO = "undo";
var writeUndo = async (store2, data, now = Date.now()) => {
  try {
    await store2.set(SNAP + UNDO, backupFile(data, now));
    return true;
  } catch {
    return false;
  }
};
var readSnapshot = async (store2, stamp) => {
  const s = String(stamp || "");
  if (s !== UNDO && !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const raw = await store2.get(SNAP + stamp);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed?.data || null;
  } catch {
    return null;
  }
};

// netlify/lib/password.mjs
import crypto from "node:crypto";
var N = 16384;
var R = 8;
var P = 1;
var LEN = 32;
var TAG = "scrypt$";
var isHashed = (v) => typeof v === "string" && v.startsWith(TAG);
var hash = (plain) => {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(plain), salt, LEN, { N, r: R, p: P });
  return `${TAG}${salt.toString("base64url")}$${key.toString("base64url")}`;
};
var verify = (stored, entered) => {
  if (typeof stored !== "string" || typeof entered !== "string") return { ok: false, upgraded: null };
  if (!isHashed(stored)) {
    const a = Buffer.from(stored);
    const b = Buffer.from(entered);
    const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
    return { ok, upgraded: ok ? hash(entered) : null };
  }
  const [, salt, key] = stored.split("$");
  if (!salt || !key) return { ok: false, upgraded: null };
  const want = Buffer.from(key, "base64url");
  const got = crypto.scryptSync(entered, Buffer.from(salt, "base64url"), want.length, { N, r: R, p: P });
  return { ok: crypto.timingSafeEqual(want, got), upgraded: null };
};

// src/login.js
var WINDOW = 10 * 60 * 1e3;
var PER_USER = 8;
var PER_IP = 20;
var PER_ALL = 200;
var norm = (u) => String(u || "").trim().toLowerCase();
var loginBlocked = (log, username, now = Date.now(), from = "") => {
  const recent = (log || []).filter((e) => now - e.at < WINDOW);
  const mine = recent.filter((e) => e.u === norm(username));
  const src = from ? recent.filter((e) => e.ip === from) : [];
  const why = mine.length >= PER_USER ? "user" : src.length >= PER_IP ? "ip" : recent.length >= PER_ALL ? "all" : "";
  const bucket = why === "user" ? mine : why === "ip" ? src : recent;
  const oldest = bucket[0]?.at || now;
  return { blocked: Boolean(why), why, recent, retryIn: why ? Math.ceil((oldest + WINDOW - now) / 1e3) : 0 };
};
var noteFail = (recent, username, now = Date.now(), from = "") => [...recent || [], { at: now, u: norm(username), ...from ? { ip: from } : {} }];
var clearFails = (recent, username) => (recent || []).filter((e) => e.u !== norm(username));
var LOGIN_HISTORY = 3;
var recordLogin = (logins, now = Date.now(), limit = LOGIN_HISTORY) => [now, ...logins || []].slice(0, limit);

// src/visits.js
var dayKey = (at = Date.now()) => new Date(at + 3 * 60 * 60 * 1e3).toISOString().slice(0, 10);
var countVisit = (stats, programId, print, at = Date.now()) => {
  if (!programId) return { stats: stats || {}, changed: false };
  const day = dayKey(at);
  const all = { ...stats || {} };
  const one = all[programId] || { total: 0, days: {}, seen: {} };
  const seenToday = one.seen?.[day] || [];
  if (print && seenToday.includes(print)) return { stats: all, changed: false };
  all[programId] = {
    total: (one.total || 0) + 1,
    days: { ...one.days || {}, [day]: (one.days?.[day] || 0) + 1 },
    seen: { [day]: print ? [...seenToday, print] : seenToday }
  };
  return { stats: all, changed: true };
};

// src/tripaccess.js
var isAdmin2 = (u) => u?.role === "\u0645\u062F\u064A\u0631";
var manages = (trip, me) => Boolean(me?.id) && (trip?.managers || []).includes(me.id);
var enters = (trip, me) => Boolean(me?.id) && (trip?.entrants || []).includes(me.id);
var managedIds = (trips, me) => (trips || []).filter((t) => manages(t, me)).map((t) => t.id);
var enteredIds = (trips, me) => (trips || []).filter((t) => enters(t, me) && !manages(t, me)).map((t) => t.id);
var payerOf = (me) => String(me?.payerName ?? "").trim();
var paysIn = (trip, me) => {
  const n = payerOf(me);
  if (!n) return false;
  return (trip?.expenseItems || []).some((x) => String(x?.paidBy ?? "").trim() === n) || (trip?.settlements || []).some((x) => String(x?.person ?? "").trim() === n) || (trip?.people || []).some((x) => String(x ?? "").trim() === n);
};
var paidIds = (trips, me) => (trips || []).filter((t) => paysIn(t, me) && !manages(t, me) && !enters(t, me)).map((t) => t.id);
var entrantView = (trip, me) => {
  const n = payerOf(me);
  return {
    ...trip,
    expenseItems: (trip?.expenseItems || []).filter((x) => x?.by === me?.id || n && String(x?.paidBy ?? "").trim() === n),
    incomeItems: [],
    settlements: n ? (trip?.settlements || []).filter((x) => String(x?.person ?? "").trim() === n) : [],
    people: n ? [n] : [],
    managers: [],
    // يعرف الجهاز أنه مُدخِلٌ فيها بمعرّفه هو وحده، لا بقائمة غيره
    entrants: enters(trip, me) ? [me.id] : []
  };
};
var tripsSeen = (original, visible, me, hasTripPerm, fullAccess = false) => {
  if (isAdmin2(me) || fullAccess) return visible || [];
  const full = new Map((original || []).map((t) => [t.id, t]));
  return (visible || []).flatMap((t) => {
    const whole = full.get(t.id);
    if (manages(whole, me)) return [whole];
    if (enters(whole, me) || paysIn(whole, me)) return [entrantView(whole, me)];
    return hasTripPerm ? [t] : [];
  });
};
var ENTRANT_MAX = 40;
var hasPayer = (x) => String(x?.paidBy ?? "").trim().length > 0;
var cleanItem = (x, me) => ({
  id: String(x.id),
  name: String(x.name ?? "").slice(0, 80),
  amount: Math.max(0, Number(x.amount) || 0),
  ...x.day ? { day: String(x.day).slice(0, 40) } : {},
  ...x.cat ? { cat: String(x.cat).slice(0, 40) } : {},
  ...x.paidBy ? { paidBy: String(x.paidBy).slice(0, 40) } : {},
  ...x.sub ? { sub: String(x.sub).slice(0, 40) } : {},
  // سكنٌ مقسَّمٌ على أيام: معرّف المجموعة وعلامة «جزء ١ من ٣»
  ...x.grp ? { grp: String(x.grp).slice(0, 40) } : {},
  ...x.part ? { part: String(x.part).slice(0, 20) } : {},
  ...x.edited ? { edited: true } : {},
  by: me.id
});
var REF_RE = /^[A-Za-z0-9_-]{6,64}$/;
var SELF_MAX = 10;
var NOTE_MAX = 600;
var hasProof = (x) => REF_RE.test(String(x?.receipt?.ref ?? "")) || String(x?.note ?? "").trim().length > 0;
var cleanSettle = (x, me) => ({
  id: String(x.id),
  person: payerOf(me),
  amount: Math.max(0, Number(x.amount) || 0),
  // ما عندنا كاش: الاستلام الذاتي تحويلٌ دائمًا، فلا يُكتب غيره ولو أُرسل
  how: "\u062A\u062D\u0648\u064A\u0644",
  // نصُّ الحوالة المنسوخ قد يطول (رقمٌ مرجعي واسمُ مصرفٍ وتفاصيل)، فيتّسع أكثر من ملاحظةٍ عادية
  ...x.note ? { note: String(x.note).slice(0, NOTE_MAX) } : {},
  ...x.date ? { date: String(x.date).slice(0, 40) } : {},
  ...x.receipt && REF_RE.test(String(x.receipt.ref ?? "")) ? { receipt: { ref: String(x.receipt.ref), name: String(x.receipt.name ?? "").slice(0, 120), type: String(x.receipt.type ?? "").slice(0, 40) } } : {},
  self: true,
  by: me.id
});
var selfSettlements = (old, t, me) => {
  const n = payerOf(me);
  const sent = new Set((t?.settlements || []).filter((x) => x?.id).map((x) => x.id));
  const kept = (old?.settlements || []).filter((x) => !(x?.self && x.by === me?.id) || sent.has(x.id));
  if (!n) return kept;
  const have = new Set((old?.settlements || []).map((x) => x?.id));
  const fresh = (t?.settlements || []).filter((x) => x?.id && !have.has(x.id) && String(x.person ?? "").trim() === n && Number(x.amount) > 0 && hasProof(x)).slice(0, SELF_MAX).map((x) => cleanSettle(x, me));
  return [...kept, ...fresh];
};
var tripsKept = (incoming, current, me, hasTripPerm, seesMoney2 = false) => {
  if (isAdmin2(me)) return incoming;
  const full = hasTripPerm && seesMoney2;
  const was = new Map((current || []).map((t) => [t.id, t]));
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const t of incoming || []) {
    seen.add(t.id);
    const old = was.get(t.id);
    if (!old) {
      if (hasTripPerm) out.push({ ...t, managers: [], entrants: [], closed: false });
      continue;
    }
    if (old.closed) {
      out.push(old);
      continue;
    }
    const roles = { managers: old.managers || [], entrants: old.entrants || [], closed: false };
    if (manages(old, me) || full) out.push({ ...t, ...roles });
    else if (enters(old, me)) {
      const sent = new Map((t.expenseItems || []).filter((x) => x?.id).map((x) => [x.id, x]));
      const kept = (old.expenseItems || []).flatMap((x) => {
        if (x.by !== me.id) return [x];
        const now = sent.get(x.id);
        if (!now) return [];
        if (!hasPayer(now)) return [x];
        return [{ ...cleanItem(now, me), edited: true }];
      });
      const have = new Set((old.expenseItems || []).map((x) => x.id));
      const fresh = (t.expenseItems || []).filter((x) => x?.id && !have.has(x.id) && hasPayer(x)).slice(0, ENTRANT_MAX).map((x) => cleanItem(x, me));
      out.push({ ...old, expenseItems: [...kept, ...fresh], settlements: selfSettlements(old, t, me) });
    } else if (!hasTripPerm && paysIn(old, me)) {
      out.push({ ...old, settlements: selfSettlements(old, t, me) });
    } else if (hasTripPerm) out.push({ ...t, ...roles });
    else out.push(old);
  }
  for (const old of current || []) if (!seen.has(old.id) && (!hasTripPerm || old.closed)) out.push(old);
  return out;
};

// src/dailyaccess.js
var LEVELS = ["strict", "normal", "lenient"];
var DAILY_MAX = 400;
var DAILY_BATCH = 10;
var int = (v, lo, hi) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
};
var cleanSession = (x, me, now = Date.now()) => {
  if (!x?.id || !me?.id) return null;
  const surah = int(x.surah, 1, 114);
  const from = int(x.from, 1, 286);
  const to = Math.max(from, int(x.to, 1, 286));
  const words = int(x.words, 1, 2e4);
  return {
    id: String(x.id).slice(0, 40),
    userId: me.id,
    ...x.studentId ? { studentId: String(x.studentId).slice(0, 40) } : {},
    // التاريخ من الجهاز، لكن لا يسبق الآن بأكثر من يوم ولا يرجع قبل ألفي عام: عددٌ معقول لا حِيلة
    at: Math.min(now + 864e5, Math.max(0, int(x.at, 0, 9e15))),
    surah,
    from,
    to,
    words,
    repeats: int(x.repeats, 0, 500),
    hints: int(x.hints, 0, words),
    level: LEVELS.includes(x.level) ? x.level : "normal",
    ...Number(x.ms) > 0 ? { ms: int(x.ms, 0, 6 * 3600 * 1e3) } : {}
  };
};
var dailySeen = (sessions, me, all) => all ? sessions || [] : (sessions || []).filter((s) => s?.userId && s.userId === me?.id);
var dailyKept = (incoming, current, me, all, now = Date.now()) => {
  if (all) return incoming || [];
  const old = current || [];
  const others = old.filter((s) => s?.userId !== me?.id);
  const mineOld = new Map(old.filter((s) => s?.userId === me?.id).map((s) => [s.id, s]));
  const taken = new Set(others.map((x) => x?.id));
  const seen = /* @__PURE__ */ new Set();
  const fresh = [];
  const kept = [];
  for (const x of incoming || []) {
    if (!x?.id || taken.has(x.id) || seen.has(x.id)) continue;
    seen.add(x.id);
    if (mineOld.has(x.id)) kept.push(mineOld.get(x.id));
    else if (fresh.length < DAILY_BATCH) {
      const c = cleanSession(x, me, now);
      if (c) fresh.push(c);
    }
  }
  const mine = [...kept, ...fresh].sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-DAILY_MAX);
  return [...others, ...mine];
};

// netlify/lib/asr.mjs
var ASR_MAX_B64 = 1e6;
var clean2 = (v) => {
  const t = String(v ?? "").trim();
  return /^[\x21-\x7e]+$/.test(t) ? t : "";
};
var asrConfig = (env = process.env) => {
  const key = clean2(env.GEMINI_API_KEY);
  return key ? { provider: "gemini", key, model: clean2(env.ASR_MODEL) || "gemini-4-hydrogen" } : null;
};
var validWav = (bytes) => {
  if (!bytes || bytes.length < 44 + 3200 || bytes.length > 44 + 32e3 * 40) return false;
  const t = (o, s) => String.fromCharCode(...bytes.slice(o, o + s.length)) === s;
  return t(0, "RIFF") && t(8, "WAVE") && bytes[22] === 1 && bytes[24] === 128 && bytes[25] === 62 && bytes[34] === 16;
};
var GEMINI_RULES = [
  "\u0623\u0646\u062A \u0623\u062F\u0627\u0629 \u0646\u0633\u062E\u064D \u062D\u0631\u0641\u064A\u0651 \u0644\u062A\u0644\u0627\u0648\u0629 \u0627\u0644\u0642\u0631\u0622\u0646\u060C \u0644\u0627 \u0645\u0635\u062D\u0650\u0651\u062D \u0648\u0644\u0627 \u0645\u0641\u0633\u0650\u0651\u0631.",
  "\u0627\u0643\u062A\u0628 \u0628\u0627\u0644\u062D\u0631\u0648\u0641 \u0627\u0644\u0639\u0631\u0628\u064A\u0629\u060C \u0628\u0644\u0627 \u062A\u0634\u0643\u064A\u0644\u060C \u0627\u0644\u0643\u0644\u0645\u0627\u062A \u0627\u0644\u062A\u064A \u0642\u0627\u0644\u0647\u0627 \u0627\u0644\u0642\u0627\u0631\u0626 \u0641\u0639\u0644\u064B\u0627 \u0628\u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0630\u064A \u0642\u0627\u0644\u0647\u0627.",
  "\u0644\u0627 \u062A\u0643\u0645\u0644 \u0622\u064A\u0629\u064B \u0644\u0645 \u062A\u064F\u0642\u064E\u0644\u060C \u0648\u0644\u0627 \u062A\u0636\u0641 \u0643\u0644\u0645\u0629\u064B \u0633\u0642\u0637\u062A\u060C \u0648\u0644\u0627 \u062A\u0635\u062D\u0651\u062D \u0643\u0644\u0645\u0629\u064B \u0623\u062E\u0637\u0623 \u0641\u064A\u0647\u0627 \u0627\u0644\u0642\u0627\u0631\u0626\u060C \u0648\u0644\u0627 \u062A\u0639\u062F\u0651\u0644 \u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0622\u064A\u0627\u062A.",
  "\u0625\u0630\u0627 \u0644\u0645 \u062A\u0633\u0645\u0639 \u0643\u0644\u0627\u0645\u064B\u0627 \u0648\u0627\u0636\u062D\u064B\u0627 \u0641\u0627\u0643\u062A\u0628 \u0644\u0627 \u0634\u064A\u0621 (\u0646\u0635\u064B\u0651\u0627 \u0641\u0627\u0631\u063A\u064B\u0627).",
  "\u0627\u0643\u062A\u0628 \u0627\u0644\u0623\u0639\u062F\u0627\u062F \u0628\u0627\u0644\u062D\u0631\u0648\u0641 \u0643\u0645\u0627 \u062A\u064F\u0646\u0637\u0642 (\u0639\u0634\u0631\u060C \u062B\u0644\u0627\u062B\u0629) \u0644\u0627 \u0628\u0627\u0644\u0623\u0631\u0642\u0627\u0645.",
  "\u0623\u062E\u0631\u062C \u0627\u0644\u0643\u0644\u0645\u0627\u062A \u0641\u0642\u0637: \u0628\u0644\u0627 \u0645\u0642\u062F\u0651\u0645\u0629\u064D \u0648\u0644\u0627 \u062E\u0627\u062A\u0645\u0629\u064D \u0648\u0644\u0627 \u0645\u0644\u0627\u062D\u0638\u0627\u062A\u064D \u0648\u0644\u0627 \u0634\u0631\u062D\u064D \u0648\u0644\u0627 \u0639\u0644\u0627\u0645\u0627\u062A \u062A\u0631\u0642\u064A\u0645 \u0648\u0644\u0627 \u0623\u0631\u0642\u0627\u0645 \u0622\u064A\u0627\u062A\u060C \u0648\u0644\u0627 \u062A\u0630\u0643\u0631 \u0623\u0646\u0643 \u0646\u0633\u062E\u062A \u062D\u0631\u0641\u064A\u064B\u0627."
].join(" ");
var BASE = "https://generativelanguage.googleapis.com/v1beta";
var textOf = (j) => {
  const steps = (j?.steps || []).filter((x) => x?.type === "model_output").flatMap((x) => x.content || []);
  const parts = steps.length ? steps : j?.candidates?.[0]?.content?.parts || [];
  let t = parts.map((x) => typeof x === "string" ? x : x?.text || "").join(" ") || String(j?.output_text || "");
  t = t.replace(/```[a-z]*/gi, " ").replace(/[(（][^)）]*[)）]/g, " ");
  if (t.includes(":")) t = t.slice(t.indexOf(":") + 1);
  return t.replace(/[.,،؛;!?؟]/g, " ").replace(/\s+/g, " ").trim();
};
var failure = async (res, key, trail = "") => {
  if (!res) {
    const e0 = new Error("asr_0");
    e0.status = 0;
    e0.detail = trail;
    return e0;
  }
  const e = new Error(`asr_${res?.status ?? 0}`);
  e.status = res?.status ?? 0;
  let d = "";
  try {
    d = String(await res.text());
  } catch {
  }
  e.detail = `${trail} ${d}`.split(key).join("[\u0645\u0641\u062A\u0627\u062D]").replace(/AIza[\w-]+/g, "[\u0645\u0641\u062A\u0627\u062D]").replace(/\s+/g, " ").trim().slice(0, 240);
  return e;
};
var fallbacks = (env = process.env) => String(env.ASR_FALLBACKS ?? "gemini-3.8-flash,gemini-4-carbon").split(",").map((x) => x.trim()).filter((x) => /^[\w.-]+$/.test(x));
var transcribe = async (cfg, wavBytes, fetchFn = fetch, env = process.env) => {
  const t0 = Date.now(), budget = 9e3;
  const left = (cap) => Math.max(1200, Math.min(cap, budget - (Date.now() - t0)));
  const audio = Buffer.from(wavBytes).toString("base64");
  const headers = { "x-goog-api-key": cfg.key, "content-type": "application/json" };
  const ask = "\u0627\u0643\u062A\u0628 \u0645\u0627 \u0642\u0627\u0644\u0647 \u0627\u0644\u0642\u0627\u0631\u0626 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u0642\u0637\u0639 \u062D\u0631\u0641\u064A\u064B\u0651\u0627.";
  const bare = cfg.model.replace(/^models\//, "");
  const trail = [];
  const interactions = (model, extra, cap) => fetchFn(`${BASE}/interactions`, {
    method: "POST",
    headers: { ...headers, ...extra },
    body: JSON.stringify({
      model,
      system_instruction: GEMINI_RULES,
      input: [{ type: "text", text: ask }, { type: "audio", data: audio, mime_type: "audio/wav" }],
      generation_config: { max_output_tokens: 2e3, thinking_level: "low" }
    }),
    signal: AbortSignal.timeout(left(cap))
  }).catch(() => null);
  let last = null;
  const models = [bare, ...fallbacks(env).filter((m) => m !== bare)];
  for (const [i, model] of models.entries()) {
    const short = model.replace(/^gemini-/, "");
    let res2 = await interactions(model, {}, i === 0 ? 5e3 : 3500);
    trail.push(`${short}:${res2 ? res2.status : "t/o"}`);
    if (i === 0 && res2?.status === 400) {
      res2 = await interactions(model, { "api-revision": "2026-05-20" }, 3e3);
      trail.push(`${short}+rev:${res2 ? res2.status : "t/o"}`);
    }
    if (res2?.ok) return textOf(await res2.json());
    last = res2;
    if (res2 && [401, 403].includes(res2.status)) throw await failure(res2, cfg.key, trail.join(" "));
    if (Date.now() - t0 > budget - 1500) break;
  }
  const res = await fetchFn(`${BASE}/models/${encodeURIComponent(bare)}:generateContent`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: GEMINI_RULES }] },
      contents: [{ role: "user", parts: [{ inline_data: { mime_type: "audio/wav", data: audio } }, { text: ask }] }],
      generationConfig: { maxOutputTokens: 2e3 }
    }),
    signal: AbortSignal.timeout(left(3e3))
  }).catch(() => null);
  trail.push(`G:${res ? res.status : "t/o"}`);
  if (res?.ok) return textOf(await res.json());
  throw await failure(res || last, cfg.key, trail.join(" "));
};
var hits = /* @__PURE__ */ new Map();
var asrThrottled = (uid, now = Date.now()) => {
  const win = (hits.get(uid) || []).filter((t) => now - t < 3e5);
  if (win.length >= 600) {
    hits.set(uid, win);
    return true;
  }
  win.push(now);
  hits.set(uid, win);
  return false;
};

// src/khayr.js
var studentOfUser = (students, userId) => (students || []).find((s) => s.userId && s.userId === userId) || null;

// src/money.js
var num = (v) => Number(v || 0) || 0;
var str = (v) => String(v == null ? "" : v);
var ledgersOf = (p) => [p, ...p?.weeks || []];
var MONEY_KINDS = {
  adj: "\u062D\u0631\u0643\u0629 \u062D\u0633\u0627\u0628",
  handover: "\u062A\u0633\u0644\u064A\u0645",
  collection: "\u062A\u062D\u0635\u064A\u0644",
  expense: "\u0645\u0635\u0631\u0648\u0641",
  school: "\u0646\u0635\u064A\u0628 \u0627\u0644\u0645\u062F\u0631\u0633\u0629",
  faid: "\u0646\u0635\u064A\u0628 \u0641\u064A\u0636",
  transfer: "\u062A\u0631\u062D\u064A\u0644 \u0646\u0635\u064A\u0628 \u0641\u064A\u0636",
  sub: "\u0627\u0634\u062A\u0631\u0627\u0643",
  quick: "\u0625\u064A\u0631\u0627\u062F \u0633\u0631\u064A\u0639",
  tripIn: "\u0625\u064A\u0631\u0627\u062F \u0631\u062D\u0644\u0629",
  tripOut: "\u0645\u0635\u0631\u0648\u0641 \u0631\u062D\u0644\u0629",
  tripPaid: "\u062A\u0633\u0648\u064A\u0629 \u0631\u062D\u0644\u0629"
};
var moneyKey = (kind, id) => `${kind}:${id}`;
var moneyPrint = (r) => [r.kind, num(r.amount), str(r.accountId), str(r.toId), str(r.note), str(r.date)].join("|");
var moneyRows = (data) => {
  const out = [];
  const push = (kind, id, row) => {
    if (!id) return;
    out.push({ key: moneyKey(kind, id), kind, id, label: MONEY_KINDS[kind] || kind, ...row });
  };
  for (const a of data?.faidAdjustments || []) {
    push("adj", a?.id, {
      amount: num(a?.amount),
      accountId: str(a?.accountId),
      note: str(a?.note),
      date: str(a?.date),
      type: str(a?.type),
      termKey: str(a?.termKey),
      batchId: str(a?.batchId)
    });
  }
  for (const h of data?.handovers || []) {
    push("handover", h?.id, {
      amount: num(h?.amount),
      accountId: str(h?.fromId),
      toId: str(h?.toId),
      note: str(h?.note),
      at: num(h?.at)
    });
  }
  for (const p of data?.programs || []) {
    for (const l of ledgersOf(p)) {
      if (!l) continue;
      const where = { programId: str(p.id), programName: str(p.name), weekId: l === p ? "" : str(l.id), weekName: l === p ? "" : str(l.name) };
      const items = (key, kind) => {
        for (const x of l[key] || []) {
          push(kind, x?.id, { amount: num(x?.amount), accountId: str(x?.accountId), note: str(x?.note || x?.name), where });
        }
      };
      items("collections", "collection");
      items("expenseItems", "expense");
      items("schoolPayouts", "school");
      items("faidPayouts", "faid");
      if (l.faidTransfer?.batchId) {
        push("transfer", l.faidTransfer.batchId, {
          amount: num(l.faidTransfer.amount),
          date: str(l.faidTransfer.date),
          where
        });
      }
      for (const x of l.participants || []) {
        if (!(num(x?.amount) > 0)) continue;
        push("sub", x?.id, {
          amount: num(x.amount),
          accountId: str(x.accountId),
          note: str(x.name),
          at: num(x.confirmedAt || x.submittedAt),
          pending: !!x.pending,
          where
        });
      }
      if (num(l.quickRevenue) > 0) {
        push("quick", `${p.id}:${l === p ? "_" : l.id}`, { amount: num(l.quickRevenue), where });
      }
    }
  }
  for (const t of data?.trips || []) {
    const where = { tripId: str(t?.id), tripName: str(t?.name) };
    for (const x of t?.incomeItems || []) push("tripIn", x?.id, { amount: num(x?.amount), note: str(x?.name), where });
    for (const x of t?.expenseItems || []) push("tripOut", x?.id, { amount: num(x?.amount), note: str(x?.name), where });
    for (const x of t?.settlements || []) push("tripPaid", x?.id, { amount: num(x?.amount), note: str(x?.person), where });
  }
  return out;
};
var moneyChanged = (before, after) => {
  const was = new Map(moneyRows(before).map((r) => [r.key, moneyPrint(r)]));
  return moneyRows(after).filter((r) => was.get(r.key) !== moneyPrint(r));
};
var moneyMissing = (rows, data, dropped = /* @__PURE__ */ new Set()) => {
  const here = new Set(moneyRows(data).map((r) => r.key));
  return rows.filter((r) => r?.key && !here.has(r.key) && !dropped.has(r.id));
};
var moneySum = (rows) => (rows || []).reduce((s, r) => s + num(r?.amount), 0);
var MONEY_LISTS = ["collections", "expenseItems", "schoolPayouts", "faidPayouts"];
var PART_MONEY = ["amount", "accountId", "receipt", "receiptNo", "sub", "pending", "method", "discount"];
var without = (obj, fields) => {
  if (!obj || typeof obj !== "object") return obj;
  let hit = false;
  const out = {};
  for (const k of Object.keys(obj)) {
    if (fields.includes(k)) {
      hit = true;
      continue;
    }
    out[k] = obj[k];
  }
  return hit ? out : obj;
};
var blindLedger = (l, fields) => {
  if (!l || typeof l !== "object") return l;
  const out = { ...l };
  for (const k of MONEY_LISTS) if (out[k]) out[k] = [];
  if (out.faidTransfer) out.faidTransfer = null;
  if (out.quickRevenue) out.quickRevenue = 0;
  if (Array.isArray(out.participants)) out.participants = out.participants.map((x) => without(x, fields));
  return out;
};
var blindMoney = (data, fields = PART_MONEY) => {
  if (!data) return data;
  return {
    ...data,
    faidAdjustments: [],
    handovers: [],
    faidAccounts: [],
    programs: (data.programs || []).map((p) => {
      const q = blindLedger(p, fields);
      return { ...q, weeks: (q.weeks || []).map((w) => blindLedger(w, fields)) };
    }),
    trips: (data.trips || []).map((t) => ({ ...t, incomeItems: [], expenseItems: [], settlements: [] }))
  };
};
var restoreMoney = (incoming, current, fields = PART_MONEY, keepTrips = []) => {
  if (!incoming) return incoming;
  const backLedger = (mine, was) => {
    if (!was) return mine;
    const out = { ...mine };
    for (const k of MONEY_LISTS) out[k] = was[k] || [];
    out.faidTransfer = was.faidTransfer ?? null;
    out.quickRevenue = was.quickRevenue ?? 0;
    if (Array.isArray(out.participants)) {
      const old = new Map((was.participants || []).map((x) => [x?.id, x]));
      out.participants = out.participants.map((x) => {
        const o = old.get(x?.id);
        if (!o) return x;
        const add = {};
        for (const k of fields) if (o[k] !== void 0) add[k] = o[k];
        return { ...x, ...add };
      });
    }
    return out;
  };
  const wasProg = new Map((current?.programs || []).map((p) => [p.id, p]));
  const wasTrip = new Map((current?.trips || []).map((t) => [t.id, t]));
  return {
    ...incoming,
    faidAdjustments: current?.faidAdjustments || [],
    handovers: current?.handovers || [],
    faidAccounts: current?.faidAccounts || [],
    programs: (incoming.programs || []).map((p) => {
      const was = wasProg.get(p.id);
      if (!was) return p;
      const q = backLedger(p, was);
      const wasWeeks = new Map((was.weeks || []).map((w) => [w.id, w]));
      return { ...q, weeks: (q.weeks || []).map((w) => backLedger(w, wasWeeks.get(w.id))) };
    }),
    trips: (incoming.trips || []).map((t) => {
      const was = wasTrip.get(t.id);
      if (!was || keepTrips.includes(t.id)) return t;
      return { ...t, incomeItems: was.incomeItems || [], expenseItems: was.expenseItems || [], settlements: was.settlements || [] };
    })
  };
};

// netlify/lib/push.mjs
import webpush from "web-push";
var VAPID_KEY = "push:vapid";
var SUB_PREFIX = "push:sub:";
var CONTACT = "mailto:Faydh2030@gmail.com";
var vapid = async (store2) => {
  const saved = await store2.get(VAPID_KEY, { type: "json" }).catch(() => null);
  if (saved?.publicKey && saved?.privateKey) return saved;
  const made = webpush.generateVAPIDKeys();
  await store2.setJSON(VAPID_KEY, made);
  return made;
};
var subKey = (userId) => SUB_PREFIX + String(userId || "").replace(/[^A-Za-z0-9_-]/g, "_");
var subsOf = async (store2, userId) => await store2.get(subKey(userId), { type: "json" }).catch(() => null) || [];
var saveSub = async (store2, userId, sub) => {
  if (!sub?.endpoint) return false;
  const list = await subsOf(store2, userId);
  const rest = list.filter((s) => s.endpoint !== sub.endpoint);
  await store2.setJSON(subKey(userId), [...rest, sub].slice(-10));
  return true;
};
var dropSub = async (store2, userId, endpoint) => {
  const list = await subsOf(store2, userId);
  await store2.setJSON(subKey(userId), list.filter((s) => s.endpoint !== endpoint));
};
var whoHasPush = async (store2, userIds) => {
  const out = [];
  for (const id of userIds || []) {
    const list = await subsOf(store2, id);
    if (list.length) out.push(id);
  }
  return out;
};
var toUser = async (store2, userId, payload) => {
  const list = await subsOf(store2, userId);
  for (const sub of list) {
    try {
      await webpush.sendNotification(sub, JSON.stringify(payload));
    } catch (e) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await dropSub(store2, userId, sub.endpoint);
      else console.error("push_send_failed", userId, e?.statusCode || "", e?.body || e?.message || String(e));
    }
  }
};
var noticeTargets = (notice, users) => {
  const raw = notice?.to;
  const to = Array.isArray(raw) ? raw.filter(Boolean) : raw ? [raw] : [];
  return (users || []).filter((u) => u.role !== "\u0645\u062F\u064A\u0631" && u.status !== "\u063A\u064A\u0631 \u0646\u0634\u0637" && u.id !== notice.by && (!to.length || to.includes(u.id))).map((u) => u.id);
};
var notifyNewNotices = async (store2, was, now, origin) => {
  try {
    const before = new Set((was?.notices || []).map((n) => n.id));
    const fresh = (now?.notices || []).filter((n) => n.id && !before.has(n.id));
    if (!fresh.length) return 0;
    const keys = await vapid(store2);
    webpush.setVapidDetails(CONTACT, keys.publicKey, keys.privateKey);
    let sent = 0;
    for (const n of fresh) {
      for (const id of noticeTargets(n, now?.users)) {
        await toUser(store2, id, {
          title: "\u062A\u0646\u0628\u064A\u0647 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629",
          body: String(n.text || "").slice(0, 300),
          url: origin || "/",
          tag: "notice-" + n.id
        });
        sent++;
      }
    }
    return sent;
  } catch (e) {
    console.error("notify_new_notices_failed", e?.message || String(e));
    return 0;
  }
};

// src/trash.js
var TRASH_DAYS = 30;
var DAY = 24 * 60 * 60 * 1e3;

// netlify/functions/state.mjs
var enforceOnePerPhone = (data) => {
  const r = dedupeByPhone(data);
  if (!r.mergedGuardians && !r.mergedStudents) return data;
  return { ...data, guardians: r.guardians, students: r.students, programs: remapParticipants(data.programs, r.remap) };
};
var visitorPrint = (req, secret, day) => {
  const ip = req?.headers?.get?.("x-nf-client-connection-ip") || req?.headers?.get?.("x-forwarded-for") || "";
  if (!ip) return "";
  return crypto2.createHmac("sha256", String(secret || "")).update(String(ip).split(",")[0].trim() + "|" + day).digest("base64url").slice(0, 12);
};
var KEY = "state";
var VKEY = "visits";
var store = () => getStore({ name: "faid-team", consistency: "strong" });
var IMG_PREFIX = "img:";
var IMG_CAP = 15e5;
var IMG_MIME = { jpeg: "image/jpeg", jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
var parseDataUrl = (raw) => {
  const s = String(raw || "");
  const m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(s);
  if (m) return { type: IMG_MIME[m[1]], bytes: Buffer.from(m[2], "base64") };
  const p = /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/.exec(s);
  if (p) return { type: "application/pdf", bytes: Buffer.from(p[1], "base64") };
  return null;
};
var json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
var readDoc = async () => {
  try {
    return await store().get(KEY, { type: "json" });
  } catch {
    return null;
  }
};
var writeDoc = (doc) => store().setJSON(KEY, doc);
var WLOG = 200;
var TRIES = 8;
var pause = (n) => new Promise((r) => setTimeout(r, Math.round((n + 1) * (20 + Math.random() * 60))));
var commit = async (mutate, seed) => {
  let doc = seed === void 0 ? await readDoc() : seed;
  const mine = /* @__PURE__ */ new Set();
  const landed = (d) => (d?.wlog || []).some((w) => mine.has(w));
  let step = null;
  for (let n = 0; n < TRIES; n++) {
    step = mutate(doc, n);
    if (!step || step.reject || !step.doc) return step || {};
    const wid = crypto2.randomUUID();
    mine.add(wid);
    await writeDoc({ ...step.doc, wlog: [...step.doc.wlog || [], wid].slice(-WLOG) });
    doc = await readDoc();
    if (landed(doc)) return { ...step, doc };
    await pause(n);
    doc = await readDoc();
    if (landed(doc)) return { ...step, doc };
  }
  return { busy: true };
};
var LED = "led:";
var KEY_MAX = 120;
var safeKey = (s) => String(s == null ? "" : s).replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, KEY_MAX) || "_";
var ledKey = (kind, id) => `${LED}${safeKey(kind)}:${safeKey(id)}`;
var ledWrite = async (kind, id, row) => {
  try {
    await store().setJSON(ledKey(kind, id), row);
    return true;
  } catch {
    return false;
  }
};
var LED_STEP = 60;
var ledRead = async (kind, cap = 400) => {
  let keys = [];
  try {
    const r = await store().list({ prefix: `${LED}${kind}:` });
    keys = (r?.blobs || []).map((b) => b.key);
  } catch {
    return { rows: [], total: 0, more: false };
  }
  const total = keys.length;
  const take = keys.slice(0, cap);
  const rows = [];
  for (let i = 0; i < take.length; i += LED_STEP) {
    const part = await Promise.all(take.slice(i, i + LED_STEP).map(async (k) => {
      try {
        return await store().get(k, { type: "json" });
      } catch {
        return null;
      }
    }));
    rows.push(...part.filter(Boolean));
  }
  rows.sort((a, b) => Number(b?.at || 0) - Number(a?.at || 0));
  return { rows, total, more: total > take.length };
};
var MAX_DEPTH = 40;
var tooDeep = (v) => {
  let s;
  try {
    s = JSON.stringify(v);
  } catch {
    return true;
  }
  if (!s) return false;
  let depth = 0;
  let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === "\\") i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{" || c === "[") {
      if (++depth > MAX_DEPTH) return true;
    } else if (c === "}" || c === "]") depth--;
  }
  return false;
};
var MONEY_MAX = 60;
var SEED_MAX = 240;
var moneyLog = async (before, after, by) => {
  let fresh = [];
  try {
    fresh = moneyChanged(before, after);
  } catch {
    return 0;
  }
  if (!fresh.length) return 0;
  const at = Date.now();
  const take = fresh.slice(0, MONEY_MAX);
  for (let i = 0; i < take.length; i += LED_STEP) {
    await Promise.all(take.slice(i, i + LED_STEP).map((r) => ledWrite("mal", r.key, { ...r, at: Number(r.at || 0) || at, wroteAt: at, by })));
  }
  return take.length;
};
var readVisits = async (doc) => {
  let v = null;
  try {
    v = await store().get(VKEY, { type: "json" });
  } catch {
    v = null;
  }
  return v?.stats ? v : { w: "", stats: doc?.visits || {} };
};
var bumpVisit = async (doc, pid, print, at) => {
  for (let n = 0; n < 3; n++) {
    const cur = await readVisits(doc);
    const seen = countVisit(cur.stats, pid, print, at);
    if (!seen.changed) return;
    const w = crypto2.randomUUID();
    await store().setJSON(VKEY, { w, stats: seen.stats });
    if ((await readVisits(doc)).w === w) return;
  }
};
var visitsFor = async (doc, at = Date.now()) => {
  const { stats } = await readVisits(doc);
  const day = dayKey(at);
  const out = {};
  for (const [pid, v] of Object.entries(stats || {})) {
    out[pid] = { total: Number(v?.total || 0), today: Number(v?.days?.[day] || 0) };
  }
  return out;
};
var sign = (secret, username) => crypto2.createHmac("sha256", secret).update(String(username).toLowerCase()).digest("base64url");
var epochOf = (u) => String(Math.max(0, Number(u?.tokenEpoch || 0)));
var makeToken2 = (secret, u) => {
  const name = typeof u === "string" ? u : u?.username;
  const e = typeof u === "string" ? "0" : epochOf(u);
  return `${Buffer.from(String(name)).toString("base64url")}.${e}.${sign(secret, `${name}|${e}`)}`;
};
var userFromToken = (doc, token) => {
  if (!doc?.secret || typeof token !== "string" || !token.includes(".")) return null;
  const parts = token.split(".");
  const [rawName, era, mac] = parts.length === 3 ? parts : [parts[0], null, parts[1]];
  let username;
  try {
    username = Buffer.from(rawName, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const expected = era === null ? sign(doc.secret, username) : sign(doc.secret, `${username}|${era}`);
  const a = Buffer.from(String(mac || ""));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto2.timingSafeEqual(a, b)) return null;
  const u = (doc.data?.users || []).find((x) => (x.username || "").toLowerCase() === username.toLowerCase());
  if (!u || u.status === "\u063A\u064A\u0631 \u0646\u0634\u0637") return null;
  if (epochOf(u) !== String(era === null ? 0 : era)) return null;
  return u;
};
var khayrOfStudent = (khayr, me) => {
  const mine = (khayr?.students || []).find((s) => s.userId && s.userId === me?.id);
  if (!mine) return { students: [], sessions: [] };
  return {
    students: [mine],
    sessions: (khayr?.sessions || []).filter((s) => s.entries?.[mine.id]).map((s) => ({ ...s, entries: { [mine.id]: s.entries[mine.id] } }))
  };
};
var strip = (data, me) => {
  const out = { ...data, users: (data?.users || []).map(({ password, ...rest }) => rest) };
  if (!allowed(me, "\u0623\u0648\u0644\u064A\u0627\u0621 \u0627\u0644\u0623\u0645\u0648\u0631")) {
    out.guardians = [];
    out.students = [];
    out.dupIgnored = [];
  }
  if (!allowed(me, "\u062E\u064A\u0631\u0643\u0645")) out.khayr = khayrOfStudent(data?.khayr, me);
  out.daily = { sessions: dailySeen(data?.daily?.sessions, me, allowed(me, "\u062E\u064A\u0631\u0643\u0645")) };
  if (!allowed(me, "\u0627\u0644\u0646\u0627\u062F\u064A")) out.questions = [];
  if (!allowed(me, "\u0627\u0644\u0642\u064A\u0645\u064A")) out.qiyami = [];
  if (!isAdmin(me) && !readsReports(me)) {
    out.dayReports = (data?.dayReports || []).filter((r) => r.userId === me?.id);
  }
  if (!allowed(me, "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646 \u0648\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A")) out.trash = [];
  const shown = seesMoney(me) ? out : blindMoney(out, moneyFieldsFor(me));
  return { ...shown, trips: tripsSeen(data?.trips, shown.trips, me, allowed(me, "\u0627\u0644\u0633\u0641\u0631\u0627\u062A"), allowed(me, "\u0627\u0644\u0633\u0641\u0631\u0627\u062A") && seesMoney(me)) };
};
var seesMoney = (me) => allowed(me, "\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062A \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631") || allowed(me, "\u0641\u064A\u0636 - \u0627\u0644\u0625\u064A\u0631\u0627\u062F\u0627\u062A \u0648\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062A");
var seesPending = (me) => seesMoney(me) || me?.accessScope === "limited" && Boolean(me?.canConfirm);
var CONFIRM_SEES = ["pending", "receipt", "receiptNo"];
var moneyFieldsFor = (me) => seesPending(me) ? PART_MONEY.filter((k) => !CONFIRM_SEES.includes(k)) : PART_MONEY;
var deepIds = (v, into = /* @__PURE__ */ new Set()) => {
  if (Array.isArray(v)) {
    for (const x of v) deepIds(x, into);
    return into;
  }
  if (v && typeof v === "object") {
    if (typeof v.id === "string") into.add(v.id);
    for (const k of Object.keys(v)) deepIds(v[k], into);
  }
  return into;
};
var listBack = (mine, theirs, keep) => {
  if (!Array.isArray(theirs) || !theirs.length) return { list: mine, back: [] };
  const here = new Set((Array.isArray(mine) ? mine : []).map((x) => x?.id));
  const back = theirs.filter((x) => x?.id && !here.has(x.id) && !keep.has(x.id));
  return back.length ? { list: [...mine || [], ...back], back } : { list: mine, back: [] };
};
var repair = (incoming, current) => {
  if (!current?.programs && !current?.guardians) return { data: incoming, back: [] };
  const keep = deepIds([...incoming?.trash || [], ...current?.trash || []]);
  const out = { ...incoming };
  const back = [];
  const note = (kind, rows) => rows.forEach((r) => back.push({ kind, name: r.name || "" }));
  for (const [key, kind] of [
    ["guardians", "\u0648\u0644\u064A \u0623\u0645\u0631"],
    ["students", "\u0637\u0627\u0644\u0628"],
    ["competitions", "\u0645\u0633\u0627\u0628\u0642\u0629"],
    ["trips", "\u0633\u0641\u0631\u0629"],
    ["tournaments", "\u062F\u0648\u0631\u064A"],
    /**
     * وهذي الخمس كانت بلا حارس، وفيها المال.
     *
     * حركاتُ فيض والتسليمات هي رصيدُك نفسه، فضياعُ صفٍّ منها يغيّر ما في يدك.
     * والحسابات جذورُها — يذهب الحساب فتصير الحركاتُ كلها بلا اسم. وخاناتُ
     * التسجيل هي شكل الرابط، وسجلُّ النادي هو ذاكرةُ ما نُفِّذ.
     */
    ["faidAdjustments", "\u062D\u0631\u0643\u0629 \u0645\u0627\u0644\u064A\u0629"],
    ["handovers", "\u062A\u0633\u0644\u064A\u0645"],
    ["faidAccounts", "\u062D\u0633\u0627\u0628"],
    ["signupFields", "\u062E\u0627\u0646\u0629 \u062A\u0633\u062C\u064A\u0644"],
    ["clubRuns", "\u0645\u0633\u0627\u0628\u0642\u0629 \u0645\u0646\u0641\u064E\u0651\u0630\u0629"]
  ]) {
    const r = listBack(out[key], current[key], keep);
    out[key] = r.list;
    note(kind, r.back);
  }
  const compIds = new Set((out.competitions || []).map((c) => c?.id));
  out.clubRuns = (out.clubRuns || []).filter((r) => !r?.compId || compIds.has(r.compId));
  const qs = listBack(out.questions, current.questions, keep);
  const wasQ = new Map((current.questions || []).map((q) => [q.id, q]));
  out.questions = (qs.list || []).map((q) => {
    const was = wasQ.get(q.id);
    if (!was) return q;
    const a = listBack(q.answers, was.answers, keep);
    const dr = listBack(q.draws, was.draws, keep);
    note("\u062C\u0648\u0627\u0628", a.back);
    note("\u0642\u0631\u0639\u0629", dr.back);
    return a.back.length || dr.back.length ? { ...q, answers: a.list, draws: dr.list } : q;
  });
  note("\u0633\u0624\u0627\u0644", qs.back);
  const ses = listBack(out.khayr?.sessions, current.khayr?.sessions, keep);
  const kst = listBack(out.khayr?.students, current.khayr?.students, keep);
  if (ses.back.length || kst.back.length) {
    out.khayr = { ...out.khayr || {}, sessions: ses.list, students: kst.list };
    note("\u062C\u0644\u0633\u0629 \u062A\u0633\u0645\u064A\u0639", ses.back);
    note("\u0637\u0627\u0644\u0628 \u0641\u064A \u062E\u064A\u0631\u0643\u0645", kst.back);
  }
  const progs = listBack(out.programs, current.programs, keep);
  const byId = new Map((current.programs || []).map((p) => [p.id, p]));
  out.programs = (progs.list || []).map((p) => {
    const was = byId.get(p.id);
    if (!was) return p;
    const parts = listBack(p.participants, was.participants, keep);
    const weeks = listBack(p.weeks, was.weeks, keep);
    const wasWeeks = new Map((was.weeks || []).map((w) => [w.id, w]));
    note("\u0645\u0634\u062A\u0631\u0643", parts.back);
    note("\u064A\u0648\u0645", weeks.back);
    return {
      ...p,
      participants: parts.list,
      weeks: (weeks.list || []).map((w) => {
        const ww = wasWeeks.get(w.id);
        if (!ww) return w;
        const r = listBack(w.participants, ww.participants, keep);
        note("\u0645\u0634\u062A\u0631\u0643", r.back);
        return r.back.length ? { ...w, participants: r.list } : w;
      })
    };
  });
  note("\u0628\u0631\u0646\u0627\u0645\u062C", progs.back);
  return { data: out, back: [...back, ...bury(out, incoming, current)] };
};
var bury = (out, incoming, current) => {
  const still = new Set((current?.trash || []).filter((t) => t?.id && (incoming?.trash || []).some((x) => x?.id === t.id)).flatMap((t) => [...deepIds(t.item)]));
  if (!still.size) return [];
  const gone = [];
  const sift = (list, kind) => {
    if (!Array.isArray(list)) return list;
    const keep = list.filter((x) => !still.has(x?.id));
    if (keep.length !== list.length) {
      list.filter((x) => still.has(x?.id)).forEach((x) => gone.push({ kind, name: x?.name || "", buried: true }));
    }
    return keep;
  };
  for (const [key, kind] of [
    ["guardians", "\u0648\u0644\u064A \u0623\u0645\u0631"],
    ["students", "\u0637\u0627\u0644\u0628"],
    ["questions", "\u0633\u0624\u0627\u0644"],
    ["competitions", "\u0645\u0633\u0627\u0628\u0642\u0629"],
    ["trips", "\u0633\u0641\u0631\u0629"],
    ["tournaments", "\u062F\u0648\u0631\u064A"]
  ]) out[key] = sift(out[key], kind);
  out.programs = sift(out.programs, "\u0628\u0631\u0646\u0627\u0645\u062C").map((p) => ({
    ...p,
    participants: sift(p.participants, "\u0645\u0634\u062A\u0631\u0643"),
    weeks: sift(p.weeks, "\u064A\u0648\u0645").map((w) => ({ ...w, participants: sift(w.participants, "\u0645\u0634\u062A\u0631\u0643") }))
  }));
  return gone;
};
var drawsKeep = (q, was) => {
  const kept = Array.isArray(was?.draws) ? was.draws : [];
  if (!kept.length) return kept;
  const sent = new Map((Array.isArray(q?.draws) ? q.draws : []).map((d) => [d?.id, d]));
  return kept.map((d) => {
    const mine = sent.get(d.id);
    const order = Array.isArray(d.order) ? d.order : null;
    if (!mine || !order) return d;
    const gone = [...d.absent || []];
    for (const n of mine.absent || []) {
      if (order.includes(n) && !gone.includes(n)) gone.push(n);
    }
    if (gone.length === (d.absent || []).length) return d;
    const next = { ...d, absent: gone };
    return { ...next, winners: drawWinnersNow(next) };
  });
};
var guard = (incoming, current, me) => {
  const out = { ...incoming };
  if (allowed(me, "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646 \u0648\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A")) {
    out.users = (incoming?.users || []).map((u) => {
      const old = (current?.users || []).find((x) => x.id === u.id);
      if (u.password && !isHashed(u.password)) {
        const fresh = Boolean(old?.password);
        return { ...u, password: hash(u.password), ...fresh ? { tokenEpoch: Number(old.tokenEpoch || 0) + 1 } : {} };
      }
      if (u.password) return u;
      return old?.password ? { ...u, password: old.password } : u;
    });
    const wasU = new Map((current?.users || []).map((x) => [x.id, x]));
    out.users = out.users.map((u) => {
      const was = Number(wasU.get(u.id)?.tokenEpoch || 0);
      return Number(u.tokenEpoch || 0) < was ? { ...u, tokenEpoch: was } : u;
    });
  } else {
    out.users = current?.users || [];
  }
  if (!allowed(me, "\u0623\u0648\u0644\u064A\u0627\u0621 \u0627\u0644\u0623\u0645\u0648\u0631")) {
    out.guardians = current?.guardians || [];
    out.students = current?.students || [];
    out.dupIgnored = current?.dupIgnored || [];
  }
  if (!canWrite(me, "\u062E\u064A\u0631\u0643\u0645")) out.khayr = current?.khayr || { students: [], sessions: [] };
  out.daily = { sessions: dailyKept(out.daily?.sessions, current?.daily?.sessions, me, canWrite(me, "\u062E\u064A\u0631\u0643\u0645")) };
  if (!allowed(me, "\u0627\u0644\u0646\u0627\u062F\u064A")) out.questions = current?.questions || [];
  if (!allowed(me, "\u0627\u0644\u0642\u064A\u0645\u064A")) out.qiyami = current?.qiyami || [];
  if (!isAdmin(me)) {
    const mine = (incoming?.dayReports || []).filter((r) => r.userId === me?.id);
    const others = (current?.dayReports || []).filter((r) => r.userId !== me?.id);
    out.dayReports = [...others, ...mine];
    out.studentNotes = current?.studentNotes || [];
    out.notices = (current?.notices || []).map((n) => {
      const sent = (incoming?.notices || []).find((x) => x.id === n.id);
      const mine2 = (sent?.reads || []).find((r) => r.userId === me?.id);
      const had = (n.reads || []).some((r) => r.userId === me?.id);
      return mine2 && !had ? { ...n, reads: [...n.reads || [], { userId: me.id, at: Date.now(), text: String(mine2.text || "").slice(0, 500) }] } : n;
    });
  }
  const wasProg = new Map((current?.programs || []).map((p) => [p.id, p]));
  out.programs = (out.programs || []).map((p) => {
    const was = wasProg.get(p.id);
    if (!was?.signup || !p.signup) return p;
    return { ...p, signup: { ...p.signup, enabled: was.signup.enabled, token: was.signup.token } };
  });
  const wasQ = new Map((current?.questions || []).map((q) => [q.id, q]));
  out.questions = (out.questions || []).map((q) => {
    const was = wasQ.get(q.id);
    if (!was) return q;
    return { ...q, open: was.open, token: was.token, closesAt: was.closesAt, draws: drawsKeep(q, was) };
  });
  out.publicLink = current?.publicLink || { programId: "" };
  out.questionLink = current?.questionLink || { questionId: "" };
  if (!allowed(me, "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646 \u0648\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A")) out.settings = current?.settings || {};
  out.trash = trashKeep(incoming, current);
  out.trips = tripsKept(out.trips, current?.trips, me, allowed(me, "\u0627\u0644\u0633\u0641\u0631\u0627\u062A"), seesMoney(me));
  return seesMoney(me) ? out : restoreMoney(out, current, moneyFieldsFor(me), [...managedIds(current?.trips, me), ...enteredIds(current?.trips, me), ...paidIds(current?.trips, me)]);
};
var trashKeep = (incoming, current) => {
  const mine = Array.isArray(incoming?.trash) ? incoming.trash : [];
  const kept = Array.isArray(current?.trash) ? current.trash : [];
  if (!kept.length) return mine;
  const here = new Set(mine.map((t) => t?.id).filter(Boolean));
  const live = deepIds(incoming?.programs || []);
  deepIds(incoming?.guardians || [], live);
  deepIds(incoming?.students || [], live);
  deepIds(incoming?.questions || [], live);
  deepIds(incoming?.competitions || [], live);
  deepIds(incoming?.trips || [], live);
  deepIds(incoming?.tournaments || [], live);
  deepIds(incoming?.faidAdjustments || [], live);
  deepIds(incoming?.khayr || {}, live);
  const old = Date.now() - TRASH_DAYS * 24 * 60 * 60 * 1e3;
  const gone = kept.filter((t) => t?.id && !here.has(t.id) && !live.has(t.item?.id) && Number(t.at || 0) > old);
  return gone.length ? [...mine, ...gone] : mine;
};
var state_default = async (req) => {
  if (req.method === "GET") {
    const id = /\/img\/([A-Za-z0-9_-]{6,64})$/.exec(new URL(req.url).pathname)?.[1];
    if (!id) return json({ error: "not_found" }, 404);
    let raw;
    try {
      raw = await store().get(IMG_PREFIX + id);
    } catch {
      raw = null;
    }
    const img = raw && parseDataUrl(raw);
    if (!img) return json({ error: "not_found" }, 404);
    return new Response(img.bytes, {
      headers: { "content-type": img.type, "cache-control": "public, max-age=31536000, immutable" }
    });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  if (tooDeep(body)) return json({ error: "too_deep" }, 400);
  const op = body?.op;
  const doc = await readDoc();
  const initialized = Boolean(doc?.data?.users?.length);
  if (op === "status") return json({ ok: true, initialized });
  if (op === "signup_info") {
    const program = doc && programFor(doc.data, body.token);
    if (!program) {
      const { why } = closureOf(doc?.data, body.token);
      return json({
        error: "closed",
        why,
        wa: waIntl(doc?.data?.waNumber),
        // قروب الأهالي: من فتح رابطًا مقفولًا يُوجَّه إليه بدل رقمٍ يسأله فرادى
        group: waGroupLink(doc?.data?.closedLink),
        closedTitle: doc?.data?.closedTitle || "",
        closedText: doc?.data?.closedText || ""
      }, 404);
    }
    const at = Date.now();
    await bumpVisit(doc, program.id, visitorPrint(req, doc.secret, dayKey(at)), at);
    return json({ ok: true, view: publicView(doc.data, program) });
  }
  if (op === "question_info") {
    const view = doc && questionView(doc.data, body.token);
    if (!view) return json({ error: "closed", why: "gone" }, 404);
    return json({ ok: true, view });
  }
  if (op === "question_answer") {
    const now = Date.now();
    const r = await commit((d) => {
      const view = d && questionView(d.data, body.token);
      if (!view) return { reject: json({ error: "closed" }, 404) };
      if (!view.open) return { reject: json({ error: "closed" }, 409) };
      const { ok, errors } = validateAnswer(view, body);
      if (!ok) return { reject: json({ error: "invalid", errors }, 400) };
      const { blocked, recent } = answersRateLimited(d.answerLog, now);
      if (blocked) return { reject: json({ error: "too_many" }, 429) };
      const q = d.data.questions.find((x) => x.id === view.id);
      const aid = crypto2.randomUUID();
      const next = applyAnswer(d.data, q, body, { id: aid, now });
      return {
        doc: {
          ...d,
          rev: d.rev + 1,
          updatedAt: new Date(now).toISOString(),
          data: next.data,
          answerLog: [...recent, { at: now }]
        },
        out: {
          student: next.student,
          row: {
            at: now,
            id: aid,
            questionId: q.id,
            question: String(q.text || ""),
            student: next.student,
            text: String(body.text || "").trim(),
            optionId: String(body.optionId || "")
          }
        }
      };
    }, doc);
    if (r.reject) return r.reject;
    if (r.busy) return json({ error: "busy" }, 503);
    if (r.out?.row) await ledWrite("ans", r.out.row.id, r.out.row);
    return json({ ok: true, student: r.out.student });
  }
  if (op === "signup_submit") {
    const now = Date.now();
    let slip = null;
    if (isReceipt(body.receipt)) {
      const raw = String(body.receipt.data || "");
      const id = crypto2.createHash("sha256").update(raw).digest("base64url").slice(0, 32);
      try {
        await store().set(IMG_PREFIX + id, raw);
        slip = { id, name: String(body.receipt.name || "").slice(0, 120), type: String(body.receipt.type || "") };
      } catch {
        slip = null;
      }
    }
    const lean = slip ? { ...body, receipt: { ref: slip.id, name: slip.name, type: slip.type } } : body;
    const r = await commit((d) => {
      const program2 = d && programFor(d.data, lean.token);
      if (!program2) return { reject: json({ error: "closed" }, 404) };
      const view = publicView(d.data, program2);
      if (view.blocked) return { reject: json({ error: "blocked" }, 409) };
      const sub = normalizeSubmission(view, lean);
      const { ok, errors } = validateSubmission(view, sub);
      if (!ok) return { reject: json({ error: "invalid", errors }, 400) };
      const { blocked, recent } = rateLimited(d.signupLog, lean.answers?.gPhone, now);
      if (blocked) return { reject: json({ error: "too_many" }, 429) };
      const next = applySubmission(d.data, program2, view, sub, { newId: () => crypto2.randomUUID(), now });
      return {
        doc: {
          ...d,
          rev: d.rev + 1,
          updatedAt: new Date(now).toISOString(),
          data: enforceOnePerPhone(next.data),
          signupLog: [...recent, { at: now, phone: String(lean.answers?.gPhone || "") }]
        },
        // الرقم صار مختومًا على التسجيل نفسه، فما يعود يُشتقّ من رقم النسخة:
        // ذاك كان يقفز مع كل تعديل ولا يبقى عند أحد، فما ينفع مرجعًا لإيصال
        out: { ok: true, count: next.count, ref: next.refs.join(" \xB7 "), rows: next.rows || [] }
      };
    }, doc);
    if (r.reject) return r.reject;
    if (r.busy) return json({ error: "busy" }, 503);
    const program = programFor(r.doc.data, lean.token);
    for (const row of r.out.rows || []) {
      await ledWrite("sub", row.id, {
        at: now,
        id: row.id,
        ref: row.ref,
        name: row.name,
        studentId: row.studentId,
        guardian: String(lean.answers?.gName || ""),
        phone: String(lean.answers?.gPhone || ""),
        amount: Number(row.amount || 0),
        accountId: row.accountId || "",
        packageName: row.packageName || "",
        weekId: row.weekId || "",
        programId: program?.id || "",
        programName: program?.name || "",
        receipt: slip ? { ref: slip.id, name: slip.name, type: slip.type } : null,
        answers: row.answers || null
      });
    }
    return json({ ok: true, count: r.out.count, ref: r.out.ref });
  }
  if (op === "init") {
    if (initialized) return json({ error: "already_initialized" }, 409);
    const u = body.user || {};
    if (!u.username || !u.password) return json({ error: "missing_credentials" }, 400);
    const secret = crypto2.randomBytes(32).toString("base64");
    const data = { ...body.data || {}, users: [{ ...u, password: hash(u.password) }] };
    const r = await commit((d) => d?.data?.users?.length ? { reject: json({ error: "already_initialized" }, 409) } : { doc: { rev: 1, updatedAt: (/* @__PURE__ */ new Date()).toISOString(), secret, data } }, doc);
    if (r.reject) return r.reject;
    if (r.busy) return json({ error: "busy" }, 503);
    return json({ ok: true, rev: 1, token: makeToken2(secret, u), data: strip(data, u) });
  }
  if (op === "login") {
    if (!initialized) return json({ error: "not_initialized" }, 409);
    const entered = String(body.username || "").trim().toLowerCase();
    const now = Date.now();
    const from = visitorPrint(req, doc.secret, dayKey(now));
    const gate = loginBlocked(doc.loginLog, entered, now, from);
    if (gate.blocked) return json({ error: "too_many", retryIn: gate.retryIn }, 429);
    const u = (doc.data.users || []).find((x) => (x.username || "").toLowerCase() === entered);
    const pass = u ? verify(u.password, String(body.password ?? "")) : { ok: false, upgraded: null };
    if (!u || !pass.ok) {
      await commit((d) => ({ doc: { ...d, loginLog: noteFail(loginBlocked(d.loginLog, entered, now, from).recent, entered, now, from) } }), doc);
      return json({ error: "bad_credentials" }, 401);
    }
    if (u.status === "\u063A\u064A\u0631 \u0646\u0634\u0637") return json({ error: "inactive" }, 403);
    const r = await commit((d) => {
      const cleared = clearFails(loginBlocked(d.loginLog, entered, now, from).recent, entered);
      const data = {
        ...d.data,
        users: d.data.users.map((x) => x.id === u.id ? { ...x, ...pass.upgraded ? { password: pass.upgraded } : {}, logins: recordLogin(x.logins, now) } : x)
      };
      return { doc: { ...d, data, loginLog: cleared } };
    }, doc);
    const fresh = r.doc || doc;
    return json({
      ok: true,
      rev: fresh.rev,
      token: makeToken2(fresh.secret, (fresh.data.users || []).find((x) => x.id === u.id) || u),
      data: strip(fresh.data, u),
      visits: await visitsFor(fresh)
    });
  }
  const me = userFromToken(doc, body.token);
  if (!me) return json({ error: "unauthorized" }, 401);
  if (op === "backup_now" || op === "backup_info" || op === "snapshot_restore") {
    if (!isAdmin(me)) return json({ error: "forbidden" }, 403);
    if (op === "backup_info") return json({ ok: true, status: await backupStatus(store()) });
    if (op === "backup_now") {
      const r2 = await runBackup(store());
      return r2.ok ? json({ ok: true, status: r2 }) : json({ error: r2.error || "failed" }, 500);
    }
    const data = await readSnapshot(store(), body.stamp);
    if (!data) return json({ error: "not_found" }, 404);
    if (body.only === "missing") {
      const found = repair(doc.data, data);
      if (body.check) return json({ ok: true, back: found.back });
      if (!found.back.length) return json({ ok: true, back: [], rev: doc.rev });
      const rr = await commit((d) => ({
        doc: { ...d, rev: d.rev + 1, updatedAt: (/* @__PURE__ */ new Date()).toISOString(), data: repair(d.data, data).data },
        out: { back: found.back }
      }), doc);
      if (rr.busy) return json({ error: "busy" }, 503);
      return json({ ok: true, back: found.back, rev: rr.doc.rev, data: strip(rr.doc.data, me) });
    }
    const lost = repair(data, doc.data).back;
    if (body.check) return json({ ok: true, lost, stamp: body.stamp });
    await writeUndo(store(), doc.data);
    const r = await commit((d) => ({
      doc: {
        rev: d.rev + 1,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        secret: d.secret,
        data,
        // سجلّاتُ الخادم ليست من البيانات، فلا يمحوها استرجاعُ بيانات
        signupLog: d.signupLog || [],
        loginLog: d.loginLog || [],
        answerLog: d.answerLog || [],
        wlog: d.wlog || []
      }
    }), doc);
    if (r.busy) return json({ error: "busy" }, 503);
    return json({ ok: true, rev: r.doc.rev, data: strip(data, me), undo: true, lost });
  }
  if (op === "signup_log") {
    if (!isAdmin(me)) return json({ error: "forbidden" }, 403);
    const rows = (doc.signupLog || []).filter((e) => e?.phone).map((e) => ({ at: e.at || 0, phone: String(e.phone) })).sort((a, b) => b.at - a.at);
    return json({ ok: true, rows });
  }
  if (op === "link_set") {
    const may = isAdmin(me) || allowed(me, "\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062A \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631") && allowed(me, "\u0623\u0648\u0644\u064A\u0627\u0621 \u0627\u0644\u0623\u0645\u0648\u0631");
    if (!may) return json({ error: "forbidden" }, 403);
    const now = Date.now();
    const by = me.name || me.username || "";
    const r = await commit((d) => {
      let data = d.data;
      if (body.programId) {
        const p = (data.programs || []).find((x) => x.id === body.programId);
        if (!p?.signup) return { reject: json({ error: "not_found" }, 404) };
        const s = { ...p.signup };
        if (body.newToken) s.token = makeToken();
        if (body.enabled !== void 0) {
          s.enabled = Boolean(body.enabled);
          s.switched = { at: now, by, on: s.enabled };
        }
        data = { ...data, programs: data.programs.map((x) => x.id !== p.id ? x : { ...x, signup: s }) };
      }
      if (body.questionId) {
        const q = (data.questions || []).find((x) => x.id === body.questionId);
        if (!q) return { reject: json({ error: "not_found" }, 404) };
        const nq = { ...q };
        if (body.newToken) nq.token = makeToken();
        if (body.open !== void 0) {
          nq.open = Boolean(body.open);
          nq.switched = { at: now, by, on: nq.open };
        }
        if (body.closesAt !== void 0) {
          nq.closesAt = Math.max(0, Number(body.closesAt) || 0);
          nq.switched = { at: now, by, on: nq.open !== false };
        }
        data = { ...data, questions: data.questions.map((x) => x.id !== q.id ? x : nq) };
      }
      if (body.publicProgramId !== void 0) {
        data = { ...data, publicLink: { programId: String(body.publicProgramId || "") } };
      }
      if (body.publicQuestionId !== void 0) {
        data = { ...data, questionLink: { questionId: String(body.publicQuestionId || "") } };
      }
      if (data === d.data) return { reject: json({ error: "nothing" }, 400) };
      return { doc: { ...d, rev: d.rev + 1, updatedAt: new Date(now).toISOString(), data } };
    }, doc);
    if (r.reject) return r.reject;
    if (r.busy) return json({ error: "busy" }, 503);
    return json({ ok: true, rev: r.doc.rev, data: strip(r.doc.data, me) });
  }
  if (op === "sessions_revoke") {
    const who = String(body.userId || me.id);
    if (who !== me.id && !allowed(me, "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646 \u0648\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A")) return json({ error: "forbidden" }, 403);
    const r = await commit((d) => {
      const u2 = (d.data?.users || []).find((x) => x.id === who);
      if (!u2) return { reject: json({ error: "not_found" }, 404) };
      const data = { ...d.data, users: d.data.users.map((x) => x.id !== who ? x : { ...x, tokenEpoch: Number(x.tokenEpoch || 0) + 1 }) };
      return { doc: { ...d, rev: d.rev + 1, updatedAt: (/* @__PURE__ */ new Date()).toISOString(), data } };
    }, doc);
    if (r.reject) return r.reject;
    if (r.busy) return json({ error: "busy" }, 503);
    const u = (r.doc.data.users || []).find((x) => x.id === who);
    const mine = who === me.id ? { token: makeToken2(r.doc.secret, u) } : {};
    return json({ ok: true, rev: r.doc.rev, data: strip(r.doc.data, me), ...mine });
  }
  if (op === "trash_drop") {
    if (!allowed(me, "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0648\u0646 \u0648\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0627\u062A")) return json({ error: "forbidden" }, 403);
    const ids = new Set((Array.isArray(body.ids) ? body.ids : []).map(String));
    if (!ids.size && body.all !== true) return json({ error: "nothing" }, 400);
    const r = await commit((d) => {
      const kept = body.all === true ? [] : (d.data?.trash || []).filter((t) => !ids.has(String(t?.id)));
      if (kept.length === (d.data?.trash || []).length) return { reject: json({ error: "nothing" }, 400) };
      return { doc: { ...d, rev: d.rev + 1, updatedAt: (/* @__PURE__ */ new Date()).toISOString(), data: { ...d.data, trash: kept } } };
    }, doc);
    if (r.reject) return r.reject;
    if (r.busy) return json({ error: "busy" }, 503);
    return json({ ok: true, rev: r.doc.rev, data: strip(r.doc.data, me) });
  }
  if (op === "money") {
    if (!isAdmin(me)) return json({ error: "forbidden" }, 403);
    const rows = moneyRows(doc?.data || {});
    if (body.mode === "seed") {
      const from = Math.max(0, Number(body.from || 0));
      const take = rows.slice(from, from + SEED_MAX);
      const at = Date.now();
      for (let i = 0; i < take.length; i += LED_STEP) {
        await Promise.all(take.slice(i, i + LED_STEP).map((r) => ledWrite("mal", r.key, { ...r, at: Number(r.at || 0) || at, wroteAt: at, by: me?.name || "" })));
      }
      const next = from + take.length;
      return json({ ok: true, wrote: take.length, done: next, rows: rows.length, more: next < rows.length, next });
    }
    const match = body.mode === "match";
    const led = await ledRead("mal", match ? 3e3 : 200);
    if (!match) return json({ ok: true, rows: led.rows, total: led.total, more: led.more });
    const dropped = deepIds(doc?.data?.trash || []);
    const missing = moneyMissing(led.rows, doc?.data || {}, dropped);
    return json({ ok: true, missing, sum: moneySum(missing), total: led.total, more: led.more });
  }
  if (op === "ledger") {
    if (!isAdmin(me)) return json({ error: "forbidden" }, 403);
    const kind = body.kind === "ans" ? "ans" : "sub";
    const match = body.mode === "match";
    const led = await ledRead(kind, match ? 3e3 : 200);
    const rows = led.rows;
    if (!match) return json({ ok: true, rows, total: led.total, more: led.more });
    if (kind === "ans") {
      const live = /* @__PURE__ */ new Set();
      for (const q of doc.data?.questions || []) for (const a of q.answers || []) if (a?.id) live.add(a.id);
      const qs = new Set((doc.data?.questions || []).map((q) => q.id));
      const dropped2 = deepIds(doc.data?.trash || []);
      const missing2 = rows.filter((r) => r?.id && !live.has(r.id) && !dropped2.has(r.id) && qs.has(r.questionId));
      if (body.check || !missing2.length) return json({ ok: true, missing: missing2, total: led.total });
      const put2 = await commit((d) => {
        const byQ = /* @__PURE__ */ new Map();
        for (const m of missing2) byQ.set(m.questionId, [...byQ.get(m.questionId) || [], m]);
        return { doc: {
          ...d,
          rev: d.rev + 1,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          data: { ...d.data, questions: (d.data.questions || []).map((q) => {
            const mine = byQ.get(q.id) || [];
            if (!mine.length) return q;
            return { ...q, answers: [...q.answers || [], ...mine.map((m) => ({
              id: m.id,
              student: m.student,
              at: m.at,
              ...m.optionId ? { optionId: m.optionId } : { text: String(m.text || "") }
            }))] };
          }) }
        } };
      }, doc);
      if (put2.busy) return json({ error: "busy" }, 503);
      return json({ ok: true, missing: missing2, total: led.total, rev: put2.doc.rev, data: strip(put2.doc.data, me) });
    }
    const here = /* @__PURE__ */ new Set();
    for (const p of doc.data?.programs || []) {
      for (const x of p.participants || []) if (x?.id) here.add(x.id);
      for (const w of p.weeks || []) for (const x of w.participants || []) if (x?.id) here.add(x.id);
    }
    const dropped = deepIds(doc.data?.trash || []);
    const missing = rows.filter((r) => r?.id && !here.has(r.id) && !dropped.has(r.id));
    if (body.check || !missing.length) return json({ ok: true, missing, total: led.total });
    const put = await commit((d) => {
      const byProg = /* @__PURE__ */ new Map();
      for (const m of missing) {
        const k = m.programId || "";
        byProg.set(k, [...byProg.get(k) || [], m]);
      }
      const row = (m) => ({
        id: m.id,
        ref: m.ref,
        name: m.name,
        studentId: m.studentId,
        amount: Number(m.amount || 0),
        accountId: m.accountId || "",
        attendance: "\u0645\u0639\u0644\u0642",
        source: "link",
        submittedAt: m.at,
        ...m.packageName ? { packageName: m.packageName } : {},
        ...m.receipt ? { receipt: m.receipt } : {},
        ...m.answers ? { answers: m.answers } : {}
      });
      return {
        doc: {
          ...d,
          rev: d.rev + 1,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          data: { ...d.data, programs: (d.data.programs || []).map((p) => {
            const mine = byProg.get(p.id) || [];
            if (!mine.length) return p;
            const inProg = mine.filter((m) => !m.weekId);
            return {
              ...p,
              participants: [...p.participants || [], ...inProg.map(row)],
              weeks: (p.weeks || []).map((w) => {
                const forWeek = mine.filter((m) => m.weekId === w.id);
                return forWeek.length ? {
                  ...w,
                  mode: "named",
                  participants: [...w.participants || [], ...forWeek.map(row)]
                } : w;
              })
            };
          }) }
        }
      };
    }, doc);
    if (put.busy) return json({ error: "busy" }, 503);
    return json({ ok: true, missing, rev: put.doc.rev, data: strip(put.doc.data, me) });
  }
  if (op === "img_put") {
    if (!allowed(me, "\u0627\u0644\u0628\u0631\u0627\u0645\u062C") && !allowed(me, "\u0627\u0644\u0625\u0639\u062F\u0627\u062F (\u0627\u0644\u0645\u0633\u0627\u0628\u0642\u0627\u062A)")) {
      const trips = (await readDoc())?.data?.trips || [];
      const tripUser = allowed(me, "\u0627\u0644\u0633\u0641\u0631\u0627\u062A") || Boolean(payerOf(me)) || trips.some((t) => manages(t, me) || enters(t, me));
      if (!tripUser) return json({ error: "forbidden" }, 403);
    }
    const raw = String(body.data || "");
    if (raw.length > IMG_CAP || !parseDataUrl(raw)) return json({ error: "bad_image" }, 400);
    const id = crypto2.createHash("sha256").update(raw).digest("base64url").slice(0, 32);
    await store().set(IMG_PREFIX + id, raw);
    return json({ ok: true, id });
  }
  if (op === "question_draw") {
    if (!allowed(me, "\u0627\u0644\u0646\u0627\u062F\u064A")) return json({ error: "forbidden" }, 403);
    const wanted = Array.isArray(body.questionIds) && body.questionIds.length ? body.questionIds.map(String) : [String(body.questionId || "")];
    const r = await commit((d) => {
      const all = d.data?.questions || [];
      const qs = wanted.map((id) => all.find((x) => x.id === id)).filter(Boolean);
      if (!qs.length) return { reject: json({ error: "not_found" }, 404) };
      const draw = makeDrawMany(qs, body.opts || {}, {
        id: crypto2.randomUUID(),
        by: me.name || me.username || "",
        // عشوائية الخادم لا `Math.random`: القرعة يُحتجّ بها على الناس
        rand: () => crypto2.randomInt(0, 2 ** 30) / 2 ** 30
      });
      if (!draw) return { reject: json({ error: "empty" }, 409) };
      const data = applyDrawMany(d.data, qs.map((q) => q.id), draw);
      return { doc: { ...d, rev: d.rev + 1, updatedAt: (/* @__PURE__ */ new Date()).toISOString(), data }, out: { draw, data } };
    }, doc);
    if (r.reject) return r.reject;
    if (r.busy) return json({ error: "busy" }, 503);
    return json({ ok: true, draw: r.out.draw, rev: r.doc.rev, data: strip(r.out.data, me) });
  }
  if (op === "pull") {
    const visits = await visitsFor(doc);
    if (Number(body.sinceRev) === -1) {
      const r = await commit((d) => ({
        doc: {
          ...d,
          data: {
            ...d.data,
            users: (d.data.users || []).map((x) => x.id === me.id ? { ...x, logins: recordLogin(x.logins, Date.now()) } : x)
          }
        }
      }), doc);
      const fresh = r.doc || doc;
      return json({ ok: true, rev: fresh.rev, data: strip(fresh.data, me), visits });
    }
    if (Number(body.sinceRev) === doc.rev) return json({ ok: true, rev: doc.rev, unchanged: true, visits });
    return json({ ok: true, rev: doc.rev, data: strip(doc.data, me), visits });
  }
  const liftSlips = async (data) => {
    let moved = 0;
    const lift = async (x) => {
      const r = x?.receipt;
      if (!r || typeof r.data !== "string" || !r.data.startsWith("data:")) return x;
      const id = crypto2.createHash("sha256").update(r.data).digest("base64url").slice(0, 32);
      try {
        await store().set(IMG_PREFIX + id, r.data);
      } catch {
        return x;
      }
      moved += 1;
      return { ...x, receipt: { ref: id, name: String(r.name || ""), type: String(r.type || "") } };
    };
    const rows = async (list) => Array.isArray(list) ? Promise.all(list.map(lift)) : list;
    const programs = await Promise.all((data?.programs || []).map(async (p) => ({
      ...p,
      participants: await rows(p.participants),
      weeks: await Promise.all((p.weeks || []).map(async (w) => ({ ...w, participants: await rows(w.participants) })))
    })));
    return moved ? { ...data, programs } : data;
  };
  if (op === "push") {
    const lifted = await liftSlips(body.data);
    if (lifted !== body.data) body = { ...body, data: lifted };
    const r = await commit((d) => {
      if (Number(body.baseRev) !== d.rev) {
        return { reject: json({ error: "conflict", rev: d.rev, data: strip(d.data, me) }, 409) };
      }
      const safe = guard(body.data, d.data, me);
      const fixed = body.replace === true && isAdmin(me) ? { data: safe, back: [] } : repair(safe, d.data);
      const data = enforceOnePerPhone(fixed.data);
      return { doc: { ...d, rev: d.rev + 1, updatedAt: (/* @__PURE__ */ new Date()).toISOString(), data }, out: { back: fixed.back, was: d.data } };
    }, doc);
    if (r.reject) return r.reject;
    if (r.busy) return json({ error: "busy" }, 503);
    await moneyLog(r.out?.was, r.doc.data, me?.name || "");
    await notifyNewNotices(store(), r.out?.was, r.doc.data, new URL(req.url).origin);
    const now = (r.doc.data.users || []).find((x) => x.id === me.id);
    const moved = now && epochOf(now) !== epochOf((r.out?.was?.users || []).find((x) => x.id === me.id));
    return json({
      ok: true,
      rev: r.doc.rev,
      visits: await visitsFor(r.doc),
      back: r.out?.back || [],
      ...moved ? { token: makeToken2(r.doc.secret, now) } : {}
    });
  }
  if (op === "asr_info" || op === "asr") {
    const mine = Boolean(studentOfUser(doc.data?.khayr?.students || [], me.id)) || allowed(me, "\u062E\u064A\u0631\u0643\u0645");
    if (!mine) return json({ error: "forbidden" }, 403);
    const cfg = asrConfig();
    if (op === "asr_info") return json({ ok: true, enabled: Boolean(cfg) });
    if (!cfg) return json({ error: "asr_off" }, 503);
    const b64 = String(body.audio || "");
    if (!b64 || b64.length > ASR_MAX_B64) return json({ error: "bad_audio" }, 400);
    const bytes = Buffer.from(b64, "base64");
    if (!validWav(bytes)) return json({ error: "bad_audio" }, 400);
    if (asrThrottled(me.id)) return json({ error: "slow_down" }, 429);
    try {
      return json({ ok: true, text: await transcribe(cfg, bytes) });
    } catch (e) {
      if (e?.status === 429) return json({ error: "slow_down" }, 429);
      return json({ error: "asr_failed", status: e?.status || 0, detail: e?.detail || "" }, 502);
    }
  }
  if (op === "push_key") {
    const keys = await vapid(store());
    return json({ ok: true, key: keys.publicKey });
  }
  if (op === "push_sub") {
    const ok = await saveSub(store(), me.id, body.sub);
    return json(ok ? { ok: true } : { error: "bad_sub" }, ok ? 200 : 400);
  }
  if (op === "push_off") {
    await dropSub(store(), me.id, String(body.endpoint || ""));
    return json({ ok: true });
  }
  if (op === "push_who") {
    if (!isAdmin(me)) return json({ error: "forbidden" }, 403);
    const d = await readDoc();
    const ids = (d?.data?.users || []).filter((u) => u.role !== "\u0645\u062F\u064A\u0631").map((u) => u.id);
    return json({ ok: true, ids: await whoHasPush(store(), ids), mine: (await subsOf(store(), me.id)).length > 0 });
  }
  return json({ error: "unknown_op" }, 400);
};
export {
  MAX_DEPTH,
  state_default as default
};
