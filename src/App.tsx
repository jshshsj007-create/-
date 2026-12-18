import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Home, BookOpen, Wallet, Settings, Plus, X, Check, ChevronLeft, ChevronUp, ChevronDown, Trash2, Pencil,
  Users as UsersIcon, Calendar, TrendingUp, TrendingDown, Layers, ShieldCheck,
  Lock, Unlock, Trophy, LogOut, KeyRound, Plane, Search, AlertTriangle, Send,
  RotateCcw, Wand2, CalendarDays, FileText, Copy, Clock, BookMarked, Eye, EyeOff, Link2, MapPin, Paperclip,
  ClipboardList, StickyNote, Megaphone, Sparkles, Video, Bell, BellOff, Mic } from 'lucide-react';
import { api, clone, merge3, readSession, writeSession, clearSession, readPending, writePending, clearPending } from './cloud.js';
import {
  normalizePhone, isValidPhone, formatPhone, normalizeName, sameName,
  studentsOf, upsertRegistration, findDuplicates, mergeGuardians, mergeStudents, guardianNameFrom,
  dedupeByPhone, remapParticipants, nameMatches, searchStudents, topAttendance, dupKey, attachGuardianByPhone,
} from './people.js';
import { STATES, TONES, studentState, stateCounts, stateOpts, NEAR, FAR } from './status.js';
import { stamped, traceText, agoText, clockText } from './trace.js';
import { checkAll, worst } from './watch.js';
import { trashed, pruned, sortedTrash, leftText, kindLabel, TRASH_DAYS } from './trash.js';
import { canWrite as canWritePerm, READ_REPORTS } from './perms.js';
import { conversion, people } from './visits.js';
import { makeToken as makeSignupToken, packTotal, packSpan, splitLump, subsFor, missingSubSeats, TEXTS, CLOSED, waIntl, waLink, varNames, fieldsFor, dayLabel, mapHref, waGroupLink, placeOf, blocksSignup, DEFAULT_WA_TEMPLATE } from './signup.js';
import { readImage, POSTER, GALLERY } from './img.js';
import { qrDataUrl, qrPngBlob } from './qr.js';
import { runningBuild, publishedBuild, isStale, hardReload } from './freshness.js';
import { DAY_NAMES, EVERY_DAY, hourLabel, scheduleOf, scheduleText } from './schedule.js';
import { readTheme, writeTheme, applyTheme, readHideMoney, writeHideMoney } from './theme.js';
import {
  nextRef, yearOf, defaultReceipt, REC_FIELDS, recOn, receiptPngBlob, receiptFileName, hijri, shareFile, shareText,
} from './receipt.js';
import {
  LEAGUE, CUP, leagueFixtures, leagueTable, cupBracket, champion,
  leagueRounds, matchOf, addRound, canDropRound, dropRound, LEAGUE_ROUNDS_MAX,
  weekRuns, programRuns, clubCounts, usedIn,
  answerVerdict, questionTally, Q_TEXTS, Q_ERRORS,
  drawPool, pastWinners, drawPoolMany, pastWinnersMany, makeDrawMany, applyDrawMany,
  applyAbsent, drawShort,
} from './club.js';
import { cashRows, cashTotals, cashPayers, handoverRows, validHandover, applyHandover, settleSubRests } from './cash.js';
import {
  SURAHS, PARTS, emptyWird, rangeText, carryAfter, studentTotals,
  studentSessions, studentOfUser, khayrRows, khayrReportText,
  PAGES_PER_PART, toPages, partsText, memorizedPages, memRangeText,
  reviewCycles, cycleTarget, cycleDrift, spanText, stopsOf, stopsExtraOf, stopText, pagesBetween, pagesOf,
  sessionRows, sessionReportText, khayrSessionSections, khayrSeasonSections,
} from './khayr.js';
import DailyTasmee from './DailyTasmee.jsx';
import { DEFAULT_WUDU_STEPS, wuduDone, wuduPercent, wuduMastered, wuduStats, wuduSummaryLine } from './wudu.js';
import { FaydhLogo, TEAM_NAME, LOGO_MARK_WHITE } from './logo.jsx';
import PdfFirstPage from './pdfview.jsx';
import { say } from './adad.js';
import { TRIP_CATS, TRIP_CREW, FOOD_SUBS, HOW, PRE_DAY, editExpense, tripSheetSections, tripReportText, copyTrip, makeSpread, STAY_DAYS, stayLabel, nextDay, currentDay, tripPeople, tripBalances, tripOwedTotal, tripDays, tripCats, makeExpense, makeSettlement } from './trip.js';
import { weekReport } from './report.js';
import { pushStatus, PUSH_TEXTS, HOME_STEPS, readEnv, currentSub, enablePush, disablePush, healPush } from './notify.js';
import {
  defaultReportFields, reportFields, allReportFields, fieldValue, replyOf,
  emptyReport, missingParts, reportReady, submitLabel, reportOf, dayReports,
  mustReport, reportRoll, rollText, reportTable, owedDays, dayNow, hijriKey, sameDate,
  noteOn, notesOn, notesOfDay, noteNames, noteNamesProgram, noteHighlightsProgram, noteHighlightLine, leaderNotesProgram,
  NOTICE_SPANS, noticeTargets, noticeLive, hasRead, noticesFor, markRead, readTally,
  supervisorsOf, toggleSupervisor, supervisorNames, unassigned, SUPERVISOR_MAX,
  qiyamiMissing, qiyamiReady, qiyamiOfDay, videoEmbed, daySummary,
} from './taqreer.js';
import { reportSheet, paperSheet, sheetFileName } from './sheet.js';

const STORAGE_KEY = 'nadi-alahya-data-v1';
/** «الجولة الثانية» لا «الجولة ٢». ومؤنَّثة لأن الجولة مؤنّثة. */
const ROUND_ORD = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة'];
/** أرقام خانات التقرير — عربيةٌ كما يقرؤها صاحبها. */
const ORDINALS_N = ['١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠'];
/** يظهر في شاشة البداية والإعدادات: يعرّفك أي نسخة تشوف. */
/** رقم مجرّد بلا وصف: القائد يعرف أي نسخة عنده، وما يعرف وش تغيّر فيها. */
const APP_VERSION = 'v9.5';
const PERMS = ['البرامج', 'الأسابيع والحضور', 'المصروفات والتقارير', 'فيض - الإيرادات والمصروفات',
  'النادي', 'القيمي', READ_REPORTS, 'خيركم', 'السفرات', 'أولياء الأمور', 'المستخدمون والصلاحيات'];
/** الصلاحية كانت باسم «الإعداد (المسابقات)» ثم اتّسعت للنادي كله. */
const OLD_CLUB_PERM = 'الإعداد (المسابقات)';
const ROLES = ['مدير', 'مشرف برنامج', 'مسجل حضور', 'مسؤول النادي', 'معلّم خيركم', 'مسؤول فيض'];
const ACCOUNT_COLORS = ['#8B5CF6', '#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#14B8A6'];
const LEVELS = ['أولية', 'متوسطة', 'عليا'];
export const ORDINALS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر',
  'التاسع عشر', 'العشرون'];

const uid = () => Math.random().toString(36).slice(2, 9);
/**
 * مصدر صورة الإيصال.
 *
 * الإيصال الآن يعيش في مخزن الصور ولا ينزل في البيانات إلا معرّفه — فيُطلب
 * بمساره الثابت، ويخزّنه المتصفح فلا يُنزَّل إلا مرة. والقديمة نزلت كاملةً
 * داخل البيانات، فتُعرض كما هي حتى تُنقل.
 */
export const slipSrc = (r) => (r?.ref ? `/api/img/${r.ref}` : (r?.data || ''));
/**
 * الإيصالُ الورقة (PDF) داخل النافذة.
 *
 * كان يُترك لعارض المتصفّح، وهو يخذل حيث يُحتاج: في الجوّال ما يعرض شيئًا،
 * وفي الحاسوب يجي بصندوقٍ أسود. فنرسم أولى صفحاته صورةً، وإن تعثّر الرسم
 * بقيت بطاقةُ الملف والزرُّ تحتها كما كانا.
 */
function ReceiptPdf({ src, name }) {
  const [drawn, setDrawn] = React.useState(true);
  React.useEffect(() => { setDrawn(true); }, [src]);
  if (!drawn) {
    return (
      <div className="text-center py-6 rounded-xl border border-slate-100">
        <FileText size={36} className="mx-auto text-slate-300 mb-3" />
        <div className="text-sm text-slate-500">{name || 'إيصال'}</div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-slate-100 p-1 flex justify-center">
      <PdfFirstPage src={src} maxHeight={520} onFail={() => setDrawn(false)} />
    </div>
  );
}
/** «سجل» · «سجلان» · «٣ سجلات» · «١١ سجلًا» — العدد يُصرَّف كما يُنطق. */
export const records = (n) => {
  const c = Math.max(0, Math.round(Number(n) || 0));
  if (c === 1) return 'سجلًّا واحدًا';
  if (c === 2) return 'سجلين';
  return c <= 10 ? `${c} سجلات` : `${c} سجلًّا`;
};
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
export const sumAmt = (arr) => (arr || []).reduce((s, x) => s + Number(x.amount || 0), 0);
/**
 * المحصّل فعلًا. تسجيل الرابط اللي ينتظر تأكيدك ما يُحسب إيرادًا مهما كتب ولي
 * الأمر — «قال إنه حوّل» غير «الفلوس وصلت»، والحسابات تتبع الثاني.
 */
export const paidAmount = (parts) => (parts || [])
  .filter((p) => p.accountId !== 'unpaid' && !p.pending)
  .reduce((s, p) => s + Number(p.amount || 0), 0);

/**
 * الدفتر المالي (ledger): كائن فيه participants / collections / expenseItems / schoolPayouts / faidPayouts.
 * البرنامج المنفصل: الدفتر يعيش على مستوى الأسبوع (كل يوم مستقل ماليًا).
 * البرنامج المجمّع: الدفتر يعيش على مستوى البرنامج (تسجيل واحد لكل الأيام)، والأيام للحضور فقط.
 *
 * معادلة التوزيع المتفق عليها:
 *   الإيراد = تحصيل المشاركين + التحصيل الإضافي
 *   الصافي  = الإيراد − مصروفات البرنامج
 *   الصافي يُوزَّع يدويًا: نصيب مدارس الرواد + نصيب فريق فيض
 *   المتبقي = الصافي − (نصيب المدرسة + نصيب فيض)   ← لازم يساوي صفر عند اكتمال التوزيع
 */
/**
 * وضع التسجيل في الدفتر:
 *  quick — عدد طلاب ومبلغ إيراد فقط (البرنامج المنفصل: يوم واحد، ما يحتاج أسماء).
 *  named — أسماء المشاركين، وهو اللازم للتحضير (البرنامج المجمّع دائمًا كذا).
 */
export const tripIncome = (t) => sumAmt(t?.incomeItems);
export const tripExpenses = (t) => sumAmt(t?.expenseItems);
export const tripNet = (t) => tripIncome(t) - tripExpenses(t);

export const isQuick = (l) => (l?.mode || 'named') === 'quick';
export const headcount = (l) => (isQuick(l) ? Number(l?.quickCount || 0) : (l?.participants || []).length);

export const L = {
  revenue: (l) => (isQuick(l) ? Number(l?.quickRevenue || 0) : paidAmount(l?.participants)) + sumAmt(l?.collections),
  expenses: (l) => sumAmt(l?.expenseItems),
  net: (l) => L.revenue(l) - L.expenses(l),
  school: (l) => sumAmt(l?.schoolPayouts),
  faid: (l) => sumAmt(l?.faidPayouts),
  remaining: (l) => L.net(l) - L.school(l) - L.faid(l),
};

/**
 * التسجيل في البرنامج المجمّع: المشترك يختار الأيام اللي سجّل فيها.
 * يقدر يسجّل كل الأيام، أو يوم واحد، أو يجي متأخر ويسجّل من اليوم الثالث.
 * `days` غير موجودة = مسجّل في كل الأيام (بيانات قديمة أُدخلت قبل التسجيل الجزئي).
 */
export const isEnrolled = (participant, weekId) =>
  !participant?.days || participant.days.includes(weekId);
export const enrolledDays = (participant, weeks) =>
  (weeks || []).filter((w) => isEnrolled(participant, w.id));
export const enrolledIn = (participants, weekId) =>
  (participants || []).filter((p) => isEnrolled(p, weekId));

const emptyLedger = (mode = 'named') => ({
  mode, quickCount: 0, quickRevenue: 0,
  participants: [], collections: [], expenseItems: [], schoolPayouts: [], faidPayouts: [], faidTransfer: null,
});

/**
 * حالة اليوم: تُحسب من البيانات، ما هي حقل يدوي — إلا القفل، فهو بيدك.
 *
 * **لم يبدأ** — جمعةٌ أنشأتَها ولمّا تجئ.
 * **جاري** — بدأت وما وُزّع إيرادها بعد. وهذي وحدها التي تعنيك اليوم، فهي
 *   وحدها في الشاشة الرئيسة وفي النادي.
 * **مكتمل** — وُزّع إيرادها على المدارس وفيض، فما بقي فيها عمل.
 * **مقفل** — أقفلتَها بيدك: دفترها ما يُعدَّل، وتختفي من الشاشتين.
 *
 * وكانت «مكتمل» اسمًا للمقفل، فيقفل صاحبُ التطبيق الجمعة ويظنّها انتهت لا
 * أُخفيت — ثم يعجب كيف نقصت باقتُه وغابت أيامه.
 */
/** ألوان الحالات — في مكانٍ واحد، فلا تفترق شارةٌ عن أخرى. */
export const STATE_TONE = { جاري: 'amber', مكتمل: 'green', مقفل: 'slate' };
const STATE_ICON = {
  جاري: 'bg-amber-50 text-amber-700',
  مكتمل: 'bg-green-50 text-green-700',
  مقفل: 'bg-slate-100 text-slate-400',
};

/**
 * الصفُّ المحجوز: نزل في يومه لأن صاحبه اشترك بالموسم، لا لأن أحدًا اشتغل
 * في اليوم بعد.
 *
 * ولو عددناه بدايةً، صارت أيام الموسم كلها «جارية» من أول مشتركٍ يسجّل،
 * وامتلأت بها الشاشة الرئيسة وتبويب النادي — وهي لم تجئ بعد. وهذي هي عينها
 * التي أُصلحت يوم فُصل «مقفل» عن «مكتمل»، يعيدها اشتراكٌ واحد.
 *
 * والحجز ينفكّ بأول أثرٍ عليه: تأكيدُك وصولَ مبلغه، أو تسجيلُ حضوره — حاضرًا
 * كان أو غائبًا. فاليومُ الذي أكّدتَ فيه أو ناديتَ فيه الأسماء يومٌ قد صار.
 */
export const booked = (x) => Boolean(x?.sub) && x.pending === true
  && (!x.attendance || x.attendance === 'معلق');

/**
 * من ينتظر تأكيدك أنت.
 *
 * والمدفوع مقدّمًا ليس منه: مالُه في يدك من يوم حوّل، وأنت أكّدتَه مرة. فهو
 * في قائمة الحضور مع الناس، ينتظر يومَه لا ينتظرك — ويوم تنادي الأسماء يدخل
 * نصيبُه إيرادَ يومه من نفسه.
 */
export const waits = (x) => Boolean(x?.pending) && !x.prepaid;

/**
 * هل بدأ هذا اليوم؟ العملُ فيه بدايةٌ، والحجزُ ليس عملًا.
 */
export const started = (l) => {
  // هي هي التي كانت، إلا أن المحجوزين طُرحوا منها
  const real = { ...l, participants: (l?.participants || []).filter((x) => !booked(x)) };
  return headcount(real) > 0 || L.revenue(real) > 0 || L.expenses(real) > 0;
};

export const weekState = (l) => {
  if (l?.status === 'مغلق') return 'مقفل';
  if (!started(l)) return 'لم يبدأ';
  // «وُزّع» لا «ما بقي شيء»: الجمعة الفارغة باقيها صفرٌ وما وُزّع فيها ريال
  const out = L.school(l) + L.faid(l);
  return out > 0 && L.remaining(l) === 0 ? 'مكتمل' : 'جاري';
};

/* ---------------------------- مقارنة المواسم ---------------------------- */
/**
 * دفاتر البرنامج: المجمّع دفتره واحد على مستواه، والمنفصل دفتر لكل يوم.
 * كل حساب فوق البرنامج يمرّ من هنا، فما ينسى نوعًا ولا يحسب واحدًا مرتين.
 */
export const ledgersOf = (p) => (p?.type === 'مجمع' ? [p] : (p?.weeks || []));

/**
 * الحضور: المنفصل يخزّنه على المشترك داخل يومه، والمجمّع في خريطة على البرنامج.
 * اليوم السريع عدد بلا أسماء فما فيه حضور يُحسب — نتركه خارج النسبة كليًا
 * بدل ما ننزّلها بأيام ما حُضِّرت أصلًا.
 */
export const attendanceStats = (p) => {
  let slots = 0, present = 0;
  if (p?.type === 'مجمع') {
    const roster = (p.participants || []).filter((x) => !waits(x));
    for (const w of p.weeks || []) {
      const day = roster.filter((x) => isEnrolled(x, w.id));
      slots += day.length;
      present += day.filter((x) => p.attendance?.[w.id]?.[x.id] === 'حاضر').length;
    }
  } else {
    for (const w of p?.weeks || []) {
      if (isQuick(w)) continue;
      const roster = (w.participants || []).filter((x) => !x.pending);
      slots += roster.length;
      present += roster.filter((x) => x.attendance === 'حاضر').length;
    }
  }
  return { slots, present };
};

/** مفتاح الشخص: رقمه في قاعدة المشتركين، وإلا اسمه بعد التنظيف. */
const personKey = (x) => x.studentId || normalizeName(x.name || '');

/**
 * أشخاص البرنامج بلا تكرار: اللي حضر ثمانية أيام في برنامج منفصل شخص واحد،
 * لا ثمانية. المنتظر تأكيده ما يُعد مشتركًا — مثل الإيراد بالضبط.
 */
export const peopleOf = (p, into = new Set()) => {
  const add = (list) => (list || []).filter((x) => !x.pending).forEach((x) => into.add(personKey(x)));
  if (p?.type === 'مجمع') add(p.participants);
  else for (const w of p?.weeks || []) { if (!isQuick(w)) add(w.participants); }
  return into;
};

/** الأيام السريعة أعداد بلا أسماء، فما ينفع نميّز مكرّرها — نجمعها كما هي. */
export const quickHeads = (p) => (p?.type === 'مجمع' ? 0
  : (p?.weeks || []).filter(isQuick).reduce((s, w) => s + Number(w.quickCount || 0), 0));

/** أرقام برنامج واحد كاملة: مال وحضور وأشخاص. */
export const programTotals = (p) => {
  const money = ledgersOf(p).reduce((a, l) => ({
    revenue: a.revenue + L.revenue(l), expenses: a.expenses + L.expenses(l),
    net: a.net + L.net(l), school: a.school + L.school(l), faid: a.faid + L.faid(l),
    transferred: a.transferred + (l.faidTransfer ? Number(l.faidTransfer.amount || 0) : 0),
  }), { revenue: 0, expenses: 0, net: 0, school: 0, faid: 0, transferred: 0 });
  return { ...money, ...attendanceStats(p), people: peopleOf(p).size + quickHeads(p) };
};

export const parseTermKey = (key) => {
  const s = String(key || '');
  const i = s.indexOf('-');
  return i < 0 ? { year: s, term: '' } : { year: s.slice(0, i), term: s.slice(i + 1) };
};

export const seasonLabel = (key) => {
  const { year, term } = parseTermKey(key);
  return term ? `الترم ${term} ${year} هـ` : (year || 'بلا موسم');
};

/**
 * صف لكل موسم، من الأحدث للأقدم. الترتيب بالسنة ثم بترتيب الترم كما هو في
 * الإعدادات — عشان «الثاني» يجي فوق «الأول» مهما كان ترتيب إدخال البرامج.
 */
export const seasonRows = (programs, terms = []) => {
  const groups = new Map();
  for (const p of programs || []) {
    const key = p.termKey || '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  const rows = [...groups.entries()].map(([key, list]) => {
    const people = new Set();
    let quick = 0;
    const t = list.reduce((a, p) => {
      peopleOf(p, people);
      quick += quickHeads(p);
      const x = programTotals(p);
      return {
        revenue: a.revenue + x.revenue, expenses: a.expenses + x.expenses, net: a.net + x.net,
        school: a.school + x.school, faid: a.faid + x.faid,
        slots: a.slots + x.slots, present: a.present + x.present,
      };
    }, { revenue: 0, expenses: 0, net: 0, school: 0, faid: 0, slots: 0, present: 0 });
    return { key, label: seasonLabel(key), programs: list.length, people: people.size + quick, ...t };
  });
  const rank = (key) => {
    const { year, term } = parseTermKey(key);
    return [Number(year) || 0, terms.indexOf(term)];
  };
  return rows.sort((a, b) => {
    const x = rank(a.key), y = rank(b.key);
    return y[0] - x[0] || y[1] - x[1];
  });
};

/**
 * صف لكل برنامج بعينه، مرتّبًا بموسمه من الأحدث للأقدم.
 * هنا المسجّلون يُحسبون داخل البرنامج وحده: اللي سجّل في جمعة وربيع ينحسب في
 * الاثنين، لأن السؤال «كم واحد سجّل في جمعة الرواد؟» لا «كم شخصًا وصلنا؟».
 */
export const programRows = (programs, terms = []) => {
  const rank = (key) => {
    const { year, term } = parseTermKey(key);
    return [Number(year) || 0, terms.indexOf(term)];
  };
  return (programs || []).map((p) => ({
    id: p.id, name: p.name, key: p.termKey || '',
    label: `${p.name} — ${seasonLabel(p.termKey || '')}`,
    season: seasonLabel(p.termKey || ''),
    ...programTotals(p),
  })).sort((a, b) => {
    const x = rank(a.key), y = rank(b.key);
    return y[0] - x[0] || y[1] - x[1] || a.name.localeCompare(b.name, 'ar');
  });
};

/**
 * كل تسجيل ما دفع، بسطر فيه صاحبه وبرنامجه ويومه.
 * المنتظر تأكيده ما هو «ما دفع» — هو ما تأكّد أصلًا، فله مكانه في الانتظار.
 * واليوم السريع أعداد بلا أسماء، فما فيه أحد نطالبه.
 */
/**
 * المتوقّع على اللي ما دفع. تسجيل «ما دفع» ينحفظ بمبلغ صفر — لأن الصفر هو
 * اللي وصل فعلًا — فالمبلغ المطلوب يُشتقّ من سعر البرنامج، لا من التسجيل.
 * وبلا سعر مسجّل نرجّع صفرًا، والشاشة تكتب «—» بدل رقم ما نعرفه.
 */
export const dueOf = (program, part) => {
  const per = Number(program?.dayPrice || program?.signup?.price || 0);
  if (!per) return 0;
  return program?.type === 'مجمع' ? per * enrolledDays(part, program.weeks || []).length : per;
};

export const unpaidRows = (programs) => {
  const out = [];
  for (const p of programs || []) {
    const take = (list, w) => (list || []).forEach((x) => {
      if (x.accountId === 'unpaid' && !x.pending) out.push({ program: p, week: w, part: x });
    });
    if (p.type === 'مجمع') take(p.participants, null);
    else for (const w of p.weeks || []) { if (!isQuick(w)) take(w.participants, w); }
  }
  return out.map((r) => ({ ...r, due: dueOf(r.program, r.part) }));
};

/** أسماء البرامج المتكررة عبر المواسم، مجموعة بالاسم بعد التنظيف. */
export const programNames = (programs) => {
  const m = new Map();
  for (const p of programs || []) {
    const name = (p.name || '').trim();
    if (!name) continue;
    const key = normalizeName(name);
    const cur = m.get(key) || { key, name, count: 0 };
    cur.count += 1;
    m.set(key, cur);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ar'));
};

/**
 * كم ننتظر قبل السؤال التالي عن تعديلات الزملاء، حسب طول غفلة صاحب الجهاز.
 * صفر = نوقف تمامًا وننتظر لمسته. الأرقام مقصودة: وهو شغّال ما يحس بفرق،
 * واللي ينسى التطبيق مفتوحًا ساعتين ما يكلّف ولا طلب بعد أول ربع ساعة.
 */
export const pollDelay = (idleMs) => {
  if (idleMs < 60_000) return 10_000;
  if (idleMs < 5 * 60_000) return 30_000;
  if (idleMs < 15 * 60_000) return 120_000;
  return 0;
};

/* --------------------------- مواسم عمليات فيض --------------------------- */
/**
 * التاريخ يُكتب بحرية («1448/2/1» أو «1448-02-01»)، فنحوّله لمفتاح موحّد
 * يُقارن نصًّا. اللي ما هو تاريخ يرجع فاضيًا، فلا يُخمَّن له موسم أصلًا.
 */
export const dateKey = (raw) => {
  const m = String(raw || '').trim().match(/^(\d{4})\s*[/\-]\s*(\d{1,2})\s*[/\-]\s*(\d{1,2})$/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
};

/** مدى تواريخ كل موسم، مأخوذًا من تواريخ أيام برامجه — ما فيه تاريخ محفوظ للترم نفسه. */
export const termRanges = (programs) => {
  const m = new Map();
  for (const p of programs || []) {
    const key = p.termKey || '';
    if (!key) continue;
    for (const w of p.weeks || []) {
      const d = dateKey(w.date);
      if (!d) continue;
      const cur = m.get(key);
      if (!cur) m.set(key, { from: d, to: d });
      else m.set(key, { from: d < cur.from ? d : cur.from, to: d > cur.to ? d : cur.to });
    }
  }
  return m;
};

/**
 * موسم هذي العملية من تاريخها. لو وقع التاريخ في موسمين (مواسم متداخلة)
 * أو ما وقع في ولا واحد، نرجّع فاضيًا — التخمين المشكوك فيه أسوأ من لا شيء.
 */
export const guessTerm = (date, ranges) => {
  const d = dateKey(date);
  if (!d) return '';
  const hits = [...(ranges || new Map()).entries()].filter(([, r]) => d >= r.from && d <= r.to);
  return hits.length === 1 ? hits[0][0] : '';
};

/** «موسمين» لا «2 موسم» — الرقم يُقرأ كلامًا عربيًا مثل بقية الشاشات. */
export const countSeasons = (n) => {
  if (n === 1) return 'موسم واحد';
  if (n === 2) return 'موسمين';
  if (n >= 3 && n <= 10) return `${n} مواسم`;
  return `${n} موسمًا`;
};

/** نسبة مئوية، أو null لو ما فيه قاعدة نقسم عليها. */
export const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : null);

/**
 * الفرق عن الموسم اللي قبله. الصفر ما ينقسم عليه: لو الموسم السابق صفر
 * والحالي فيه رقم، فهذا ابتداء لا نمو — نرجّع null ونقول «جديد» في الشاشة.
 */
export const changePct = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

/** نص المقارنة للنسخ أو المشاركة — نفس أرقام الجدول بالضبط. */
export const seasonsReportText = (rows, title) => {
  const lines = [title];
  for (const r of rows) {
    const a = pct(r.present, r.slots);
    lines.push('', r.label,
      `  المشتركون: ${r.people}`,
      `  الإيراد: ${Number(r.revenue).toLocaleString('en-US')} ر.س`,
      `  المصروفات: ${Number(r.expenses).toLocaleString('en-US')} ر.س`,
      `  نصيب فيض: ${Number(r.faid).toLocaleString('en-US')} ر.س`,
      ...(a == null ? [] : [`  الحضور: ${a}%`]));
  }
  return lines.join('\n');
};

const storage = {
  async get(key) {
    try {
      if (typeof window !== 'undefined' && window.storage?.get) {
        const res = await window.storage.get(key, true);
        return res ? res.value : null;
      }
      return localStorage.getItem(key);
    } catch { return null; }
  },
  async set(key, value) {
    try {
      if (typeof window !== 'undefined' && window.storage?.set) return await window.storage.set(key, value, true);
      localStorage.setItem(key, value);
    } catch (e) { console.error('storage error', e); }
  },
};

const defaultData = () => ({
  years: ['1448'],
  terms: ['الأول', 'الثاني'],
  currentYear: '1448',
  currentTerm: 'الأول',
  programs: [],
  faidAccounts: [
    { id: uid(), name: 'الراجحي' },
    { id: uid(), name: 'أبو فارس' },
    { id: uid(), name: 'القاسم' },
    { id: uid(), name: 'كاش' },
  ],
  faidAdjustments: [],
  competitions: [],
  /**
   * النادي: بنك المسابقات مرجعٌ لا يقيَّد بموسم، وهذي الثلاث تقول ما نُفِّذ
   * منه ومتى — فتعرف بعد سنة أي مسابقةٍ سوّيتها في أي جمعة.
   */
  clubRuns: [],
  tournaments: [],
  questions: [],
  /**
   * القيمي: فقرةٌ يُلقيها واحدٌ في يوم البرنامج. وهو محجوبٌ بصلاحيته — لا
   * يُخفى في الشاشة بل لا يُرسل من الخادم أصلًا لمن لا يملكها.
   */
  qiyami: [],
  /** تقرير كل قائدٍ عن يومه: ثلاث خانات، ومن كتبها ومتى. */
  dayReports: [],
  /** ملاحظةٌ على طالبٍ بعينه — يربطها المديرُ من التقرير فتدخل سجلّه. */
  studentNotes: [],
  /** تنبيهاتُ المدير: للكل أو لواحد، ولكلٍّ من قرأه. */
  notices: [],
  /** تسليم مبلغٍ من حسابٍ إلى حساب — نقلُ نقدٍ لا إيراد ولا مصروف. */
  handovers: [],
  trips: [],
  /**
   * خيركم: طلابه قائمة مستقلة عن مشتركي البرامج، وجلساته سجل التسميع.
   * الشيخ يكتب والطالب يقرأ — ولذلك الطالب يُربط بحسابه بـ`userId`.
   */
  khayr: { students: [], sessions: [] },
  /**
   * تعليم الوضوء: داخل تبويب النادي، وقائمة طلابه مستقلة كخيركم — خطواتُها
   * تُعدَّل، ونسبة كلّ طالب تُحسب منها لا تُكتب يدويًا.
   */
  wudu: { steps: DEFAULT_WUDU_STEPS(), students: [] },
  /** التسميع اليومي: جلساتٌ كل واحدة باسم صاحبها، ولا صوتَ فيها ولا نصًّا مسموعًا. */
  daily: { sessions: [] },
  /**
   * إعدادات الفريق: كلمة «متقطع» لها معنى واحد عند الجميع، فتُضبط هنا مرة
   * وتنطبق على كل البرامج.
   */
  settings: { stateNear: NEAR, stateFar: FAR },
  /** المحذوف يقعد هنا شهرًا قبل ما يمضي — الغلط له رجعة. */
  trash: [],
  /**
   * الرابط العام: عنوان واحد للفريق لا يتغيّر أبدًا، وأنت تحدّد أي برنامج
   * يفتح عليه. فولي الأمر يحفظه مرة، والباركود يُطبع مرة — ويوم يجي موسم
   * جديد تبدّل الوجهة لا الرابط.
   *
   * وفراغه معناه «ما يفتح على شي»، فيشوف الزائر صفحة «التسجيل مقفل».
   */
  publicLink: { programId: '' },
  /** ومثله لسؤال اليوم: عنوانٌ واحد يُنشر مرة، والسؤال تحته يتبدّل كل أسبوع. */
  questionLink: { questionId: '' },
  users: [],
  // قاعدة العملاء: ولي الأمر ← أبناؤه. تعيش عبر المواسم كلها، مو داخل ترم واحد.
  guardians: [],
  students: [],
  /**
   * نموذج التسجيل الذاتي: واحد لكل الروابط، تعدّله مرة وينطبق على الكل.
   * الجوال واسم الطالب مقفولان — الأول يمنع التكرار، والثاني هو المشترك نفسه.
   */
  signupFields: defaultSignupFields(),
  /** مكان الفريق: ثابت، فيُكتب مرة ويجري على كل رابط ورسالة. */
  place: { name: '', map: '' },
  /** الإيصال: عبارته وحقوله. واحدة للفريق كله. */
  receipt: defaultReceipt(),
});

export const LOCKED_FIELDS = ['gPhone', 'name'];

export const defaultSignupFields = () => ([
  // ما نسأل عن اسم ولي الأمر: اسم الطالب الثلاثي يعطيه
  { id: 'gPhone', label: 'جوال ولي الأمر', type: 'phone', required: true },
  { id: 'name', label: 'اسم الطالب الثلاثي', type: 'text', required: true },
  { id: 'age', label: 'العمر', type: 'number', required: true },
  { id: 'grade', label: 'الصف', type: 'text', required: false },
  { id: 'school', label: 'المدرسة', type: 'text', required: false },
  { id: 'health', label: 'ملاحظات صحية', type: 'text', required: false },
]);

/** ترقية البيانات القديمة للشكل الجديد بدون فقدان أي شيء مسجّل سابقًا. */
export function migrate(loaded) {
  const d = { ...defaultData(), ...loaded };
  if (!d.faidAccounts?.length) d.faidAccounts = defaultData().faidAccounts;
  if (!d.faidAccounts.some((a) => a.name === 'كاش')) d.faidAccounts.push({ id: uid(), name: 'كاش' });

  d.programs = (d.programs || []).map((p) => {
    const prog = { ...emptyLedger('named'), attendance: {}, status: 'مفتوح', ...p };
    prog.mode = 'named';
    prog.weeks = (p.weeks || []).map((w) => {
      const week = { ...emptyLedger('named'), ...w };
      // التسجيل بالأسماء هو الأصل. الوضع السريع يبقى فقط لو فعلًا فيه أرقام مسجّلة فيه.
      if (!week.mode) week.mode = 'named';
      if (week.mode === 'quick' && !Number(week.quickCount || 0) && !Number(week.quickRevenue || 0)) week.mode = 'named';
      if (prog.type === 'مجمع') week.mode = 'named';
      // مصروفات النسخة القديمة كانت رقمًا مفردًا على الأسبوع
      if (w.expenses && !(w.expenseItems || []).length) {
        week.expenseItems = [{ id: uid(), accountId: d.faidAccounts[0]?.id, amount: Number(w.expenses), note: 'مصروف سابق' }];
      }
      delete week.expenses;
      return week;
    });
    return prog;
  });
  // 1447 ما عادت سنة افتراضية؛ نشيلها إذا ما فيها ولا برنامج
  if (d.years.includes('1447') && !d.programs.some((p) => (p.termKey || '').startsWith('1447'))) {
    d.years = d.years.filter((y) => y !== '1447');
    if (!d.years.length) d.years = ['1448'];
    if (d.currentYear === '1447') d.currentYear = d.years[0];
  }
  /**
   * عمليات فيض كانت بلا موسم، فكان إيراد الترم الأول يبان في الثاني وفي السنة
   * الجاية. المُرحّل من برنامج نعرف موسمه يقينًا من البرنامج نفسه، فنرجّعه له
   * بأثر رجعي. واليدوي يبقى بلا موسم حتى يحدّده صاحبه — التخمين هنا يكذب.
   */
  d.faidAdjustments = (d.faidAdjustments || []).map((a) => {
    if (a.termKey || !a.source?.programId) return { ...a };
    const src = d.programs.find((p) => p.id === a.source.programId);
    return src?.termKey ? { ...a, termKey: src.termKey } : { ...a };
  });
  // author = صاحب الفكرة، غير idea اللي هي شرح المسابقة نفسها
  d.competitions = (d.competitions || []).map((c) => {
    const comp = { author: '', idea: '', tools: [], photos: [], ...c };
    /**
     * المرحلة كانت واحدة، وصارت أكثر: المسابقة الوحدة تصلح للأولية والعليا،
     * فكانت تُكتب مرتين. والقديمة تُرقّى بمرحلتها هي — لا نخمّن له غيرها.
     */
    if (!Array.isArray(comp.levels)) comp.levels = comp.level ? [comp.level] : [];
    comp.levels = comp.levels.filter((lv) => LEVELS.includes(lv));
    delete comp.level;
    return comp;
  });
  /**
   * سجلُّ النادي: صفٌّ بلا معرّف يُعطى معرّفًا، ولا يُرمى.
   *
   * كان يُصفّى بصمت — كلُّ صفٍّ نقص منه `compId` أو `programId` يمضي بلا خبر.
   * وصفوفُه محروسةٌ الآن في الخادم، فالحارس يعيدها والتطبيق يرميها في كل
   * تحميل: دورةٌ لا تنتهي. والصفُّ الناقص خبرٌ ناقص لا خبرٌ كاذب، فيبقى —
   * ومن أراد إمضاءه أمضاه بيده، فيُكتب في الصندوق كغيره.
   */
  d.clubRuns = (d.clubRuns || [])
    .filter((r) => r && typeof r === 'object')
    .map((r) => ({ supervisors: [], helper: '', ...r, id: r.id || uid() }));
  /**
   * تقارير الأيام والملاحظات والقيمي والتنبيهات: قوائمُ تبدأ فارغة.
   *
   * وما سُجّل من النادي قبل اليوم لا مشرفَ له — فلا يُنسب إلى أحدٍ بالتخمين،
   * ويظهر للمدير «غير مُسنَد» ليُسنِده بيده.
   */
  d.qiyami = (d.qiyami || []).map((q) => ({ supervisors: [], helper: '', title: '', points: '', qa: '', video: '', ...q }));
  /** تعليم الوضوء: من جاء بلا خطواتٍ يأخذ الافتراضية، ومن جاء بلا طلاب يبدأ فارغًا. */
  d.wudu = { steps: DEFAULT_WUDU_STEPS(), students: [], ...(d.wudu || {}) };
  if (!d.wudu.steps?.length) d.wudu.steps = DEFAULT_WUDU_STEPS();
  d.wudu.students = (d.wudu.students || []).map((s) => ({ notes: '', steps: {}, masteredAt: null, ...s }));
  d.daily = { sessions: [], ...(d.daily || {}) };
  d.dayReports = (d.dayReports || []).map((r) => ({ comp: '', league: '', notes: '', ...r }));
  d.studentNotes = d.studentNotes || [];
  d.notices = (d.notices || []).map((n) => ({ to: '', days: 0, reads: [], ...n }));
  /**
   * خانات التقرير: الافتراض ثلاثٌ إجبارية كما كانت مكتوبةً في الشيفرة.
   *
   * ولا تُكتب في البيانات حتى يغيّرها المدير — فالفارغُ يعني «الافتراض»،
   * وهذا أصدق من نسخةٍ مكتوبةٍ تتخلّف عنه.
   */
  if (Array.isArray(d.reportFields)) {
    d.reportFields = d.reportFields
      .filter((f) => f && f.id)
      .map((f) => ({ required: true, hidden: false, label: '', ...f }));
  }
  d.tournaments = (d.tournaments || []).map((t) => ({
    // `rounds` جاء بعد الدوريات المسجَّلة: الواحدة هي حالُها، ومبارياتها بلا `leg` جولةٌ أولى
    type: LEAGUE, levels: [], teams: [], matches: [], players: '', programId: '', weekId: '',
    rounds: 1, supervisors: [], helper: '', ...t,
  }));
  d.questions = (d.questions || []).map((q) => ({
    mode: 'open', options: [], correctId: '', answer: '', alsoOk: [], levels: [],
    open: true, answers: [], draws: [], texts: {}, programId: '', weekId: '', ...q,
  }));
  d.handovers = d.handovers || [];
  d.khayr = { students: [], sessions: [], ...(d.khayr || {}) };
  /**
   * `mem` حدّ محفوظ الطالب: منه تُقاس دورة المراجعة. القدامى بلا حدّ — فدورتهم
   * ما تبدأ إلا لما يكتبه الشيخ، وهذا أصدق من تخمينٍ يقيس على فراغ.
   */
  d.khayr.students = (d.khayr.students || []).map((st) => ({
    wird: emptyWird(), mem: { from: '', to: '', amount: 0, unit: 'parts', target: 3 }, ...st,
  }));
  d.khayr.sessions = (d.khayr.sessions || []).map((se) => ({ entries: {}, ...se }));
  d.settings = { stateNear: NEAR, stateFar: FAR, ...(d.settings || {}) };
  d.trash = pruned(d.trash || []);
  d.publicLink = { programId: '', ...(d.publicLink || {}) };
  // البرنامج المحذوف ما يبقى وجهةً معلّقة: الرابط يرجع مقفلًا بدل ما يشير لعدم
  if (d.publicLink.programId && !d.programs.some((p) => p.id === d.publicLink.programId)) {
    d.publicLink = { programId: '' };
  }
  // ورابط السؤال الثابت مثله: وجهةٌ على سؤالٍ ذهب لا تُترك معلّقة
  d.questionLink = { questionId: '', ...(d.questionLink || {}) };
  if (d.questionLink.questionId && !(d.questions || []).some((q) => q.id === d.questionLink.questionId)) {
    d.questionLink = { questionId: '' };
  }
  d.trips = (d.trips || []).map((t) => {
    const trip = { incomeItems: [], expenseItems: [], ...t };
    // الأرقام المجملة القديمة تتحول لبند واحد باسم واضح
    if (Number(t.revenue) > 0 && !trip.incomeItems.length) trip.incomeItems = [{ id: uid(), name: 'إيراد سابق', amount: Number(t.revenue) }];
    if (Number(t.expenses) > 0 && !trip.expenseItems.length) trip.expenseItems = [{ id: uid(), name: 'مصروف سابق', amount: Number(t.expenses) }];
    delete trip.revenue; delete trip.expenses;
    return trip;
  });
  // الدخول صار باسم مستخدم وكلمة مرور بدل «اختر اسمك + رمز»؛ نحوّل المستخدمين القدامى
  d.users = (d.users || []).map((u, i) => {
    const user = { accessScope: 'all', allowedWeeks: [], permissions: [], phone: '', noReport: false, canConfirm: false, ...u };
    if (!user.username) user.username = (user.name || `user${i + 1}`).split(' ')[0];
    if (!user.password) user.password = user.code || '';
    delete user.code;
    /**
     * صلاحية المسابقات اتّسعت فصارت «النادي». من كانت عنده يبقى عنده — تغيّر
     * الاسم لا يسحب صلاحيةً أعطيتها.
     */
    if (user.permissions.includes(OLD_CLUB_PERM)) {
      user.permissions = user.permissions.filter((x) => x !== OLD_CLUB_PERM);
      if (!user.permissions.includes('النادي')) user.permissions.push('النادي');
    }
    if (user.role === 'مسؤول مسابقات') user.role = 'مسؤول النادي';
    return user;
  });
  // قاعدة أولياء الأمور جديدة؛ الجوالات تُوحَّد مرة وحدة عشان المقارنة تصير سريعة
  d.guardians = (d.guardians || []).map((g) => ({ notes: '', altPhone: '', ...g, phone: normalizePhone(g.phone) }));
  d.students = (d.students || []).map((s) => ({ age: '', grade: '', school: '', health: '', ...s }));
  // بيانات أُنشئت قبل ما يصير الجوال مفتاحًا فريدًا: نوحّدها مرة وحدة
  const dedup = dedupeByPhone(d);
  if (dedup.mergedGuardians || dedup.mergedStudents) {
    d.guardians = dedup.guardians;
    d.students = dedup.students;
    d.programs = remapParticipants(d.programs, dedup.remap);
  }
  // النموذج لازم يبقى فيه الخانتان المقفولتان مهما عبث فيه أحد
  d.signupFields = (d.signupFields?.length ? d.signupFields : defaultSignupFields());
  // خانة اسم ولي الأمر انشالت: اسم الطالب الثلاثي يعطيه. مرة وحدة عشان
  // ما نصادر قرار من يبيها لاحقًا.
  if (!d.signupFieldsV2) {
    d.signupFields = d.signupFields.filter((f) => f.id !== 'gName');
    d.signupFields = d.signupFields.map((f) => (f.id === 'name' ? { ...f, label: 'اسم الطالب الثلاثي' } : f));
    d.signupFieldsV2 = true;
  }
  for (const f of defaultSignupFields()) {
    if (LOCKED_FIELDS.includes(f.id) && !d.signupFields.some((x) => x.id === f.id)) d.signupFields.push(f);
  }
  d.faidAccounts = d.faidAccounts.map((a) => ({ transferInfo: '', publicName: '', needsReceipt: false, ...a }));
  // مكان الفريق أُضيف بعد ما مشت البيانات، فنعطي القديم موضعًا فاضيًا
  d.place = { name: '', map: '', ...(d.place || {}) };
  // والإيصال كذلك. الحقول تُدمج لا تُستبدل، فالحقل الجديد يظهر بلا ما يُطفأ
  d.receipt = {
    ...defaultReceipt(),
    ...(d.receipt || {}),
    fields: { ...defaultReceipt().fields, ...(d.receipt?.fields || {}) },
  };
  // التسعير كان خيارًا واحدًا لا غير؛ صار اليومي والباقات يتعايشان
  d.programs = d.programs.map((p) => {
    if (!p.signup || p.signup.allowPerDay !== undefined) return p;
    const { mode, ...rest } = p.signup;
    return { ...p, signup: { ...rest, allowPerDay: mode !== 'packages' } };
  });
  return d;
}

/** إعدادات رابط التسجيل لبرنامج: مقفول ما لم يفتحه صاحبه. */
export const emptySignup = () => ({
  enabled: false, token: '', price: '', openWeeks: [], accounts: [], extraFields: [],
  // من يختار الأيام: ولي الأمر، أو صاحب البرنامج فيُخفى القسم عن الصفحة
  daysMode: 'parent',
  // البرنامج المجمّع يُباع إما بسعر اليوم أو بباقات يحددها صاحب التطبيق
  allowPerDay: true, packages: [],
  // محتوى الصفحة اللي يكتبه صاحب البرنامج: صورة إعلان ومعرض ونقاط ونصوص
  poster: '', gallery: [], details: '', notice: '', texts: {},
  // الحقائق الثلاث وسطر الطمأنة: كانت كلها أسطرًا في «التفاصيل» فاختلطت أدوارها
  facts: { day: '', time: '', age: '' }, trust: '',
  waContact: true, waRedirect: true, waTemplate: '',
  // فاضٍ = خذ مكان الفريق. ولا يُكتب هنا إلا برنامجٌ في مكان آخر
  place: { name: '', map: '' },
  // وجهة زر «تواصل معنا»: رقم الفريق، أو مجموعة هذا البرنامج
  contact: { mode: 'number', link: '' },
  // ووجهة التحويل بعد التسجيل: الرقم برسالته، أو المجموعة بلا رسالة
  redirect: { mode: 'number', link: '' },
});

/* ------------------------------ عناصر واجهة عامة ------------------------------ */

/** أسماء نصوص صفحة السؤال كما تُعرض في محرّرها. */
const QT_LABELS = {
  brand: 'السطر فوق', studentLabel: 'عنوان خانة الاسم', studentHint: 'سطر مساعد تحت الاسم',
  answerLabel: 'عنوان خانة الجواب', submit: 'زر الإرسال',
  doneTitle: 'عنوان الشكر', doneText: 'نص الشكر',
  closedTitle: 'عنوان السؤال المقفل', closedText: 'نص السؤال المقفل',
  needStudent: 'الاسم فاضي', needAnswer: 'الجواب فاضي', needChoice: 'ما اختار شيئًا',
};

/**
 * اختيار البرنامج ثم أسبوعه. البرنامج وحده يكفي لمن ما يبي التحديد، والأسبوع
 * يُعرض بعده لأنّ أسابيع برنامجٍ آخر لا معنى لها.
 */
function WeekPicker({ programs, form, setForm, optional }) {
  const p = programs.find((x) => x.id === form.programId);
  /**
   * المفتوح وحده.
   *
   * البرامج تتراكم موسمًا بعد موسم، والذي تسجّل فيه هو المفتوح — فالمقفل لا
   * يُعرض أصلًا، لا فوق ولا تحت. وكذلك الأسابيع.
   *
   * ويُستثنى واحد: ما اخترته أنت من قبلُ ثم أُقفل. يبقى معروضًا وأنت تعدّل،
   * وإلا وجدت الخانة فارغةً فحفظتَ عليها — فيسقط ربطٌ صحيحٌ بلا أن تقصد.
   */
  const shown = (list, chosen) => list.filter((x) => x.status !== 'مغلق' || x.id === chosen);
  const progs = shown(programs, form.programId).slice().reverse();
  /**
   * والأسابيع: يومك أنت — واحدٌ لا قائمة.
   *
   * مرّت بحالين كلاهما خطأ: كانت تعرض كلَّ ما لم يُقفل فيقف صاحب التطبيق
   * أمام عشر جمعٍ متشابهة يدوّر أيّها اليوم؛ ثم جعلتُها «الجاري» وحده
   * فاختفت القائمة كلها في برنامجٍ ما أُدخل فيه حضورٌ بعد — و«جاري» معناها
   * بدأت ولم يُوزَّع إيرادها، والجمعةُ صباحَها «لم تبدأ»، وذاك وقتُ تسجيل
   * المسابقة نفسه.
   *
   * فالقاعدة: **ما تشتغل عليه الآن.** الجاريةُ إن كانت، وإلا فأوّلُ جمعةٍ
   * لم تبدأ — وهي القادمة. والمقفلةُ والمكتملةُ تسقطان: يومٌ انتهى ووُزّع
   * إيراده ما تُسجَّل فيه مسابقةٌ جديدة.
   *
   * ويبقى المختارُ سلفًا ظاهرًا وأنت تعدّل، وإلا وجدتَ الخانة فارغةً
   * فحفظتَ عليها — فينقطع ربطٌ صحيحٌ بلا أن تقصد.
   */
  const open = (p?.weeks || []).filter((w) => !['مقفل', 'مكتمل'].includes(weekState(w)));
  /**
   * وأوّلُ ما يُقدَّم: **الجمعة التي تاريخها تاريخُ اليوم**.
   *
   * كانت تعرض «الجارية» كلَّها، ومن عنده جمعتان جاريتان يقف أمام اسمين
   * يدوّر أيّهما اليوم. والتاريخُ يقطع الشكّ — وهو مكتوبٌ عنده أصلًا.
   */
  const today = open.filter((w) => sameDate(w.date, hijriKey(Date.now())));
  const live = open.filter((w) => weekState(w) === 'جاري');
  const mine = today.length ? today : (live.length ? live : open.slice(0, 1));
  const weeks = (p?.weeks || []).filter((w) => mine.includes(w) || w.id === form.weekId);
  return (
    <>
      <Field label={optional ? 'البرنامج — اختياري' : 'البرنامج'}>
        <select className={inputCls} value={form.programId || ''}
          onChange={(e) => setForm({ ...form, programId: e.target.value, weekId: '', error: '' })}>
          <option value="">— اختر —</option>
          {progs.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </Field>
      {p && weeks.length > 0 && (
        <Field label="الأسبوع" hint="اتركه فاضيًا لو كانت على البرنامج كله.">
          <select className={inputCls} value={form.weekId || ''}
            onChange={(e) => setForm({ ...form, weekId: e.target.value, error: '' })}>
            <option value="">— البرنامج كله —</option>
            {weeks.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </Field>
      )}
    </>
  );
}

/** اختيار المراحل: أكثر من وحدة، وضغطة ثانية تشيلها. */
function LevelPicker({ value, onChange }) {
  const on = (lv) => (value || []).includes(lv);
  return (
    <div className="flex gap-2">
      {LEVELS.map((lv) => (
        <button key={lv} type="button"
          onClick={() => onChange(on(lv) ? value.filter((x) => x !== lv) : [...(value || []), lv])}
          className={`flex-1 py-2 rounded-lg text-sm font-medium border ${on(lv) ? 'bg-brand-700 text-white border-brand-700' : 'border-slate-200 text-slate-600'}`}>
          {on(lv) ? `✓ ${lv}` : lv}
        </button>
      ))}
    </div>
  );
}

function Badge({ children, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-100 text-brand-700',
    green: 'bg-green-100 text-green-700',
    red: 'bg-red-100 text-red-700',
    blue: 'bg-blue-100 text-blue-700',
    slate: 'bg-slate-100 text-slate-600',
    amber: 'bg-amber-100 text-amber-700',
  };
  return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-end sm:items-center justify-center z-50 sm:p-4" onClick={onClose}>
      <div
        className={`bg-white rounded-t-2xl sm:rounded-2xl w-full ${wide ? 'sm:max-w-lg' : 'sm:max-w-md'} p-6 shadow-2xl max-h-[88vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-lg text-slate-800">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children, hint }) {
  return (
    <div className="mb-4">
      <label className="block text-sm font-medium text-slate-600 mb-1.5">{label}</label>
      {children}
      {hint && <div className="text-xs text-slate-400 mt-1.5">{hint}</div>}
    </div>
  );
}

/**
 * تقليب أسماء القرعة.
 *
 * حركةٌ لا اختيار: الفائز حُسم في الخادم أول ما ضُغط الزر، وهذا مشهدٌ يُعرض
 * على الأولاد. ولو أوقفناه على «الفائز يظهر بعد لحظة» بلا تقليب، صارت القرعة
 * رقمًا يهبط على الشاشة لا حدثًا يُنتظر.
 */
/**
 * جدول «من كتب ماذا».
 *
 * يقرؤه اثنان: المديرُ في ملخّص اليوم، ومن أُعطي «قراءة تقارير اليوم» في
 * شاشته. فبُني مرةً واحدة — ولو كُتب مرتين تفرّقا يومًا، فرأى أحدُهما عمودًا
 * لا يراه الآخر.
 *
 * و`remind` للمدير وحده: القارئُ لا يُذكّر أحدًا، إنما يقرأ.
 */
function ReportTable({ tbl, onRead, remind, hint }) {
  /*
    ثلاثُ خاناتٍ أو أقلّ تسع شاشة الجوّال بلا سحب: الأعمدةُ بنسبها والنصُّ
    مقتطع. وفوقها يُسحب — وأربعةُ أعمدةٍ في ٣٩٠ بكسل حروفٌ لا تُقرأ.
  */
  const wide = tbl.fields.length > 3;
  const col = Math.floor(70 / Math.max(1, tbl.fields.length));
  return (
    <div className={`-mx-1 ${wide ? 'overflow-x-auto' : ''}`}>
      <table className="w-full text-right"
        style={wide ? { minWidth: 60 + tbl.fields.length * 130 } : { tableLayout: 'fixed' }}>
        <thead>
          <tr className="bg-slate-50">
            <th className="px-2.5 py-2 text-[10.5px] font-extrabold text-slate-400 whitespace-nowrap"
              style={wide ? undefined : { width: '30%' }}>القائد</th>
            {tbl.fields.map((f) => (
              <th key={f.id} className="px-2.5 py-2 text-[10.5px] font-extrabold text-slate-400 whitespace-nowrap overflow-hidden text-ellipsis"
                style={wide ? undefined : { width: `${col}%` }}>{f.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tbl.rows.map((r) => (
            <tr key={r.user.id} className="border-t border-slate-50">
              <td className="px-2.5 py-2 align-top overflow-hidden text-ellipsis">
                {r.wrote ? (
                  <button className="text-[12px] font-bold text-slate-800 whitespace-nowrap underline decoration-slate-200 underline-offset-4"
                    onClick={() => onRead(r)}>
                    {r.user.name}
                  </button>
                ) : (
                  <span className="text-[12px] font-bold text-slate-800 whitespace-nowrap">{r.user.name}</span>
                )}
              </td>
              {r.wrote ? tbl.fields.map((f, i) => {
                const cell = r.cells[i];
                const empty = !cell.text;
                const none = /^لا\s*يوجد$/.test(cell.text.trim());
                return (
                  <td key={f.id} className={`px-2.5 py-2 text-[11.5px] align-top whitespace-nowrap overflow-hidden text-ellipsis ${none || empty ? 'text-slate-300' : 'text-slate-600'}`}
                    style={wide ? { maxWidth: 150 } : undefined}>
                    {cell.text || '—'}
                  </td>
                );
              }) : (
                <td colSpan={tbl.fields.length} className="px-2.5 py-2">
                  <Badge tone="red">ما كتب تقريره</Badge>
                  {remind && (
                    <a className="inline-block mr-2 text-[11px] font-bold text-green-700 border border-green-200 rounded-lg px-2 py-1"
                      target="_blank" rel="noreferrer" href={remind(r)}>ذكّره</a>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="text-[10.5px] text-slate-400 mt-2 px-1 leading-6">
        {hint || 'اضغط اسم القائد لتقرأ تقريره كاملًا.'}
      </div>
    </div>
  );
}

function DrawReel({ names }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => x + 1), 90);
    return () => clearInterval(t);
  }, []);
  const at = (k) => names[((i + k) % names.length + names.length) % names.length] || '';
  return (
    <div className="bg-slate-900 rounded-2xl py-7 px-4 text-center overflow-hidden">
      <div className="text-[11px] text-slate-500 font-bold mb-3">نسحب من {names.length} اسمًا…</div>
      <div className="text-[15px] text-slate-700 font-bold leading-7 truncate">{at(-1)}</div>
      <div className="text-[21px] text-white font-extrabold leading-8 truncate">{at(0)}</div>
      <div className="text-[15px] text-slate-700 font-bold leading-7 truncate">{at(1)}</div>
      <div className="flex gap-1 justify-center mt-4">
        {[0, 1, 2, 3, 4].map((d) => (
          <i key={d} className={`w-1.5 h-1.5 rounded-full ${i % 5 === d ? 'bg-white' : 'bg-slate-700'}`} />
        ))}
      </div>
    </div>
  );
}

/** مفتاح تشغيل/إيقاف بنفس شكل مفتاح «التسجيل الذاتي» اللي فوق. */
function Toggle({ label, hint, on, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <div className="text-sm text-slate-700">{label}</div>
        {hint && <div className="text-[11px] text-slate-400 mt-0.5 leading-5">{hint}</div>}
      </div>
      <button type="button" onClick={() => onChange(!on)}
        className={`shrink-0 w-12 h-7 rounded-full relative transition-colors ${on ? 'bg-brand-600' : 'bg-slate-200'}`}>
        <span className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${on ? 'right-1' : 'right-6'}`} />
      </button>
    </div>
  );
}

/** اختيار صورة من الجوال. الملف ما يُرفع هنا — الرافع هو المستدعي. */
function ImagePick({ label, onPick, busy, wide, square }) {
  const base = 'inline-flex items-center justify-center cursor-pointer text-sm font-semibold transition-colors';
  const shape = square
    ? 'w-20 h-16 rounded-lg border border-dashed border-slate-300 text-slate-400 text-xl'
    : `${wide ? 'w-full py-6 border border-dashed border-slate-300 text-slate-500' : 'px-4 py-2.5 bg-brand-600 text-white'} rounded-lg`;
  return (
    <label className={`${base} ${shape} ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
      <input type="file" accept="image/*" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
      {busy ? '...' : label}
    </label>
  );
}

/** الكلمات اللي يقدر صاحب البرنامج يغيّرها في صفحة ولي الأمر. */
const TEXT_LABELS = [
  ['intro', 'السطر فوق اسم البرنامج'],
  ['activities', 'عنوان «وش يصير في اليوم؟»'],
  ['goForm', 'الزر الثابت أسفل الشاشة'],
  ['moreFields', 'سطر «تفاصيل إضافية»'],
  ['guardian', 'عنوان قسم ولي الأمر'],
  ['guardianHint', 'الشرح تحته'],
  ['student', 'عنوان قسم الطالب'],
  ['days', 'تسمية قسم الأيام'],
  ['packageLabel', 'تسمية «طريقة التسجيل»'],
  ['perDayName', 'اسم خيار «يومي»'],
  ['perDayNote', 'السطر تحته (التاريخ مثلًا)'],
  ['required', 'كلمة الخانة الناقصة'],
  ['addKid', 'زر «أضف ابناً آخر»'],
  ['dueLabel', 'تسمية «المبلغ المستحق»'],
  ['payLabel', 'تسمية «طريقة الدفع»'],
  ['contact', 'زر «تواصل معنا»'],
  ['share', 'زر «شارك الرابط»'],
  ['submit', 'زر الإرسال'],
  ['successTitle', 'عنوان صفحة النجاح'],
  ['successSub', 'السطر تحته'],
  ['refLabel', 'تسمية الرقم المرجعي'],
  ['redirectNote', 'تنبيه التحويل لواتساب'],
  ['openWa', 'زر فتح واتساب'],
];

const inputCls = 'w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent';
const btnPrimary = 'bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors flex items-center gap-1.5 justify-center disabled:opacity-40 disabled:cursor-not-allowed';
const btnGhost = 'text-slate-500 hover:text-slate-800 text-sm font-medium px-4 py-2.5 rounded-lg transition-colors';
/** زر ثانوي بإطار — يقف جنب الأساسي بلا ما ينافسه. */
const btnGhostBox = 'bg-white border border-brand-200 text-brand-700 text-sm font-semibold px-4 py-2.5 rounded-lg flex items-center gap-1.5 justify-center';
const btnDanger = 'bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors flex items-center gap-1.5 justify-center';
const cardCls = 'bg-white rounded-2xl border border-slate-100 p-5';
const emptyCls = 'bg-white rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-400';

function StatCard({ label, value, icon: Icon, tone = 'brand' }) {
  const tones = {
    brand: 'text-brand-600 bg-brand-50',
    green: 'text-green-600 bg-green-50',
    red: 'text-red-600 bg-red-50',
    blue: 'text-blue-600 bg-blue-50',
    amber: 'text-amber-600 bg-amber-50',
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tones[tone]}`}><Icon size={20} /></div>
      <div className="min-w-0">
        <div className="text-xs text-slate-400 mb-0.5">{label}</div>
        <div className="text-lg sm:text-xl font-bold text-slate-800 truncate">{value}</div>
      </div>
    </div>
  );
}

/** قائمة بنود مالية (تحصيل / مصروف / نصيب) مع إمكانية الحذف. */
function ItemList({ title, subtitle, items, accounts, onAdd, onRemove, tone = 'red', emptyText, locked }) {
  const total = sumAmt(items);
  return (
    <div className={cardCls}>
      <div className="flex items-start justify-between mb-3 gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-700">{title}</div>
          {subtitle && <div className="text-xs text-slate-400 mt-0.5">{subtitle}</div>}
        </div>
        <button onClick={onAdd} disabled={locked} className="text-xs text-brand-600 flex items-center gap-1 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed">
          <Plus size={14} /> إضافة
        </button>
      </div>
      {!items?.length ? (
        <div className="text-sm text-slate-400">{emptyText}</div>
      ) : (
        <div className="space-y-2">
          {items.map((it) => (
            <div key={it.id} className="flex items-center justify-between text-sm border-b border-slate-50 pb-2 gap-2">
              <span className="text-slate-600 min-w-0 truncate">
                {accounts.find((a) => a.id === it.accountId)?.name || '-'}{it.note ? ` - ${it.note}` : ''}
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className={`font-semibold ${tone === 'red' ? 'text-red-600' : 'text-green-600'}`}>{fmt(it.amount)} ر.س</span>
                <button onClick={() => onRemove(it.id)} disabled={locked} className="text-slate-300 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed"><Trash2 size={14} /></button>
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between text-sm pt-1">
            <span className="text-slate-500 font-medium">الإجمالي</span>
            <span className="font-bold text-slate-800">{fmt(total)} ر.س</span>
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentPie({ participants, accounts }) {
  const counts = accounts.map((a) => (participants || []).filter((p) => p.accountId === a.id).length);
  const unpaid = (participants || []).filter((p) => p.accountId === 'unpaid').length;
  const total = counts.reduce((a, b) => a + b, 0);
  let acc = 0;
  const stops = counts.map((c, i) => {
    const start = total ? (acc / total) * 360 : 0;
    acc += c;
    const end = total ? (acc / total) * 360 : 0;
    return `${ACCOUNT_COLORS[i % ACCOUNT_COLORS.length]} ${start}deg ${end}deg`;
  }).join(', ');
  return (
    <div className="flex items-center gap-8 flex-wrap">
      <div className="w-32 h-32 rounded-full shrink-0" style={{ background: total ? `conic-gradient(${stops})` : '#E5E7EB' }} />
      <div className="space-y-2.5">
        {accounts.map((a, i) => (
          <div key={a.id} className="flex items-center gap-2 text-sm">
            <span className="w-3 h-3 rounded-full inline-block shrink-0" style={{ background: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length] }} />
            <span className="text-slate-600 min-w-[90px]">{a.name}</span>
            <span className="text-slate-800 font-bold">{counts[i]}</span>
          </div>
        ))}
        {unpaid > 0 && (
          <div className="flex items-center gap-2 text-sm">
            <span className="w-3 h-3 rounded-full inline-block shrink-0 bg-slate-300" />
            <span className="text-slate-600 min-w-[90px]">ما دفع</span>
            <span className="text-slate-800 font-bold">{unpaid}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** لوحة التوزيع: تعرض المعادلة كاملة وتنبّه لو التوزيع ما اكتمل. */
function DistributionPanel({ ledger, onDistributeRest, onTransfer, onUndoTransfer, canTransfer, locked }) {
  const net = L.net(ledger);
  const rest = L.remaining(ledger);
  const transfer = ledger.faidTransfer;
  const rows = [
    { label: 'تحصيل المشاركين', value: paidAmount(ledger.participants), tone: 'text-green-600' },
    { label: 'تحصيل إضافي', value: sumAmt(ledger.collections), tone: 'text-green-600' },
    { label: 'مصروفات البرنامج', value: -L.expenses(ledger), tone: 'text-red-600' },
  ];
  return (
    <div className={cardCls}>
      <div className="text-sm font-semibold text-slate-700 mb-4">التوزيع النهائي</div>
      <div className="space-y-2 text-sm">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between">
            <span className="text-slate-500">{r.label}</span>
            <span className={`font-semibold ${r.tone}`}>{fmt(r.value)} ر.س</span>
          </div>
        ))}
        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 mt-2.5">
          <span className="text-slate-700 font-semibold">الصافي القابل للتوزيع</span>
          <span className="font-bold text-slate-900">{fmt(net)} ر.س</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">− نصيب مدارس الرواد</span>
          <span className="font-semibold text-slate-700">{fmt(L.school(ledger))} ر.س</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">− نصيب فريق فيض</span>
          <span className="font-semibold text-slate-700">{fmt(L.faid(ledger))} ر.س</span>
        </div>
      </div>

      <div className={`mt-4 rounded-xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap ${rest === 0 ? 'bg-green-50' : rest > 0 ? 'bg-amber-50' : 'bg-red-50'}`}>
        <div className="flex items-center gap-2 text-sm font-semibold">
          {rest === 0 ? <Check size={16} className="text-green-600" /> : <AlertTriangle size={16} className={rest > 0 ? 'text-amber-600' : 'text-red-600'} />}
          <span className={rest === 0 ? 'text-green-700' : rest > 0 ? 'text-amber-700' : 'text-red-700'}>
            {rest === 0 ? 'التوزيع مكتمل ومطابق' : rest > 0 ? `متبقي بدون توزيع: ${fmt(rest)} ر.س` : `التوزيع زائد عن الصافي بـ ${fmt(-rest)} ر.س`}
          </span>
        </div>
        {rest > 0 && !locked && (
          <button onClick={onDistributeRest} className="text-xs text-brand-700 font-semibold flex items-center gap-1 hover:underline">
            <Wand2 size={13} /> أضف الباقي لنصيب فيض
          </button>
        )}
      </div>

      {canTransfer && (
        <div className="mt-4 pt-4 border-t border-slate-100">
          {transfer ? (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm text-slate-600">
                <Badge tone="green">مُرحّل لفيض</Badge>
                <span className="mr-2">{fmt(transfer.amount)} ر.س{transfer.date ? ` - ${transfer.date}` : ''}</span>
              </div>
              <button onClick={onUndoTransfer} className="text-xs text-red-600 flex items-center gap-1 hover:underline">
                <RotateCcw size={13} /> إلغاء الترحيل
              </button>
            </div>
          ) : (
            <button onClick={onTransfer} disabled={L.faid(ledger) <= 0} className={btnPrimary + ' w-full'}>
              <Send size={15} /> ترحيل نصيب فيض ({fmt(L.faid(ledger))} ر.س) إلى رصيد فيض
            </button>
          )}
          {!transfer && L.faid(ledger) <= 0 && (
            <div className="text-xs text-slate-400 mt-2 text-center">سجّل نصيب فيض أولًا عشان تقدر ترحّله للرصيد.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* شعار فيض الرسمي — العلامة كاملة وعلامة الريشة وحدها، بالأبيض للخلفيات الداكنة. */

/** إطار الشاشة: عرض محدود يشبه الجوال، ويتمدّد على الشاشات الكبيرة. */
function Shell({ children, dark }) {
  return (
    <div dir="rtl" className={`min-h-screen flex flex-col ${dark ? 'bg-brand-900' : 'bg-[#F1F4F9]'}`} style={{ fontFamily: "'Tajawal', sans-serif" }}>
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col">{children}</div>
    </div>
  );
}

function PickHeader({ title, subtitle, onBack }) {
  return (
    <div className="px-5 pt-8 pb-6">
      {onBack && <button onClick={onBack} className="text-slate-400 mb-4 block"><ChevronLeft size={22} className="rotate-180" /></button>}
      <h1 className="text-2xl font-extrabold text-slate-800">{title}</h1>
      {subtitle && <div className="text-sm text-slate-400 mt-1">{subtitle}</div>}
    </div>
  );
}

/** كرت اختيار كبير (سنة، ترم، نوع برنامج، قسم). */
function PickCard({ icon: Icon, title, note, onClick, chevron }) {
  return (
    <button onClick={onClick} className="w-full bg-white rounded-2xl p-4 flex items-center gap-4 text-right hover:shadow-md transition-shadow border border-slate-100">
      <span className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><Icon size={21} /></span>
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-slate-800">{title}</span>
        {note && <span className="block text-xs text-slate-400 mt-0.5">{note}</span>}
      </span>
      {chevron && <ChevronLeft size={18} className="text-slate-300 shrink-0" />}
    </button>
  );
}

/**
 * شريط الدورة: مربّع لكل جزء، والأخير يمتلئ جزئيًا لأن الطالب يقف في نص
 * الجزء — والتطبيق يعرف وين بالضبط، فما نكذب عليه بمربع كامل أو فارغ.
 */
function CycleBar({ total, done }) {
  const per = PAGES_PER_PART;
  const n = Math.max(1, Math.ceil(total / per));
  return (
    <div className="flex gap-[3px] my-2">
      {Array.from({ length: n }, (_, i) => {
        const f = Math.max(0, Math.min(1, (done - i * per) / per));
        return (
          <span key={i} className="flex-1 h-4 rounded bg-slate-100 border border-slate-200 overflow-hidden relative">
            {f > 0 && <span className="absolute inset-y-0 right-0 bg-green-600 block" style={{ width: `${(f * 100).toFixed(0)}%` }} />}
          </span>
        );
      })}
    </div>
  );
}

/** أجزاء أو أوجه — الشيخ يقولها كما اعتاد، والتطبيق يحوّلها. */
function UnitPick({ value, onChange, className = '', label }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {label && <span className="text-[11px] text-slate-400">{label}</span>}
      <div className="flex gap-1 bg-slate-100 rounded-lg p-0.5">
        {[['parts', 'أجزاء'], ['pages', 'أوجه']].map(([v, l]) => (
          <button key={v} type="button" onClick={() => onChange(v)}
            className={`text-[11px] font-bold px-3 py-1.5 rounded-md transition-colors ${
              value === v ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'}`}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * أثر السجل: «أضافه فهد · عدّله عبدالله — قبل ٣ أيام».
 * سطر رمادي صغير تحت السجل، ما يزاحم محتواه ولا يختفي عن اللي يدوّره.
 */
function Trace({ item, className = '' }) {
  const text = traceText(item);
  if (!text) return null;
  const when = agoText(item.editedAt || item.addedAt);
  return (
    <div className={`text-[10.5px] text-slate-400 ${className}`}>
      {text}{when ? ` — ${when}` : ''}
    </div>
  );
}

/**
 * مربّع قسم في الرئيسية. الشبكة تتكيّف مع عدد الأقسام: مربّع واحد ما ينفرد
 * بعرض الشاشة كله (لذا max-w على المربّع نفسه)، ولا يتقزّم لما يكثرون.
 */
function SectionTile({ icon: Icon, title, note, onClick, badge = 0 }) {
  return (
    <button onClick={onClick}
      className="relative w-full max-w-[13.5rem] mx-auto aspect-square bg-white rounded-2xl border border-slate-100 px-3 py-4 flex flex-col items-center justify-center text-center hover:shadow-md transition-shadow">
      {/* النقطة الحمراء: ما يُطالَب به اليوم يُرى قبل أن يُبحث عنه */}
      {badge > 0 && (
        <span className="absolute top-2.5 left-2.5 min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center">{badge}</span>
      )}
      <span className="w-12 h-12 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center mb-2.5"><Icon size={23} /></span>
      <span className="block font-bold text-slate-800 text-sm leading-snug">{title}</span>
      {note && <span className="block text-[11px] text-slate-400 mt-1 leading-relaxed">{note}</span>}
    </button>
  );
}

/**
 * من أقام هذا: مسابقةً كانت أو دوريًّا أو قيميًّا.
 *
 * اثنان على الأكثر، **بلا أوّلَ وثانٍ** — ولولا ذلك لكتب كلٌّ صاحبَه ثانيًا
 * فعُدّت المسابقة الواحدة مرتين. ومن ساعدهم وليس له حسابٌ يُكتب اسمه، يظهر
 * في السجلّ والورقة ولا يُطالَب بتقرير: ما له حسابٌ يكتب منه.
 */
function SupervisorPicker({ users, value = [], helper = '', onChange, onHelper, label = 'المشرفون على إقامتها' }) {
  const staff = (users || []).filter((u) => u.status !== 'غير نشط');
  const on = (id) => value.includes(id);
  return (
    <>
      <Field label={label} hint={`اثنان على الأكثر من أصحاب الحسابات${value.length >= SUPERVISOR_MAX ? ' — وصلتَ الحدّ' : ''}.`}>
        <div className="flex flex-wrap gap-2">
          {staff.map((u) => (
            <button key={u.id} type="button" onClick={() => onChange(toggleSupervisor({ supervisors: value }, u.id).supervisors || [])}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${on(u.id) ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>
              {u.name}{on(u.id) ? ' ✕' : ''}
            </button>
          ))}
          {!staff.length && <span className="text-xs text-slate-400">ما فيه حسابات قادة بعد.</span>}
        </div>
      </Field>
      <Field label="ومن ساعدهم وليس له حساب — اختياري" hint="يظهر اسمه في السجلّ والورقة، ولا يُطالَب بتقرير.">
        <input className={inputCls} value={helper} onChange={(e) => onHelper(e.target.value)} placeholder="فيصل — متطوّع" />
      </Field>
    </>
  );
}

/** عدّاد + / − للأعداد (عدد الأسابيع، عدد الطلاب). */
function Stepper({ value, onChange, min = 1, max = 60 }) {
  const set = (v) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => set(Number(value || min) - 1)} className="w-11 h-11 rounded-xl bg-slate-100 text-slate-600 font-bold text-xl">−</button>
      <input type="number" value={value} onChange={(e) => set(Number(e.target.value))}
        className="flex-1 text-center text-xl font-extrabold text-slate-800 border border-slate-200 rounded-xl py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400" />
      <button type="button" onClick={() => set(Number(value || min) + 1)} className="w-11 h-11 rounded-xl bg-brand-600 text-white font-bold text-xl">+</button>
    </div>
  );
}

/** شرائح فلترة أفقية مع عدّاد لكل خيار. */
function FilterChips({ options, value, onChange }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button key={o.id} type="button" onClick={() => onChange(o.id)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              on ? 'bg-brand-700 text-white border-brand-700' : 'bg-white border-slate-200 text-slate-600'}`}>
            {o.label}
            {o.count != null && <span className={`mr-1.5 ${on ? 'text-brand-200' : 'text-slate-400'}`}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** وين راحت الفلوس: تجميع حسب البند وحسب المستفيد، مع نسبة كل واحد. */
function FaidAnalysis({ breakdown, onDrill }) {
  const [type, setType] = useState('مصروف');
  const projects = breakdown('project', type);
  const payees = breakdown('payee', type);
  const isExp = type === 'مصروف';
  const bar = isExp ? 'bg-red-400' : 'bg-green-500';
  const money = isExp ? 'text-red-600' : 'text-green-700';

  const Group = ({ title, hint, data: g, keyName }) => (
    <div className={cardCls}>
      <div className="text-sm font-semibold text-slate-700">{title}</div>
      <div className="text-xs text-slate-400 mt-0.5 mb-3">{hint}</div>
      {!g.rows.length ? (
        <div className="text-sm text-slate-400">ما فيه شي موسوم بعد. أضف البند أو المستفيد وأنت تسجّل العملية.</div>
      ) : (
        <div className="space-y-3">
          {g.rows.map((r) => (
            <button key={r.name} onClick={() => onDrill({ [keyName]: r.name, type })} className="w-full text-right group">
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="text-slate-700 font-medium group-hover:text-brand-700">{r.name}</span>
                <span className={`font-bold ${money}`}>{fmt(r.amount)} ر.س</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className={`h-full ${bar} rounded-full`} style={{ width: `${g.total ? (r.amount / g.total) * 100 : 0}%` }} />
              </div>
            </button>
          ))}
          {g.untagged > 0 && (
            <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-slate-50">
              <span>بدون تصنيف</span>
              <span>{fmt(g.untagged)} ر.س</span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      <FilterChips
        options={[{ id: 'مصروف', label: 'المصروفات' }, { id: 'إيراد', label: 'الإيرادات' }]}
        value={type} onChange={setType} />
      <Group title="حسب البند" hint="على وش انصرفت: برنامج خيركم، رواتب…" data={projects} keyName="project" />
      <Group title="حسب المستفيد" hint="مين استلمها خلال الترم" data={payees} keyName="payee" />
      <div className="text-xs text-slate-400 px-1">اضغط أي اسم عشان تشوف عملياته بالتفصيل.</div>
    </div>
  );
}

/** بنود سفرة بأسماء حرة (أكل، سكن…) مع مجموعها. */
/**
 * تقرير السفرة: نصٌّ للواتس وورقةٌ PDF.
 *
 * يرفعه صاحب الفريق لمن فوقه أو يحفظه: المالية، وحساب الشباب، ومصاريف كل يوم، وما أُعطيَه
 * كلٌّ منهم. وهو لك أنت والمسؤول، لا للمُدخِل.
 */
function TripReport({ trip }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const say2 = (t) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };
  const text = async () => {
    const body = tripReportText(trip);
    try {
      if (navigator.share) { await shareText({ title: `تقرير ${trip.name}`, text: body }); return; }
      await navigator.clipboard.writeText(body);
      say2('اننسخ التقرير، الصقه وين ما تبي');
    } catch { say2('ما قدر ينسخ. جرّب مرة ثانية.'); }
  };
  const sheet = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await paperSheet({
        sub: `${trip.name}${trip.closed ? ' · مقفلة' : ''}`, title: 'تقرير السفرة', date: trip.date || hijri(Date.now()),
        sections: tripSheetSections(trip), fileTitle: `تقرير ${trip.name}`,
      }, { logo: LOGO_MARK_WHITE, team: TEAM_NAME, stamp: hijri(Date.now()), fit: false });
      const how = await shareFile(blob, sheetFileName(trip.date || hijri(Date.now())), `تقرير ${trip.name}`);
      say2(how === 'downloaded' ? 'نزلت الورقة' : '');
    } catch { say2('ما قدرنا نجهّز الورقة. جرّب مرة ثانية.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5" data-testid="trip-report">
      <span className="text-sm font-semibold text-slate-700">تقرير السفرة</span>
      <span className="flex items-center gap-1.5">
        {msg && <span className="text-[11px] text-green-600">{msg}</span>}
        <button type="button" onClick={text} data-testid="trip-report-text" className="text-xs font-semibold text-brand-700 bg-brand-50 px-3 py-1.5 rounded-lg">نص</button>
        <button type="button" onClick={sheet} disabled={busy} data-testid="trip-report-pdf" className="text-xs font-semibold text-brand-700 bg-brand-50 px-3 py-1.5 rounded-lg disabled:opacity-50">{busy ? '…' : 'ورقة PDF'}</button>
      </span>
    </div>
  );
}

/**
 * حسابه هو: دفعتَ كذا، واستلمتَ كذا، وبقي لك كذا.
 *
 * يراه الدافع المربوط بحسابه، وما يصله من الخادم إلا ما يخصّه، فلا مجموع للسفرة ولا حساب غيره.
 */
function TripMyAccount({ balance, onReceive, received = [], onUndo }) {
  const { paid, settled, owed } = balance;
  // سطرٌ صغير: من يُدخِل في سوقٍ لا يريد بطاقةً تدفع زرّ الإضافة إلى أسفل الشاشة
  return (
    <div className="mb-3" data-testid="trip-my-account-wrap">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs" data-testid="trip-my-account">
        <span className="font-bold text-slate-700">حسابك</span>
        <span className="text-slate-500 tabular-nums">دفعتَ <b className="text-slate-800">{fmt(paid)}</b> · استلمتَ <b className="text-slate-800">{fmt(settled)}</b></span>
        <span className={`font-extrabold tabular-nums ${owed > 0 ? 'text-amber-700' : owed < 0 ? 'text-red-600' : 'text-green-700'}`}>
          {owed === 0 ? 'مسدَّد' : `${owed < 0 ? 'زيادة' : 'لك'} ${fmt(Math.abs(owed))}`}
        </span>
        {onReceive && (
          <button type="button" data-testid="trip-receive" onClick={() => onReceive(owed)}
            className="text-[11px] font-bold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-lg">+ سدّد لي</button>
        )}
      </div>
      {received.length > 0 && (
        <div className="mt-1.5 space-y-1 px-1">
          {received.map((x) => (
            <div key={x.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="min-w-0 truncate">سدّد لك <b className="text-slate-700">{fmt(x.amount)}</b>{x.how ? ` · ${x.how}` : ''}{x.note ? ' · 📝 نص الحوالة' : ''}
                {x.receipt && <a href={slipSrc(x.receipt)} target="_blank" rel="noreferrer" className="text-brand-700 mr-1.5">📎 الحوالة</a>}
              </span>
              {onUndo && <button type="button" onClick={() => onUndo(x.id)} aria-label="حذف" className="text-slate-300 hover:text-red-500 shrink-0"><Trash2 size={13} /></button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * من يدير هذه السفرة؟
 *
 * صاحب الفريق قد لا يسافر، فيختار حسابًا من حساباته يرى كل شيء في هذه السفرة وحدها
 * ويسجّل فيها. ولا يرى بها مال البرامج ولا فيض ولا سفرةً لم يُختر لها. وهذا لا يُمنح
 * من «الصلاحيات»: هناك اسمٌ عامٌّ لكل قسم، وهنا حسابٌ لسفرةٍ بعينها.
 */
function TripManagers({ trip, users, onChange }) {
  const [open, setOpen] = useState(false);
  const list = (users || []).filter((u) => u.role !== 'مدير' && u.status !== 'غير نشط');
  const managers = trip.managers || [];
  const entrants = trip.entrants || [];
  // مستوًى واحد لكل حساب: لا يراها، أو يُدخِل فقط، أو يدير
  const levelOf = (id) => (managers.includes(id) ? 'manage' : entrants.includes(id) ? 'enter' : 'none');
  const setLevel = (id, level) => onChange({
    managers: level === 'manage' ? [...managers.filter((x) => x !== id), id] : managers.filter((x) => x !== id),
    entrants: level === 'enter' ? [...entrants.filter((x) => x !== id), id] : entrants.filter((x) => x !== id),
  });
  const LABEL = { none: 'لا يراها', enter: 'يُدخِل فقط', manage: 'يدير' };
  const assigned = list.filter((u) => levelOf(u.id) !== 'none');
  return (
    <div className="mb-3" data-testid="trip-managers">
      {/* زرٌّ صغير: الشاشة طويلة بقائمة الحسابات كلها، فلا تُفتح إلا حين تُطلب */}
      <button type="button" data-testid="trip-managers-toggle" onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
        <span className="font-semibold text-slate-700">المشاركون في السفرة{assigned.length > 0 ? ` (${assigned.length})` : ''}</span>
        <span className="flex items-center gap-1.5 text-xs text-brand-700 font-semibold">{open ? 'إغلاق' : 'تعديل'} {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
      </button>
      {!open && assigned.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {assigned.map((u) => (
            <span key={u.id} className="text-[11px] bg-brand-50 text-brand-800 rounded-md px-2 py-1">{u.name || u.username} · {LABEL[levelOf(u.id)]}</span>
          ))}
        </div>
      )}
      {open && (
        <div className={cardCls + ' mt-2'}>
          <div className="text-[11px] text-slate-400 mb-2 leading-5">
            «يُدخِل فقط» يضيف باسمه ويرى ما أدخله وحده. «يدير» يرى كل شيء في هذه السفرة. غير ذلك لك وحدك.
          </div>
          {list.length === 0 ? (
            <div className="text-sm text-slate-400">ما عندك حسابات بعد. أضفها من الإعدادات ← المستخدمون.</div>
          ) : (
            <div className="divide-y divide-slate-50" data-testid="trip-managers-list">
              {list.map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-2 py-1.5" data-testid={`mgr-${u.username}`}>
                  <span className="text-sm text-slate-800 min-w-0 truncate">{u.name || u.username}</span>
                  <select data-testid={`sel-${u.username}`} value={levelOf(u.id)} onChange={(e) => setLevel(u.id, e.target.value)}
                    className={`shrink-0 rounded-lg border px-2 py-1.5 text-xs font-semibold ${levelOf(u.id) === 'none' ? 'border-slate-200 text-slate-500' : 'border-brand-600 bg-brand-600 text-white'}`}>
                    {Object.entries(LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}
          <div className="text-[11px] text-slate-400 mt-2">يتغيّر ما يراه الحساب عند تحديثه التالي.</div>
        </div>
      )}
    </div>
  );
}

/**
 * الحساب مع الشباب: كم دفع كل واحدٍ من جيبه، وكم أُعطي، وكم بقي له.
 *
 * يحاسبهم صاحب الفريق بعد كل يومٍ أو بعد فترة، فالتسوية تُسجَّل وقت ما تقع
 * وتنقص الباقي، والمصروف نفسه يبقى في السفرة كما هو.
 */
function TripCrew({ trip, readOnly, onSettle, onAddPerson, onRemoveSettlement }) {
  const [name, setName] = useState('');
  const rows = tripBalances(trip);
  const owed = tripOwedTotal(trip);
  const settlements = trip.settlements || [];
  return (
    <div className={cardCls} data-testid="trip-crew">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="text-sm font-semibold text-slate-700">الحساب مع الشباب</div>
          <div className="text-xs text-slate-400 mt-0.5">من دفع من جيبه وكم بقي له عليك.</div>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-3 mb-3 flex items-center justify-between">
          <span className="text-xs text-amber-900">الباقي عليك لكل الشباب</span>
          <span className="font-extrabold text-amber-900 tabular-nums">{fmt(owed)} ر.س</span>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="text-sm text-slate-400 mb-3">اختر من دفع (العلوان، تركي، أبو فارس) عند إضافة مصروف، أو أضف اسمًا.</div>
      ) : (
        <div className="space-y-2 mb-3">
          {rows.map((b) => (
            <div key={b.name} className="border border-slate-100 rounded-xl p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800">{b.name}</span>
                <span className={`text-lg font-extrabold tabular-nums ${b.owed > 0 ? 'text-amber-700' : b.owed < 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {b.owed > 0 ? `له ${fmt(b.owed)}` : b.owed < 0 ? `زيادة ${fmt(-b.owed)}` : 'مسدَّد'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">دفع {fmt(b.paid)} · أُعطي {fmt(b.settled)}</div>
              <div className="flex flex-wrap gap-2">
                {!readOnly && b.owed > 0 && (
                  <button onClick={() => onSettle(b.name, b.owed)} className="mt-2 text-xs font-bold text-white bg-brand-600 px-3 py-2 rounded-lg">سدّدت له</button>
                )}
              </div>
              {!readOnly && b.owed <= 0 && b.paid === 0 && (
                <button onClick={() => onSettle(b.name, 0)} className="mt-2 text-xs font-semibold text-brand-700 bg-brand-50 px-3 py-2 rounded-lg">سلفة</button>
              )}
            </div>
          ))}
        </div>
      )}

      {!readOnly && (
        <div className="flex gap-2">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم من معك في السفرة" />
          <button onClick={() => { onAddPerson(name); setName(''); }} className="text-xs font-bold text-brand-700 bg-brand-50 px-4 rounded-lg shrink-0">إضافة</button>
        </div>
      )}

      {settlements.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-500 mb-2">ما أعطيته لهم</div>
          <div className="space-y-1.5">
            {settlements.map((x) => (
              <div key={x.id}>
              <div className="flex items-center justify-between text-sm gap-2">
                <span className="text-slate-700 min-w-0 truncate">{x.person}{x.how ? ` · ${x.how}` : ''}{x.date ? ` · ${x.date}` : ''}{x.note && !x.self ? ` · ${x.note}` : ''}
                  {x.self && <span className="text-[10px] font-bold text-amber-700 bg-amber-50 rounded px-1.5 py-0.5 mr-1.5" data-testid={`self-${x.id}`}>سجّله بنفسه</span>}
                  {x.receipt && <a href={slipSrc(x.receipt)} target="_blank" rel="noreferrer" data-testid={`slip-${x.id}`} className="text-brand-700 mr-1.5 text-xs">📎 الحوالة</a>}</span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold text-slate-800">{fmt(x.amount)} ر.س</span>
                  {!readOnly && <button onClick={() => onRemoveSettlement(x.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={14} /></button>}
                </span>
              </div>
              {x.self && x.note && (
                <div className="mt-1 mb-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] leading-5 text-slate-500 whitespace-pre-wrap break-words" data-testid={`proof-${x.id}`}>{x.note}</div>
              )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** مصاريف كل يوم: المجموع، وتحته كل نوع (فطور، غداء، ماء…). */
function TripDays({ trip }) {
  const days = tripDays(trip);
  const cats = tripCats(trip);
  if (!days.length) return null;
  return (
    <div className={cardCls} data-testid="trip-days">
      <div className="text-sm font-semibold text-slate-700">مصاريف الأيام</div>
      <div className="text-xs text-slate-400 mt-0.5 mb-3">كم صُرف كل يوم، وعلى ماذا.</div>
      <div className="space-y-2.5">
        {days.map((d) => (
          <div key={d.day} className="border border-slate-100 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">{d.day}</span>
              <span className="font-extrabold text-red-600 tabular-nums">{fmt(d.total)} ر.س</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {Object.entries(d.cats).map(([c, v]) => (
                <span key={c} className="text-[11px] bg-slate-50 text-slate-600 rounded-md px-2 py-1">
                  {c} {fmt(v)}
                  {d.subs?.[c] && <span className="text-slate-400"> ({Object.entries(d.subs[c]).map(([k, n]) => `${k} ${fmt(n)}`).join(' · ')})</span>}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      {cats.length > 1 && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-500 mb-2">للسفرة كلها</div>
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => (
              <span key={c.cat} className="text-[11px] bg-brand-50 text-brand-800 rounded-md px-2 py-1">{c.cat} {fmt(c.total)}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TripItems({ title, subtitle, items, tone, onAdd, onRemove, onEdit, canTouch, users }) {
  const list = items || [];
  const total = sumAmt(list);
  const color = tone === 'red' ? 'text-red-600' : 'text-green-600';
  return (
    <div className={cardCls}>
      <div className="flex items-start justify-between mb-3 gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-700">{title}</div>
          <div className="text-xs text-slate-400 mt-0.5">{subtitle}</div>
        </div>
        {onAdd && (
          <button onClick={onAdd} className="text-xs text-brand-700 font-semibold flex items-center gap-1 shrink-0 bg-brand-50 px-3 py-1.5 rounded-lg">
            <Plus size={14} /> إضافة
          </button>
        )}
      </div>
      {!list.length ? (
        <div className="text-sm text-slate-400">ما فيه بنود بعد.</div>
      ) : (
        <div className="space-y-2">
          {list.map((it) => (
            <div key={it.id} className="flex items-center justify-between text-sm border-b border-slate-50 pb-2 gap-2">
              <span className="min-w-0">
                <span className="text-slate-700 font-medium block truncate">{it.name}</span>
                {(it.day || it.cat || it.paidBy || it.by || it.edited || it.part) && (
                  <span className="text-[11px] text-slate-400 block truncate">
                    {[it.day, it.cat, it.paidBy ? `دفع ${it.paidBy}` : '',
                      // من سجّله غير من دفعه: قد يسجّل المقوشي أن العلوان دفع
                      it.by && users ? `أدخله ${(users.find((u) => u.id === it.by) || {}).name || ''}`.trim() : '',
                      it.part ? `جزء ${it.part}` : '',
                      it.edited ? 'عُدّل' : ''].filter(Boolean).join(' · ')}
                  </span>
                )}
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className={`font-semibold ${color}`}>{fmt(it.amount)} ر.س</span>
                {onEdit && (!canTouch || canTouch(it)) && <button onClick={() => onEdit(it)} data-testid={`edit-${it.id}`} className="text-slate-300 hover:text-brand-600"><Pencil size={14} /></button>}
                {onRemove && (!canTouch || canTouch(it)) && <button onClick={() => onRemove(it.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={14} /></button>}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between text-sm pt-1">
            <span className="text-slate-500 font-medium">الإجمالي</span>
            <span className="font-bold text-slate-800">{fmt(total)} ر.س</span>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3">
      <span className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><Icon size={18} /></span>
      <span className="text-sm text-slate-500 flex-1">{label}</span>
      <span className="font-bold text-slate-800">{value}</span>
    </div>
  );
}

function MiniStat({ label, value, icon: Icon, tone = 'brand' }) {
  const tones = { brand: 'text-brand-700 bg-brand-50', green: 'text-green-700 bg-green-50', red: 'text-red-600 bg-red-50' };
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-4">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2 ${tones[tone]}`}><Icon size={17} /></span>
      <div className="text-lg font-extrabold text-slate-800 truncate">{value}</div>
      <div className="text-[11px] text-slate-400">{label}</div>
    </div>
  );
}

function NavItem({ id, label, icon: Icon, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${active ? 'bg-white text-brand-700' : 'text-brand-100 hover:bg-brand-800/50'}`}
    >
      <Icon size={18} />
      {label}
    </button>
  );
}

function Breadcrumb({ items }) {
  return (
    <div className="flex items-center gap-1.5 text-sm text-slate-400 mb-1 flex-wrap">
      {items.map((it, i) => (
        <React.Fragment key={i}>
          {i > 0 && <ChevronLeft size={14} />}
          <span className={i === items.length - 1 ? 'text-slate-700 font-semibold' : 'hover:text-slate-600 cursor-pointer'} onClick={it.onClick}>{it.label}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

function Tabs({ tabs, value, onChange }) {
  return (
    // تلتف لسطر ثانٍ بدل ما يختفي تبويب برّا الشاشة على الجوال
    <div className="flex flex-wrap gap-1 bg-white rounded-xl p-1 border border-slate-100 mb-5 w-full sm:w-fit">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`px-3 sm:px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${value === t.id ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* --------------------------------- التطبيق --------------------------------- */

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('home');
  const [selectedProgramId, setSelectedProgramId] = useState(null);
  const [selectedWeekId, setSelectedWeekId] = useState(null);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [selectedCompId, setSelectedCompId] = useState(null);
  // النادي: المسابقات · الدوري · سؤال اليوم
  const [clubTab, setClubTab] = useState('comps');
  const [selectedTourId, setSelectedTourId] = useState(null);
  const [selectedQId, setSelectedQId] = useState(null);
  /**
   * عدّاد فتحات الروابط: يجي من الخادم مع كل مزامنة، وما يُحفظ في البيانات.
   * فهو خبرٌ عن الرابط لا جزءٌ منه — ولو دخل البيانات لصار يُدفع ويُدمَج
   * ويتعارض بلا سبب.
   */
  const [visits, setVisits] = useState({});
  // أرقام آخر من سجّل — تُجلب بالضغط، فما تنزل مع كل مزامنة بلا حاجة
  const [signupLog, setSignupLog] = useState(null);
  const [selectedGuardianId, setSelectedGuardianId] = useState(null);
  /** الطالب الذي ذهب وليُّ أمره — يُفتح وحده، فما يبقى محبوسًا في القائمة. */
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [guardianSearch, setGuardianSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('الكل');  // تصفية المشتركين بحالتهم
  const [guardianMissingOnly, setGuardianMissingOnly] = useState(false); // بلا وليّ أمر فقط
  const [tripScope, setTripScope] = useState('term');       // سفرات الموسم أو كلها
  const [hideMoney, setHideMoney] = useState(readHideMoney);  // طمس أرقام فيض على هذا الجهاز
  useEffect(() => { writeHideMoney(hideMoney); }, [hideMoney]);
  const [selectedKhayrSessionId, setSelectedKhayrSessionId] = useState(null);
  const [selectedKhayrStudentId, setSelectedKhayrStudentId] = useState(null);
  const [khayrTab, setKhayrTab] = useState('report');   // التقرير · الجلسات · الطلاب
  const [khayrScope, setKhayrScope] = useState('term');  // هذا الموسم أو كلها
  const [khayrMsg, setKhayrMsg] = useState('');
  // رسمُ الورقة يأخذ وقتًا على الجوّال، فالزرّ يُقفل حتى تخرج — وإلا خرجت مرتين
  const [khayrBusy, setKhayrBusy] = useState('');
  const [weekTab, setWeekTab] = useState('finance');
  const [programTab, setProgramTab] = useState('days');
  // البرنامج اللي فُتحت له خانات «مكان ثاني». معرّفٌ لا `true` عشان ما تبقى
  // مفتوحة على البرنامج اللي بعده وهي فاضية.
  const [ownPlace, setOwnPlace] = useState('');
  const [recBusy, setRecBusy] = useState('');   // المشترك الذي يُجهَّز إيصاله الآن
  const [settingsTab, setSettingsTab] = useState('users');
  const [setupLevel, setSetupLevel] = useState('الكل');
  const [payFilter, setPayFilter] = useState('all');   // فلترة الطلاب حسب طريقة الدفع
  const [faidFilter, setFaidFilter] = useState('الكل'); // فلترة عمليات فيض حسب النوع
  const [faidScope, setFaidScope] = useState('term');    // موسمك، كل المواسم، أو بلا موسم
  const [unpaidScope, setUnpaidScope] = useState('term'); // «ما دفع»: هذا الموسم أو كلها
  const [scopeOpen, setScopeOpen] = useState([]);        // البرامج المفتوحة في قائمة أيام القائد
  const [scopeQuery, setScopeQuery] = useState('');
  const [scopeOld, setScopeOld] = useState(false);       // يعرض مواسم سابقة كذلك
  const [faidTab, setFaidTab] = useState('txns');        // العمليات أو التحليل
  const [faidProject, setFaidProject] = useState('');    // فلترة ببند معيّن
  const [faidPayee, setFaidPayee] = useState('');        // فلترة بمستفيد معيّن
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  /** أي يومٍ يُكتب تقريرُه الآن، وما كُتب فيه قبل الإرسال. */
  const [reportDay, setReportDay] = useState('');
  const [draft, setDraft] = useState(null);
  /**
   * حال إشعار الجوّال عند هذا الجهاز.
   *
   * ويُقرأ مرةً عند الفتح: من المتصفح نفسه (أذنَ أو منع) ومن الاشتراك
   * القائم. ولا يُسأل الخادم عنه — الجهازُ أدرى بنفسه.
   */
  const [push, setPush] = useState({ status: 'unsupported', busy: false, why: '' });
  /**
   * من فعّل إشعاراته من الفريق — يُسأل عنه الخادم بضغطة، فلا يُثقل كل فتحة.
   *
   * ومعه متى قُرئ وهل تعثّرت القراءة: الزرّ كان يصمت في الحالتين — يقرأ
   * فيجد ما وجده أولَ مرة فلا يتغيّر شيءٌ في الشاشة، أو ينقطع النداء فيُكتب
   * «ما فعّلها أحد» وهو خبرٌ كاذب. فلا يُعرف: أحدّثَ ولم يجدّ جديد، أم ما
   * وصل الخادمَ أصلًا؟
   */
  const [pushWho, setPushWho] = useState(null);
  const [pushWhoAt, setPushWhoAt] = useState(0);
  const [pushWhoBusy, setPushWhoBusy] = useState(false);
  const [pushWhoErr, setPushWhoErr] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [search, setSearch] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [stage, setStage] = useState('splash'); // splash → login → year → term → app
  const [savedAt, setSavedAt] = useState(null); // وقت آخر حفظ تلقائي
  const [backup, setBackup] = useState({ status: null, busy: false, msg: '' }); // حالة النسخ التلقائي
  const [staleBuild, setStaleBuild] = useState(false); // فيه نسخة أحدث على الخادم
  const [theme, setTheme] = useState(readTheme);       // فاتح أو داكن — لهذا الجهاز وحده
  useEffect(() => { applyTheme(theme); writeTheme(theme); }, [theme]);
  const [loginError, setLoginError] = useState('');

  /** نقارن نسختنا بالمنشورة عند الفتح وكل ما رجع للتطبيق، وكل خمس دقائق. */
  useEffect(() => {
    let alive = true;
    const check = async () => {
      const published = await publishedBuild();
      if (alive && isStale(runningBuild(), published)) setStaleBuild(true);
    };
    check();
    const t = setInterval(check, 5 * 60 * 1000);
    const onFocus = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onFocus);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', onFocus); };
  }, []);

  useEffect(() => {
    if (!savedAt) return;
    const t = setTimeout(() => setSavedAt(null), 2000);
    return () => clearTimeout(t);
  }, [savedAt]);

  /** تبديل الموسم يرجّع شاشة فيض لموسمها: تدخل الترم فتشوف إيراده هو. */
  useEffect(() => { setFaidScope('term'); }, [data?.currentYear, data?.currentTerm]);

  /* ------------------------------- المزامنة ------------------------------- */
  /**
   * وضعان: `cloud` — البيانات على الخادم ويتشاركها الفريق كله؛ و`local` — احتياطي
   * لما يكون الخادم غير متاح، فالتطبيق يظل يشتغل على هذا الجهاز وحده.
   */
  const [cloudMode, setCloudMode] = useState('checking'); // checking | cloud | local
  const [cloudInit, setCloudInit] = useState(false);      // هل أُنشئ حساب المدير الأول؟
  const [syncState, setSyncState] = useState('idle');     // idle | saving | offline
  useEffect(() => {
    let dead = false;
    (async () => {
      const env = readEnv();
      const sub = env.supported ? await currentSub() : null;
      if (!dead) setPush((p) => ({ ...p, status: pushStatus({ ...env, subscribed: Boolean(sub) }) }));
    })();
    return () => { dead = true; };
  }, []);

  const sess = useRef({ token: null, username: '' });
  const revRef = useRef(0);
  const baseRef = useRef(null);   // آخر نسخة متفق عليها مع الخادم — مرجع الدمج
  const queueRef = useRef(null);  // آخر حالة تنتظر الحفظ
  /** هل دخلنا المشارك سفرته مباشرةً في هذه الجلسة؟ وما بطاقات رئيسيته؟ (يُحدَّث عند الرسم) */
  const landedRef = useRef(false);
  const tilesRef = useRef([]);
  const busyRef = useRef(false);
  const cloudOn = cloudMode === 'cloud';

  /**
   * إصلاحُ اشتراكٍ ضاع وإذنُه قائم — بلا ضغطةٍ من صاحبه.
   *
   * كان «تحديث» يُلغي عاملَ الخدمة فيموت الاشتراكُ معه، فيعود القائدُ يجد
   * «فعّلها» بعد كلّ نشرة. أُصلح المصدرُ في `hardReload`، وهذا يُصلح من
   * انكسر عنده قبلَ الإصلاح: يُعاد اشتراكُه أولَ ما يفتح التطبيق.
   *
   * ولا يُسأل ولا يُزعَج: من أَذِن مرةً لا يعرض له المتصفّح شيئًا، ومن لم
   * يأذن أو منع لا يُمسّ قرارُه.
   */
  useEffect(() => {
    if (!cloudOn || !currentUser || !sess.current.token) return undefined;
    let dead = false;
    (async () => {
      const k = await api('push_key', { token: sess.current.token });
      if (dead || !k.body?.key) return;
      const healed = await healPush({
        key: k.body.key,
        send: (sub) => api('push_sub', { token: sess.current.token, sub }),
      });
      if (healed && !dead) setPush((p) => ({ ...p, status: pushStatus({ ...readEnv(), subscribed: true }) }));
    })();
    return () => { dead = true; };
  }, [cloudOn, currentUser?.id]);

  /** تبنّي نسخة جاية من الخادم كما هي. */
  const adopt = useCallback((serverData, rev) => {
    revRef.current = Number(rev) || 0;
    baseRef.current = clone(serverData);
    setData(migrate(clone(serverData)));
    /**
     * صلاحياتُ من هو داخلٌ تتحدّث مع كل سحب: كانت تُقرأ مرةً عند الدخول وحدها، فمن عدّل له المدير يومًا أو صلاحيةً
     * ما يطلع له شيءٌ حتى يخرج ويدخل (وقع: مسجّل حضورٍ أُسند له يومٌ فلم يظهر له البرنامج).
     */
    const name = String(sess.current?.username || '').toLowerCase();
    if (name) {
      const me = (serverData?.users || []).find((u) => (u.username || '').toLowerCase() === name);
      if (me) setCurrentUser((old) => (old && JSON.stringify(old) === JSON.stringify(me) ? old : me));
    }
  }, []);

  /**
   * تعديل انقطع عنه النت وأُقفلت الصفحة قبل ما يُحفظ: ندمجه فوق نسخة الخادم
   * ونرسله. لصاحبه فقط — ما ننقل تعديل مستخدم لحساب مستخدم ثاني.
   */
  const resumePending = useCallback((serverData, username) => {
    const pend = readPending();
    if (!pend?.local || pend.username !== username) { clearPending(); return null; }
    const merged = merge3(pend.base, pend.local, serverData);
    queueRef.current = merged;
    return merged;
  }, []);

  useEffect(() => {
    (async () => {
      const st = await api('status');
      if (!st.ok) {
        // ما فيه خادم (تشغيل محلي أو انقطاع): نرجع للتخزين في المتصفح
        setCloudMode('local');
        const raw = await storage.get(STORAGE_KEY);
        try { setData(migrate(raw ? JSON.parse(raw) : defaultData())); } catch { setData(defaultData()); }
        setLoading(false);
        return;
      }
      setCloudMode('cloud');
      setCloudInit(Boolean(st.body?.initialized));

      const saved = readSession();
      if (st.body?.initialized && saved?.token) {
        const r = await api('pull', { token: saved.token, sinceRev: -1 });
        if (r.body?.visits) setVisits(r.body.visits);
        if (r.status === 200 && r.body?.data) {
          sess.current = { token: saved.token, username: saved.username };
          adopt(r.body.data, r.body.rev);
          const pending = resumePending(r.body.data, saved.username);
          if (pending) setData(migrate(clone(pending)));
          const me = ((pending || r.body.data).users || []).find((u) => (u.username || '').toLowerCase() === String(saved.username).toLowerCase());
          if (me) setCurrentUser(me);
          setLoading(false);
          return;
        }
        clearSession(); // التوكن انتهى أو الحساب عُطّل
      }
      // قبل الدخول ما عندنا بيانات — نبدأ بهيكل فاضي عشان تطلع شاشة الدخول
      setData(defaultData());
      setLoading(false);
    })();
  }, [adopt]);

  /**
   * يدفع آخر حالة للخادم، ويدمج لو أحد ثاني سبقنا.
   *
   * **قاعدةٌ لا تُخرق: الحمولة ونسختُها ورقمُها ثلاثةٌ تتقدّم معًا.**
   *
   * كان الرقم يتقدّم وحده: يجي التعارض فنأخذ منه رقم الخادم الجديد، ثم تُرمى
   * الحمولةُ المدموجة إن كان صاحب الجهاز عدّل شيئًا أثناء الإرسال — فيبقى
   * عندنا رقمُ اليوم وبياناتُ أمس. فترسل الحفظةُ التالية رقمًا مطابقًا وحمولةً
   * لا تعرف ما جدّ، فيقبلها الخادم ويمحو به ما لم نره: تسجيلَ وليّ أمرٍ بيده
   * إيصاله، أو سؤالًا نُشر على الأولاد.
   *
   * فالآن: ما نفرّغ الطابور إلا بعد قبول الخادم، ونتيجةُ الدمج تعود إلى
   * الطابور نفسه — فالحمولة التي تُرسل هي دائمًا المبنيّة على `baseRef` عند
   * `revRef`، مهما تعثّرت الشبكة ومهما عدّل صاحب الجهاز في أثنائها.
   */
  const flush = useCallback(async () => {
    if (busyRef.current || !queueRef.current || !sess.current.token) return;
    busyRef.current = true;
    setSyncState('saving');
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        // نقرأه في كل محاولة: تعديلٌ صار أثناء الإرسال يلحق بها، ولا يُرمى
        const payload = queueRef.current;
        const r = await api('push', { token: sess.current.token, baseRev: revRef.current, data: payload });
        if (r.status === 200) {
          if (r.body?.visits) setVisits(r.body.visits);
          /**
           * توكنٌ جديد مع الحفظة: بدّلتَ كلمتك بيدك، فماتت جلساتُك كلها —
           * وجهازُك منها. فيُعطى بدلًا منه هنا، فتكمل ما بدأتَ بدل أن تُطرد
           * ونصفُ حفظتك على الشاشة.
           */
          if (r.body?.token) {
            sess.current = { ...sess.current, token: r.body.token };
            writeSession({ ...readSession(), token: r.body.token });
          }
          revRef.current = r.body.rev;
          baseRef.current = clone(payload);
          /**
           * ما نرجّع النسخة المرسلة على الشاشة إلا إذا ما صار تعديل بعدها.
           * وإلا، اللي يكتب جملة يشوف حروفه تنمسح: كل حفظ يرجّعه للحظة انطلاقه.
           */
          if (queueRef.current === payload) {
            queueRef.current = null;
            clearPending();
            setData(payload);
          }
          setSavedAt(Date.now());
          setSyncState('idle');
          break;
        }
        if (r.status === 409 && r.body?.data) {
          // أحد حفظ قبلي: أدمج شغلي فوق نسخته بدل ما أطمسها — والنتيجة في
          // الطابور، لا في متغيّرٍ عابر يضيع لو تعثّرت المحاولة الجاية
          const merged = merge3(baseRef.current, queueRef.current, r.body.data);
          queueRef.current = merged;
          baseRef.current = clone(r.body.data);
          revRef.current = r.body.rev;
          // والشاشة تتبع الطابور: وإلا بُنيت الحفظة الجاية على نسخةٍ ماتت
          setData(migrate(clone(merged)));
          continue;
        }
        if (r.status === 401) { clearSession(); sess.current = { token: null, username: '' }; setCurrentUser(null); setSyncState('idle'); break; }
        throw new Error('push_failed');
      }
    } catch {
      // ما وصل: نحتفظ بالتعديل في الجهاز ونعيد المحاولة — حتى لو أُقفلت الصفحة.
      // والطابور ما فُرّغ، فما نحتاج نستعيده — ومعه نسختُه التي بُني عليها
      writePending(sess.current.username, baseRef.current, queueRef.current);
      setSyncState('offline');
    } finally {
      busyRef.current = false;
    }
  }, []);

  /**
   * سحب تعديلات الزملاء + إعادة محاولة الحفظ المعلّق.
   *
   * السؤال كل ٧ ثوانٍ بلا توقف كان يكلّف ٥١٤ طلبًا في الساعة لكل جهاز — حتى
   * والجوال في الجيب وشاشته مقفلة وما أحد يقرأ ولا يعدّل. فصار السؤال يتبع
   * صاحبه: سريع وهو شغّال، ويتباطأ لما يسكن، ويتوقف لما تُقفل الشاشة —
   * ويرجع فورًا بأول لمسة أو أول فتحة، فيسحب قبل ما يشوف الشاشة.
   */
  const lastTouch = useRef(Date.now());
  useEffect(() => {
    if (!cloudOn || !sess.current.token) return undefined;
    let alive = true;
    let timer = null;

    const pull = async () => {
      if (!alive) return;
      if (queueRef.current) { flush(); return; }
      if (busyRef.current) return;
      const r = await api('pull', { token: sess.current.token, sinceRev: revRef.current });
      if (!alive) return;
      if (r.body?.visits) setVisits(r.body.visits);
      if (r.status === 200 && r.body?.data) { adopt(r.body.data, r.body.rev); setSyncState('idle'); }
      else if (r.status === 200) setSyncState('idle');
      else if (r.status === 0) setSyncState('offline');
    };

    const stop = () => { clearTimeout(timer); timer = null; };
    const schedule = () => {
      stop();
      if (!alive || document.visibilityState !== 'visible') return;
      const wait = pollDelay(Date.now() - lastTouch.current);
      // صفر = سكون طويل، فما نجدول شيئًا وننتظر لمسته
      if (wait) timer = setTimeout(tick, wait);
    };
    async function tick() { await pull(); schedule(); }

    /** رجوع من غفلة: نسحب في نفس اللحظة ثم نستأنف الإيقاع السريع. */
    const wake = () => { lastTouch.current = Date.now(); pull(); schedule(); };
    const onTouch = () => {
      const asleep = timer === null;
      lastTouch.current = Date.now();
      // ما نعيد الجدولة مع كل لمسة، وإلا صار التمرير المستمر يؤجّل السحب أبدًا
      if (asleep) wake();
    };
    const onVisible = () => (document.visibilityState === 'visible' ? wake() : stop());

    document.addEventListener('visibilitychange', onVisible);
    document.addEventListener('pointerdown', onTouch, { passive: true });
    document.addEventListener('keydown', onTouch);
    schedule();
    return () => {
      alive = false;
      stop();
      document.removeEventListener('visibilitychange', onVisible);
      document.removeEventListener('pointerdown', onTouch);
      document.removeEventListener('keydown', onTouch);
    };
  }, [cloudOn, currentUser, flush, adopt]);

  /** حفظ تلقائي: كل تعديل ينحفظ فورًا، ما فيه زر حفظ. */
  // حالة النسخ التلقائي تُجلب أول ما تُفتح شاشتها، لا مع كل تشغيل
  useEffect(() => {
    if (settingsTab !== 'backup' || !cloudOn || !sess.current.token) return;
    (async () => {
      const r = await api('backup_info', { token: sess.current.token });
      if (r.status === 200) setBackup((b) => ({ ...b, status: r.body.status }));
    })();
  }, [settingsTab, cloudOn]);

  const save = useCallback(async (next) => {
    setData(next);
    if (!cloudOn) {
      await storage.set(STORAGE_KEY, JSON.stringify(next));
      setSavedAt(Date.now());
      return;
    }
    queueRef.current = next;
    flush();
  }, [cloudOn, flush]);

  /**
   * حفظ الكتابة: يظهر على الشاشة فورًا، ويرحل للخادم بعد ما تهدأ اليد.
   * بدونه نرسل حفظًا كاملًا مع كل حرف — إرهاق للشبكة وللرصيد بلا فائدة.
   */
  const typeTimer = useRef(null);
  const saveTyping = useCallback((next) => {
    setData(next);
    clearTimeout(typeTimer.current);
    typeTimer.current = setTimeout(() => {
      if (!cloudOn) { storage.set(STORAGE_KEY, JSON.stringify(next)); setSavedAt(Date.now()); return; }
      queueRef.current = next;
      flush();
    }, 700);
  }, [cloudOn, flush]);

  /**
   * المشارك في سفرةٍ يدخل سفرته مباشرةً: بلا رئيسيةٍ ولا ضغطة.
   *
   * من لا يملك «السفرات» ولا رئيسيته فيها غير بطاقتها، فما له في الرئيسية شغل: يفتح التطبيق فتظهر
   * سفرته المفتوحة. ومن عنده غيرها يبقى في رئيسيته، فلا نخفي عنه شيئًا. ومرةً واحدة في الجلسة: إذا
   * رجع إلى الرئيسية بيده فلا نعيده قسرًا.
   *
   * وهذا قبل `if (loading || !data)` لأنه خطّاف، فلا يأتي بعد رجوعٍ مبكّر.
   */
  useEffect(() => {
    if (stage !== 'app') { landedRef.current = false; return; }
    if (landedRef.current || view !== 'home' || !data || !currentUser) return;
    if (currentUser.role === 'مدير' || (currentUser.permissions || []).includes('السفرات')) return;
    const only = tilesRef.current.length > 0 && tilesRef.current.every((id) => id === 'trips');
    if (!only) return;
    const open = (data.trips || []).filter((t) => !t.closed);
    if (!open.length) return;
    landedRef.current = true;
    if (open.length === 1) { setSelectedTripId(open[0].id); setView('tripDetail'); } else setView('trips');
  }, [stage, view, data, currentUser]);

  if (loading || !data) {
    return <div dir="rtl" className="min-h-screen flex items-center justify-center text-slate-400" style={{ fontFamily: "'Tajawal', sans-serif" }}>جاري التحميل...</div>;
  }

  const termKey = `${data.currentYear}-${data.currentTerm}`;
  /** كل المواسم الممكنة من الأحدث للأقدم، وفيها أي موسم قديم لسه له برامج. */
  const seasonKeys = (() => {
    const all = new Set(data.programs.map((p) => p.termKey).filter(Boolean));
    for (const y of data.years) for (const t of data.terms) all.add(`${y}-${t}`);
    return [...all].sort((a, b) => {
      const x = parseTermKey(a), y = parseTermKey(b);
      return (Number(y.year) || 0) - (Number(x.year) || 0)
        || data.terms.indexOf(y.term) - data.terms.indexOf(x.term);
    });
  })();
  const allTermPrograms = data.programs.filter((p) => p.termKey === termKey);
  const program = data.programs.find((p) => p.id === selectedProgramId);
  const week = program?.weeks.find((w) => w.id === selectedWeekId);
  const trip = data.trips.find((t) => t.id === selectedTripId);
  /** السفرات في النطاق المعروض: موسمك، أو كلها، أو اللي بلا موسم عشان تحدّده. */
  const tripsInScope = data.trips.filter((t) => (tripScope === 'all' ? true
    : tripScope === 'none' ? !t.termKey : t.termKey === termKey));
  const competition = data.competitions.find((c) => c.id === selectedCompId);
  const tournament = (data.tournaments || []).find((t) => t.id === selectedTourId);
  const question = (data.questions || []).find((q) => q.id === selectedQId);
  const isGrouped = program?.type === 'مجمع';

  /** الدفتر المالي الفعّال + مرجعه: البرنامج المجمّع يحسب على مستوى البرنامج، والمنفصل على مستوى الأسبوع. */
  const activeLedger = isGrouped ? program : week;
  const activeRef = isGrouped
    ? { kind: 'program', programId: program?.id }
    : { kind: 'week', programId: program?.id, weekId: week?.id };
  const ledgerLocked = (isGrouped ? program?.status : week?.status) === 'مغلق';

  /* ------------------------------ حسابات فيض ------------------------------ */
  /**
   * التحويل للاستثمار حركة داخلية: الفلوس تطلع من الحساب فينقص رصيده، لكنها
   * ما هي مصروفًا ولا إيرادًا — فما تدخل «إجمالي المصروفات» ولا التقارير،
   * وإلا صار الادخار يبان كأنه صرف.
   */
  const isInvestmentMove = (a) => a.kind === 'investment';
  /**
   * رصيد افتتاحي: ما كان في الحساب أو في الاستثمار قبل التطبيق.
   *
   * لو أدخلناه إيرادًا عاديًا، قال تقرير الترم إنك حصّلت ما لم تحصّله، وبقيت
   * مقارنة المواسم غلطًا للأبد. فهو يزيد الرصيد ولا يدخل حساب موسم.
   */
  const isOpening = (a) => a.kind === 'opening' || a.kind === 'openInvest';

  /** مبلغ للعرض: يُطمس لو المستخدم أخفى الأرقام، وتبقى العمليات تحت مقروءة. */
  const riyal = (n) => (hideMoney ? '••••' : `${fmt(n)} ر.س`);

  /**
   * الرصيد لا موسم له: الفلوس اللي في الحساب موجودة مهما بدّلت الترم، فيُحسب
   * من العمليات كلها. أما الإيراد والمصروف فسؤالهما «كم دخل وكم صرف في هذا
   * الموسم؟» — فيُحسبان من عمليات الموسم وحده.
   */
  const statsOf = (list) => data.faidAccounts.map((acc) => {
    let rev = 0, exp = 0, moved = 0, opening = 0;
    list.filter((a) => a.accountId === acc.id).forEach((a) => {
      const amt = Number(a.amount || 0);
      if (isInvestmentMove(a)) { moved += a.type === 'إيراد' ? -amt : amt; return; }
      // الرصيد الافتتاحي سابقٌ للتطبيق كله: يزيد الرصيد ولا يُحسب إيرادًا لأحد
      if (isOpening(a)) { opening += amt; return; }
      if (a.type === 'إيراد') rev += amt; else exp += amt;
    });
    // `moved` موجب = طلع للاستثمار، وسالب = رجع منه
    return { ...acc, revenue: rev, expenses: exp, invested: moved, opening, balance: opening + rev - exp - moved };
  });

  /** عمليات بلا موسم: قديمة أُدخلت قبل ما يصير للعملية موسم. */
  const unTermed = data.faidAdjustments.filter((a) => !a.termKey && !isOpening(a));
  /** نطاق الشاشة: موسمك، أو كل المواسم، أو اللي بلا موسم عشان تحدّده. */
  const faidInScope = (a) => (isOpening(a) ? faidScope === 'all'
    : faidScope === 'all' ? true
    : faidScope === 'none' ? !a.termKey : a.termKey === termKey);
  const scopedAdjustments = data.faidAdjustments.filter(faidInScope);
  const scopeName = faidScope === 'all' ? 'كل المواسم'
    : faidScope === 'none' ? 'بلا موسم' : `الترم ${data.currentTerm} ${data.currentYear} هـ`;

  /** «كم معك؟» — نقدُ كل حساب، وكم منه محفوظٌ لأيامٍ ما صارت. */
  const cashList = cashRows(data);
  const cashSum = cashTotals(cashList);

  const accountStats = statsOf(data.faidAdjustments);
  const scopedStats = statsOf(scopedAdjustments);
  const totalRevenue = scopedStats.reduce((s, a) => s + a.revenue, 0);
  const totalExpenses = scopedStats.reduce((s, a) => s + a.expenses, 0);
  /** رصيد الفريق المتاح — ما يشمل المحوَّل للاستثمار، لأنه خرج من الحسابات. */
  const balance = accountStats.reduce((s, a) => s + a.balance, 0);
  /** رصيد الاستثمار: افتتاحيّه، ومجموع اللي دخله ناقص اللي رجع منه. */
  const openInvest = data.faidAdjustments
    .filter((a) => a.kind === 'openInvest')
    .reduce((n, a) => n + Number(a.amount || 0), 0);
  const investmentBalance = openInvest + accountStats.reduce((s, a) => s + a.invested, 0);

  /** العمليات اللي نقدر نرجّعها لموسمها من تاريخها، بلا تخمين مشكوك فيه. */
  const guessableFaid = (() => {
    if (!unTermed.length) return [];
    const ranges = termRanges(data.programs);
    return unTermed.map((a) => ({ a, key: guessTerm(a.date, ranges) })).filter((x) => x.key);
  })();
  const applyGuessedTerms = () => {
    const map = new Map(guessableFaid.map((x) => [x.a.id, x.key]));
    save({
      ...data,
      faidAdjustments: data.faidAdjustments.map((a) => (map.has(a.id) ? { ...a, termKey: map.get(a.id) } : a)),
    });
  };
  /** يحط عملية (أو دفعة مقسّمة) في موسم بعينه. */
  const setTxnTerm = (t, key) => save({
    ...data,
    faidAdjustments: data.faidAdjustments.map((a) => (
      (t.batchId ? a.batchId === t.batchId : a.id === t.id) ? { ...a, termKey: key } : a)),
  });

  // العمليات المقسّمة على أكثر من حساب تُعرض بسطر واحد، ورصيد كل حساب يبقى محسوبًا من العمليات الأصلية.
  const faidTransactions = (() => {
    const withNames = scopedAdjustments.map((a) => ({ ...a, accountName: data.faidAccounts.find((acc) => acc.id === a.accountId)?.name || '-' }));
    const grouped = [];
    const seenBatches = new Set();
    withNames.forEach((a) => {
      if (a.batchId) {
        if (seenBatches.has(a.batchId)) return;
        seenBatches.add(a.batchId);
        const parts = withNames.filter((x) => x.batchId === a.batchId);
        grouped.push({
          id: a.batchId, batchId: a.batchId, date: a.date, type: a.type, note: a.note, source: a.source,
          project: a.project, payee: a.payee, termKey: a.termKey,
          amount: sumAmt(parts),
          accountName: parts.map((x) => `${x.accountName} ${fmt(x.amount)}`).join(' + '),
        });
      } else {
        grouped.push(a);
      }
    });
    return grouped.sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  })();

  const shownFaid = faidTransactions.filter((t) =>
    (faidFilter === 'الكل' || t.type === faidFilter)
    && (!faidProject || (t.project || '').trim() === faidProject)
    && (!faidPayee || (t.payee || '').trim() === faidPayee));

  /** يفتح العمليات مفلترة على بند أو مستفيد. */
  const drillFaid = ({ project = '', payee = '', type }) => {
    setFaidProject(project); setFaidPayee(payee);
    if (type) setFaidFilter(type);
    setFaidTab('txns');
  };
  const clearFaidDrill = () => { setFaidProject(''); setFaidPayee(''); };

  const goto = (v) => { setView(v); setModal(null); setSearch(''); setPayFilter('all'); };
  const closeModal = () => { setModal(null); setForm({}); };
  /** نص زر الموافقة يوصف الفعل نفسه — «نعم، احذف» ما تصلح لتأكيد استلام مبلغ. */
  const askConfirm = (text, onYes, yes = 'نعم، احذف', detail = null) => setConfirm({ text, onYes, yes, detail });

  /* ------------------------- الأثر والمحذوفات ------------------------- */

  /** ختم السجل باسم من أضافه أو عدّله — يرافق كل حفظ. */
  const mark = (record, isNew) => stamped(record, currentUser, isNew);

  /**
   * الحذف يمرّ من هنا: يروح السجل من مكانه ويقعد في الصندوق شهرًا.
   * نمرّر `pruned` مع كل حذف، فالصندوق ينظّف نفسه بلا زر ولا موعد.
   */
  const intoTrash = (kind, item, opts = {}) =>
    pruned([...(data.trash || []), trashed(kind, item, { by: currentUser?.name || '', ...opts })]);

  /**
   * الخروج من الصندوق يمرّ ببابه.
   *
   * الصندوق صار لا يُمحى بحفظة — وإلا محته حفظةٌ من جهازٍ متأخّر فسقط معه
   * الحارسُ كلُّه. فما يخرج منه يخرج بفعلٍ مقصود، لا ضمن حفظةٍ عابرة. وبلا
   * سحابةٍ يُحذف محليًّا كما كان، فالجهاز وحده لا يزاحمه أحد.
   */
  const trashDrop = async (patch) => {
    if (!cloudOn) {
      save({ ...data, trash: patch.all ? [] : (data.trash || []).filter((t) => !patch.ids.includes(t.id)) });
      return;
    }
    const r = await api('trash_drop', { token: sess.current.token, ...patch });
    if (r.status !== 200 || !r.body?.data) return;
    revRef.current = r.body.rev;
    baseRef.current = clone(r.body.data);
    setData(migrate(clone(r.body.data)));
  };
  const removeFromTrash = (id) => trashDrop({ ids: [id] });
  const emptyTrash = () => trashDrop({ all: true });

  /**
   * الإرجاع يعرف مكان كل نوع. المشارك وحده يحتاج `where` — الباقي قوائم
   * على مستوى البيانات، يرجع السجل لآخرها.
   */
  const restoreTrash = (entry) => {
    const rest = (data.trash || []).filter((t) => t.id !== entry.id);
    const it = entry.item;
    const put = (patch) => save({ ...data, ...patch, trash: rest });
    switch (entry.kind) {
      case 'program': return put({ programs: [...data.programs, it] });
      case 'competition': return put({ competitions: [...data.competitions, it] });
      case 'trip': return put({ trips: [...data.trips, it] });
      case 'faidAdjustment': return put({ faidAdjustments: [...data.faidAdjustments, it] });
      case 'student': return put({ students: [...data.students, it] });
      case 'guardian': {
        const { kids = [], ...g } = it || {};
        return put({
          guardians: [...data.guardians, g],
          students: [...data.students, ...kids.filter((k) => !data.students.some((s) => s.id === k.id))],
        });
      }
      case 'question': return put({ questions: [...data.questions, it] });
      case 'answer': return put({
        questions: data.questions.map((q) => (q.id !== entry.where?.questionId ? q
          : { ...q, answers: [...(q.answers || []), it] })),
      });
      case 'khayrStudent': return put({ khayr: { ...data.khayr, students: [...data.khayr.students, it] } });
      case 'khayrSession': return put({ khayr: { ...data.khayr, sessions: [...data.khayr.sessions, it] } });
      case 'week':
        return put({
          programs: data.programs.map((p) => (p.id !== entry.where?.programId ? p : { ...p, weeks: [...p.weeks, it] })),
        });
      case 'participant': {
        const { programId, weekId } = entry.where || {};
        return put({
          programs: data.programs.map((p) => {
            if (p.id !== programId) return p;
            if (!weekId) return { ...p, participants: [...(p.participants || []), it] };
            return { ...p, weeks: p.weeks.map((w) => (w.id !== weekId ? w : { ...w, participants: [...(w.participants || []), it] })) };
          }),
        });
      }
      default: return put({});
    }
  };

  /** حدّا «المستمر» و«المتقطع» — رقمان من الإعدادات لكل البرامج. */
  const stOpts = stateOpts(data.settings);

  /**
   * فحصُ الحارس.
   *
   * حسابٌ عاديٌّ لا `useMemo`، وهذا مقصود: فوق هذا السطر خروجٌ مبكّر
   * (`if (loading || !data)`)، فأيُّ خطّافٍ يُكتب بعده يُستدعى في رسمةٍ ولا
   * يُستدعى في أخرى — وذاك خطأُ React الذي أطفأ الشاشة كلها.
   *
   * وثمنُه إعادةُ حسابٍ مع كل رسمة، وهو مرورٌ على المشتركين لا غير — أرخصُ
   * بكثيرٍ من تطبيقٍ لا يفتح.
   */
  const watchRows = checkAll(data, { backupAt: backup.status?.at ? Date.parse(backup.status.at) || 0 : 0 });

  /* --------------------------- تعديل الدفاتر --------------------------- */

  /** يرجّع نسخة جديدة من البيانات بعد تعديل دفتر محدد (بدون حفظ). */
  const withLedger = (base, ref, updater) => ({
    ...base,
    programs: base.programs.map((p) => {
      if (p.id !== ref.programId) return p;
      if (ref.kind === 'program') return { ...p, ...updater(p) };
      return { ...p, weeks: p.weeks.map((w) => (w.id !== ref.weekId ? w : { ...w, ...updater(w) })) };
    }),
  });
  const patchLedger = (ref, updater) => save(withLedger(data, ref, updater));
  /** نفسه، مع تعديل على مستوى البيانات كلها في نفس الحفظ (الصندوق مثلًا). */
  const patchLedgerAnd = (ref, extra, updater) => save({ ...withLedger(data, ref, updater), ...extra });
  /** نفسه، لكن للخانات اللي تُكتب حرفًا حرفًا (التواريخ مثلًا). */
  const typeLedger = (ref, updater) => saveTyping(withLedger(data, ref, updater));

  const addLedgerItem = (key) => {
    // كان الزر ما يسوي شيئًا بصمت لو نسي يختار الحساب
    if (!form.accountId) { setForm({ ...form, error: 'اختر الحساب' }); return; }
    if (!(Number(form.amount) > 0)) { setForm({ ...form, error: 'اكتب المبلغ' }); return; }
    /**
     * ولا يُوزَّع أكثر من الصافي.
     *
     * نصيبُ المدرسة ونصيبُ فيض يُقتطعان مما بقي، فلو زادا عليه صار الدفتر
     * يقول ما ليس فيه: مبلغٌ خرج من صندوقٍ ما دخله. وكان يُقبل بصمت ثم يُقرأ
     * «الباقي بالسالب» في شاشةٍ أخرى، فيُبحث عن الخطأ في غير موضعه.
     */
    if (key === 'schoolPayouts' || key === 'faidPayouts') {
      const rest = L.remaining(activeLedger);
      if (Number(form.amount) > rest + 1) {
        setForm({ ...form, error: rest > 0 ? `الباقي للتوزيع ${fmt(Math.round(rest))} ر.س فقط` : 'ما بقي شيء للتوزيع في هذا الدفتر' });
        return;
      }
    }
    patchLedger(activeRef, (l) => ({ [key]: [...(l[key] || []), { id: uid(), accountId: form.accountId, amount: Number(form.amount), note: form.note || '' }] }));
    closeModal();
  };
  const removeLedgerItem = (key, itemId) =>
    patchLedger(activeRef, (l) => ({ [key]: (l[key] || []).filter((x) => x.id !== itemId) }));

  const distributeRestToFaid = () => {
    const rest = L.remaining(activeLedger);
    if (rest <= 0) return;
    patchLedger(activeRef, (l) => ({
      faidPayouts: [...(l.faidPayouts || []), { id: uid(), accountId: data.faidAccounts[0]?.id, amount: rest, note: 'الباقي بعد نصيب المدرسة' }],
    }));
  };

  /* ------------------------------ المشاركون ------------------------------ */
  /**
   * الجوال في التسجيل اليدوي اختياري تمامًا: بدونه يمشي التسجيل مثل ما كان.
   * ومعه يدخل الطالب قاعدة المشتركين تحت ولي أمر بهذا الرقم — نفس اللي يصير
   * للمسجّل من الرابط بالضبط، فما يصير عندنا قاعدتان بطريقتين.
   * يرجّع { next, studentId }: `next` بيانات فيها ولي الأمر وابنه، أو null لو ما فيه رقم.
   */
  /**
   * كل من يُضاف يدخل قاعدة المشتركين — بجوال أو بلا.
   *
   * كان الجوال شرط الدخول، فاللي تضيفه بلا جوال يحضر ويدفع وما له سجل: ما
   * يطلع في المشتركين، ولا تجيه حالة، ولا يتجمّع تاريخه عبر المواسم. والجوال
   * تفصيلٌ يُكمَّل بعدين، لا بوّابة.
   */
  const linkByPhone = (base) => {
    if (form.studentId) return { next: base, studentId: form.studentId };
    // «فك» قرارٌ صريح من المستخدم، فما نلتف عليه بسجلّ جديد
    if (form.unlinked) return { next: base, studentId: null };
    const name = (form.name || '').trim();
    if (!name) return { next: base, studentId: null };
    const phone = (form.gPhone || '').trim();

    if (phone && isValidPhone(phone)) {
      const res = upsertRegistration(
        { guardians: base.guardians, students: base.students, newId: uid },
        { guardian: { name: '', phone }, kids: [{ name }] },
        Date.now(),
      );
      return {
        next: { ...base, guardians: res.guardians, students: res.students },
        studentId: res.linked[0]?.student?.id || null,
      };
    }

    // بلا جوال: سجلّ طالب بلا ولي أمر، ويُربط بأهله يوم يُعرف رقمهم
    const existing = (base.students || []).find((s) => !s.guardianId && sameName(s.name, name));
    if (existing) return { next: base, studentId: existing.id };
    const created = { id: uid(), guardianId: '', name, createdAt: Date.now() };
    return { next: { ...base, students: [...(base.students || []), created] }, studentId: created.id };
  };

  /** نموذج تعديل المشارك، وفيه جوال ولي أمره إن كان مربوطًا بسجلّه. */
  const participantForm = (p, weeks) => {
    const student = p.studentId ? data.students.find((s) => s.id === p.studentId) : null;
    const guardian = student ? data.guardians.find((g) => g.id === student.guardianId) : null;
    return {
      ...p,
      gPhone: guardian?.phone || '',
      ...(weeks ? { days: enrolledDays(p, weeks).map((w) => w.id), amountTouched: true } : {}),
    };
  };

  /**
   * باقات هذا البرنامج كما تُعرض: المبلغ المقطوع، ومدّته المعلنة، والجمع التي
   * لم تُقفل. يقرأها الرابط والتسجيل اليدوي من مصدرٍ واحد، فلا يفترقان في رقم.
   */
  const packsHere = () => {
    const left = (program?.weeks || []).filter((w) => w.status !== 'مغلق');
    const packs = (program?.signup?.packages || [])
      .filter((x) => x.hidden !== true)
      .map((x) => ({ id: x.id, name: x.name, total: packTotal(x, left.length), span: packSpan(x, left.length) }))
      .filter((x) => x.total > 0 && x.span > 0);
    return { left, packs: left.length ? packs : [] };
  };

  /**
   * إرجاع المسجّلين إلى يومهم.
   *
   * حين تضيع صفوفُ يومٍ ولا تضيع الناس: قاعدةُ الطلاب والأهالي يحرسها الخادم،
   * فيبقى الاسم والجوال والعمر وتاريخُ تسجيله، ولا يبقى إلا ربطُه باليوم.
   * فبدل أن يُكتب عشرون بأيديهم واحدًا واحدًا، يُختارون ويرجعون دفعة.
   *
   * ويُرشَّح من سُجّل حديثًا وليس في هذا اليوم — فمن هو فيه لا يُكرَّر.
   */
  const recoverable = (days) => {
    const since = Date.now() - days * 24 * 3600 * 1000;
    const here = new Set((activeLedger?.participants || []).map((x) => x.studentId).filter(Boolean));
    const names = new Set((activeLedger?.participants || []).map((x) => String(x.name || '').trim()));
    return (data.students || [])
      .filter((s) => Number(s.createdAt || 0) >= since && !here.has(s.id) && !names.has(String(s.name || '').trim()))
      .map((s) => ({ ...s, guardian: (data.guardians || []).find((g) => g.id === s.guardianId) || null }))
      .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  };

  const putBack = () => {
    const picked = new Set(form.picked || []);
    const rows = recoverable(Number(form.days) || 7).filter((s) => picked.has(s.id));
    if (!rows.length) { closeModal(); return; }
    const accountId = form.accountId || data.faidAccounts[0]?.id;
    const amount = accountId === 'unpaid' ? 0 : Number(form.amount || 0);
    let next = data;
    for (const s of rows) {
      const ref = nextRef(next, yearOf(program?.termKey));
      next = withLedger(next, activeRef, (l) => ({
        participants: [...(l.participants || []), mark({
          id: uid(), ref, name: s.name, studentId: s.id, amount, accountId,
          attendance: 'معلق', source: 'link',
        }, true)],
      }));
    }
    save(next);
    closeModal();
  };

  const addParticipant = () => {
    if (!form.name?.trim()) { setForm({ ...form, error: 'اكتب اسم الطالب' }); return; }
    const accountId = form.accountId || data.faidAccounts[0]?.id;
    // في المجمّع لازم يكون مسجّل بيوم واحد على الأقل؛ في المنفصل ما فيه أيام أصلًا.
    if (isGrouped && !(form.days || []).length) { setForm({ ...form, error: 'اختر يوم واحد على الأقل' }); return; }
    if ((form.gPhone || '').trim() && !isValidPhone(form.gPhone)) {
      setForm({ ...form, error: 'رقم الجوال غير صحيح. امسحه أو صحّحه.' }); return;
    }
    const { next, studentId } = linkByPhone(data);
    const newId = uid();
    // «حضر اليوم»: يأتي أمامك فعلًا الآن، فلا تدوّر عليه في قائمة الحضور بعد ثوانٍ من تسجيله
    const attendToday = Boolean(form.attendToday);

    /**
     * الاشتراك اليدوي: لمن يدفع المدة كلها عندك مباشرة.
     *
     * ينزل صفًّا في كل جمعةٍ لم تُقفل بنصيبها، لا صفًّا واحدًا بالمبلغ كله —
     * وإلا دخل إيرادُ جمعٍ لم تقم. والجمعة التي أنت فيها تدخل الآن، وما بعدها
     * «مدفوع مقدّمًا» حتى تصير. تمامًا كما ينزل من الرابط.
     */
    const { left, packs } = packsHere();
    const pack = !isGrouped && packs.find((x) => x.id === form.packId);
    if (pack) {
      const ref = nextRef(next, yearOf(program?.termKey));
      const here = left.some((w) => w.id === selectedWeekId) ? selectedWeekId : left[0]?.id;
      // المدّة تحكم: عشرةُ أيامٍ عشرة، ولو كان الباقي من الموسم أكثر منها
      const mine = left.slice(0, pack.span);
      const ids = mine.map((w) => w.id);
      const share = splitLump(pack.total, ids, pack.span);
      const subId = uid();
      save({
        ...next,
        programs: next.programs.map((p) => (p.id !== program.id ? p : {
          ...p,
          weeks: (p.weeks || []).map((w) => {
            if (!ids.includes(w.id)) return w;
            const base = isQuick(w) ? { ...w, ...quickToNamed(w) } : w;
            return {
              ...base, mode: 'named',
              participants: [...(base.participants || []), mark({
                id: w.id === here ? newId : uid(), ref, name: form.name.trim(), packageName: pack.name,
                amount: accountId === 'unpaid' ? 0 : (share[w.id] || 0),
                accountId, attendance: attendToday && w.id === here ? 'حاضر' : 'معلق',
                sub: { id: subId, packId: pack.id, total: pack.total, span: pack.span, i: ids.indexOf(w.id) },
                ...(studentId ? { studentId } : {}),
                // أيامه الباقية مدفوعةٌ مقدّمًا تنتظر يومها، لا تنتظر تأكيدك.
                // ومن لم يدفع ما عنده مبلغٌ يُنتظر وصوله — وسمُه «ما دفع» وحده
                ...(w.id === here || accountId === 'unpaid' ? {} : { pending: true, prepaid: true }),
              }, true)],
            };
          }),
        })),
      });
      setSearch('');
      closeModal();
      return;
    }

    // في المجمّع الحضور في خريطة البرنامج لا على المشارك — ولا يُسجَّل حضورٌ ليومٍ لم يُسجَّل فيه أصلًا
    const attendTodayHere = attendToday && selectedWeekId && (!isGrouped || (form.days || []).includes(selectedWeekId));
    save(withLedger(next, activeRef, (l) => {
      const patch = {
        participants: [...(l.participants || []), mark({
          id: newId, name: form.name.trim(),
          // من يضيفه صاحب التطبيق بيده يستحق إيصالًا مثل من سجّل بنفسه،
          // فالترقيم واحد مهما كان الباب
          ref: nextRef(next, yearOf(program?.termKey)),
          amount: accountId === 'unpaid' ? 0 : Number(form.amount || 0),
          accountId, attendance: !isGrouped && attendTodayHere ? 'حاضر' : 'معلق',
          // الربط بسجلّ الطالب هو اللي يخلّي تاريخه عبر المواسم يتجمّع في مكان واحد
          ...(studentId ? { studentId } : {}),
          ...(isGrouped ? { days: form.days } : {}),
        }, true)],
        ...(isGrouped && attendTodayHere ? {
          attendance: { ...(l.attendance || {}), [selectedWeekId]: { ...((l.attendance || {})[selectedWeekId] || {}), [newId]: 'حاضر' } },
        } : {}),
      };
      // أول اسم يُسجَّل في يوم «سريع» يحوّله للأسماء، والمبلغ المسجّل سابقًا
      // ينتقل لبند تحصيل إضافي حتى ما يضيع من الحساب
      if (isQuick(l)) Object.assign(patch, quickToNamed(l));
      return patch;
    }));
    setSearch(''); // عشان الجديد يبان فورًا لو كان فيه بحث شغّال
    closeModal();
  };
  const saveParticipantEdit = () => {
    if (!form.name?.trim() || !form.id) { setForm({ ...form, error: 'اكتب اسم الطالب' }); return; }
    const accountId = form.accountId;
    if (isGrouped && !(form.days || []).length) { setForm({ ...form, error: 'اختر يوم واحد على الأقل' }); return; }
    if ((form.gPhone || '').trim() && !isValidPhone(form.gPhone)) {
      setForm({ ...form, error: 'رقم الجوال غير صحيح. امسحه أو صحّحه.' }); return;
    }
    const { next, studentId } = linkByPhone(data);
    save(withLedger(next, activeRef, (l) => ({
      participants: (l.participants || []).map((p) => (p.id !== form.id ? p : mark({
        ...p, name: form.name.trim(), accountId, amount: accountId === 'unpaid' ? 0 : Number(form.amount || 0),
        // التعديل يقدر يربط تسجيلًا قديمًا بسجلّ الطالب، أو يفك الربط
        studentId: studentId || undefined,
        ...(isGrouped ? { days: form.days } : {}),
      }, false))),
    })));
    closeModal();
  };
  /** تحويل يوم من التسجيل السريع للأسماء بدون ما يضيع المبلغ المسجّل. */
  const quickToNamed = (l) => {
    const rev = Number(l.quickRevenue || 0);
    return {
      mode: 'named', quickCount: 0, quickRevenue: 0,
      ...(rev > 0
        ? { collections: [...(l.collections || []), { id: uid(), accountId: data.faidAccounts[0]?.id, amount: rev, note: 'تحصيل من التسجيل السريع' }] }
        : {}),
    };
  };

  /** أيام البرنامج المجمّع في مودال المشترك، مع اقتراح المبلغ من سعر اليوم إن وُجد. */
  const toggleParticipantDay = (weekId) => {
    const cur = form.days || [];
    const days = cur.includes(weekId) ? cur.filter((d) => d !== weekId) : [...cur, weekId];
    const price = Number(program?.dayPrice || 0);
    // نقترح المبلغ تلقائيًا ما دام المستخدم ما كتبه بنفسه
    const amount = price > 0 && !form.amountTouched ? days.length * price : form.amount;
    setForm({ ...form, days, amount, error: '' });
  };
  const toggleAllParticipantDays = (selectAll) => {
    const days = selectAll ? (program?.weeks || []).map((w) => w.id) : [];
    const price = Number(program?.dayPrice || 0);
    const amount = price > 0 && !form.amountTouched ? days.length * price : form.amount;
    setForm({ ...form, days, amount, error: '' });
  };
  const removeParticipant = (pid) => {
    const gone = (activeLedger?.participants || []).find((p) => p.id === pid);
    save({
      ...withLedger(data, activeRef, (l) => ({ participants: (l.participants || []).filter((p) => p.id !== pid) })),
      ...(gone ? { trash: intoTrash('participant', gone, {
        where: { programId: activeRef.programId, weekId: activeRef.kind === 'week' ? activeRef.weekId : '' },
      }) } : {}),
    });
  };

  /** الحضور: المنفصل يخزّنه على المشارك، والمجمّع في خريطة attendance[weekId][participantId]. */
  const attendanceOf = (p, weekId) =>
    (isGrouped ? program?.attendance?.[weekId]?.[p.id] : p.attendance) || 'معلق';

  /**
   * بحث عن طالب داخل هذا البرنامج: بالاسم لا بسجلّه — فيعمل لمن سجّلتَه
   * بيدك بلا ربطه برقم جوال. يرجّع كل شخصٍ طابق الاسم، وكم مرةً حضر من
   * أصل أيامه كلها في هذا البرنامج.
   */
  const programAttendanceSearch = (q) => {
    if (!program || !String(q || '').trim()) return [];
    const entries = isGrouped
      ? (program.participants || []).flatMap((p) => (p.days || []).map((wid) => ({
        part: p, weekId: wid, weekName: (program.weeks || []).find((w) => w.id === wid)?.name || '',
        status: attendanceOf(p, wid),
      })))
      : (program.weeks || []).flatMap((w) => (w.participants || []).map((p) => ({
        part: p, weekId: w.id, weekName: w.name, status: p.attendance || 'معلق',
      })));
    const groups = new Map();
    for (const e of entries) {
      if (!nameMatches(e.part.name, q)) continue;
      const key = personKey(e.part);
      if (!groups.has(key)) groups.set(key, { name: e.part.name, rows: [] });
      groups.get(key).rows.push(e);
    }
    return [...groups.values()].map((g) => ({
      name: g.name,
      attended: g.rows.filter((r) => r.status === 'حاضر').length,
      total: g.rows.length,
      rows: g.rows,
    }));
  };

  /**
   * تسجيل الحضور يُنزل نصيب المدفوع مقدّمًا في إيراد يومه.
   *
   * ماله في يدك من يوم حوّل، لكنه محفوظٌ لأيامه: ما يصير إيراد يومٍ حتى
   * يصير اليوم. وأنت لا تسجّل حضورًا في يومٍ لم يجئ — فهذي هي اللحظة، بلا
   * أن تؤكّد شيئًا من جديد.
   */
  const arrive = (x) => (x.pending && x.prepaid ? { ...x, pending: false, prepaid: false, confirmedAt: Date.now() } : x);

  const setAttendance = (pid, status, weekId = selectedWeekId) => {
    if (isGrouped) {
      patchLedger({ kind: 'program', programId: program.id }, (p) => ({
        attendance: { ...(p.attendance || {}), [weekId]: { ...((p.attendance || {})[weekId] || {}), [pid]: status } },
        participants: (p.participants || []).map((x) => (x.id !== pid ? x : arrive(x))),
      }));
    } else {
      patchLedger(activeRef, (l) => ({
        participants: (l.participants || []).map((x) => (x.id !== pid ? x : arrive({ ...x, attendance: status }))),
      }));
    }
  };
  const markAll = (status, list, weekId = selectedWeekId) => {
    if (isGrouped) {
      patchLedger({ kind: 'program', programId: program.id }, (p) => {
        const dayMap = { ...((p.attendance || {})[weekId] || {}) };
        list.forEach((x) => { dayMap[x.id] = status; });
        const ids = new Set(list.map((x) => x.id));
        return {
          attendance: { ...(p.attendance || {}), [weekId]: dayMap },
          participants: (p.participants || []).map((x) => (ids.has(x.id) ? arrive(x) : x)),
        };
      });
    } else {
      const ids = new Set(list.map((x) => x.id));
      patchLedger(activeRef, (l) => ({
        participants: (l.participants || []).map((x) => (ids.has(x.id) ? arrive({ ...x, attendance: status }) : x)),
      }));
    }
  };

  /* -------------------------- الترحيل إلى فيض -------------------------- */
  const doTransferFaid = () => {
    const amount = L.faid(activeLedger);
    if (amount <= 0) return;
    const rows = form.splitMode
      ? (form.splitRows || []).filter((r) => r.accountId && Number(r.amount) > 0)
      : (form.accountId ? [{ accountId: form.accountId, amount }] : []);
    if (!rows.length) return;
    if (sumAmt(rows) !== amount) { setForm({ ...form, error: `مجموع التقسيم لازم يساوي ${fmt(amount)} ر.س` }); return; }

    const batchId = uid();
    const label = isGrouped ? program.name : `${program.name} - ${week.name}`;
    const source = { ...activeRef, label };
    const txns = rows.map((r) => ({
      id: uid(), batchId, source, accountId: r.accountId, project: program.name,
      date: form.date || (isGrouped ? '' : week?.date) || '',
      // موسم البرنامج لا الموسم اللي واقف فيه: الترحيل يتبع مصدره
      termKey: program.termKey || '',
      type: 'إيراد', amount: Number(r.amount),
      note: form.note || `نصيب فيض - ${label}`,
    }));
    let next = { ...data, faidAdjustments: [...data.faidAdjustments, ...txns] };
    next = withLedger(next, activeRef, () => ({ faidTransfer: { batchId, amount, date: txns[0].date } }));
    save(next);
    closeModal();
  };

  /**
   * إلغاء الترحيل يمرّ بالصندوق كذلك.
   *
   * صفوفُه تُحذف من حركات فيض، وهي محروسةٌ الآن — فبلا سجلِّ حذفٍ يقرأ الحارسُ
   * غيابَها حادثًا فيعيدها، فيصير النصيب مرحَّلًا مرتين وأنت تظنّه أُلغي.
   */
  const undoTransfer = (ref, batchId) => {
    const goneRows = data.faidAdjustments.filter((a) => a.batchId === batchId);
    let next = {
      ...data,
      faidAdjustments: data.faidAdjustments.filter((a) => a.batchId !== batchId),
      trash: goneRows.reduce((tr, row) => pruned([...tr, trashed('faidAdjustment', row, {
        by: currentUser?.name || '',
        label: `ترحيل ملغى — ${fmt(row.amount)} ر.س${row.note ? ` · ${row.note}` : ''}`,
      })]), data.trash || []),
    };
    next = withLedger(next, ref, () => ({ faidTransfer: null }));
    save(next);
  };

  const deleteFaidTxn = (t) => {
    const goneRows = data.faidAdjustments.filter((a) => (t.batchId ? a.batchId === t.batchId : a.id === t.id));
    const next0 = {
      ...data,
      faidAdjustments: data.faidAdjustments.filter((a) => (t.batchId ? a.batchId !== t.batchId : a.id !== t.id)),
      // المقسّمة صفوف كثيرة بدفعة واحدة، فترجع كما راحت — دفعةً واحدة
      trash: goneRows.reduce((tr, row) => pruned([...tr, trashed('faidAdjustment', row, {
        by: currentUser?.name || '',
        label: `${row.type || 'حركة'} ${fmt(row.amount)} ر.س${row.note ? ` — ${row.note}` : ''}`,
      })]), data.trash || []),
    };
    // لو العملية مرحّلة من برنامج، نفكّ علامة الترحيل عن دفتره عشان يقدر يرحّل من جديد
    save(t.source ? withLedger(next0, t.source, () => ({ faidTransfer: null })) : next0);
  };

  /* ------------------------------ عمليات فيض ------------------------------ */
  const addFaidAdjustment = () => {
    // البند = على وش صُرف (برنامج خيركم، رواتب…)، المستفيد = لمين راح (فهد، عبدالعزيز)
    const tags = { project: (form.project || '').trim(), payee: (form.payee || '').trim() };
    // الموسم يُختار في النافذة، ومبدئيًا اللي أنت واقف فيه
    const season = form.termKey === undefined ? termKey : form.termKey;
    if (form.splitMode) {
      const rows = (form.splitRows || []).filter((r) => r.accountId && Number(r.amount) > 0);
      if (!rows.length) { setForm({ ...form, error: 'اكتب حسابًا ومبلغًا في سطر واحد على الأقل' }); return; }
      const batchId = uid();
      const txns = rows.map((r) => mark({ id: uid(), batchId, accountId: r.accountId, date: form.date || '', termKey: season, type: form.type || 'إيراد', amount: Number(r.amount), note: form.note || '', ...tags }, true));
      save({ ...data, faidAdjustments: [...data.faidAdjustments, ...txns] });
      closeModal();
      return;
    }
    // كان الزر ما يسوي شيئًا بصمت لو نسي يختار الحساب
    if (!form.accountId) { setForm({ ...form, error: 'اختر الحساب' }); return; }
    if (!(Number(form.amount) > 0)) { setForm({ ...form, error: 'اكتب المبلغ' }); return; }
    save({ ...data, faidAdjustments: [...data.faidAdjustments, mark({ id: uid(), accountId: form.accountId, date: form.date || '', termKey: season, type: form.type || 'إيراد', amount: Number(form.amount), note: form.note || '', ...tags }, true)] });
    closeModal();
  };

  /**
   * تحويل بين حساب والاستثمار. نسجّله كعملية على الحساب عشان رصيده ينقص
   * (أو يزيد) طبيعيًا ويظهر في سجلّه، ومعلَّمة `investment` عشان ما تُحسب
   * صرفًا ولا دخلًا في التقارير.
   */
  const moveInvestment = () => {
    const amount = Number(form.amount || 0);
    const dir = form.dir || 'in';
    if (!(amount > 0)) { setForm({ ...form, error: 'اكتب المبلغ' }); return; }
    if (!form.accountId) { setForm({ ...form, error: 'اختر الحساب' }); return; }

    const acc = accountStats.find((a) => a.id === form.accountId);
    if (dir === 'in' && amount > acc.balance) {
      setForm({ ...form, error: `رصيد «${acc.name}» ${fmt(acc.balance)} ر.س فقط` });
      return;
    }
    if (dir === 'out' && amount > investmentBalance) {
      setForm({ ...form, error: `رصيد الاستثمار ${fmt(investmentBalance)} ر.س فقط` });
      return;
    }

    save({
      ...data,
      faidAdjustments: [...data.faidAdjustments, {
        id: uid(), accountId: form.accountId, date: form.date || '', termKey,
        // «مصروف» على الحساب = طلعت منه للاستثمار، و«إيراد» = رجعت له
        type: dir === 'in' ? 'مصروف' : 'إيراد',
        amount, kind: 'investment',
        note: (form.note || '').trim() || (dir === 'in' ? 'تحويل للاستثمار' : 'سحب من الاستثمار'),
      }],
    });
    closeModal();
  };

  /**
   * تسجيل رصيد افتتاحي: للحساب أو للاستثمار. بلا موسم، وبلا احتساب في الإيراد.
   * يُسجَّل مرة وحدة وأنت تجهّز التطبيق على ما هو قائم عندك فعلًا.
   */
  const addOpening = () => {
    const amount = Number(form.amount || 0);
    const toInvest = form.target === 'invest';
    if (!(amount > 0)) { setForm({ ...form, error: 'اكتب المبلغ' }); return; }
    if (!toInvest && !form.accountId) { setForm({ ...form, error: 'اختر الحساب' }); return; }
    save({
      ...data,
      faidAdjustments: [...data.faidAdjustments, {
        id: uid(), accountId: toInvest ? '' : form.accountId, date: '', termKey: '',
        type: 'إيراد', amount, kind: toInvest ? 'openInvest' : 'opening',
        note: (form.note || '').trim() || 'رصيد افتتاحي',
      }],
    });
    closeModal();
  };

  /** القيم المستخدمة سابقًا تُقترح عند الكتابة عشان الأسماء تتوحّد. */
  const faidValues = (key) => [...new Set(data.faidAdjustments.map((a) => (a[key] || '').trim()).filter(Boolean))].sort();

  /** تجميع المصروفات أو الإيرادات حسب البند أو المستفيد — داخل الموسم المعروض. */
  const faidBreakdown = (key, type) => {
    const totals = new Map();
    scopedAdjustments.filter((a) => a.type === type && (a[key] || '').trim()).forEach((a) => {
      const k = a[key].trim();
      totals.set(k, (totals.get(k) || 0) + Number(a.amount || 0));
    });
    const untagged = scopedAdjustments.filter((a) => a.type === type && !(a[key] || '').trim())
      .reduce((sy, a) => sy + Number(a.amount || 0), 0);
    const rows = [...totals.entries()].map(([name, amount]) => ({ name, amount })).sort((x, y) => y.amount - x.amount);
    return { rows, untagged, total: rows.reduce((sy, r) => sy + r.amount, 0) + untagged };
  };
  const updateSplitRow = (idx, patch) => {
    const rows = [...(form.splitRows || [{}, {}])];
    rows[idx] = { ...rows[idx], ...patch };
    setForm({ ...form, splitRows: rows, error: '' });
  };
  const addSplitRow = () => setForm({ ...form, splitRows: [...(form.splitRows || [{}, {}]), {}] });
  const removeSplitRow = (idx) => setForm({ ...form, splitRows: (form.splitRows || []).filter((_, i) => i !== idx) });

  const addFaidAccount = () => {
    if (!form.value) return;
    save({ ...data, faidAccounts: [...data.faidAccounts, { id: uid(), name: form.value.trim() }] });
    closeModal();
  };
  const removeFaidAccount = (accId) => {
    const gone = data.faidAccounts.find((a) => a.id === accId);
    save({
      ...data,
      faidAccounts: data.faidAccounts.filter((a) => a.id !== accId),
      ...(gone ? { trash: intoTrash('faidAccount', gone) } : {}),
    });
  };
  const accountInUse = (accId) =>
    data.faidAdjustments.some((a) => a.accountId === accId) ||
    data.programs.some((p) => [p, ...p.weeks].some((l) =>
      ['participants', 'collections', 'expenseItems', 'schoolPayouts', 'faidPayouts'].some((k) => (l[k] || []).some((x) => x.accountId === accId))));

  /* ------------------------- البرامج والأسابيع ------------------------- */
  const addProgram = () => {
    if (!form.name?.trim()) { setForm({ ...form, error: 'اكتب اسم البرنامج' }); return; }
    const type = form.type || 'منفصل';
    const count = Math.max(0, Math.min(60, Number(form.weekCount || 0)));
    const unit = type === 'مجمع' ? 'اليوم' : 'الأسبوع';
    // ننشئ الأيام/الأسابيع دفعة وحدة بدل ما يضيفها وحدة وحدة
    const weeks = Array.from({ length: count }, (_, i) => ({
      id: uid(), name: `${unit} ${ORDINALS[i] || i + 1}`, date: '', status: 'مفتوح',
      ...emptyLedger('named'),
    }));
    const id = uid();
    /*
      نسخ الصور من برنامج سابق: الإعلان كثيرًا ما يتكرر موسمًا بعد موسم، فلا
      يُعاد رفعه ولا تصميمه — يكفي أن يُشار إلى نفس الصورة المرفوعة من قبل.
    */
    const srcProgram = form.copyImagesFrom ? data.programs.find((p) => p.id === form.copyImagesFrom) : null;
    const srcSignup = srcProgram ? { ...emptySignup(), ...(srcProgram.signup || {}) } : null;
    const copiedSignup = srcSignup ? { signup: { ...emptySignup(), poster: srcSignup.poster, gallery: srcSignup.gallery } } : {};
    save({ ...data, programs: [...data.programs, mark({ id, name: form.name.trim(), type, termKey, status: 'مفتوح', dayPrice: Number(form.dayPrice || 0), weeks, attendance: {}, ...emptyLedger('named'), ...copiedSignup }, true)] });
    setSelectedProgramId(id); setProgramTab('days'); goto('programDetail');
    setForm({});
  };
  const patchProgram = (patch) => save({ ...data, programs: data.programs.map((p) => (p.id !== selectedProgramId ? p : mark({ ...p, ...patch }, false))) });
  const removeProgram = (pid) => {
    const gone = data.programs.find((p) => p.id === pid);
    save({
      ...data,
      programs: data.programs.filter((p) => p.id !== pid),
      ...(gone ? { trash: intoTrash('program', gone) } : {}),
    });
    goto('programs');
  };
  const addWeek = () => {
    if (!form.name?.trim()) { setForm({ ...form, error: 'اكتب اسم اليوم' }); return; }
    patchLedger({ kind: 'program', programId: selectedProgramId }, (p) => {
      /**
       * مشتركو الموسم ينزلون في الجمعة الجديدة بأنفسهم.
       *
       * دفعوا مرةً واحدة عن مدّةٍ كاملة، فإعادةُ تسجيلهم كل جمعةٍ عملٌ يُنسى،
       * ونسيانُه يُخرج إيرادَ اليوم ناقصًا فيُوزَّع ناقصًا. ومن استوفى مدّته
       * ما ينزل.
       */
      const seats = subsFor(p.weeks || [], uid);
      return {
        weeks: [...p.weeks, {
          id: uid(), name: form.name.trim(), date: form.date || '', status: 'مفتوح',
          ...emptyLedger('named'), participants: seats,
        }],
      };
    });
    closeModal();
  };
  const patchWeek = (patch) => patchLedger({ kind: 'week', programId: selectedProgramId, weekId: selectedWeekId }, () => patch);
  const typeWeek = (patch) => typeLedger({ kind: 'week', programId: selectedProgramId, weekId: selectedWeekId }, () => patch);
  const removeWeek = (weekId) => {
    const goneWeek = (program?.weeks || []).find((w) => w.id === weekId);
    patchLedgerAnd({ kind: 'program', programId: selectedProgramId },
      goneWeek ? { trash: intoTrash('week', goneWeek, { where: { programId: selectedProgramId } }) } : {},
      (p) => {
      const attendance = { ...(p.attendance || {}) };
      delete attendance[weekId];
      return {
        weeks: p.weeks.filter((w) => w.id !== weekId),
        attendance,
        // نشيل اليوم المحذوف من تسجيلات المشتركين عشان ما يبقى مرجع ميّت
        participants: (p.participants || []).map((x) => (x.days ? { ...x, days: x.days.filter((d) => d !== weekId) } : x)),
      };
    });
    if (selectedWeekId === weekId) goto('programDetail');
  };

  /* --------------------------- بقية الكيانات --------------------------- */
  const saveUser = async () => {
    const username = (form.username || '').trim().toLowerCase();
    if (!form.name || !username) { setForm({ ...form, error: 'الاسم واسم المستخدم مطلوبين' }); return; }
    if (!/^[a-z0-9._-]{3,}$/.test(username)) { setForm({ ...form, error: 'اسم المستخدم: حروف إنجليزية وأرقام، ٣ خانات على الأقل' }); return; }
    if (data.users.some((u) => u.username === username && u.id !== form.id)) { setForm({ ...form, error: 'اسم المستخدم هذا مستخدم من قبل' }); return; }
    if (!form.id && !form.password) { setForm({ ...form, error: 'اكتب كلمة مرور' }); return; }

    // أول حساب في التطبيق لازم يكون مديرًا (حساب صاحب التطبيق)، وإلا انقفل بره
    const forceAdmin = !form.id && data.users.length === 0;
    const fields = {
      name: form.name.trim(), username, role: forceAdmin ? 'مدير' : (form.role || ROLES[0]),
      permissions: form.permissions || [], accessScope: form.accessScope || 'all', allowedWeeks: form.allowedWeeks || [],
      phone: normalizePhone(form.phone || ''), noReport: Boolean(form.noReport),
      // اسمه في السفرات: به يرى ما دفع وما استلم في سفرةٍ دفع فيها باسمه
      payerName: (form.payerName || '').trim(),
      // «يشوف فقط» ما تُحفظ إلا لصلاحيةٍ يملكها، وإلا بقيت أثرًا لصلاحيةٍ نُزعت
      readOnly: (form.readOnly || []).filter((x) => (form.permissions || []).includes(x)),
      // صلاحية التأكيد ما تُحفظ إلا مع نطاقٍ محدودٍ وفُتح له يومٌ فيه فعلًا،
      // وإلا بقيت أثرًا من يومٍ وسّع نطاقَه بعده فصارت بلا معنى
      canConfirm: Boolean(form.canConfirm) && (form.accessScope || 'all') === 'limited' && (form.allowedWeeks || []).length > 0,
    };
    if (form.id) {
      // كلمة المرور تتغيّر فقط لو كتب وحدة جديدة
      save({ ...data, users: data.users.map((u) => (u.id !== form.id ? u : { ...u, ...fields, ...(form.password ? { password: form.password } : {}) })) });
    } else {
      const created = { id: uid(), ...fields, password: form.password, status: 'نشط' };
      if (modal === 'rescueAdmin') created.role = 'مدير';

      // أول حساب على الخادم: ينشئ المخزن المشترك ويفتح الجلسة مباشرة
      if (needsFirstAdmin) {
        created.role = 'مدير';
        const r = await api('init', { user: created, data: { ...defaultData(), users: [] } });
        if (r.status !== 200 || !r.body?.data) {
          setForm({ ...form, error: r.status === 409 ? 'فيه حساب مُنشأ من قبل — سجّل دخولك.' : 'ما قدرت أوصل للخادم. تأكد من الإنترنت.' });
          return;
        }
        sess.current = { token: r.body.token, username };
        writeSession(sess.current);
        setCloudInit(true);
        adopt(r.body.data, r.body.rev);
        setCurrentUser((r.body.data.users || [])[0] || null);
        setStage('app');
        closeModal();
        return;
      }

      save({ ...data, users: [...data.users, created] });
      // أول حساب (أو حساب الإنقاذ) ندخّله على طول، بدل ما نطرد صاحبه لشاشة الدخول
      if (modal === 'rescueAdmin' || (forceAdmin && !currentUser)) { setCurrentUser(created); setStage('app'); }
    }
    closeModal();
  };
  const isLastAdmin = (userId) => {
    const u = data.users.find((x) => x.id === userId);
    return u?.role === 'مدير' && u.status === 'نشط' && activeAdmins.length === 1;
  };
  const toggleUserStatus = (userId) => {
    if (isLastAdmin(userId)) { setConfirm({ text: 'هذا آخر حساب مدير نشط. لو عطّلته ما راح يقدر أحد يدخل الإعدادات. أنشئ مديرًا ثانيًا أول.', onYes: null }); return; }
    save({ ...data, users: data.users.map((u) => (u.id !== userId ? u : { ...u, status: u.status === 'نشط' ? 'غير نشط' : 'نشط' })) });
  };
  const removeUser = (userId) => {
    if (isLastAdmin(userId)) { setConfirm({ text: 'هذا آخر حساب مدير نشط، وما ينحذف. أنشئ مديرًا ثانيًا أول.', onYes: null }); return; }
    save({ ...data, users: data.users.filter((u) => u.id !== userId) });
  };

  const saveCompetition = () => {
    if (!form.name?.trim()) { setForm({ ...form, error: 'اكتب اسم المسابقة' }); return; }
    const fields = {
      author: (form.author || '').trim(),
      // المرحلة أكثر من وحدة، والفاضي يعني «تصلح للكل» فلا نجبره على اختيار
      name: form.name.trim(), levels: (form.levels || []).filter((lv) => LEVELS.includes(lv)), date: form.date || '',
      participants: Number(form.participants || 0), idea: form.idea || '',
      tools: form.tools || [], photos: form.photos || [],
    };
    save({
      ...data,
      competitions: form.id
        ? data.competitions.map((c) => (c.id !== form.id ? c : { ...c, ...fields }))
        : [...data.competitions, mark({ id: uid(), ...fields }, true)],
    });
    closeModal();
  };
  const removeCompetition = (cid) => {
    const gone = data.competitions.find((c) => c.id === cid);
    save({
      ...data,
      competitions: data.competitions.filter((c) => c.id !== cid),
      // وسجلّ استخدامها يمضي معها: «استُخدمت في» بلا مسابقةٍ لا معنى له
      clubRuns: (data.clubRuns || []).filter((r) => r.compId !== cid),
      ...(gone ? { trash: intoTrash('competition', gone) } : {}),
    });
  };

  /* --------------------------------- النادي --------------------------------- */

  /** تسجيل أن هذي المسابقة نُفِّذت في جمعةٍ بعينها. */
  /**
   * تسجيل أن هذي المسابقة أُقيمت في جمعةٍ بعينها، ومن أقامها.
   *
   * والمسابقةُ المُقامة **سجلٌّ واحد لا يتكرّر**: لو سجّلها عبدالله وكتب سعودًا
   * معه، ثم جاء سعودٌ يسجّلها، لصارت مسابقةٌ واحدة في سجلَّين وعُدّت مرتين.
   * فمن سجّلها ثانيًا يُضاف إلى الأول ولا يُنشئ ثانيًا.
   */
  const addRun = () => {
    if (!form.programId) { setForm({ ...form, error: 'اختر البرنامج' }); return; }
    const mine = (form.supervisors || []).filter(Boolean).slice(0, SUPERVISOR_MAX);
    const helper = String(form.helper || '').trim();
    const dup = (data.clubRuns || []).find((r) => r.compId === form.compId
      && r.programId === form.programId && r.weekId === (form.weekId || ''));
    if (dup) {
      const merged = [...supervisorsOf(dup)];
      for (const id of mine) if (!merged.includes(id) && merged.length < SUPERVISOR_MAX) merged.push(id);
      save({
        ...data,
        clubRuns: data.clubRuns.map((r) => (r.id !== dup.id ? r
          : { ...r, supervisors: merged, helper: helper || r.helper || '' })),
      });
      closeModal();
      return;
    }
    save({
      ...data,
      clubRuns: [...(data.clubRuns || []),
        { id: uid(), compId: form.compId, programId: form.programId, weekId: form.weekId || '',
          supervisors: mine, helper, at: Date.now() }],
    });
    closeModal();
  };
  const removeRun = (rid) => {
    const gone = (data.clubRuns || []).find((r) => r.id === rid);
    save({
      ...data,
      clubRuns: (data.clubRuns || []).filter((r) => r.id !== rid),
      ...(gone ? { trash: intoTrash('clubRun', gone, { label: data.competitions.find((c) => c.id === gone.compId)?.name || 'مسابقة منفَّذة' }) } : {}),
    });
  };

  /**
   * القيمي: اسم الملقي والعنوان إجباريان، وما تحتهما اختياريٌّ كلُّه.
   *
   * فبالاسم والعنوان يُعرف من ألقى وماذا ألقى، وهذا أقلُّ ما يُحفظ. وما
   * تحتهما شرحٌ لا أصل — مرةً رابطٌ وحده، ومرةً سؤالٌ وجواب، ومرةً كلها.
   */
  const saveQiyami = () => {
    const miss = qiyamiMissing(form);
    if (miss.length) { setForm({ ...form, error: `ناقص: ${miss.join(' و')}` }); return; }
    const fields = {
      supervisors: (form.supervisors || []).filter(Boolean).slice(0, SUPERVISOR_MAX),
      helper: String(form.helper || '').trim(),
      title: form.title.trim(), points: form.points || '', qa: form.qa || '', video: String(form.video || '').trim(),
      programId: form.programId || '', weekId: form.weekId || '',
    };
    save({
      ...data,
      qiyami: form.id
        ? data.qiyami.map((q) => (q.id !== form.id ? q : { ...q, ...fields }))
        : [...(data.qiyami || []), { id: uid(), at: Date.now(), ...fields }],
    });
    closeModal();
  };

  /**
   * تنبيهٌ للفريق أو لواحد.
   *
   * ومدّته تنتهي وحدها فلا تتكدّس القديمةُ عندهم حتى تصير خلفيةً لا تُقرأ.
   */
  const saveNotice = () => {
    const text = String(form.text || '').trim();
    if (!text) { setForm({ ...form, error: 'اكتب نصّ التنبيه' }); return; }
    // form.to مصفوفة معرّفات؛ فاضية تعني «للكل»
    save({
      ...data,
      notices: [...(data.notices || []),
        { id: uid(), text, to: Array.isArray(form.to) ? form.to : [], days: Number(form.days || 0), by: effectiveUser?.id || '', at: Date.now(), reads: [] }],
    });
    closeModal();
  };

  /** دوري أو بطولة. الفرق تُنشأ بأسمائها هنا، فلا تتغيّر معرّفاتها بعدها. */
  const saveTournament = () => {
    if (!form.name?.trim()) { setForm({ ...form, error: 'اكتب الاسم' }); return; }
    if (!form.programId) { setForm({ ...form, error: 'اختر البرنامج' }); return; }
    const names = (form.teamNames || []).map((n) => String(n || '').trim()).filter(Boolean);
    if (names.length < 2) { setForm({ ...form, error: 'اكتب اسمين فأكثر للفرق' }); return; }
    const old = data.tournaments.find((t) => t.id === form.id);
    /**
     * تعديل الأسماء يبقي المباريات: الفريق الأول يبقى الأول ولو تغيّر اسمه.
     * وتغيير العدد يُبطل ما لُعب — الشجرة تنبني على العدد، فلا تُخلط بنتائج
     * بُنيت على غيره.
     */
    const teams = names.map((n, i) => ({ id: old?.teams?.[i]?.id || uid(), name: n }));
    const sameCount = old && old.teams.length === teams.length && old.type === (form.type || LEAGUE);
    const fields = {
      name: form.name.trim(), type: form.type || LEAGUE,
      levels: (form.levels || []).filter((lv) => LEVELS.includes(lv)),
      programId: form.programId, weekId: form.weekId || '',
      // ومن أقامه يُكتب عليه كما يُكتب على المسابقة — فالسؤال واحد: من عمل ماذا
      supervisors: (form.supervisors || []).filter(Boolean).slice(0, SUPERVISOR_MAX),
      helper: String(form.helper || '').trim(),
      players: String(form.players || ''), teams,
      matches: sameCount ? (old.matches || []) : [],
    };
    save({
      ...data,
      tournaments: form.id
        ? data.tournaments.map((t) => (t.id !== form.id ? t : { ...t, ...fields }))
        : [...data.tournaments, mark({ id: uid(), ...fields }, true)],
    });
    if (!form.id) setSelectedTourId(null);
    closeModal();
  };
  const removeTournament = (tid) => save({ ...data, tournaments: data.tournaments.filter((t) => t.id !== tid) });

  /** نتيجة مباراة. الدوري يعرفها بالفريقين، والبطولة بموضعها في الشجرة. */
  const setScore = (tid, key, side, value) => {
    const v = value === '' ? '' : Math.max(0, Number(value) || 0);
    save({
      ...data,
      tournaments: data.tournaments.map((t) => {
        if (t.id !== tid) return t;
        // والدوري بجولاته: مواجهةُ الجولة الثانية غير مواجهة الأولى ولو تقابل الفريقان
        const same = (m) => (t.type === CUP
          ? m.round === key.round && m.slot === key.slot
          : m.aId === key.aId && m.bId === key.bId && Number(m.leg || 0) === Number(key.leg || 0));
        const found = (t.matches || []).some(same);
        const patch = side === 'a' ? { aScore: v } : { bScore: v };
        return {
          ...t,
          matches: found
            ? t.matches.map((m) => (same(m) ? { ...m, ...patch } : m))
            : [...(t.matches || []), { aScore: '', bScore: '', ...key, ...patch }],
        };
      }),
    });
  };

  /** سؤال اليوم. رمزه يُولَّد مرة ويبقى، فالرابط المرسَل ما يموت. */
  const saveQuestion = () => {
    if (!form.text?.trim()) { setForm({ ...form, error: 'اكتب السؤال' }); return; }
    const mode = form.mode === 'choice' ? 'choice' : 'open';
    const options = mode === 'choice'
      ? (form.options || []).map((o) => ({ id: o.id, text: String(o.text || '').trim() })).filter((o) => o.text)
      : [];
    if (mode === 'choice' && options.length < 2) { setForm({ ...form, error: 'اكتب اختيارين فأكثر' }); return; }
    if (mode === 'choice' && !options.some((o) => o.id === form.correctId)) {
      setForm({ ...form, error: 'علّم الاختيار الصحيح' }); return;
    }
    const old = data.questions.find((q) => q.id === form.id);
    const fields = {
      text: form.text.trim(), mode, options,
      correctId: mode === 'choice' ? form.correctId : '',
      answer: mode === 'open' ? String(form.answer || '').trim() : '',
      alsoOk: mode === 'open'
        ? String(form.alsoOkText || '').split('\n').map((x) => x.trim()).filter(Boolean) : [],
      levels: (form.levels || []).filter((lv) => LEVELS.includes(lv)),
      programId: form.programId || '', weekId: form.weekId || '',
      open: form.open !== false,
      texts: form.texts || {},
    };
    save({
      ...data,
      questions: form.id
        ? data.questions.map((q) => (q.id !== form.id ? q : { ...q, ...fields }))
        : [...data.questions, mark({ id: uid(), token: makeSignupToken(), answers: [], ...fields }, true)],
    });
    closeModal();
  };
  /** ومثل غيره يمرّ بالصندوق: سؤالٌ فيه أجوبة الأولاد لا يُمحى بلا رجعة. */
  const removeQuestion = (qid) => {
    const gone = data.questions.find((q) => q.id === qid);
    save({
      ...data,
      questions: data.questions.filter((q) => q.id !== qid),
      ...(gone ? { trash: intoTrash('question', gone, { label: gone.text || 'سؤال' }) } : {}),
    });
  };
  const toggleQuestion = (qid) => {
    const q = data.questions.find((x) => x.id === qid);
    linkSet({ questionId: qid, open: q?.open === false });
  };
  /** تعليم جوابٍ بيدك. والثالثة تمسح ما علّمته فيرجع لحكم الآلة. */
  const markAnswer = (qid, aid, mark2) => save({
    ...data,
    questions: data.questions.map((q) => (q.id !== qid ? q : {
      ...q,
      answers: (q.answers || []).map((a) => (a.id !== aid ? a : { ...a, mark: a.mark === mark2 ? '' : mark2 })),
    })),
  });
  /** ومثل كل حذف: يمرّ بالصندوق، فيُعرف أنه بإذنك — ويرجع لو غلطت. */
  const removeAnswer = (qid, aid) => {
    const q = data.questions.find((x) => x.id === qid);
    const gone = (q?.answers || []).find((a) => a.id === aid);
    save({
      ...data,
      questions: data.questions.map((x) => (x.id !== qid ? x : {
        ...x, answers: (x.answers || []).filter((a) => a.id !== aid),
      })),
      ...(gone ? { trash: intoTrash('answer', gone, {
        label: `${gone.student || 'جواب'} — ${gone.text || ''}`.trim(),
        where: { questionId: qid },
      }) } : {}),
    });
  };

  /**
   * القرعة: يسحبها الخادم ويكتبها في نداءٍ واحد، فأول ضغطةٍ هي القرعة ولا
   * يقدر أحد يعيدها في السرّ حتى يطلع الاسم الذي يريده.
   *
   * وما رجع به الخادم نردّه على ما لم يُحفظ بعد، وإلا طمست حفظتُنا التالية
   * القرعةَ وهي مبنيّة على نسخةٍ ما فيها.
   */
  /** القرعة على ما اخترتَ من الأسئلة: واحدًا أو كلَّها أو ما انتقيتَ. */
  const drawWinners = async (qids, opts) => {
    const ids = Array.isArray(qids) ? qids : [qids];
    if (!cloudOn) {
      const qs = ids.map((id) => data.questions.find((x) => x.id === id)).filter(Boolean);
      const draw = qs.length && makeDrawMany(qs, opts, { id: uid(), by: currentUser?.name || '' });
      if (!draw) return null;
      await save(applyDrawMany(data, qs.map((q) => q.id), draw));
      return draw;
    }
    const r = await api('question_draw', { token: sess.current.token, questionIds: ids, opts });
    if (r.status !== 200 || !r.body?.draw) return null;
    if (queueRef.current) queueRef.current = merge3(baseRef.current, queueRef.current, r.body.data);
    adopt(r.body.data, r.body.rev);
    return r.body.draw;
  };

  /**
   * «غاب» — الاسم خرج فائزًا وما جاء، فينزل بدله.
   *
   * ولا سحبَ جديد هنا: البديلُ من الترتيب الذي سُحب في الضغطة الأولى وكُتب
   * قبل أن يُقرأ اسم. فهذي حفظةُ تعليمٍ لا قرعة — والخادم يُعيد حساب
   * الفائزين من الترتيب نفسه، فما يكتب الجهازُ فائزًا بيده.
   */
  const markDrawAbsent = async (drawId, name) => {
    const next = applyAbsent(data, drawId, name);
    const q = (next.questions || []).find((x) => (x.draws || []).some((d) => d.id === drawId));
    const draw = (q?.draws || []).find((d) => d.id === drawId) || null;
    if (!draw) return null;
    await save(next);
    return draw;
  };

  /** أدوات المسابقة: اسم الأداة وكميتها (أقماع ٦، كورة ٢…). */
  const addTool = () => {
    const name = (form.toolName || '').trim();
    if (!name) return;
    setForm({ ...form, tools: [...(form.tools || []), { id: uid(), name, qty: Number(form.toolQty || 1) }], toolName: '', toolQty: '' });
  };
  const removeTool = (id) => setForm({ ...form, tools: (form.tools || []).filter((t) => t.id !== id) });

  /**
   * صور المسابقات تروح للخادم مثل صور البرامج، وما ينحفظ في البيانات إلا معرّفها.
   *
   * كانت تنحفظ داخل ملف البيانات نفسه، فتثقله وتقرّبه من سقف الطلب — والصورة
   * الواحدة تعادل آلاف الأسماء. وبعد الآن ما فيه سقف عمليًا مهما كثرت الصور.
   */
  const addPhotos = async (files) => {
    setForm((f) => ({ ...f, imgBusy: true, imgError: '' }));
    const added = [];
    let failed = 0;
    for (const f of Array.from(files).slice(0, 6)) {
      try {
        const dataUrl = await readImage(f, GALLERY);
        const r = await api('img_put', { token: sess.current.token, data: dataUrl });
        if (r.status !== 200 || !r.body?.id) throw new Error('ما وصلت الصورة');
        added.push({ id: uid(), key: r.body.id });
      } catch { failed += 1; }
    }
    setForm((prev) => ({
      ...prev,
      photos: [...(prev.photos || []), ...added],
      imgBusy: false,
      imgError: failed ? `ما قدرنا نرفع ${say(failed, 'photo')}. جرّب مرة ثانية.` : '',
    }));
  };

  /** مصدر عرض صورة المسابقة: الجديدة بمعرّفها، والقديمة بما انحفظ داخل الملف. */
  const photoSrc = (ph) => (ph.key ? `/api/img/${ph.key}` : ph.src);
  const removePhoto = (id) => setForm({ ...form, photos: (form.photos || []).filter((p) => p.id !== id) });

  const addTrip = () => {
    if (!form.name) return;
    save({ ...data, trips: [...data.trips, mark({ id: uid(), termKey, name: form.name.trim(), date: form.date || '', incomeItems: [], expenseItems: [] }, true)] });
    closeModal();
  };
  /** سفرةٌ جديدة بنفس الشباب والمسؤولين والمُدخِلين، بلا مصروفٍ ولا تسوية — ثم تُفتح. */
  const doCopyTrip = () => {
    if (!form.name?.trim() || !trip) return;
    const nid = uid();
    save({ ...data, trips: [...data.trips, mark(copyTrip(trip, { id: nid, name: form.name, date: form.date, termKey }), true)] });
    setSelectedTripId(nid);
    closeModal();
  };
  const patchTrip = (patch) => save({ ...data, trips: data.trips.map((t) => (t.id !== selectedTripId ? t : { ...t, ...patch })) });
  const typeTrip = (patch) => saveTyping({ ...data, trips: data.trips.map((t) => (t.id !== selectedTripId ? t : { ...t, ...patch })) });
  /** بنود السفرة: كل بند باسمه ومبلغه، عشان تعرف كل سفرة وين راحت فلوسها. */
  const addTripItem = (key, again = false) => {
    if (key === 'expenseItems') {
      // من دفع: إلزامي، فلا يُسجَّل مصروفٌ بلا دافع ثم يضيع من حساب أحدهم
      if (!String(form.paidBy || '').trim()) { setForm({ ...form, error: 'اختر من دفع' }); return; }
      // وش شريت: سكن أو بنزين أو أكل وشرب، و«أخرى» يكتب فيها بالضبط
      if (!form.cat) { setForm({ ...form, error: 'اختر وش شريت' }); return; }
      if (form.cat === 'أخرى' && !form.name?.trim()) { setForm({ ...form, error: 'اكتب وش شريت بالضبط' }); return; }
      if (!(Number(form.amount) > 0)) { setForm({ ...form, error: 'اكتب المبلغ' }); return; }
      // اليوم والنوع ومن دفع: بهم يعرف كم لكل واحدٍ من الشباب
      const fields = { name: form.cat === 'أخرى' ? form.name : (form.sub || form.cat), amount: form.amount, day: form.day || currentDay(trip), cat: form.cat, paidBy: form.paidBy, sub: form.cat === 'أكل وشرب' ? form.sub : '' };
      // تعديل بندٍ قائم: يبقى معرّفه ومن أدخله وتُوضع عليه علامة «عُدّل»
      if (form.editId) {
        const old = (trip.expenseItems || []).find((x) => x.id === form.editId);
        const nights = form.cat === 'سكن' && !old?.grp ? Number(form.nights || 1) : 1;
        // سكنٌ واحد يُجعل على أيام: يبقى بندُه الأول بمعرّفه ومن أدخله، وتلحق به بقية الأجزاء
        if (old && nights > 1) {
          const parts = makeSpread({ ids: [old.id, ...Array.from({ length: nights - 1 }, () => uid())], name: fields.name, amount: fields.amount, startDay: fields.day, n: nights, cat: fields.cat, paidBy: fields.paidBy, by: old.by })
            .map((x) => ({ ...x, edited: true }));
          patchTrip({ expenseItems: (trip.expenseItems || []).flatMap((x) => (x.id === old.id ? parts : [x])) });
          closeModal();
          return;
        }
        patchTrip({ expenseItems: (trip.expenseItems || []).map((x) => (x.id === form.editId ? editExpense(x, fields) : x)) });
        closeModal();
        return;
      }
      // سكنٌ يغطي عدة أيام: بنودٌ بعدد الأيام، لكل يومٍ نصيبه
      const nights = form.cat === 'سكن' ? Number(form.nights || 1) : 1;
      if (nights > 1) {
        const parts = makeSpread({ ids: Array.from({ length: nights }, () => uid()), name: fields.name, amount: fields.amount, startDay: fields.day, n: nights, cat: fields.cat, paidBy: fields.paidBy, by: effectiveUser?.id });
        patchTrip({ expenseItems: [...(trip.expenseItems || []), ...parts] });
        if (again) setForm({ itemKey: 'expenseItems', day: parts[parts.length - 1].day, paidBy: form.paidBy || '', cat: '', sub: '', nights: 1, amount: '', name: '', added: (form.added || 0) + 1 });
        else closeModal();
        return;
      }
      const item = makeExpense({ id: uid(), ...fields, by: effectiveUser?.id });
      patchTrip({
        expenseItems: [...(trip.expenseItems || []), item],
        ...(item.paidBy && !(trip.people || []).includes(item.paidBy) ? { people: [...new Set([...(trip.people || []), item.paidBy])] } : {}),
      });
      // «إضافة وآخر»: يبقى النموذج مفتوحًا بنفس الدافع واليوم، فتدخل خمسة بنودٍ بلا إعادة الاختيار
      if (again) setForm({ itemKey: 'expenseItems', day: item.day, paidBy: item.paidBy || '', other: false, cat: '', sub: '', amount: '', name: '', added: (form.added || 0) + 1 });
      else closeModal();
      return;
    }
    if (!form.name?.trim()) { setForm({ ...form, error: 'اكتب اسم البند' }); return; }
    patchTrip({ [key]: [...(trip[key] || []), { id: uid(), name: form.name.trim(), amount: Number(form.amount || 0) }] });
    closeModal();
  };
  const addTripPerson = (name) => {
    const n = String(name || '').trim();
    if (!n || tripPeople(trip).includes(n)) return;
    patchTrip({ people: [...(trip.people || []), n] });
  };
  const addTripSettlement = () => {
    if (!form.person) { setForm({ ...form, error: 'اختر من أعطيته' }); return; }
    if (!(Number(form.amount) > 0)) { setForm({ ...form, error: 'اكتب المبلغ' }); return; }
    patchTrip({ settlements: [...(trip.settlements || []), makeSettlement({ id: uid(), person: form.person, amount: form.amount, date: form.date, note: form.note, how: form.how })] });
    closeModal();
  };
  const removeTripSettlement = (sid) => patchTrip({ settlements: (trip.settlements || []).filter((x) => x.id !== sid) });
  /**
   * «سدّد لي»: الدافع المربوط يسجّل ما وصله، ومعه صورة الحوالة ليُرجَع إليها.
   *
   * يُسجَّل باسمه وحده (والخادم يتحقق)، فلا ينتظر مسؤولًا ما له خلق يدخل.
   */
  const attachSlip = async (file) => {
    if (!file) return;
    setForm((f) => ({ ...f, slipBusy: true, error: '' }));
    try {
      const dataUrl = await readImage(file, GALLERY);
      const r = await api('img_put', { token: sess.current.token, data: dataUrl });
      if (r.status !== 200 || !r.body?.id) throw new Error('x');
      setForm((f) => ({ ...f, slipBusy: false, slip: { ref: r.body.id, name: String(file.name || '').slice(0, 120), type: dataUrl.slice(5, dataUrl.indexOf(';')) } }));
    } catch {
      setForm((f) => ({ ...f, slipBusy: false, error: 'ما وصلت الصورة. جرّب مرة ثانية.' }));
    }
  };
  const saveReceived = () => {
    const person = (effectiveUser?.payerName || '').trim();
    if (!person) return;
    if (!(Number(form.amount) > 0)) { setForm({ ...form, error: 'اكتب المبلغ الذي وصلك' }); return; }
    // إما صورة الحوالة أو نصّها: ما يُقبل استلامٌ بلا دليل، فيُرجَع إليه بعدين
    if (!form.slip && !String(form.proof || '').trim()) { setForm({ ...form, error: 'ارفق صورة الحوالة أو الصق نصّها' }); return; }
    patchTrip({ settlements: [...(trip.settlements || []), { ...makeSettlement({ id: uid(), person, amount: form.amount, how: 'تحويل', note: String(form.proof || '').trim().slice(0, 600) }), self: true, ...(form.slip ? { receipt: form.slip } : {}) }] });
    closeModal();
  };
  const openEditExpense = (it) => {
    const known = TRIP_CATS.includes(it.cat);
    // ما كُتب قديمًا بنوعٍ خارج القائمة يُفتح «أخرى» باسمه، فلا يضيع ما كُتب
    setForm({ itemKey: 'expenseItems', editId: it.id, cat: known ? it.cat : 'أخرى', name: (!known || it.cat === 'أخرى') ? it.name : '', sub: it.sub || '', paidBy: it.paidBy || '', amount: it.amount, day: it.day || currentDay(trip), editGrp: Boolean(it.grp), nights: 1 });
    setModal('addTripItem');
  };
  const removeTripItem = (key, itemId) => {
    const it = (trip[key] || []).find((x) => x.id === itemId);
    // جزءٌ من سكنٍ مقسَّم: يُسأل عن الكل، وإلا بقي بعض الأجزاء يتيمًا بمبلغٍ لا يُفهم
    if (key === 'expenseItems' && it?.grp) {
      const n = (trip[key] || []).filter((x) => x.grp === it.grp).length;
      askConfirm(`هذا جزء من سكنٍ مقسَّم على ${n} أيام. تحذف الأجزاء كلها؟`, () => patchTrip({ [key]: (trip[key] || []).filter((x) => x.grp !== it.grp) }), 'نعم، احذفها كلها');
      return;
    }
    patchTrip({ [key]: (trip[key] || []).filter((x) => x.id !== itemId) });
  };
  const removeTrip = (tid) => {
    const gone = data.trips.find((t) => t.id === tid);
    save({
      ...data,
      trips: data.trips.filter((t) => t.id !== tid),
      ...(gone ? { trash: intoTrash('trip', gone) } : {}),
    });
    goto('trips');
  };

  /* ------------------------------- خيركم ------------------------------- */

  const patchKhayr = (patch) => save({ ...data, khayr: { ...data.khayr, ...patch } });

  /** نموذج تعديل الطالب: الورد يرجع بوحدته اللي كُتب بها، لا بالأوجه الخام. */
  const khayrStudentForm = (st) => {
    const unit = st.wird?.reviewUnit || 'parts';
    const mem = st.mem || {};
    return {
      ...st,
      tathbit: st.wird?.tathbit || 0,
      hifz: st.wird?.hifz || 0,
      review: unit === 'parts'
        ? Math.round((Number(st.wird?.review || 0) / PAGES_PER_PART) * 100) / 100
        : Number(st.wird?.review || 0),
      reviewUnit: unit,
      memFrom: mem.from || '', memTo: mem.to || '',
      memAmount: mem.amount || '', memUnit: mem.unit || 'parts',
      memTarget: mem.target || 3,
      // الجهة الثانية: تُحمَّل إن كانت، وإلا بقيت الخانة مطويّة
      memX: mem.extra
        ? { from: mem.extra.from || '', to: mem.extra.to || '',
          amount: mem.extra.amount || '', unit: mem.extra.unit || mem.unit || 'parts' }
        : null,
    };
  };

  const saveKhayrStudent = () => {
    if (!form.name?.trim()) { setForm({ ...form, error: 'اكتب اسم الطالب' }); return; }
    const fields = {
      name: form.name.trim(),
      phone: normalizePhone(form.phone || ''),
      wird: {
        // المراجعة تُقال بالأجزاء والتثبيت والحفظ بالأوجه — نخزّنها كلها أوجهًا
        review: toPages(form.review, form.reviewUnit || 'parts'),
        reviewUnit: form.reviewUnit || 'parts',
        tathbit: Number(form.tathbit || 0),
        hifz: Number(form.hifz || 0),
      },
      mem: {
        from: form.memFrom || '',
        to: form.memTo || '',
        amount: Number(form.memAmount || 0),
        unit: form.memUnit || 'parts',
        target: Math.max(1, Number(form.memTarget || 3)),
        /*
          والجهة الثانية ما تُخزَّن إلا لو كُتبت فعلًا — فسجلّ عامّة الطلاب
          يبقى كما كان، بلا خانةٍ فاضية تثقله.
        */
        ...(form.memX && (form.memX.from || form.memX.to || Number(form.memX.amount))
          ? { extra: {
            from: form.memX.from || '', to: form.memX.to || '',
            amount: Number(form.memX.amount || 0), unit: form.memX.unit || form.memUnit || 'parts',
          } }
          : {}),
      },
      userId: form.userId || '',
    };
    patchKhayr({
      students: form.id
        ? data.khayr.students.map((s) => (s.id !== form.id ? s : mark({ ...s, ...fields }, false)))
        : [...data.khayr.students, mark({ id: uid(), ...fields }, true)],
    });
    closeModal();
  };

  /** يمشي الطالب ويمشي تسميعه معه — ما نخلّي سجلات معلّقة بلا صاحب. */
  const removeKhayrStudent = (sid) => {
    const st = data.khayr.students.find((s) => s.id === sid);
    save({
      ...data,
      khayr: {
        ...data.khayr,
        students: data.khayr.students.filter((s) => s.id !== sid),
        sessions: data.khayr.sessions.map((se) => {
          const { [sid]: gone, ...rest } = se.entries || {};
          return { ...se, entries: rest };
        }),
      },
      ...(st ? { trash: intoTrash('khayrStudent', st) } : {}),
    });
  };

  const addKhayrSession = () => {
    if (!form.date?.trim()) { setForm({ ...form, error: 'اكتب تاريخ الجلسة' }); return; }
    const created = mark({ id: uid(), termKey, date: form.date.trim(), entries: {} }, true);
    patchKhayr({ sessions: [...data.khayr.sessions, created] });
    setSelectedKhayrSessionId(created.id);
    setModal(null); setForm({});
    goto('khayrSession');
  };

  const removeKhayrSession = (sid) => {
    const gone = data.khayr.sessions.find((s) => s.id === sid);
    save({
      ...data,
      khayr: { ...data.khayr, sessions: data.khayr.sessions.filter((s) => s.id !== sid) },
      ...(gone ? { trash: intoTrash('khayrSession', gone, { label: `جلسة ${gone.date}` }) } : {}),
    });
    goto('khayr');
  };

  /* --------------------------- تعليم الوضوء --------------------------- */

  const patchWudu = (patch) => save({ ...data, wudu: { ...data.wudu, ...patch } });

  const saveWuduStudent = () => {
    if (!form.name?.trim()) { setForm({ ...form, error: 'اكتب اسم الطالب' }); return; }
    const fields = { name: form.name.trim(), notes: (form.notes || '').trim() };
    patchWudu({
      students: form.id
        ? data.wudu.students.map((s) => (s.id !== form.id ? s : mark({ ...s, ...fields }, false)))
        : [...data.wudu.students, mark({ id: uid(), steps: {}, ...fields }, true)],
    });
    closeModal();
  };

  const removeWuduStudent = (sid) => {
    const st = data.wudu.students.find((s) => s.id === sid);
    save({
      ...data,
      wudu: { ...data.wudu, students: data.wudu.students.filter((s) => s.id !== sid) },
      ...(st ? { trash: intoTrash('wuduStudent', st) } : {}),
    });
  };

  /**
   * تبديل خطوة يختم تاريخ الإتقان آليًا: لحظة تكتمل آخر خطوة، لا حين يُسأل
   * المعلّم عنه بعدها بأسبوع فينسى. وإن عاد الطالب خطوةً يُمحى الختم، فلو
   * أكملها ثانيةً سُجّل إتقانًا جديدًا لا نفس الأسبوع القديم.
   */
  const toggleWuduStep = (sid, stepId) => {
    patchWudu({
      students: data.wudu.students.map((s) => {
        if (s.id !== sid) return s;
        const steps = { ...s.steps, [stepId]: !s.steps?.[stepId] };
        const nowMastered = wuduMastered({ steps }, data.wudu.steps);
        return mark({ ...s, steps, masteredAt: nowMastered ? (s.masteredAt || Date.now()) : null }, false);
      }),
    });
  };

  /**
   * خطوات الوضوء نفسها: قائمةٌ معدَّلة لا ثابتة، لأن كل معلّمٍ يُعلّم بترتيبٍ
   * يناسبه. حذفُ خطوة لا يمحو أثرها من سجلّ من أتقنها — يبقى محفوظًا بلا أثر
   * ظاهر، فلو رجعت الخطوة بنفس معرّفها رجع معها.
   */
  const saveWuduSteps = (steps) => {
    const cleaned = (steps || []).map((s) => ({ ...s, text: (s.text || '').trim() })).filter((s) => s.text);
    patchWudu({ steps: cleaned.length ? cleaned : DEFAULT_WUDU_STEPS() });
  };

  /**
   * تسميع طالب في جلسة. الغائب ما نحفظ له مدى ولا أوجه — نحفظ ما حمّله الشيخ
   * وبس، عشان ما يبقى في السجل كلام من نموذج فُتح ثم بُدّل قراره.
   */
  /**
   * نموذج تسميع: خانة «من» تُفتح على مكان وقوفه في آخر جلسة، وما يلزم الشيخ
   * يتذكّره ولا يرجع يدوّره. ولو كان مسجّلًا من قبل نفتح ما سُجّل كما هو.
   */
  const khayrEntryForm = (st, session) => {
    const entry = session.entries?.[st.id];
    if (entry) {
      const unit = entry.review?.unit || st.wird?.reviewUnit || 'parts';
      return {
        studentId: st.id, ...entry, due: entry.due ?? '', reviewUnit: unit,
        review: {
          ...entry.review,
          pages: unit === 'parts'
            ? Math.round((Number(entry.review?.pages || 0) / PAGES_PER_PART) * 100) / 100
            : Number(entry.review?.pages || 0),
        },
      };
    }
    // جلسات ما قبل هذي وحدها — الموضع يُؤخذ من الماضي لا من المستقبل
    const before = khayr.sessions.filter((x) => String(x.date || '') < String(session.date || ''));
    const stops = stopsOf(st, before);
    /*
      وموضعُ الجهة الثانية معه.

      كان يُحفظ موضعٌ واحد، فيفتح الشيخُ الجلسةَ الجاية فيجد «من» الأولى
      مملوءةً والثانية فاضيةً يكتبها بيده كل مرة. والجهتان سواءٌ في أنه
      وقف فيهما.
    */
    const xstops = stopsExtraOf(st, before);
    return {
      studentId: st.id, present: true, due: '',
      reviewUnit: st.wird?.reviewUnit || 'parts',
      ...Object.fromEntries(PARTS.map((p) => [p.id, {
        ...(stops[p.id] || {}),
        ...(xstops[p.id] ? { extra: { ...xstops[p.id] } } : {}),
      }])),
    };
  };

  const saveKhayrEntry = () => {
    const sid = form.studentId;
    const entry = form.present === false
      ? { present: false, due: Number(form.due || 0), note: (form.note || '').trim() }
      : {
        present: true,
        note: (form.note || '').trim(),
        ...Object.fromEntries(PARTS.map((p) => {
          const v = form[p.id] || {};
          const x = v.extra;
          /*
            المدى الثاني في الأقسام الثلاثة، وما يُخزَّن إلا لو كُتب فعلًا —
            فسجلّ عامّة الطلاب يبقى كما كان، بلا خانة فاضية تثقله.

            وكان مشروطًا بالمراجعة وحدها، فلمّا فُتحت الخانة في التثبيت
            انفتحت في الشاشة وسقطت عند الحفظ: يكتبه الشيخ فيراه، ثم يرجع
            فلا يجده. فحصتُ فتحَ الخانة ولم أفحص حفظَها — وهذا موضع العطب.
          */
          const hasExtra = !!(x && (x.from || x.to || Number(x.pages)));
          return [p.id, {
            from: v.from || '', fromAya: v.fromAya || '',
            to: v.to || '', toAya: v.toAya || '',
            // المراجعة وحدها تُدخَل بالأجزاء أو بالأوجه؛ المخزَّن أوجه دائمًا
            pages: p.id === 'review' ? toPages(v.pages, form.reviewUnit || 'parts') : Number(v.pages || 0),
            ...(p.id === 'review' ? { unit: form.reviewUnit || 'parts' } : {}),
            ...(hasExtra ? {
              extra: {
                from: x.from || '', fromAya: x.fromAya || '',
                to: x.to || '', toAya: x.toAya || '',
                pages: Number(x.pages || 0),
              },
            } : {}),
          }];
        })),
      };
    patchKhayr({
      sessions: data.khayr.sessions.map((se) => (se.id !== selectedKhayrSessionId ? se
        : { ...se, entries: { ...se.entries, [sid]: entry } })),
    });
    closeModal();
  };

  const clearKhayrEntry = (sessionId, sid) => patchKhayr({
    sessions: data.khayr.sessions.map((se) => {
      if (se.id !== sessionId) return se;
      const { [sid]: gone, ...rest } = se.entries || {};
      return { ...se, entries: rest };
    }),
  });

  /* --------------------------- رابط التسجيل --------------------------- */

  const signupPatched = (patch) => ({
    ...data,
    programs: data.programs.map((p) => (p.id !== program.id ? p
      : { ...p, signup: { ...emptySignup(), ...(p.signup || {}), ...patch } })),
  });
  /**
   * مفتاح الرابط ورمزُه ووجهتُه لا تتغيّر بحفظٍ أبدًا — حصّنها الخادم.
   * فتُغيَّر بفعلٍ مقصود، ويُكتب من فعله ومتى.
   *
   * ودالةٌ عادية لا `useCallback`: فوقها خروجٌ مبكّر، وكلُّ خطّافٍ يُكتب بعده
   * يُستدعى في رسمةٍ ولا يُستدعى في أخرى. ولا تُمرَّر في قائمة اعتماد، فما
   * ينفع فيها التذكير شيئًا أصلًا.
   */
  const linkSet = async (patch) => {
    if (!cloudOn) return false;
    const r = await api('link_set', { token: sess.current.token, ...patch });
    if (r.status !== 200 || !r.body?.data) return false;
    revRef.current = r.body.rev;
    baseRef.current = clone(r.body.data);
    setData(migrate(clone(r.body.data)));
    return true;
  };

  const patchSignup = (patch) => save(signupPatched(patch));
  /** للخانات اللي تُكتب حرفًا حرفًا: نفس الحفظ، بس بعد ما يخلص الكاتب. */
  const typeSignup = (patch) => saveTyping(signupPatched(patch));

  /** أول فتح يولّد الرمز ويقترح إعدادات معقولة بدل ما يبدأ من فراغ. */
  const toggleSignup = () => {
    const s = { ...emptySignup(), ...(program.signup || {}) };
    if (s.enabled) {
      /**
       * إقفال برنامجٍ هو وجهة الرابط العام يُميت الرابط والباركود معًا —
       * والباركود مطبوعٌ معلَّق، فلا يُقفل بصمت. نسأل، ونوقف الوجهة معه حتى
       * لا تبقى البطاقة تقول «يفتح عليه» وهو مقفول.
       */
      if (publicProgramId === program.id) {
        askConfirm(
          `«${program.name}» هو وجهة الرابط العام والباركود. إذا أقفلت تسجيله الذاتي، صار من يمسح الباركود يشوف «التسجيل مقفل». نقفله ونوقف الرابط العام معه؟`,
          () => linkSet({ programId: program.id, enabled: false, publicProgramId: '' }),
          'نعم، أقفله',
        );
        return;
      }
      linkSet({ programId: program.id, enabled: false });
      return;
    }
    // الإعدادات المرافقة تُحفظ عاديًّا، والمفتاح وحده يمرّ بالباب المقصود
    patchSignup({
      price: s.price || (program.type === 'مجمع' ? program.dayPrice || '' : ''),
      allowPerDay: s.allowPerDay !== false,
      openWeeks: s.openWeeks?.length ? s.openWeeks : (program.weeks || []).map((w) => w.id),
      accounts: s.accounts?.length ? s.accounts : data.faidAccounts.map((a) => a.id),
    });
    linkSet({ programId: program.id, enabled: true, ...(s.token ? {} : { newToken: true }) });
  };

  const regenerateToken = () => { linkSet({ programId: program.id, newToken: true }); closeModal(); };

  /**
   * قبل أن يُقفل آخر يوم.
   *
   * الرابط لا يُقفل بمفتاحه وحده: البرنامج الذي ما بقي فيه يومٌ مفتوح ولا باقة
   * ما عاد يقبل تسجيلًا، فيقرأ الأهالي «ما فتح بعد» وهو منشورٌ بينهم — إقفالٌ
   * وقع من غير أن يُقصد، وهذا أخطر من إقفالٍ مقصود لأنه يمرّ بلا انتباه.
   *
   * فنبني صورةَ البرنامج بعد الضغطة ونسألها بنفس قاعدة الخادم: إن كانت تُقفله
   * وقفنا وقلنا، وإلا مشينا بلا سؤال. والسؤال لا يمنع — من أراد الإقفال أقفل،
   * لكنه يعرف ما فعل.
   */
  const guardOpen = (nextProgram, run) => {
    if (!program?.signup?.enabled || !blocksSignup(data, nextProgram)) { run(); return; }
    askConfirm(
      'هذي آخر ما بقي مفتوحًا للتسجيل. لو أقفلتها، الرابط يبقى شغّالًا لكن ما يقبل تسجيلات، ومن يفتحه يقرأ «التسجيل ما فتح بعد».',
      run,
      'نعم، أقفلها',
    );
  };

  /** صورة البرنامج بعد تعديل إعدادات التسجيل، تُسأل قبل أن تقع */
  const ifSignup = (patch) => ({ ...program, signup: { ...emptySignup(), ...(program?.signup || {}), ...patch } });

  /* ---------------------------- الرابط العام ---------------------------- */

  /**
   * عنوان واحد للفريق لا يتغيّر، وأنت تحدّد أي برنامج يفتح عليه.
   * فولي الأمر يحفظه مرة، والباركود يُطبع مرة — والوجهة وحدها تتبدّل.
   */
  const publicUrl = `${location.origin}/r`;
  const publicProgramId = data.publicLink?.programId || '';
  const publicTarget = data.programs.find((p) => p.id === publicProgramId) || null;

  /**
   * التحويل يقفل التسجيل الذاتي عن السابق: الرابط ما يفتح إلا على واحد،
   * وتركُ القديم مفتوحًا يخلّي بابًا ما أحد ينتبه له.
   */
  const setPublicTarget = async (pid) => {
    const p = data.programs.find((x) => x.id === pid);
    const sg = { ...emptySignup(), ...(p?.signup || {}) };
    /**
     * الوجهة والمفتاح يمرّان بالباب المقصود، والإعدادات المرافقة بالحفظ العادي.
     * والسابق يُقفل: الرابط ما يفتح إلا على واحد، وترك القديم بابٌ لا يُنتبه له.
     * والجديد يُفتح معه، فما تقول البطاقة «يفتح عليه» ويقول الرابط «مقفل».
     */
    save({
      ...data,
      programs: data.programs.map((x) => (x.id !== pid ? x : {
        ...x,
        signup: {
          ...sg,
          openWeeks: sg.openWeeks?.length ? sg.openWeeks : (x.weeks || []).map((w) => w.id),
          accounts: sg.accounts?.length ? sg.accounts : data.faidAccounts.map((a) => a.id),
        },
      })),
    });
    if (publicProgramId && publicProgramId !== pid) await linkSet({ programId: publicProgramId, enabled: false });
    await linkSet({ programId: pid, enabled: true, publicProgramId: pid, ...(sg.token ? {} : { newToken: true }) });
  };
  const clearPublicTarget = () => linkSet({ publicProgramId: '' });

  /**
   * الباركود صورةً في جهازك — تنفتح في الاستوديو، وتنرسل في واتساب،
   * وتمشي للمطبعة بلا وسيط.
   *
   * وعلى الجوال نعرض لوحة المشاركة: منها تحفظه في الصور أو ترسله للمطبعة
   * مباشرةً، وهذا الذي يُراد منه أصلًا. وإن ما كانت، نزّلناه ملفًّا.
   *
   * والوصلة تُضاف للصفحة قبل ضغطها: بعض المتصفّحات تتجاهل وصلةً ما هي فيها.
   */
  const downloadQr = async () => {
    const blob = await qrPngBlob(publicUrl);
    await shareFile(blob, 'faydh-qr.png', 'باركود التسجيل');
  };

  /** نص من نصوص الصفحة. الفاضي معناه «شِله»، فنفرّق بين المكتوب والمتروك. */
  const patchText = (key, value) => {
    const s = { ...emptySignup(), ...(program.signup || {}) };
    typeSignup({ texts: { ...(s.texts || {}), [key]: value } });
  };
  /** الرجوع للنص الافتراضي = حذف ما كُتب، لا كتابته من جديد. */
  const resetText = (key) => {
    const s = { ...emptySignup(), ...(program.signup || {}) };
    const next = { ...(s.texts || {}) };
    delete next[key];
    patchSignup({ texts: next });
  };

  /**
   * الصورة تروح للخادم أول، وما ينحفظ في البيانات إلا معرّفها — عشان ما تتحمّل
   * الصور مع كل مزامنة على كل جهاز في الفريق.
   */
  const uploadImage = async (file, kind) => {
    setForm((f) => ({ ...f, imgBusy: true, imgError: '' }));
    try {
      const dataUrl = await readImage(file, kind === 'poster' ? POSTER : GALLERY);
      const r = await api('img_put', { token: sess.current.token, data: dataUrl });
      if (r.status !== 200 || !r.body?.id) throw new Error('ما قدرنا نرفع الصورة. جرّب مرة ثانية.');
      const s = { ...emptySignup(), ...(program.signup || {}) };
      if (kind === 'poster') patchSignup({ poster: r.body.id });
      else patchSignup({ gallery: [...(s.gallery || []), r.body.id].slice(0, 12) });
      setForm((f) => ({ ...f, imgBusy: false, imgError: '' }));
    } catch (e) {
      setForm((f) => ({ ...f, imgBusy: false, imgError: e.message || 'ما نفعت الصورة.' }));
    }
  };

  /** التسجيلات اللي تنتظر تأكيد وصول مبلغها، عبر البرنامج وأسابيعه. */
  /**
   * كم واحدًا سجّل من الرابط.
   *
   * ونعدّ الأرقام المرجعية لا الصفوف: المشترك في المنفصل ينزل صفًّا في كل
   * جمعةٍ يشملها اشتراكه، فلو عددنا الصفوف صار الواحدُ عشرة — ونسبةُ من فتح
   * إلى من سجّل تنقلب كذبًا في صالحنا.
   */
  const signupCount = (p) => {
    const refs = new Set();
    const scan = (list) => {
      for (const x of list || []) if (x?.source === 'link') refs.add(x.ref || x.id);
    };
    scan(p.participants);
    for (const w of p.weeks || []) scan(w.participants);
    return refs.size;
  };

  /**
   * ما ينتظر تأكيدك أنت.
   *
   * والمدفوع مقدّمًا ليس منه: صاحبه دفع المدة كلها بتحويلٍ واحد ورقمٍ واحد،
   * وأنت أكّدتَ وصوله مرة. فكان يبقى صفُّه في كل يومٍ يسألك من جديد — عشرةُ
   * أيامٍ عشرةُ تأكيدات لدفعةٍ واحدة. وهو لا ينتظرك، ينتظر يومَه: فإذا سجّلتَ
   * حضوره فيه دخل نصيبُه إيرادَ ذلك اليوم من نفسه.
   */
  const signupPending = (p) => {
    const rows = [];
    for (const part of p.participants || []) {
      if (waits(part)) rows.push({ part, where: 'البرنامج', weekId: null });
    }
    for (const w of p.weeks || []) {
      for (const part of w.participants || []) {
        if (waits(part)) rows.push({ part, where: w.name, weekId: w.id });
      }
    }
    /**
     * وصفوف التسجيل الواحد تُجمع في بطاقة.
     *
     * فمن اشترك موسمًا نزل صفًّا في كل يوم، وكانت تطلع لك عشرُ بطاقاتٍ باسمٍ
     * واحد لدفعةٍ واحدة — فتؤكّد عشرًا وقد حوّل مرة. والبطاقة تحمل مجموعَ ما
     * حوّله، فهو الذي في الإيصال الذي قدامك، ويكفي فيها «وصل» واحدة.
     */
    const by = new Map();
    for (const r of rows) {
      const key = r.part.ref || r.part.id;
      const g = by.get(key);
      if (!g) by.set(key, { ...r, parts: [r.part], amount: Number(r.part.amount || 0), days: [r.where] });
      else { g.parts.push(r.part); g.amount += Number(r.part.amount || 0); g.days.push(r.where); }
    }
    return [...by.values()].map((g) => ({
      ...g,
      where: g.days.length > 1 ? `${g.parts[0].packageName || 'اشتراك'} · ${g.days.length} ${g.days.length > 2 ? 'أيام' : 'يومين'}` : g.days[0],
    }));
  };

  /** التأكيد يعني: الفلوس وصلت الحساب فعلًا. عندها فقط يدخل الإيراد. */
  /**
   * تأكيد وصول المبلغ.
   *
   * والتسجيل الواحد من الرابط دفعةٌ واحدة بإيصالٍ واحد ورقمٍ واحد، وإن نزل
   * صفًّا في كل أسبوع. فتأكيدُ صفٍّ منه إقرارٌ بوصول المبلغ كله — وإخوته تبقى
   * معلّقة (فما تدخل إيراد أسبوعٍ ما صار) لكنها تُعلَّم «مدفوع مقدّمًا»، لأن
   * «ينتظر تأكيدك» كذبٌ على مالٍ في يدك.
   */
  /**
   * ومن حضر وقت ما تؤكّد مبلغه يُحضَّر معه في نفس الضغطة — `attend` تسمّي
   * صفّه بعينه (لا إخوته المدفوعين مقدّمًا)، فلا تحتاج تؤكّد هنا ثم تدوّر
   * عليه في قائمة الحضور لتحضّره.
   */
  const clearPendingFlag = (pred, attend = null) => save({
    ...data,
    programs: data.programs.map((p) => {
      if (p.id !== program.id) return p;
      const paidRefs = new Set();
      const scan = (part) => { if (pred(part) && part.ref) paidRefs.add(part.ref); };
      (p.participants || []).forEach(scan);
      (p.weeks || []).forEach((w) => (w.participants || []).forEach(scan));
      const fix = (part) => {
        if (pred(part)) {
          const done = { ...part, pending: false, prepaid: false, confirmedAt: Date.now() };
          return attend?.partId === part.id && !isGrouped ? { ...done, attendance: 'حاضر' } : done;
        }
        if (part.pending && part.ref && paidRefs.has(part.ref)) return { ...part, prepaid: true };
        return part;
      };
      return {
        ...p,
        ...(attend && isGrouped ? {
          attendance: { ...(p.attendance || {}), [attend.weekId]: { ...((p.attendance || {})[attend.weekId] || {}), [attend.partId]: 'حاضر' } },
        } : {}),
        participants: (p.participants || []).map(fix),
        weeks: (p.weeks || []).map((w) => ({ ...w, participants: (w.participants || []).map(fix) })),
      };
    }),
  });

  /** أين يقع هذا المشترك: أي برنامج، وأي أسبوع إن كان البرنامج منفصلًا. */
  const locatePart = (partId) => {
    for (const p of data.programs) {
      if ((p.participants || []).some((x) => x.id === partId)) return { prog: p, week: null };
      for (const w of p.weeks || []) {
        if ((w.participants || []).some((x) => x.id === partId)) return { prog: p, week: w };
      }
    }
    return null;
  };

  /**
   * الإيصال.
   *
   * البرنامج المنفصل ينزل التسجيل الواحد صفًّا لكل أسبوع، وكلها تحمل رقمًا
   * واحدًا. فالورقة تجمعها: مبلغٌ واحد وأيامٌ مسمّاة — لا ورقة لكل أسبوع
   * يظنّها ولي الأمر مطالبات متكرّرة.
   *
   * ولا تُصدر إلا لمن تأكّد وصول مبلغه: قبل ذلك ما استلمنا شيئًا نشهد به.
   */
  const receiptOf = (prog, part) => {
    const mine = [];
    const same = (x) => x.id === part.id || (part.ref && x.ref === part.ref);
    for (const x of prog.participants || []) if (same(x)) mine.push({ part: x, week: null });
    for (const w of prog.weeks || []) for (const x of w.participants || []) if (same(x)) mine.push({ part: x, week: w });
    const paid = mine.filter((r) => !r.part.pending);
    const rows = paid.length ? paid : mine;
    const weeks = rows.map((r) => r.week).filter(Boolean);
    const days = weeks.length
      ? weeks.map((w) => w.name).join('، ')
      : enrolledDays(part, prog.weeks || []).map((w) => w.name).join('، ');
    return {
      amount: rows.reduce((s, r) => s + (r.part.accountId === 'unpaid' ? 0 : Number(r.part.amount || 0)), 0),
      days,
      at: rows.map((r) => r.part.confirmedAt).filter(Boolean).sort()[0] || Date.now(),
    };
  };

  const sendReceipt = async (part) => {
    const at = locatePart(part.id);
    if (!at) return;
    const { prog } = at;

    /* بياناتٌ سبقت الترقيم: نختم رقمها الآن ثم نصدر، فما يبقى مشتركٌ بلا إيصال */
    let p = part;
    if (!p.ref) {
      const ref = nextRef(data, yearOf(prog.termKey));
      p = { ...p, ref };
      const stamp = (x) => (x.id === p.id ? { ...x, ref } : x);
      save({
        ...data,
        programs: data.programs.map((x) => (x.id !== prog.id ? x : {
          ...x,
          participants: (x.participants || []).map(stamp),
          weeks: (x.weeks || []).map((w) => ({ ...w, participants: (w.participants || []).map(stamp) })),
        })),
      });
    }

    const sum = receiptOf(prog, p);
    const stu = (data.students || []).find((s) => s.id === p.studentId);
    const g = stu && (data.guardians || []).find((x) => x.id === stu.guardianId);
    const acc = data.faidAccounts.find((a) => a.id === p.accountId);

    setRecBusy(p.id);
    try {
      const blob = await receiptPngBlob(data.receipt, {
        team: TEAM_NAME,
        ref: p.ref,
        date: hijri(sum.at),
        student: p.name,
        guardian: g?.name || guardianNameFrom(p.name),
        phone: g?.phone || '',
        program: prog.name,
        days: sum.days,
        place: placeOf(data, prog).name,
        amount: fmt(sum.amount),
        pay: p.accountId === 'unpaid' ? '' : (acc?.name || ''),
      }, { logo: LOGO_MARK_WHITE });
      await shareFile(blob, receiptFileName(p.ref), `إيصال ${p.name}`);
    } finally {
      setRecBusy('');
    }
  };

  /**
   * متأخرات الطالب: ما بقي عليه في برامج سابقة عبر المواسم كلها.
   *
   * قبلها كان الدين يضيع بين المواسم — يسجّل في الترم الجديد وأنت ما تدري
   * إنه ما دفع اللي قبله، وما تكتشفه إلا يوم تقفل حسابات السنة. فنقولها لك
   * وأنت واقف عليه، لا بعد سنة.
   */
  const arrearsOf = (studentId, name, exceptProgramId) => {
    if (!studentId && !(name || '').trim()) return [];
    return unpaidRows(data.programs)
      .filter((r) => r.program.id !== exceptProgramId)
      .filter((r) => (studentId ? r.part.studentId === studentId : sameName(r.part.name, name)))
      .map((r) => {
        const due = r.due || Number(r.part.amount || 0);
        return { ...r, due, known: due > 0, label: `${r.program.name}${r.week ? ` · ${r.week.name}` : ''}` };
      });
  };
  /**
   * البرنامج اللي ما فيه سعر مسجّل ما نعرف كم على مشتركه — لكن نعرف يقينًا
   * إنه ما دفع. فنقولها بلا رقم، ولا نسقطه من القائمة: دَينٌ مجهول المقدار
   * دَينٌ، وإسقاطه لأننا ما نعرف حجمه إخفاءٌ لا اختصار.
   */
  const arrearsTotal = (rows) => rows.filter((r) => r.known).reduce((s, r) => s + r.due, 0);
  const arrearsText = (rows) => {
    const sum = arrearsTotal(rows);
    const blind = rows.filter((r) => !r.known).length;
    if (sum && blind) return `${fmt(sum)} ر.س و${say(blind, 'signup')} بلا مبلغ مسجّل`;
    if (sum) return `${fmt(sum)} ر.س`;
    return `${say(rows.length, 'signup')} بلا مبلغ مسجّل`;
  };

  /**
   * «ما وصل» = يحذف التسجيل. اللي يسجّل ويحط «كاش» ثم ما يجي، أو يكتب إنه
   * حوّل بلا إيصال — يمشي من القائمة، ويبقى شهرًا في الصندوق لو غلطت.
   */
/**
   * الحذف يمشي على التسجيل كله لا على صفٍّ منه: «ما وصل» تعني أن الدفعة ما
   * وصلت، فلا يبقى منها صفٌّ في يومٍ آخر يتيمًا.
   */
  const dropPending = (parts, weekId) => {
    const ids = new Set((parts || []).map((x) => x.id));
    const rid = (l) => ({ participants: (l.participants || []).filter((x) => !ids.has(x.id)) });
    let next = data;
    next = { ...next, programs: next.programs.map((p) => (p.id !== program.id ? p : {
      ...p, ...rid(p), weeks: (p.weeks || []).map((w) => ({ ...w, ...rid(w) })),
    })) };
    save({ ...next, trash: intoTrash('participant', parts[0], { where: { programId: program.id, weekId: weekId || '' } }) });
  };

  const askDropPending = ({ part, parts, where, weekId, amount }) => {
    const acc = (data.faidAccounts.find((a) => a.id === part.accountId) || {}).name || 'بلا حساب';
    askConfirm(
      `حذف تسجيل ${part.name}؟`,
      () => dropPending(parts, weekId),
      'نعم، احذف',
      {
        lines: [
          `المبلغ: ${fmt(amount)} ر.س · ${acc}`,
          `${where}`,
          `سجّل ${agoText(part.submittedAt) || 'بتاريخ غير مسجّل'}${part.receipt ? '' : ' · ما أرفق إيصالًا'}`,
        ],
        ...(part.receipt ? {
          warn: 'هذا أرفق إيصالًا',
          warnNote: 'العابث غالبًا ما يرفق شيئًا — راجع الإيصال قبل ما تحذف.',
        } : {}),
      },
    );
  };

  const confirmPending = (partId) => clearPendingFlag((part) => part.id === partId);
  /** تأكيدٌ وتحضيرٌ في ضغطةٍ واحدة — لمن يحضر وقت ما تؤكّد مبلغه. */
  const confirmAndAttend = (partId, weekId = selectedWeekId) =>
    clearPendingFlag((part) => part.id === partId, { partId, weekId });
  /** والكل مثل الواحد: صفٌّ من كل تسجيل، وإخوته تتبعه بالرقم نفسه. */
  const confirmAllPending = () => {
    const reps = new Set(signupPending(program).map((g) => g.part.id));
    clearPendingFlag((part) => reps.has(part.id));
    closeModal();
  };
  /** تأكيد قائمة انتظار يوم أو أسبوع دفعة وحدة، بلا ما تمس بقية البرنامج. */
  const confirmMany = (list) => {
    const ids = new Set(list.map((p) => p.id));
    askConfirm(
      `تأكيد وصول مبالغ ${say(list.length, 'signup')}؟ بينتقلون لقائمة الحضور، ومبالغهم تدخل الإيراد.`,
      () => clearPendingFlag((part) => ids.has(part.id)),
      'نعم، وصلت',
    );
  };

  /**
   * حفظ الباقة — جديدةً أو معدَّلة.
   *
   * مبلغها مقطوعٌ يُكتب مرة، ويُقسَّم على الجمع غير المقفلة فينزل نصيبُ كل
   * جمعةٍ في دفترها. والتعديل يمسّ من يسجّل بعده لا من سجّل قبله: مبالغ
   * السابقين مكتوبةٌ في دفاترهم، ولو تحرّكت لانقلب حساب يومٍ وُزّع.
   */
  const savePackage = () => {
    const name = (form.name || '').trim();
    const price = Number(form.price || 0);
    const days = Math.round(Number(form.days || 0));
    if (!name) { setForm({ ...form, error: 'اكتب اسم الباقة' }); return; }
    if (!(price > 0)) { setForm({ ...form, error: 'اكتب سعر الاشتراك' }); return; }
    if (!(days > 0)) { setForm({ ...form, error: 'اكتب مدّة الباقة بالأيام' }); return; }
    const list = (program.signup || {}).packages || [];
    patchSignup({
      packages: form.id
        // القديمة قد تحمل حقولًا انقرضت (سعر اليوم)، فتُكتب من جديد
        ? list.map((x) => (x.id !== form.id ? x
          : { id: x.id, name, price, days, ...(x.hidden ? { hidden: true } : {}) }))
        : [...list, { id: uid(), name, price, days }],
    });
    closeModal();
  };

  const saveHandover = () => {
    const err = validHandover(data, form);
    if (err) { setForm({ ...form, error: err }); return; }
    save(applyHandover(data, {
      id: uid(), fromId: form.fromId, toId: form.toId,
      amount: Number(form.amount), note: (form.note || '').trim(),
      at: Date.now(), by: currentUser?.name || '',
    }));
    closeModal();
  };

  const saveSignupField = () => {
    const label = (form.label || '').trim();
    if (!label) { setForm({ ...form, error: 'اكتب نص السؤال' }); return; }
    const options = (form.options || '').split(/[,،\n]/).map((s) => s.trim()).filter(Boolean);
    if (form.type === 'choice' && options.length < 2) { setForm({ ...form, error: 'اكتب خيارين على الأقل، بينهما فاصلة' }); return; }
    const field = { id: `f_${uid()}`, label, type: form.type || 'text', required: !!form.required, ...(form.type === 'choice' ? { options } : {}) };
    if (form.scope === 'program') {
      patchSignup({ extraFields: [...((program.signup || {}).extraFields || []), field] });
    } else {
      save({ ...data, signupFields: [...data.signupFields, field] });
    }
    closeModal();
  };

  /**
   * يحرّك خانة في النموذج فوق أو تحت. الخانتان المقفولتان مثبّتتان في الأعلى
   * (الاسم ثم الجوال) لأن مكانهما في الصفحة ثابت، فالتحريك بين البقية وحدها.
   */
  const pinnedFields = data.signupFields.filter((f) => LOCKED_FIELDS.includes(f.id));
  const freeFields = data.signupFields.filter((f) => !LOCKED_FIELDS.includes(f.id));
  const moveSignupField = (id, dir) => {
    const list = [...freeFields];
    const i = list.findIndex((f) => f.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    save({ ...data, signupFields: [...pinnedFields, ...list] });
  };

  /* --------------------------- أولياء الأمور --------------------------- */

  /** كل تسجيلات طالب عبر المواسم كلها — من البرنامج المجمّع أو من أسابيع المنفصل. */
  const historyOf = (studentId) => {
    const out = [];
    for (const p of data.programs || []) {
      for (const part of p.participants || []) {
        if (part.studentId === studentId) out.push({ program: p, week: null, part });
      }
      for (const w of p.weeks || []) {
        for (const part of w.participants || []) {
          if (part.studentId === studentId) out.push({ program: p, week: w, part });
        }
      }
    }
    return out;
  };

  /** ملخّص ولي أمر: أبناؤه، وكم تسجيلًا لهم، وكم دفع فعلًا عبر المواسم. */
  const guardianSummary = (g) => {
    const kids = studentsOf(data.students, g.id);
    const regs = kids.flatMap((k) => historyOf(k.id));
    const paid = regs
      .filter((r) => r.part.accountId !== 'unpaid' && !r.part.pending)
      .reduce((s, r) => s + Number(r.part.amount || 0), 0);
    return { kids, regs, paid };
  };

  const saveGuardian = () => {
    const name = (form.name || '').trim();
    const phone = (form.phone || '').trim();
    if (!name) { setForm({ ...form, error: 'الاسم مطلوب' }); return; }
    if (!isValidPhone(phone)) { setForm({ ...form, error: 'رقم جوال غير صحيح — مثال: 0551234567' }); return; }
    const clash = data.guardians.find((g) => normalizePhone(g.phone) === normalizePhone(phone) && g.id !== form.id);
    if (clash) { setForm({ ...form, error: `هذا الجوال مسجّل باسم «${clash.name}»` }); return; }

    const fields = { name, phone: normalizePhone(phone), notes: (form.notes || '').trim() };
    if (form.id) {
      save({ ...data, guardians: data.guardians.map((g) => (g.id === form.id ? mark({ ...g, ...fields }, false) : g)) });
    } else {
      const created = mark({ id: uid(), ...fields, altPhone: '', createdAt: Date.now(), lastSeenAt: Date.now() }, true);
      save({ ...data, guardians: [...data.guardians, created] });
      // نفتح صفحته على طول — الخطوة الطبيعية بعدها إضافة أبنائه
      setSelectedGuardianId(created.id);
      goto('guardianDetail');
    }
    closeModal();
  };

  const removeGuardian = (gid) => {
    const gone = data.guardians.find((g) => g.id === gid);
    const kids = data.students.filter((s) => s.guardianId === gid);
    save({
      ...data,
      guardians: data.guardians.filter((g) => g.id !== gid),
      students: data.students.filter((s) => s.guardianId !== gid),
      // الأبناء يروحون معه، فيرجعون معه: نحفظهم في نفس السجل لا في سجلات متفرّقة
      ...(gone ? { trash: intoTrash('guardian', { ...gone, kids }) } : {}),
    });
    goto('guardians');
  };

  /**
   * إضافة مشترك من شاشة واحدة: الطالب + جوال ولي أمره. لو الجوال معروف
   * ينضاف تحت نفس ولي الأمر بدل ما ننشئ له سجلًا ثانيًا — نفس منطق الرابط.
   */
  const savePerson = () => {
    const name = (form.name || '').trim();
    const phone = (form.gPhone || '').trim();
    if (!name) { setForm({ ...form, error: 'اسم الطالب مطلوب' }); return; }
    if (!isValidPhone(phone)) { setForm({ ...form, error: 'رقم جوال ولي الأمر غير صحيح — مثال: 0551234567' }); return; }

    const res = upsertRegistration({ guardians: data.guardians, students: data.students, newId: uid }, {
      guardian: { name: (form.gName || '').trim(), phone },
      kids: [{ name, age: form.age || '', grade: (form.grade || '').trim(), school: (form.school || '').trim(), health: (form.health || '').trim() }],
    });
    save({ ...data, guardians: res.guardians, students: res.students });
    setSelectedGuardianId(res.guardian.id);
    goto('guardianDetail');
    closeModal();
  };

  const saveStudent = () => {
    const name = (form.name || '').trim();
    if (!name) { setForm({ ...form, error: 'اسم الطالب مطلوب' }); return; }
    const fields = {
      name, age: form.age || '', grade: (form.grade || '').trim(),
      school: (form.school || '').trim(), health: (form.health || '').trim(),
    };
    if (form.id) {
      save({ ...data, students: data.students.map((s) => (s.id === form.id ? mark({ ...s, ...fields }, false) : s)) });
    } else {
      const twin = studentsOf(data.students, form.guardianId).find((s) => sameName(s.name, name));
      if (twin) { setForm({ ...form, error: `«${twin.name}» مسجّل تحته من قبل` }); return; }
      save({ ...data, students: [...data.students, mark({ id: uid(), guardianId: form.guardianId, ...fields, createdAt: Date.now() }, true)] });
    }
    closeModal();
  };

  /** حذف الطالب ما يمس تسجيلاته المالية — يفك الربط فقط عشان الحسابات ما تختل. */
  const removeStudent = (sid) => {
    const gone = data.students.find((s) => s.id === sid);
    save({
      ...data,
      students: data.students.filter((s) => s.id !== sid),
      ...(gone ? { trash: intoTrash('student', gone) } : {}),
    });
  };

  /** الدمج ينقل الأبناء، والتسجيلات القديمة تتبع الطالب الباقي. */
  /** دمج ابنين تحت نفس ولي الأمر: تسجيلات المحذوف تتبع الباقي. */
  const doMergeStudents = (keepId, dropId) => {
    const { students, remap } = mergeStudents(data, keepId, dropId);
    const fixPart = (part) => (remap[part.studentId] ? { ...part, studentId: remap[part.studentId] } : part);
    const programs = data.programs.map((p) => ({
      ...p,
      participants: (p.participants || []).map(fixPart),
      weeks: (p.weeks || []).map((w) => ({ ...w, participants: (w.participants || []).map(fixPart) })),
    }));
    save({ ...data, students, programs });
    closeModal();
  };

  const doMerge = (keepId, dropId) => {
    const { guardians, students, remap } = mergeGuardians(data, keepId, dropId);
    const fixPart = (part) => (remap[part.studentId] ? { ...part, studentId: remap[part.studentId] } : part);
    const programs = data.programs.map((p) => ({
      ...p,
      participants: (p.participants || []).map(fixPart),
      weeks: (p.weeks || []).map((w) => ({ ...w, participants: (w.participants || []).map(fixPart) })),
    }));
    save({ ...data, guardians, students, programs });
    setSelectedGuardianId(keepId);
    closeModal();
  };

  /* --------------------------- النسخ الاحتياطي --------------------------- */

  /** تاريخ ووقت مختصران للعرض. */
  const hijriish = (ms) => {
    const d = new Date(ms);
    const two = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${two(d.getMonth() + 1)}/${two(d.getDate())} · ${two(d.getHours())}:${two(d.getMinutes())}`;
  };

  const sendBackupNow = async () => {
    setBackup((b) => ({ ...b, busy: true, msg: '', who: '' }));
    const r = await api('backup_now', { token: sess.current.token });
    if (r.status === 200) {
      setBackup({ status: r.body.status, busy: false, msg: 'تمت النسخة.' });
    } else {
      setBackup((b) => ({ ...b, busy: false, who: 'plan', msg: 'ما نفعت النسخة. جرّب مرة ثانية.' }));
    }
  };

  /** الاسترجاع يمر بالخادم، فينزل على كل الأجهزة لا على جهازك وحده. */
  /**
   * الاسترجاع الكامل: يُرى قبل أن يقع، وله رجعة بعد أن وقع.
   *
   * كان يُضغط على «كل ما صار بعدها ينمسح» — عبارةٌ صادقة لا توقف يدًا، لأن
   * من يضغطها في لحظة فزعٍ ما يقرأها. فصار يُعدّ ما سيمضي ويُسمّى: «٢٤ مشتركًا
   * و٣ أيام و١١ حركة مالية». الرقم يوقف حيث لا توقف العبارة.
   *
   * وبعده زرُّ رجعة: حالُك تُكتب في لقطةٍ قبل أن تُستبدل، فالفعل الذي لا رجعة
   * له صار له رجعة.
   */
  const restoreSnapshot = async (stamp, check = true) => {
    setBackup((b) => ({ ...b, busy: true, msg: '', who: '' }));
    const r = await api('snapshot_restore', { token: sess.current.token, stamp, ...(check ? { check: true } : {}) });
    if (r.status !== 200) {
      setBackup((b) => ({ ...b, busy: false, who: 'plan', msg: 'ما قدرنا نرجّع اللقطة.' }));
      return;
    }
    if (check) {
      const lost = r.body?.lost || [];
      const by = lost.reduce((m, x) => ({ ...m, [x.kind]: (m[x.kind] || 0) + 1 }), {});
      const line = Object.entries(by).map(([k, n]) => `${n} ${k}`).join(' · ');
      setBackup((b) => ({ ...b, busy: false, msg: '' }));
      askConfirm(
        lost.length
          ? `ترجيع البيانات لحالة ${stamp}؟ بيمضي ${records(lost.length)} صارت بعدها.`
          : `ترجيع البيانات لحالة ${stamp}؟ ما فيه شيءٌ جديد يمضي.`,
        () => restoreSnapshot(stamp, false),
        'نعم، رجّعها',
        {
          lines: [
            ...(line ? [line] : []),
            ...lost.slice(0, 8).map((x) => `${x.kind}: ${x.name || '—'}`),
            ...(lost.length > 8 ? [`وغيرهم ${lost.length - 8}`] : []),
            'وحالُك الآن تُحفظ قبلها، فتقدر ترجع عنها.',
          ],
        },
      );
      return;
    }
    if (r.body?.data) {
      revRef.current = r.body.rev;
      baseRef.current = clone(r.body.data);
      setData(migrate(clone(r.body.data)));
    }
    setBackup((b) => ({ ...b, busy: false, who: 'plan', undo: Boolean(r.body?.undo), msg: `رجّعنا البيانات لحالة ${stamp}.` }));
  };

  /** الرجعة عن الاسترجاع: اللقطة المحفوظة قبله تُسترجع بلا سؤالٍ ثانٍ. */
  const undoRestore = () => restoreSnapshot('undo', false);

  /**
   * استرجاع المفقودين وحدهم.
   *
   * الاسترجاع الكامل يمحو شغل اليوم ليُرجع سجلًّا ضاع، وهذا ثمنٌ لا يُدفع.
   * فهذا يقارن اللقطة بالحاضر ويُرجع ما اختفى بلا سجلِّ حذف، ولا يمسّ سواه —
   * فما حذفتَه قصدًا يبقى محذوفًا، وما ضاع يرجع.
   */
  const recoverMissing = async (stamp, check) => {
    setBackup((b) => ({ ...b, busy: true, msg: '', who: '' }));
    const r = await api('snapshot_restore', { token: sess.current.token, stamp, only: 'missing', check });
    if (r.status !== 200) {
      setBackup((b) => ({ ...b, busy: false, who: 'plan', msg: 'ما قدرنا نقرأ اللقطة.' }));
      return;
    }
    const back = r.body?.back || [];
    if (!back.length) {
      setBackup((b) => ({ ...b, busy: false, who: 'plan', msg: `ما فيه شيءٌ مفقود من لقطة ${stamp}.` }));
      return;
    }
    if (check) {
      const by = back.reduce((m, x) => ({ ...m, [x.kind]: (m[x.kind] || 0) + 1 }), {});
      const line = Object.entries(by).map(([k, n]) => `${n} ${k}`).join(' · ');
      setBackup((b) => ({ ...b, busy: false, msg: '' }));
      askConfirm(
        `أرجع ${records(back.length)} مفقودة؟`,
        () => recoverMissing(stamp, false),
        'نعم، أرجعهم',
        {
          lines: [line, ...back.slice(0, 8).map((x) => `${x.kind}: ${x.name || '—'}`),
            ...(back.length > 8 ? [`وغيرهم ${back.length - 8}`] : []),
            'ما حذفتَه بيدك يبقى محذوفًا، وشغل اليوم ما يُمسّ.'],
        },
      );
      return;
    }
    if (r.body?.data) {
      revRef.current = r.body.rev;
      baseRef.current = clone(r.body.data);
      setData(migrate(clone(r.body.data)));
    }
    setBackup((b) => ({ ...b, busy: false, who: 'plan', msg: `رجّعنا ${records(back.length)}.` }));
  };

  /**
   * دفتر التسجيلات: يقول من ضاع، ويُرجعه بمالِه.
   *
   * كان يُقرأ من الخادم ولا زرَّ له، فهو تأمينٌ لا يصل إليه صاحبُه — وذاك
   * أسوأ من ألّا يكون: تظنّ أن لك رجعةً، ولا تقدر تفتحها ساعةَ تحتاجها.
   *
   * وهو غيرُ «أرجع المسجّلين»: ذاك يبني من قاعدة الطلاب فيرجع الاسمُ بلا
   * مبلغه ولا باقته ولا إيصاله. وهذا يبني من الدفتر، فيرجع كما وصل أول مرة.
   */
  const matchSubs = async (check = true) => {
    setBackup((b) => ({ ...b, busy: true, msg: '', who: '' }));
    const r = await api('ledger', { token: sess.current.token, kind: 'sub', mode: 'match', ...(check ? { check: true } : {}) });
    if (r.status !== 200) {
      setBackup((b) => ({ ...b, busy: false, who: 'subs', msg: 'ما قدرنا نقرأ دفتر التسجيلات.' }));
      return;
    }
    const gone = r.body?.missing || [];
    if (!gone.length) {
      setBackup((b) => ({ ...b, busy: false, who: 'subs', msg: `دفتر التسجيلات مطابق — ${say(r.body?.total || 0, 'signup')}، ما ينقص منها أحد.` }));
      return;
    }
    if (check) {
      const sum = gone.reduce((s, x) => s + Number(x.amount || 0), 0);
      setBackup((b) => ({ ...b, busy: false, msg: '' }));
      askConfirm(
        `في الدفتر ${records(gone.length)} ما لها أثر عندك${sum > 0 ? ` — بمبلغ ${fmt(sum)} ر.س` : ''}. نرجّعهم؟`,
        () => matchSubs(false),
        'نعم، أرجعهم',
        {
          lines: [
            ...gone.slice(0, 8).map((x) => `${x.name || '—'}${x.amount ? ` · ${fmt(x.amount)} ر.س` : ''}${x.packageName ? ` · ${x.packageName}` : ''}`),
            ...(gone.length > 8 ? [`وغيرهم ${gone.length - 8}`] : []),
            'يرجعون بمبالغهم وباقاتهم وإيصالاتهم كما وصلت. ومن رفضتَه بيدك ما يرجع.',
          ],
        },
      );
      return;
    }
    if (r.body?.data) {
      revRef.current = r.body.rev;
      baseRef.current = clone(r.body.data);
      setData(migrate(clone(r.body.data)));
    }
    setBackup((b) => ({ ...b, busy: false, who: 'subs', msg: `رجّعنا ${records(gone.length)}.` }));
  };

  /** ومثلُه دفتر الأجوبة: جوابُ الولد ما يعيش في السؤال وحده. */
  const matchAnswers = async (check = true) => {
    setBackup((b) => ({ ...b, busy: true, msg: '', who: '' }));
    const r = await api('ledger', { token: sess.current.token, kind: 'ans', mode: 'match', ...(check ? { check: true } : {}) });
    if (r.status !== 200) {
      setBackup((b) => ({ ...b, busy: false, who: 'subs', msg: 'ما قدرنا نقرأ دفتر الأجوبة.' }));
      return;
    }
    const gone = r.body?.missing || [];
    if (!gone.length) {
      setBackup((b) => ({ ...b, busy: false, who: 'subs', msg: `دفتر الأجوبة مطابق — ${fmt(r.body?.total || 0)} جوابًا، ما ينقص منها شيء.` }));
      return;
    }
    if (check) {
      setBackup((b) => ({ ...b, busy: false, msg: '' }));
      askConfirm(
        `في الدفتر ${fmt(gone.length)} جوابًا ما لها أثر عندك. نرجّعها؟`,
        () => matchAnswers(false),
        'نعم، أرجعها',
        {
          lines: [
            ...gone.slice(0, 8).map((x) => `${x.student || '—'}${x.question ? ` · ${String(x.question).slice(0, 30)}` : ''}`),
            ...(gone.length > 8 ? [`وغيرها ${gone.length - 8}`] : []),
            'وما كان لسؤالٍ ما عاد موجودًا لا يرجع — سطرٌ معلَّقٌ على عدم.',
          ],
        },
      );
      return;
    }
    if (r.body?.data) {
      revRef.current = r.body.rev;
      baseRef.current = clone(r.body.data);
      setData(migrate(clone(r.body.data)));
    }
    setBackup((b) => ({ ...b, busy: false, who: 'subs', msg: `رجّعنا ${fmt(gone.length)} جوابًا.` }));
  };

  /**
   * مطابقة دفتر المال.
   *
   * الدفتر يُكتب من نفسه مع كل حفظة، وهذا يقرؤه: حركةٌ مكتوبةٌ فيه ولا أثر لها
   * في التطبيق ولا في صندوق المحذوفات = حسابٌ ضاع. ويُقال قدرُه بالريال لا
   * عددُه فقط، فالسؤال الأول عند من ضاعت حساباته: «كم؟».
   */
  const matchMoney = async () => {
    setBackup((b) => ({ ...b, busy: true, msg: '', who: '' }));
    const r = await api('money', { token: sess.current.token, mode: 'match' });
    if (r.status !== 200) {
      setBackup((b) => ({ ...b, busy: false, who: 'mal', msg: 'ما قدرنا نقرأ دفتر المال.' }));
      return;
    }
    const gone = r.body?.missing || [];
    if (!gone.length) {
      setBackup((b) => ({ ...b, busy: false, who: 'mal', msg: `دفتر المال مطابق — ${fmt(r.body?.total || 0)} حركة، ما ينقص منها شيء.` }));
      return;
    }
    const lines = gone.slice(0, 10).map((x) => `${x.label}: ${fmt(x.amount)} ر.س${x.where?.programName ? ` · ${x.where.programName}` : ''}${x.note ? ` · ${x.note}` : ''}`);
    setBackup((b) => ({ ...b, busy: false, msg: '' }));
    askConfirm(
      `في دفتر المال ${fmt(gone.length)} حركة ما لها أثر عندك، مجموعها ${fmt(r.body?.sum || 0)} ر.س.`,
      () => {},
      'فهمت',
      { lines: [...lines, ...(gone.length > 10 ? [`وغيرها ${gone.length - 10}`] : []), 'الدفتر ما ينمحي، فهي محفوظة. راجعها في اللقطات أو أضفها من جديد.'] },
    );
  };

  /**
   * أولُ تشغيلٍ للدفتر: يُكتب فيه ما وقع قبل أن يوجد.
   *
   * على دفعات، فالنداء الواحد لا يحمل موسمًا كاملًا. والحلقة محدودة بعشرين
   * دورة: لو ردّ الخادمُ موضعًا لا يتقدّم، وقفنا بدل أن ندور بلا نهاية.
   */
  const seedMoney = async () => {
    setBackup((b) => ({ ...b, busy: true, msg: '', who: '' }));
    let from = 0;
    let wrote = 0;
    for (let i = 0; i < 20; i++) {
      const r = await api('money', { token: sess.current.token, mode: 'seed', from });
      if (r.status !== 200) {
        setBackup((b) => ({ ...b, busy: false, who: 'mal', msg: 'ما قدرنا نكتب في الدفتر.' }));
        return;
      }
      wrote += Number(r.body?.wrote || 0);
      const next = Number(r.body?.next || 0);
      if (!r.body?.more || next <= from) { from = next; break; }
      from = next;
    }
    setBackup((b) => ({ ...b, busy: false, who: 'mal', msg: `كتبنا ${fmt(wrote)} حركة في دفتر المال.` }));
  };

  const backupText = () => JSON.stringify({ app: 'Faydh', version: 1, savedAt: new Date().toISOString(), data }, null, 2);
  const backupName = () => `Faydh-backup-${new Date().toISOString().slice(0, 10)}.json`;

  const downloadBackup = () => {
    try {
      const blob = new Blob([backupText()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = backupName();
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setForm({ ...form, msg: 'لو نزّل الملف، احفظه في مكان آمن. وإذا ما نزّل شي، استخدم «نسخ البيانات».' });
    } catch {
      setForm({ ...form, msg: 'التنزيل ما اشتغل هنا. استخدم «نسخ البيانات» بدلًا منه.' });
    }
  };
  const copyBackup = async () => {
    try {
      await navigator.clipboard.writeText(backupText());
      setForm({ ...form, msg: 'اننسخت البيانات. الصقها في ملاحظة أو أرسلها لنفسك واحفظها.' });
    } catch {
      setForm({ ...form, msg: 'ما قدر ينسخ. جرّب زر التنزيل.' });
    }
  };
  /** يتحقق من النسخة قبل ما يستبدل أي شي، ويعرض محتواها للتأكيد. */
  const previewRestore = (text) => {
    try {
      const parsed = JSON.parse(text);
      // النسخ القديمة مكتوب فيها faid — تبقى مقبولة، ما نخلي أحدًا يفقد نسخته
      const marker = String(parsed?.app || '').toLowerCase();
      const d = parsed?.data && (marker === 'faydh' || marker === 'faid') ? parsed.data : parsed;
      if (!d || !Array.isArray(d.programs) || !Array.isArray(d.faidAccounts)) {
        setForm({ ...form, restoreText: text, restore: null, msg: 'هذا الملف ما يشبه نسخة فيض.' });
        return;
      }
      const weeks = d.programs.reduce((n, p) => n + (p.weeks || []).length, 0);
      setForm({ ...form, restoreText: text, msg: '', restore: { d, programs: d.programs.length, weeks, users: (d.users || []).length, txns: (d.faidAdjustments || []).length } });
    } catch {
      setForm({ ...form, restoreText: text, restore: null, msg: 'الملف مو صالح. تأكد أنك نسخت النسخة كاملة.' });
    }
  };
  const applyRestore = () => {
    if (!form.restore?.d) return;
    save(migrate(form.restore.d));
    setForm({}); setModal(null); setStage('year');
  };

  const addYearOrTerm = (which) => {
    if (!form.value) return;
    const key = which === 'year' ? 'years' : 'terms';
    if (data[key].includes(form.value)) { closeModal(); return; }
    save({ ...data, [key]: [...data[key], form.value.trim()] });
    closeModal();
  };
  /** السنة أو الفصل ما ينحذف لو فيه برامج، ولا لو كان الأخير. */
  const removeYearOrTerm = (which, value) => {
    const key = which === 'year' ? 'years' : 'terms';
    const label = which === 'year' ? 'السنة' : 'الفصل';
    if (data[key].length <= 1) { setConfirm({ text: `لازم يبقى ${label} واحد على الأقل.`, onYes: null }); return; }
    const used = data.programs.filter((p) => (which === 'year'
      ? (p.termKey || '').startsWith(`${value}-`)
      : (p.termKey || '').endsWith(`-${value}`)));
    if (used.length) {
      setConfirm({ text: `فيه ${used.length} برنامج مسجّل على ${label} «${value}». احذف برامجه أول، أو خلّه كما هو.`, onYes: null });
      return;
    }
    const next = data[key].filter((x) => x !== value);
    const cur = which === 'year' ? 'currentYear' : 'currentTerm';
    save({ ...data, [key]: next, ...(data[cur] === value ? { [cur]: next[0] } : {}) });
  };

  const togglePerm = (perm) => {
    const cur = form.permissions || [];
    setForm({ ...form, permissions: cur.includes(perm) ? cur.filter((p) => p !== perm) : [...cur, perm] });
  };
  const toggleAllowedWeek = (programId, weekId) => {
    const cur = form.allowedWeeks || [];
    const exists = cur.some((a) => a.programId === programId && a.weekId === weekId);
    setForm({ ...form, allowedWeeks: exists ? cur.filter((a) => !(a.programId === programId && a.weekId === weekId)) : [...cur, { programId, weekId }] });
  };

  /* ------------------------------ الصلاحيات ------------------------------ */
  const effectiveUser = currentUser || (data.users.length === 0 ? { role: 'مدير', permissions: PERMS, accessScope: 'all', allowedWeeks: [] } : null);
  const isAdmin = effectiveUser?.role === 'مدير';
  const can = (perm) => isAdmin || (effectiveUser?.permissions || []).includes(perm);
  /**
   * مسؤول سفرةٍ بعينها: يفتح السفرات وفيها سفرته وحدها (الخادم لا يرسل له غيرها)،
   * بلا أن يملك «السفرات» ولا صلاحية المال. فالمنع في الخادم، وهذا لإظهار الشاشة له.
   */
  // من لا يملك «السفرات» لا يصله من الخادم إلا ما يخصّه (يديرها أو يُدخِل فيها أو له فيها حسابٌ باسمه)
  const isTripManager = Boolean(effectiveUser?.id && !isAdmin && !can('السفرات') && (data.trips || []).length > 0);
  const canTrips = can('السفرات') || isTripManager;
  /**
   * من يشارك في سفرةٍ واحدة وحدها (ولا يملك «السفرات»): تُفتح له مباشرةً.
   *
   * يضغط «السفرات» فيجد قائمةً فيها «قطر» وحدها، ثم يضغط عليها: ضغطةٌ زائدةٌ لا تفيد. فصار يدخل
   * سفرته من أول ضغطة، ولمن عنده أكثر من واحدة قائمتُه كما كانت.
   */
  /**
   * ما يراه المشارك (مسؤولًا أو مُدخِلًا): سفراته المفتوحة فقط.
   *
   * تكثر السفرات المقفلة بمرور الوقت، ولا يريد من يُدخِل مصروفه في سوقٍ أن يفتّش بينها. فتُخفى عنه
   * المقفلة، وإذا بقيت مفتوحةٌ واحدة فُتحت له مباشرةً ولو كان له عشرٌ مقفلة. أما المدير ومن عنده
   * «السفرات» فيرون كل شيء كما كانوا.
   */
  const participantOnly = Boolean(!isAdmin && !can('السفرات') && effectiveUser?.id);
  const openMine = participantOnly ? (data.trips || []).filter((t) => !t.closed) : [];
  const myOnlyTrip = participantOnly && openMine.length === 1 ? openMine[0] : null;
  const openTrips = () => {
    if (myOnlyTrip) { setSelectedTripId(myOnlyTrip.id); goto('tripDetail'); return; }
    goto('trips');
  };
  /**
   * هل يكتب مبالغ السفرة المفتوحة؟ المدير، أو مسؤولها، أو من عنده «السفرات» مع صلاحية المال.
   * ومن عنده «السفرات» وحدها يرى السفرة بلا مبالغ (الخادم يحجبها)، فما يكتبه يُردّ — فلا
   * نُظهر له زرًّا يُضيّع ما يكتب.
   */
  /** مُدخِلٌ في هذه السفرة وليس مسؤولًا عنها ولا يرى كل شيء بصلاحيته: يضيف ويرى ما أدخله وحده. */
  const tripEntrantOnly = Boolean(trip && !isAdmin
    && !(trip.managers || []).includes(effectiveUser?.id)
    && ((trip.entrants || []).includes(effectiveUser?.id) || !can('السفرات'))
    && !(can('السفرات') && (can('المصروفات والتقارير') || can('فيض - الإيرادات والمصروفات'))));
  const tripCanWrite = Boolean(isAdmin || (trip?.managers || []).includes(effectiveUser?.id)
    || (can('السفرات') && (can('المصروفات والتقارير') || can('فيض - الإيرادات والمصروفات'))));
  /** وإذا أُقفلت السفرة وقف الكتابة على الجميع حتى يفتحها المدير (والخادم يردّ ما حاول أحدٌ تجاوز ذلك). */
  const tripWrite = tripCanWrite && !trip?.closed;
  const canSeeWeek = (programId, weekId) => isAdmin || effectiveUser?.accessScope === 'all' || (effectiveUser?.allowedWeeks || []).some((a) => a.programId === programId && a.weekId === weekId);
  const canMoney = can('المصروفات والتقارير');
  /**
   * إسناد أيام لمستخدم يعني ضمنًا أنه مكلّف بها: يحضّر ويسجّل فيها،
   * حتى لو المدير نسي يعلّم صلاحية «الأسابيع والحضور».
   */
  const hasAssignedWeeks = !isAdmin && effectiveUser?.accessScope === 'limited'
    && (effectiveUser?.allowedWeeks || []).length > 0;
  const canAttend = can('الأسابيع والحضور') || can('البرامج') || hasAssignedWeeks;
  /**
   * صلاحية التأكيد: تُعطى وحدها لمن ضُيّق نطاقُه بأيام بعينها، فيؤكّد وصول
   * مبلغ من سجّل من الرابط العام في أيامه بلا ما يرى مبلغًا ولا حسابًا —
   * المالي يؤكّد دائمًا، والخانة في شاشة المستخدم لا تظهر أصلًا إلا لمن
   * عنده نطاقٌ محدود وفُتح له يومٌ فيه.
   */
  const canConfirmPending = canMoney || (hasAssignedWeeks && Boolean(effectiveUser?.canConfirm));
  /**
   * التسجيل مسموح لمسجّل الحضور كمان: يقدر يضيف طالب بمبلغه وطريقة دفعه.
   * لكن يبقى ما يشوف مبالغ اللي سجّلهم غيره — الإدخال مسموح والقراءة لا.
   * التعديل والحذف يظلان للماليين، لأن نافذة التعديل تعرض المبلغ المسجّل أصلًا.
   */
  const canEnroll = canMoney || canAttend;
  const limitedScope = !isAdmin && effectiveUser?.accessScope === 'limited';
  /** البرنامج يظهر فقط لو فيه يوم واحد على الأقل يقدر يشوفه المستخدم. */
  const termPrograms = !limitedScope ? allTermPrograms
    : allTermPrograms.filter((p) => p.weeks.some((w) => canSeeWeek(p.id, w.id)));
  /** كل البرامج عبر المواسم — لمقارنة المواسم، بنفس حدود ما يشوفه المستخدم. */
  const visiblePrograms = !limitedScope ? data.programs
    : data.programs.filter((p) => (p.weeks || []).some((w) => canSeeWeek(p.id, w.id)));
  const backupPlan = scheduleOf(data);
  /** جوال ولي أمر المشارك، إن كان تسجيله مربوطًا بسجلّ الطالب. */
  const phoneOf = (part) => {
    const student = part?.studentId ? data.students.find((s) => s.id === part.studentId) : null;
    const guardian = student ? data.guardians.find((g) => g.id === student.guardianId) : null;
    return guardian?.phone || '';
  };
  /** اللي ما دفعوا: في برامج الموسم، وعبر المواسم كلها لو طلبها. */
  const termUnpaid = unpaidRows(termPrograms);
  const allUnpaid = unpaidRows(visiblePrograms);
  /**
   * الأيام المفتوحة اللي يملكها: هي شغل اليوم، فتتصدّر الرئيسية.
   * ما نسأل «وش تاريخ اليوم؟» — تاريخ اليوم يُكتب يدويًا وأغلبه فاضٍ، والأصدق
   * أن نعرض اللي فتحه هو بنفسه.
   */
  /**
   * الجاري وحده.
   *
   * كان المعروض كلَّ ما لم يُقفل، فمن أنشأ موسمًا عشرَ جمعٍ سلفًا طلعت له
   * العشر — وأقدمُها فوق، والتي هو فيها مدفونةٌ تحتها. والشاشة الأولى تقول
   * «وش تشتغل عليه الآن»، فما يقوم فيها إلا ما بدأ ولم يُوزَّع إيراده.
   */
  const myOpenDays = !canAttend ? [] : termPrograms.flatMap((p) =>
    p.weeks.filter((w) => weekState(w) === 'جاري' && canSeeWeek(p.id, w.id))
      .map((w) => ({ program: p, week: w })));
  /**
   * تقرير اليوم.
   *
   * يُطلب من كل من يقف مع الأولاد آخرَ يوم البرنامج، ولا يُغلق يومُه إلا
   * بإرساله. و`seesWeek` تسأل عن مستخدمٍ بعينه — لا عن الحالي وحده — لأن
   * المدير يرى من لم يكتب من الفريق كلّه.
   */
  const seesWeek = (u, programId, weekId) => u?.role === 'مدير' || u?.accessScope !== 'limited'
    || (u?.allowedWeeks || []).some((a) => a.programId === programId && a.weekId === weekId);
  /** يومُ البرنامج اليوم — منه تُملأ خانةُ اليوم مقدّمًا فيما يُسجَّل الآن. */
  const todayDay = dayNow(termPrograms, (pid, wid) => canSeeWeek(pid, wid), Date.now());
  const onToday = todayDay ? { programId: todayDay.program.id, weekId: todayDay.week.id } : { programId: '', weekId: '' };
  const myOwed = !effectiveUser ? [] : owedDays(termPrograms, (pid, wid) => canSeeWeek(pid, wid), Date.now())
    .filter(({ program: p, week: w }) => mustReport(effectiveUser, seesWeek, p.id, w.id)
      && !reportReady(reportOf(data, effectiveUser.id, p.id, w.id)));
  /** التنبيهات التي ما قرأها بعد — تظهر له أول ما يفتح. */
  const myNotices = effectiveUser ? noticesFor(data, effectiveUser, Date.now()) : [];
  const canTransfer = can('فيض - الإيرادات والمصروفات') && canMoney;
  /**
   * جوالات الأهالي وأعمار الأطفال وملاحظاتهم الصحية بيانات حسّاسة، فلها صلاحية
   * مستقلة: مسجّل الحضور يشوف الأسماء عشان يحضّر، وما يشوف تفاصيل أهاليهم.
   */
  const canGuardians = can('أولياء الأمور');
  /** فتح رابط عام قرار مالي وإداري، فيبقى لمن يملك المال والمشتركين معًا. */
  const canSignup = canMoney && canGuardians;
  /** التكرار المحتمل: التطبيق يشتبه، والمستخدم يقرّر. */
  const duplicates = canGuardians ? findDuplicates(data.guardians, data.students, data.dupIgnored) : [];
  /** «أبقِ كل واحد»: شخصان مختلفان، فلا يعود التنبيه عليهما. */
  const keepBoth = (d) => save({ ...data, dupIgnored: [...new Set([...(data.dupIgnored || []), dupKey(d)])] });

  /* ------------------------------- خيركم ------------------------------- */
  /**
   * قسم مستقل: طلابه قائمة خاصة ما لها علاقة بمشتركي البرامج. والطالب المربوط
   * بحساب يقرأ سجلّه هو وحده — الشيخ يكتب، والطالب يشوف.
   */
  const canKhayr = can('خيركم');
  /**
   * يقرأ ولا يكتب — نفس قاعدة الخادم حرفًا، من `perms.js`.
   *
   * وهذا إخفاءٌ لا حراسة: الحراسة هناك، يردّ الحفظ كما كان. فمن فتح جهازه
   * وأعاد الزر ما وصل تعديله.
   */
  const editKhayr = canKhayr && canWritePerm(effectiveUser, 'خيركم');
  const khayr = data.khayr || { students: [], sessions: [] };
  const myKhayrStudent = canKhayr ? null : studentOfUser(khayr.students, currentUser?.id);
  /** طالبٌ مربوط بحساب هذا المستخدم (ولو كان من فريق خيركم): له «التسميع اليومي». */
  const myDailyStudent = studentOfUser(khayr.students, currentUser?.id);
  /** تُضاف الجلسة باسم صاحب الحساب، فلا يضيف أحدٌ جلسةً باسم غيره (والخادم يتحقق). */
  const addDaily = (s) => save({ ...data, daily: { ...(data.daily || {}), sessions: [...(data.daily?.sessions || []), { ...s, userId: currentUser?.id, studentId: myDailyStudent?.id }] } });
  const termKhayrSessions = khayr.sessions.filter((s) => s.termKey === termKey);
  const scopedKhayrSessions = khayrScope === 'all' ? khayr.sessions : termKhayrSessions;
  const khayrSession = khayr.sessions.find((s) => s.id === selectedKhayrSessionId);
  const khayrStudent = khayr.students.find((s) => s.id === selectedKhayrStudentId);
  /** المتراكم قبل هذي الجلسة — أساس الرقم اللي يشوفه الشيخ وهو يسجّل. */
  const carryBefore = (student, session) => studentTotals(
    student,
    khayr.sessions.filter((s) => String(s.date || '') < String(session?.date || '')),
  ).carry;

  const shareKhayrReport = async () => {
    const title = `خيركم — ${khayrScope === 'all' ? 'كل المواسم' : `الترم ${data.currentTerm} ${data.currentYear} هـ`}`;
    const text = khayrReportText(khayrRows(khayr.students, scopedKhayrSessions, khayr.sessions), title);
    try {
      if (navigator.share) { await shareText({ title, text }); return; }
      await navigator.clipboard.writeText(text);
      setKhayrMsg('اننسخ التقرير، الصقه وين ما تبي');
    } catch {
      setKhayrMsg('ما قدر ينسخ. حدّد النص ونسخه يدويًا.');
    }
    setTimeout(() => setKhayrMsg(''), 3000);
  };

  /** عنوان الموسم: يتبع الشريط — هذا الموسم أو كلها — فما تخرج ورقةٌ لا يُدرى مداها. */
  const khayrScopeName = khayrScope === 'all' ? 'كل المواسم' : `الترم ${data.currentTerm} ${data.currentYear} هـ`;
  /** اسم الملف لاتينيّ: العربيّ يسقط في بعض المتصفّحات فينزل بلا اسم. */
  const khayrFile = (tag, date) => `faydh-khayr-${tag}${date ? `-${String(date).replace(/[^0-9]/g, '-')}` : ''}.pdf`;

  /**
   * ورقةُ خيركم — الجلسةُ والموسم من بابٍ واحد.
   *
   * والجلسةُ تُضغط لتسع صفحةً (طلابُها معدودون)، والموسمُ الكاملُ يُقسَّم على
   * صفحات: ثلاثون طالبًا لا يسعهم ورقٌ واحد.
   */
  const khayrSheet = async (kind) => {
    if (khayrBusy) return;
    setKhayrBusy(kind);
    setKhayrMsg('');
    try {
      const season = kind !== 'session';
      const rows = season
        ? khayrRows(khayr.students, scopedKhayrSessions, khayr.sessions)
        : sessionRows(khayr.students, khayrSession, khayr.sessions);
      const brief = kind === 'brief';
      const title = season
        ? `خيركم — ${brief ? 'المختصر' : 'التقرير الكامل'}`
        : `خيركم — جلسة ${khayrSession?.date || ''}`;
      const blob = await paperSheet({
        sub: khayrScopeName,
        title,
        date: season ? '' : (khayrSession?.date || ''),
        sections: season
          ? khayrSeasonSections(rows, { sessions: scopedKhayrSessions.length, brief })
          : khayrSessionSections(rows),
        fileTitle: title,
      }, {
        logo: LOGO_MARK_WHITE, team: TEAM_NAME, stamp: hijri(Date.now()),
        // الكاملُ وحده يُقسَّم؛ وما سواه صفحةٌ تُضغط لتسع
        fit: kind !== 'full',
      });
      const how = await shareFile(blob, khayrFile(kind, season ? '' : khayrSession?.date), title);
      setKhayrMsg(how === 'downloaded' ? 'نزلت الورقة' : '');
    } catch {
      setKhayrMsg('ما قدرنا نجهّز الورقة. جرّب مرة ثانية.');
    } finally {
      setKhayrBusy('');
      setTimeout(() => setKhayrMsg(''), 4000);
    }
  };

  /** نصُّ الجلسة كما يُلصق في واتساب — النصُّ يكفي المتابع، والورقة لمن يُرفع إليه. */
  const shareKhayrSession = async () => {
    const rows = sessionRows(khayr.students, khayrSession, khayr.sessions);
    const title = `خيركم — جلسة ${khayrSession?.date || ''}`;
    const text = sessionReportText(rows, { title, date: khayrSession?.date || '' });
    try {
      if (navigator.share) { await shareText({ title, text }); return; }
      await navigator.clipboard.writeText(text);
      setKhayrMsg('اننسخ تقرير الجلسة، الصقه وين ما تبي');
    } catch {
      setKhayrMsg('ما قدر ينسخ. حدّد النص ونسخه يدويًا.');
    }
    setTimeout(() => setKhayrMsg(''), 3000);
  };

  /** آخر مدير نشط ما ينحذف ولا يتعطّل، وإلا انقفل التطبيق على الجميع. */
  const activeAdmins = data.users.filter((u) => u.role === 'مدير' && u.status === 'نشط');
  const noAdminExists = data.users.length > 0 && activeAdmins.length === 0;
  /** في الوضع المشترك ما نعرف المستخدمين إلا بعد الدخول، فالشرط على حالة الخادم. */
  const mustLogin = cloudOn ? !currentUser : (data.users.length > 0 && !currentUser);
  /** أول مرة يُفتح فيها التطبيق على الخادم: لازم يُنشأ حساب المدير. */
  const needsFirstAdmin = cloudOn && !cloudInit && !currentUser;

  const doLogin = async () => {
    const entered = (loginForm.username || '').trim().toLowerCase();
    if (!cloudOn) {
      const u = data.users.find((x) => (x.username || '').toLowerCase() === entered);
      // رسالة واحدة للحالتين عشان ما نكشف أي أسماء مستخدمين موجودة
      if (!u || u.password !== loginForm.password) { setLoginError('اسم المستخدم أو كلمة المرور غير صحيحة'); return; }
      if (u.status !== 'نشط') { setLoginError('هذا الحساب غير مفعّل. راجع المدير.'); return; }
      setCurrentUser(u); setLoginError(''); setLoginForm({ username: '', password: '' });
      setStage(landingStage(u));
      goto('home');
      return;
    }
    // في الوضع المشترك التحقق يصير في الخادم، فكلمات المرور ما تنزل للمتصفح أصلًا
    setLoginError('...جاري التحقق');
    const r = await api('login', { username: entered, password: loginForm.password });
    if (r.status === 401) { setLoginError('اسم المستخدم أو كلمة المرور غير صحيحة'); return; }
    if (r.status === 403) { setLoginError('هذا الحساب غير مفعّل. راجع المدير.'); return; }
    /**
     * صُدّ بعد محاولاتٍ كثيرة. ونقول له متى يعود: بابٌ مغلقٌ لا يُدرى متى
     * يُفتح يُقرأ عطلًا، فيعيد المحاولة عشرًا ويطيل قفله على نفسه.
     */
    if (r.status === 429) {
      const m = Math.max(1, Math.ceil(Number(r.body?.retryIn || 900) / 60));
      setLoginError(`محاولات كثيرة. جرّب بعد ${say(m, 'minute')}.`);
      return;
    }
    if (r.status !== 200 || !r.body?.data) { setLoginError('ما قدرت أوصل للخادم. تأكد من الإنترنت وجرّب مرة ثانية.'); return; }
    sess.current = { token: r.body.token, username: entered };
    if (r.body?.visits) setVisits(r.body.visits);
    writeSession(sess.current);
    adopt(r.body.data, r.body.rev);
    const pending = resumePending(r.body.data, entered);
    if (pending) setData(migrate(clone(pending)));
    const me = ((pending || r.body.data).users || []).find((x) => (x.username || '').toLowerCase() === entered);
    setCurrentUser(me || null);
    setLoginError(''); setLoginForm({ username: '', password: '' });
    setStage(landingStage(me));
    goto('home');
  };
  /**
   * وين يروح بعد الدخول.
   *
   * المدير يختار السنة والترم لأنه يتنقّل بينها: يقفل موسمًا، يفتح ثانيًا،
   * يقارن. أمّا من عنده صلاحية واحدة — المسابقات مثلًا — فما له في المواسم
   * شغل: يجي كل يوم ليشتغل في الموسم القائم، فاختياره مرتين كل مرة ضريبةٌ
   * بلا مقابل. فندخله على طول، ويبقى مبدّل الموسم في الأعلى لو احتاجه.
   */
  // وزرّ «ابدأ» كذلك: من فتح التطبيق وجلستُه محفوظة ما مرّ بالدخول، فكان يُساق إلى السنة
  // مهما كان دوره، وتُخطئ فيه صفحةُ السفرة المباشرة.
  const landingStage = (u) => (u?.role === 'مدير' ? 'year' : 'app');

  const doLogout = () => {
    if (cloudOn) {
      clearSession();
      sess.current = { token: null, username: '' };
      queueRef.current = null;
      revRef.current = 0;
      baseRef.current = null;
      setData(defaultData()); // ما نخلي بيانات الفريق في الجهاز بعد الخروج
    }
    setCurrentUser(null); setStage('year'); goto('home');
  };

  /**
   * إخراج الأجهزة كلها.
   *
   * الخروج من هنا يمحو جلسةَ هذا الجهاز وحده. وجوالٌ ضاع، أو جهازٌ تُرك
   * مفتوحًا في مكان — ذاك يبقى داخلًا إلى الأبد. فهذا يُميت جلساتِه كلها
   * عند الخادم، ثم يُخرج صاحبه ليدخل من جديد.
   */
  const revokeSessions = async (userId) => {
    if (!cloudOn) return;
    const r = await api('sessions_revoke', { token: sess.current.token, ...(userId ? { userId } : {}) });
    if (r.status !== 200) { setForm((f) => ({ ...f, msg: 'ما قدرنا نخرجها.' })); return; }
    if (!userId || userId === currentUser?.id) { doLogout(); return; }
    if (r.body?.data) { revRef.current = r.body.rev; baseRef.current = clone(r.body.data); setData(migrate(clone(r.body.data))); }
    setForm((f) => ({ ...f, msg: 'أخرجنا أجهزته كلها.' }));
  };

  /* ------------------------------ الشاشة الأولى ------------------------------ */
  if (stage === 'splash') {
    return (
      <Shell dark>
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <FaydhLogo size={116} variant="full" />
          <div className="text-brand-200 text-base font-semibold mt-8">{TEAM_NAME}</div>
          <button onClick={() => setStage(mustLogin ? 'login' : currentUser ? landingStage(currentUser) : 'year')}
            className="mt-12 bg-white text-brand-900 font-bold text-sm px-10 py-3.5 rounded-2xl">
            ابدأ
          </button>
          <div className="text-brand-300/70 text-[11px] mt-6">{APP_VERSION}</div>
        </div>
      </Shell>
    );
  }

  /* ------------------------------ تسجيل الدخول ------------------------------ */
  if (mustLogin) {
    return (
      <Shell dark>
        <div className="flex-1 flex flex-col justify-center px-6">
          <div className="flex flex-col items-center mb-8">
            <FaydhLogo size={84} variant="full" />
          </div>
          <div className="bg-white rounded-3xl p-6 shadow-xl">
            {needsFirstAdmin ? (
              /* أول تشغيل للفريق: ما فيه ولا حساب بعد، فنبدأ بحساب صاحب التطبيق */
              <>
                <h2 className="font-bold text-lg text-slate-800 mb-1">أهلًا! نبدأ بحسابك أنت</h2>
                <div className="text-sm text-slate-400 mb-5">
                  أنشئ حساب المدير — بصلاحيات كاملة. بعدها تقدر تضيف القادة وتحدد صلاحياتهم،
                  ويشتغلون معك على نفس البيانات من أجهزتهم.
                </div>
                <button className={btnPrimary + ' w-full'}
                  onClick={() => { setForm({ permissions: [], role: 'مدير' }); setModal('rescueAdmin'); }}>
                  <ShieldCheck size={16} /> إنشاء حساب المدير
                </button>
              </>
            ) : (
            <>
            <h2 className="font-bold text-lg text-slate-800 mb-1">تسجيل الدخول</h2>
            <div className="text-sm text-slate-400 mb-5">ادخل باسم المستخدم وكلمة المرور</div>
            <Field label="اسم المستخدم">
              <input className={inputCls} autoComplete="username" value={loginForm.username || ''}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && doLogin()} placeholder="مثال: saad" />
            </Field>
            <Field label="كلمة المرور">
              <input type="password" autoComplete="current-password" className={inputCls} value={loginForm.password || ''}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && doLogin()} placeholder="••••••" />
            </Field>
            {loginError && <div className="text-red-500 text-xs mb-3">{loginError}</div>}
            <button className={btnPrimary + ' w-full'} onClick={doLogin}><KeyRound size={16} /> دخول</button>

            {/* مخرج لمن انقفل برّا: ما فيه ولا حساب مدير نشط يقدر يدير التطبيق */}
            {noAdminExists && (
              <div className="mt-5 pt-5 border-t border-slate-100">
                <div className="text-xs text-slate-500 mb-3 flex items-start gap-2">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-600" />
                  <span>ما فيه حساب مدير نشط، فما أحد يقدر يوصل للإعدادات. أنشئ حساب مدير عشان ترجع تتحكم.</span>
                </div>
                <button className="w-full bg-amber-50 text-amber-900 text-sm font-semibold px-4 py-2.5 rounded-lg"
                  onClick={() => { setForm({ permissions: [], role: 'مدير' }); setModal('rescueAdmin'); }}>
                  إنشاء حساب مدير
                </button>
              </div>
            )}
            </>
            )}
          </div>

          {modal === 'rescueAdmin' && (
            <Modal title="إنشاء حساب مدير" onClose={closeModal}>
              <div className="text-sm text-slate-500 mb-4">حساب بصلاحيات كاملة يرجّعك تتحكم بالتطبيق وبقية المستخدمين.</div>
              <Field label="الاسم"><input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} /></Field>
              <Field label="اسم المستخدم"><input className={inputCls} dir="ltr" value={form.username || ''} onChange={(e) => setForm({ ...form, username: e.target.value, error: '' })} placeholder="admin" /></Field>
              <Field label="كلمة المرور"><input className={inputCls} dir="ltr" value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value, error: '' })} /></Field>
              {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
              <div className="flex gap-2 mt-5">
                <button className={btnPrimary + ' flex-1'} onClick={saveUser}>إنشاء</button>
                <button className={btnGhost} onClick={closeModal}>إلغاء</button>
              </div>
            </Modal>
          )}
        </div>
      </Shell>
    );
  }

  /* --------------------------- اختيار السنة والترم --------------------------- */
  if (stage === 'year') {
    return (
      <Shell>
        <PickHeader title="اختيار السنة الهجرية" subtitle="اختر السنة اللي تبي تشتغل عليها" />
        <div className="px-5 space-y-3">
          {data.years.map((y, i) => (
            <PickCard key={y} icon={Calendar} title={`${y} هـ`} note={i === 0 ? 'السنة الحالية' : 'السنة القادمة'}
              onClick={() => { save({ ...data, currentYear: y }); setStage('term'); }} />
          ))}
          {isAdmin && (
            <button onClick={() => { setForm({ value: '' }); setModal('addYear'); }} className="w-full text-sm text-brand-700 font-semibold py-3 flex items-center justify-center gap-1.5">
              <Plus size={16} /> إضافة سنة
            </button>
          )}
        </div>
        {modal === 'addYear' && (
          <Modal title="إضافة سنة" onClose={closeModal}>
            <Field label="السنة (هـ)"><input className={inputCls} value={form.value || ''} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="1449" /></Field>
            <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={() => addYearOrTerm('year')}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
          </Modal>
        )}
      </Shell>
    );
  }

  if (stage === 'term') {
    return (
      <Shell>
        <PickHeader title={`السنة ${data.currentYear} هـ`} subtitle="اختر الترم" onBack={() => setStage('year')} />
        <div className="px-5 space-y-3">
          {data.terms.map((t, i) => (
            <PickCard key={t} icon={i === 0 ? BookOpen : Layers} title={`الترم ${t}`}
              note={i === 0 ? 'من بداية السنة إلى منتصفها' : 'من منتصف السنة إلى نهايتها'}
              onClick={() => { save({ ...data, currentTerm: t }); setStage('app'); goto('home'); }} />
          ))}
          {isAdmin && (
            <button onClick={() => { setForm({ value: '' }); setModal('addTerm'); }} className="w-full text-sm text-brand-700 font-semibold py-3 flex items-center justify-center gap-1.5">
              <Plus size={16} /> إضافة ترم
            </button>
          )}
        </div>
        {modal === 'addTerm' && (
          <Modal title="إضافة فصل" onClose={closeModal}>
            <Field label="اسم الفصل"><input className={inputCls} value={form.value || ''} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="الثالث" /></Field>
            <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={() => addYearOrTerm('term')}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
          </Modal>
        )}
      </Shell>
    );
  }

  /** من يُطالَب بتقريرٍ أصلًا — بقطع النظر عن يومٍ بعينه. */
  const writesReport = mustReport(effectiveUser);
  const sections = [
    // تقريره أول ما يراه: هو الشيء الوحيد الذي يُطالَب به كل يوم برنامج
    { id: 'dayReport', label: 'تقرير اليوم', desc: 'تقريرك عن يوم البرنامج', icon: ClipboardList, show: writesReport, badge: myOwed.length },
    /*
      وقراءةُ تقارير الفريق: بطاقةٌ مستقلّة لمن أُعطي صلاحيتها — نائبُ المدير
      ومسؤولُ الجودة يُسألان عمّا جرى في اليوم. والمديرُ يقرؤها من ملخّص
      اليوم في البرنامج، فلا تُكرَّر له بطاقةٌ ثانية.
    */
    { id: 'dayReportsRead', label: 'تقارير اليوم', desc: 'ما كتبه الفريق', icon: ClipboardList, show: !isAdmin && can(READ_REPORTS) },
    { id: 'programs', label: 'البرامج', desc: 'عرض وإدارة البرامج', icon: BookOpen, show: canAttend },
    { id: 'faid', label: 'فيض', desc: 'حسابات فيض والأرصدة', icon: Wallet, show: can('فيض - الإيرادات والمصروفات') },
    { id: 'competitions', label: 'النادي', desc: 'المسابقات والدوري وسؤال اليوم', icon: Trophy, show: can('النادي') },
    { id: 'khayr', label: 'خيركم', desc: 'التسميع والمتابعة', icon: BookMarked, show: canKhayr },
    // الطالب المربوط يدخل على سجلّه هو، بلا أي صلاحية
    { id: 'khayrMe', label: 'خيركم', desc: 'سجلّك في التسميع', icon: BookMarked, show: !!myKhayrStudent },
    { id: 'daily', label: 'التسميع اليومي', desc: 'اسمّع للوكيل وهو يصحّح لك', icon: Mic, show: !!myDailyStudent },
    { id: 'trips', label: 'السفرات', desc: 'الرحلات وحساباتها', icon: Plane, show: canTrips },
    { id: 'guardians', label: 'المشتركين', desc: 'الطلاب وأولياء أمورهم', icon: UsersIcon, show: canGuardians },
    // الملاحظات السلوكية يراها القادة كلهم — لأنهم كلهم يتعاملون مع الطلاب
    { id: 'studentNotes', label: 'ملاحظات الطلاب', desc: 'السلوكية، لكل القادة', icon: StickyNote, show: isAdmin || writesReport },
    { id: 'notices', label: 'التنبيهات', desc: 'تكتبها للفريق أو لواحد', icon: Megaphone, show: isAdmin },
    { id: 'reports', label: 'التقارير', desc: 'التقارير والإحصائيات', icon: FileText, show: canMoney },
    { id: 'settings', label: 'الإعدادات', desc: 'المستخدمون والصلاحيات', icon: Settings, show: isAdmin },
  ].filter((c) => c.show);
  tilesRef.current = sections.map((c) => c.id);

  const navItems = [
    { id: 'home', label: 'الرئيسية', icon: Home, show: true },
    { id: 'programs', label: 'البرامج', icon: BookOpen, show: canAttend },
    { id: 'faid', label: 'فيض', icon: Wallet, show: can('فيض - الإيرادات والمصروفات') },
    { id: 'reports', label: 'التقارير', icon: FileText, show: canMoney },
    { id: 'settings', label: 'الإعدادات', icon: Settings, show: isAdmin },
  ].filter((n) => n.show);
  const isNavActive = (id) =>
    view === id ||
    (id === 'reports' && view === 'seasons') ||
    (id === 'programs' && (view === 'programDetail' || view === 'weekDetail' || view === 'unpaid')) ||
    (id === 'home' && (view === 'competitions' || view === 'trips' || view === 'tripDetail'
      || view === 'competitionDetail' || view === 'guardians' || view === 'guardianDetail' || view === 'lostStudent'
      || view === 'khayr' || view === 'khayrSession' || view === 'khayrMe' || view === 'daily'));

  /**
   * الباقة التي اشترى بها هذا المشترك — اسمُها كما كان يوم سجّل.
   *
   * والاسم هو المفرِّق لا رقمُ الباقة: من اشترى «الموسم كامل» قبل شهرٍ يُفرز
   * مع من اشتراه اليوم، ولو أُعيدت كتابة الباقة بينهما.
   */
  const PACK = 'pack:';
  const packOf = (p) => String(p?.packageName || '').trim();

  /** فلترة حسب طريقة الدفع: حساب معيّن، أو «ما دفع»، أو باقةٌ بعينها، أو الكل. */
  const byPay = (p) => {
    if (payFilter === 'all') return true;
    if (payFilter.startsWith(PACK)) return packOf(p) === payFilter.slice(PACK.length);
    return p.accountId === payFilter;
  };
  const matches = (p) => (!search || p.name.includes(search)) && byPay(p);

  /**
   * خيارات الفلترة مع عدّاد كل خيار، مبنية من القائمة المعروضة.
   *
   * والباقات بأسمائها شاراتٌ مستقلة: «مَن اشترك بالموسم كله؟» سؤالٌ يُسأل قبل
   * كل يومٍ تقريبًا — من دفع مقدّمًا لا يُنتظر منه شيءٌ اليوم، ومن اشترى يومه
   * يُسأل عنه. وكان الجواب يُلتقط بالعين من عمود المبلغ.
   */
  const payOptions = (list) => {
    const packs = [...new Set(list.map(packOf).filter(Boolean))];
    return [
      { id: 'all', label: 'الكل', count: list.length },
      ...packs.map((name) => ({ id: PACK + name, label: name, count: list.filter((p) => packOf(p) === name).length })),
      ...data.faidAccounts
        .map((a) => ({ id: a.id, label: a.name, count: list.filter((p) => p.accountId === a.id).length }))
        .filter((o) => o.count > 0),
      ...(list.some((p) => p.accountId === 'unpaid')
        ? [{ id: 'unpaid', label: 'ما دفع', count: list.filter((p) => p.accountId === 'unpaid').length }] : []),
    ];
  };

  /**
   * ورقة التحويل التي أرفقها وليّ الأمر — تبقى مفتوحةً بعد التأكيد.
   *
   * كانت تُرى مرةً واحدة: في بطاقة الانتظار قبل أن تضغط «وصل»، ثم تختفي. وهي
   * أوّلُ ما يُطلب بعد شهر — «فلانٌ يقول دفعت»، فتبي ترجع للورقة نفسها.
   *
   * ونبحث عنها برقم التسجيل لا في الصفّ وحده: مشترك الموسم ينزل صفًّا في كل
   * يوم، والورقة في أولها — فمن فتح الجمعة الخامسة يجدها كما يجدها في الأولى.
   */
  const slipOf = (p) => {
    if (p?.receipt) return p.receipt;
    const ref = p?.ref;
    if (!ref || !program) return null;
    const eye = (rows) => (rows || []).find((x) => x?.ref === ref && x?.receipt)?.receipt || null;
    return eye(program.participants) || (program.weeks || []).reduce((found, w) => found || eye(w.participants), null);
  };

  /** مشاركو الدفتر بعد البحث والفلترة. */
  const allParticipants = activeLedger?.participants || [];
  const visibleAll = allParticipants.filter(matches);
  /**
   * اللي سجّل من الرابط يقف في «الانتظار» — ما يدخل قائمة الحضور ولا عدّادها
   * إلا بعد ما تأكّد وصول مبلغه. كذا شاشة التحضير تبقى للحاضرين فعلًا.
   * والمشترك بالموسم مبلغه وصل، فمكانه بينهم لا في الانتظار.
   */
  const roster = allParticipants.filter((p) => !waits(p));
  const waiting = allParticipants.filter(waits);
  /**
   * البحث يشمل الانتظار كذلك: عشرون منتظرًا وأنت تدوّر واحدًا فيهم لفّةٌ طويلة.
   * ونقصره على الاسم — فلترة طريقة الدفع تخص الحاضرين، ولو طبّقناها هنا
   * اختفى المنتظر لأن مبلغه ما دخل بعد.
   */
  const waitingHit = (p) => !search || nameMatches(p.name, search);
  const visibleWaiting = waiting.filter(waitingHit);
  const visibleParticipants = roster.filter(matches);

  /** حضور يوم معيّن في المجمّع يخص المسجّلين في ذاك اليوم فقط. */
  const dayEnrolled = isGrouped && week ? enrolledIn(program.participants, week.id) : [];
  const dayRoster = dayEnrolled.filter((p) => !waits(p));
  const dayWaiting = dayEnrolled.filter(waits);
  const visibleDayRoster = dayRoster.filter(matches);
  const visibleDayWaiting = dayWaiting.filter(waitingHit);

  /**
   * وأنت تبحث في شاشة التحضير، تدوّر طالبًا لا قائمةً: فما يهمّك أمؤكَّدٌ هو
   * أم لا يزال ينتظر — يهمّك أنه مسجّل. فنجمعهم في نتيجة واحدة ما دام البحث
   * شغّالًا، ونعلّم المنتظر بعلامته. وبلا بحثٍ يبقى الفصل: قائمة حضور صافية،
   * والانتظار تحتها في بطاقته.
   */
  const withWaiting = (list, pend) => (!search ? list : [...list, ...pend.map((p) => ({ ...p, _waiting: true }))]);
  const dayAttendanceRows = withWaiting(visibleDayRoster, visibleDayWaiting);
  const weekAttendanceRows = withWaiting(visibleParticipants, visibleWaiting);

  // التبويبات تتغيّر حسب نوع البرنامج وصلاحية المستخدم، فنرجع للتبويب الأول لو المختار غير متاح.
  // من صلاحيته الحضور فقط ما يشوف إلا الأيام: لا مبالغ، لا مشتركين، لا تقارير
  const programTabs = !program ? [] : [
    { id: 'days', label: isGrouped ? 'الأيام والحضور' : 'الأيام' },
    ...(isGrouped && canMoney ? [{ id: 'participants', label: 'المشتركون' }] : []),
    ...(canMoney ? [{ id: 'finance', label: isGrouped ? 'المالية والتوزيع' : 'ملخص البرنامج' }] : []),
    ...(canMoney ? [{ id: 'report', label: 'التقرير' }] : []),
    ...(canSignup ? [{ id: 'signup', label: 'رابط التسجيل' }] : []),
  ];
  const activeProgramTab = programTabs.some((t) => t.id === programTab) ? programTab : programTabs[0]?.id;

  const weekTabs = !program || isGrouped ? [] : [
    ...(canMoney ? [{ id: 'overview', label: 'نظرة عامة' }] : []),
    ...(canMoney ? [{ id: 'finance', label: 'المالية والتوزيع' }] : []),
    // يظهر دائمًا: التسجيل بالاسم في يوم «سريع» يحوّله للأسماء تلقائيًا،
    // وبدونه يبقى المحضّر بلا أي تبويب فتطلع له شاشة فاضية
    { id: 'participants', label: 'الطلاب والحضور' },
    /**
     * «ملخّص اليوم» لا «تقرير اليوم».
     *
     * لأن «تقرير اليوم» صار اسمًا لشيءٍ آخر: ما يكتبه كلُّ قائدٍ عن يومه.
     * واسمان لشيئين مختلفين خيرٌ من اسمٍ واحد يُسأل عنه كل مرة.
     */
    ...(canMoney ? [{ id: 'report', label: 'ملخّص اليوم' }] : []),
  ];
  const activeWeekTab = weekTabs.some((t) => t.id === weekTab) ? weekTab : weekTabs[0]?.id;

  return (
    <div dir="rtl" className="min-h-screen bg-[#F1F4F9]" style={{ fontFamily: "'Tajawal', sans-serif" }}>

      <div className="w-full max-w-md mx-auto min-h-screen flex flex-col">
        {/* الهيدر: الترم الحالي + قائمة الحساب */}
        <header className="px-5 pt-6 pb-4 flex items-center justify-between gap-3">
          <button onClick={() => setStage('year')} className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            الترم {data.currentTerm} {data.currentYear} هـ
            <ChevronLeft size={15} className="text-slate-400 -rotate-90" />
          </button>
          <div className="flex items-center gap-3">
            {syncState === 'offline'
              ? <span className="text-[11px] text-amber-600 flex items-center gap-1"><AlertTriangle size={12} /> غير متصل — بيحفظ لما يرجع النت</span>
              : savedAt && <span className="text-[11px] text-brand-600 flex items-center gap-1"><Check size={12} /> {cloudOn ? 'محفوظ للفريق' : 'محفوظ'}</span>}
            {/* الشعار أبيض، فبيته كحلي في المظهرين — على الأبيض يختفي */}
            {currentUser && (
              <button onClick={() => setModal('account')} className="w-9 h-9 rounded-full bg-brand-700 flex items-center justify-center overflow-hidden">
                <FaydhLogo size={26} variant="mark" />
              </button>
            )}
          </div>
        </header>

      {/*
        تنبيه الإدارة.

        يظهر أول ما يفتح التطبيق، ولا يختفي إلا بـ«قرأت» — فبها يعرف المديرُ
        من وصله الخبر ومن لم يصله. ولا فيه ✕ ولا «لاحقًا»: الذي يُغلق بلا
        قراءةٍ لم يُقرأ، ولا يُبنى على ظنّه شيء.
      */}
      {myNotices.length > 0 && (
        <div className="fixed inset-0 bg-brand-900/50 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md p-6 shadow-2xl">
            <div className="flex items-center gap-2 mb-4">
              <Megaphone size={18} className="text-brand-700" />
              <h3 className="font-bold text-lg text-slate-800">تنبيه من الإدارة</h3>
              {myNotices.length > 1 && <Badge tone="brand">{say(myNotices.length, 'notice')}</Badge>}
            </div>
            <div className="bg-brand-50 border border-brand-100 rounded-xl p-4 mb-5">
              <div className="text-brand-800 font-semibold leading-8 whitespace-pre-wrap">{myNotices[0].text}</div>
              <div className="text-[11px] text-slate-400 mt-2">
                {noticeTargets(myNotices[0]).length ? 'موجَّه إليك' : 'للجميع'} · {hijri(myNotices[0].at)}
              </div>
            </div>
            {/*
              الردُّ يُكتب، لا يُضغط.

              زرُّ «قرأت» وحده يقول إن أحدًا ضغط، ولا يقول إن أحدًا فهم —
              وهذا ما طلبه صاحب التطبيق: «يكتب تم أو غيره عشان أعرف أنه
              استوعب». ومن ليس عنده ما يزيد يضغط «تم» فتُملأ له.
            */}
            <textarea rows={2} className={inputCls + ' leading-8 mb-2'}
              value={form.reply || ''} onChange={(e) => setForm({ ...form, reply: e.target.value })}
              placeholder="اكتب ردَّك… «تم» تكفي" />
            <div className="flex gap-2">
              <button className={btnGhostBox + ' shrink-0'} type="button"
                onClick={() => setForm({ ...form, reply: 'تم' })}>تم</button>
              <button className={btnPrimary + ' flex-1'} disabled={!String(form.reply || '').trim()}
                onClick={() => {
                  save({
                    ...data,
                    notices: data.notices.map((n) => (n.id === myNotices[0].id
                      ? markRead(n, effectiveUser.id, Date.now(), form.reply) : n)),
                  });
                  setForm({ ...form, reply: '' });
                }}><Check size={16} /> أرسل ردّك</button>
            </div>
          </div>
        </div>
      )}

      {/* النسخة المحفوظة في المتصفح تخفي التحسينات عن صاحبها بلا ما يدري */}
      {staleBuild && (
        <div className="px-5 pt-4">
          <div className="bg-brand-600 text-white rounded-2xl px-4 py-3 flex items-center gap-3">
            <RotateCcw size={18} className="shrink-0" />
            <div className="flex-1 min-w-0 text-sm">
              <div className="font-bold">فيه نسخة أحدث</div>
              <div className="text-brand-100 text-xs mt-0.5">اللي عندك محفوظ في المتصفح من قبل.</div>
            </div>
            <button className="shrink-0 bg-white text-brand-800 text-sm font-bold px-4 py-2 rounded-lg"
              onClick={hardReload}>تحديث</button>
          </div>
        </div>
      )}

      <main className="flex-1 px-5 pb-28 w-full">

        {/* ------------------------------- الرئيسية ------------------------------- */}
        {view === 'home' && (
          <div>
            <div className="bg-brand-800 rounded-3xl p-6 mb-5 text-white">
              <div className="flex items-center gap-3">
                <span className="shrink-0"><FaydhLogo size={38} variant="mark" /></span>
                <div className="flex-1 min-w-0 text-center">
                  <div className="text-lg font-bold">{currentUser ? `أهلًا ${currentUser.name}` : 'مرحبًا بك'} 👋</div>
                </div>
              </div>
              {/* سطر واحد لا ينكسر حتى على الجوالات الضيقة */}
              <div className="text-brand-200 text-[12px] text-center mt-2 whitespace-nowrap overflow-hidden text-ellipsis">
                اختر القسم اللي تبي تشتغل عليه
              </div>
            </div>
            {/*
              حارس الساعة.

              الخلل لا يصرخ كما يصرخ الضياع: إيصالٌ برقمٍ مكرّر، ومشتركٌ بلا
              يومٍ فما يظهر في حضور، وتوزيعٌ زاد عن الصافي، وملفٌّ يقترب من
              سقف الخادم. كلُّها تُرى قبل وقوعها لو نظر أحد — فهذا هو الناظر،
              سطرٌ واحد على الرئيسية يفتح على التفصيل.

              وهو للمدير: أكثرُه مالٌ وحساب، ولا يُقرأ إلا لمن يقرؤهما.
            */}
            {isAdmin && watchRows.length > 0 && (() => {
              const top = worst(watchRows);
              const bad = watchRows.filter((r) => r.tone === 'bad').length;
              const tone = top.tone === 'bad'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-amber-50 border-amber-200 text-amber-900';
              return (
                <button onClick={() => setModal('watch')}
                  className={`w-full text-right rounded-2xl border px-4 py-3 mb-5 flex items-start gap-2.5 ${tone}`}>
                  <AlertTriangle size={17} className="shrink-0 mt-0.5" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold">{top.title}</span>
                    <span className="block text-[11.5px] opacity-70 mt-0.5">
                      {watchRows.length > 1 ? `و${watchRows.length - 1} غيرها${bad > 1 ? ` · ${bad} منها تستاهل الآن` : ''} — اضغط للتفصيل` : 'اضغط للتفصيل'}
                    </span>
                  </span>
                  <ChevronLeft size={16} className="shrink-0 mt-0.5 opacity-50" />
                </button>
              );
            })()}
            {/*
              تقرير اليوم: أوّلُ ما يُرى، وأحمرُ حتى يُكتب.

              وما فيه «لاحقًا» ولا ✕ — الذي يُؤجَّل في المساء لا يُكتب أبدًا،
              فيصير عندك يومٌ مضى ولا تدري ما جرى فيه.
            */}
            {myOwed.length > 0 && (() => {
              const first = myOwed[0];
              return (
                <button onClick={() => { setReportDay(first.week.id); goto('dayReport'); }}
                  className={`w-full text-right rounded-2xl border px-4 py-4 mb-5 ${first.late ? 'bg-white border-amber-300' : 'bg-white border-red-300'}`}>
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${first.late ? 'bg-amber-500' : 'bg-red-600'}`} />
                    <span className="font-extrabold text-slate-800">
                      {first.late ? 'تقرير متأخّر' : 'تقرير اليوم ما كتبته'}
                    </span>
                    {myOwed.length > 1 && <Badge tone="amber">{say(myOwed.length, 'report')}</Badge>}
                  </div>
                  <div className="text-xs text-slate-500 mb-3">
                    {first.program.name} · {first.week.name}{first.week.date ? ` · ${first.week.date}` : ''}
                  </div>
                  <span className={btnPrimary + ' w-full'}>اكتبه الآن</span>
                </button>
              );
            })()}
            {/*
              إشعار الجوّال.

              التنبيه كان لا يُرى إلا إذا فتح التطبيق، فيُكتب المساء ويُقرأ بعد
              يومين. وهذا يوصله إلى جوّاله والتطبيق مقفول.

              وعلى الآيفون لا يُعرض زرٌّ لا ينفع: آبل لا تسمح بالإشعار إلا
              لتطبيقٍ على الشاشة الرئيسية — فتُقال له الخطوات بدل وعدٍ كاذب.

              وتُعرض لكل قائد، لا لمن يُطالَب بتقريرٍ وحده.

              كانت معلّقةً بـ`writesReport`، وهو شرطُ **كتابة التقرير** لا
              شرطُ استقبال التنبيه. فمن رُفعت عنه المطالبة — أو تبدّلت
              صلاحياتُه — اختفت بطاقتُه فما عاد يقدر يفعّلها، **وهو يصله
              التنبيه على كل حال** (`noticeTargets` ترسل لكل قائدٍ نشط).
              فصار الشرطُ من يستقبلها: كلُّ قائد. والمديرُ يكتبها ولا
              ينتظرها، فلا تُعرض له.
            */}
            {!isAdmin && push.status !== 'unsupported' && (() => {
              const t = PUSH_TEXTS[push.status] || PUSH_TEXTS.off;
              return (
                <div className={`bg-white border rounded-2xl p-4 mb-5 ${push.status === 'on' ? 'border-green-200' : 'border-brand-200'}`}>
                  <div className="flex items-start gap-2.5 mb-2">
                    <Bell size={17} className={push.status === 'on' ? 'text-green-600 shrink-0 mt-0.5' : 'text-brand-700 shrink-0 mt-0.5'} />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 text-sm">{t.title}</div>
                      <div className="text-[11.5px] text-slate-500 mt-1 leading-6">{t.note}</div>
                    </div>
                  </div>
                  {push.status === 'needs-home' && (
                    <ol className="text-[12px] text-slate-600 leading-7 mt-2 mb-1 pr-4 list-decimal">
                      {HOME_STEPS.map((step) => <li key={step}>{step}</li>)}
                    </ol>
                  )}
                  {push.status === 'off' && (
                    <button className={btnPrimary + ' w-full mt-2'} disabled={push.busy}
                      onClick={async () => {
                        setPush((p) => ({ ...p, busy: true, why: '' }));
                        const k = await api('push_key', { token: sess.current.token });
                        const r = await enablePush({
                          key: k.body?.key,
                          send: (sub) => api('push_sub', { token: sess.current.token, sub }),
                        });
                        const env = readEnv();
                        setPush({
                          busy: false, why: r.ok ? '' : (r.why || ''),
                          status: pushStatus({ ...env, subscribed: r.ok }),
                        });
                      }}>
                      <Bell size={16} /> {push.busy ? 'لحظة…' : t.action}
                    </button>
                  )}
                  {push.status === 'on' && (
                    <button className="text-[11.5px] font-bold text-slate-400 hover:text-slate-600 mt-1"
                      onClick={async () => {
                        await disablePush({ send: (endpoint) => api('push_off', { token: sess.current.token, endpoint }) });
                        setPush({ busy: false, why: '', status: pushStatus({ ...readEnv(), subscribed: false }) });
                      }}>{PUSH_TEXTS.on.action}</button>
                  )}
                  {push.why && <div className="text-[11.5px] text-red-600 mt-2">{push.why}</div>}
                </div>
              );
            })()}
            {/*
              الرئيسية للشغل لا للأرقام: الرصيد رقم حسّاس يبين لكل من يطالع
              جوالك، ومكانه داخل فيض. وعدّاد البرامج انتقل لصفحة البرامج.
              اللي يبقى هنا هو اللي تحتاج تفتحه اليوم.
            */}
            {canAttend && myOpenDays.length > 0 && (
              <div className="mb-5">
                <div className="text-sm font-bold text-slate-700 mb-2">
                  {myOpenDays.length === 1 ? 'اليوم الجاري' : `أيام جارية (${myOpenDays.length})`}
                </div>
                <div className="space-y-2.5">
                  {myOpenDays.slice(0, 4).map(({ program: pr, week: w }) => (
                    <button key={w.id}
                      onClick={() => { setSelectedProgramId(pr.id); setSelectedWeekId(w.id); setWeekTab(pr.type === 'مجمع' ? 'attendance' : 'overview'); goto('weekDetail'); }}
                      className="w-full bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 text-right hover:shadow-md transition-shadow">
                      <span className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><Calendar size={20} /></span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-bold text-slate-800">{w.name}</span>
                        <span className="block text-xs text-slate-400 mt-0.5">{pr.name}{w.date ? ` · ${w.date}` : ''}</span>
                      </span>
                      <ChevronLeft size={18} className="text-slate-300 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {/* تسجيلات الرابط ما تنفع تنتظر بصمت داخل برنامج ما فتحته */}
            {canSignup && (() => {
              const waiting = termPrograms
                .map((p) => ({ p, n: signupPending(p).length }))
                .filter((x) => x.n > 0);
              if (!waiting.length) return null;
              const total = waiting.reduce((s, x) => s + x.n, 0);
              return (
                <div className="mb-5">
                  <div className="text-sm font-bold text-slate-700 mb-2">
                    تسجيلات جديدة تنتظر تأكيدك ({total})
                  </div>
                  <div className="space-y-2.5">
                    {waiting.map(({ p, n }) => (
                      <button key={p.id}
                        onClick={() => { setSelectedProgramId(p.id); setProgramTab('signup'); goto('programDetail'); }}
                        className="w-full bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3 text-right">
                        <span className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0"><Send size={20} /></span>
                        <span className="flex-1 min-w-0">
                          <span className="block font-bold text-slate-800">{p.name}</span>
                          <span className="block text-xs text-amber-700 mt-0.5">{say(n, 'signup')} من الرابط</span>
                        </span>
                        <ChevronLeft size={18} className="text-amber-300 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(9.25rem,1fr))]">
              {sections.map((c) => (
                <SectionTile key={c.id} icon={c.icon} title={c.label} note={c.desc} badge={c.badge} onClick={() => (c.id === 'trips' ? openTrips() : goto(c.id))} />
              ))}
            </div>
          </div>
        )}


        {/* ------------------------------ تقرير اليوم ------------------------------ */}
        {/*
          يكتبه كلُّ قائدٍ عن يومه: ثلاث خانات لا يُرسَل إلا بها كلِّها.

          و«لا يوجد» تُكتب بيده — لأن الفرق بين «قال: لم يكن» و«ترك الخانة»
          هو الفرق بين تقريرٍ وصمت. ولا يرى تقارير زملائه: كتبها لمن يطالبه
          بها، لا لهم.
        */}
        {view === 'dayReport' && writesReport && (() => {
          const days = owedDays(termPrograms, (pid, wid) => canSeeWeek(pid, wid), Date.now(), { max: 8 })
            .filter(({ program: p, week: w }) => mustReport(effectiveUser, seesWeek, p.id, w.id));
          const pick = days.find((d) => d.week.id === reportDay) || days[0] || null;
          if (!pick) {
            return (
              <div>
                <h2 className="text-xl font-extrabold text-slate-800 mb-4">تقرير اليوم</h2>
                <div className={cardCls + ' text-center text-slate-400 text-sm py-10'}>
                  ما فيه يوم برنامجٍ يحتاج تقريرًا الآن.
                </div>
              </div>
            );
          }
          const { program: pr, week: wk } = pick;
          const key = pr.id + ':' + wk.id;
          const saved = reportOf(data, effectiveUser.id, pr.id, wk.id);
          const fields = reportFields(data);
          const cur = draft?.key === key ? draft
            : { key, values: Object.fromEntries(fields.map((f) => [f.id, fieldValue(saved, f.id)])) };
          const type = (id, v) => setDraft({ ...cur, values: { ...cur.values, [id]: v } });
          const ready = reportReady(cur, fields);
          const need = fields.filter((f) => f.required !== false).length;
          const done = fields.filter((f) => f.required !== false && String(cur.values[f.id] || '').trim()).length;
          const send = () => {
            const values = {};
            for (const f of fields) values[f.id] = String(cur.values[f.id] || '').trim();
            const row = {
              ...emptyReport(effectiveUser.id, pr.id, wk.id),
              id: saved?.id || uid(), userId: effectiveUser.id, programId: pr.id, weekId: wk.id,
              byName: effectiveUser.name || '',
              // وما كُتب في خاناتٍ حُذفت يبقى كما كُتب: التقرير المرسَل لا يُنقَص
              values: { ...(saved?.values || {}), ...values }, at: Date.now(),
            };
            save({
              ...data,
              dayReports: saved
                ? data.dayReports.map((r) => (r === saved ? row : r))
                : [...(data.dayReports || []), row],
            });
            setDraft(null);
            goto('home');
          };
          return (
            <div>
              <h2 className="text-xl font-extrabold text-slate-800">تقرير اليوم</h2>
              <div className="text-xs text-slate-400 mt-1 mb-4">
                {effectiveUser.name} · {pr.name} · {wk.name}{wk.date ? ` · ${wk.date}` : ''}
              </div>

              {days.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1 mb-4">
                  {days.map((d) => (
                    <button key={d.week.id} onClick={() => { setDraft(null); setReportDay(d.week.id); }}
                      className={`shrink-0 px-3 py-2 rounded-full text-xs font-bold border ${d.week.id === wk.id ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>
                      {d.week.name}{d.late ? ' · متأخّر' : ''}
                    </button>
                  ))}
                </div>
              )}

              <div className={`rounded-2xl border px-4 py-3 mb-4 flex items-center justify-between gap-2 ${ready ? 'bg-white border-green-200' : 'bg-white border-red-200'}`}>
                <span className="text-sm font-bold text-slate-700">{ready ? 'جاهز للإرسال' : 'ما كتبتَ الخانات كلها'}</span>
                <Badge tone={ready ? 'green' : 'red'}>{ready ? `${done} من ${need}` : (need ? 'إجبارية' : 'اختيارية')}</Badge>
              </div>

              {!fields.length ? (
                <div className={cardCls + ' text-center text-slate-400 text-sm py-8'}>
                  ما فيه خانات في التقرير. يضيفها المدير من الإعدادات.
                </div>
              ) : (
              <div className="space-y-3">
                {fields.map((f, i) => (
                  <div key={f.id} className={cardCls}>
                    <div className="flex items-center gap-2 mb-2.5">
                      <span className="w-6 h-6 rounded-lg bg-brand-700 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">{ORDINALS_N[i] || i + 1}</span>
                      <span className="font-bold text-slate-800 text-sm">{f.label}</span>
                      {f.required === false && <Badge tone="slate">اختيارية</Badge>}
                    </div>
                    <textarea rows={3} className={inputCls + ' leading-8 ' + (String(cur.values[f.id] || '').trim() || f.required === false ? '' : 'border-red-200 bg-red-50/30')}
                      value={cur.values[f.id] || ''} onChange={(e) => type(f.id, e.target.value)}
                      placeholder={f.required === false ? 'اكتب إن كان عندك شيء…' : 'اكتب ما جرى… ولو ما صار شيء اكتب: لا يوجد'} />
                  </div>
                ))}
              </div>
              )}

              <button className={btnPrimary + ' w-full mt-4'} disabled={!ready || !fields.length} onClick={send}>
                {submitLabel(cur, fields)}
              </button>
              {saved && <div className="text-[11px] text-slate-400 text-center mt-2">أرسلتَه {hijri(saved.at)} — وتعديلُك يحلّ محلّه.</div>}
            </div>
          );
        })()}

        {/* ------------------------ قراءة تقارير الفريق ------------------------ */}
        {/*
          من أُعطي «قراءة تقارير اليوم» يرى ما كتبه الفريق — ولا شيء غيره.

          وشاشتُه يومُ البرنامج وحده، لا أسابيعُ ماضيةٌ ولا برامجُ أخرى: هو
          يُسأل عن اليوم لا عن الموسم. ولا يربط ملاحظةً بطالب ولا يذكّر
          أحدًا ولا يحذف — والخادمُ يردّ أي حفظةٍ تحاول، لا الشاشةُ وحدها.
        */}
        {view === 'dayReportsRead' && !isAdmin && can(READ_REPORTS) && (() => {
          const days = owedDays(termPrograms, (pid, wid) => canSeeWeek(pid, wid), Date.now(), { max: 8 });
          const pick = days.find((d) => d.week.id === reportDay) || days[0] || null;
          if (!pick) {
            return (
              <div>
                <h2 className="text-xl font-extrabold text-slate-800 mb-4">تقارير اليوم</h2>
                <div className={cardCls + ' text-center text-slate-400 text-sm py-10'}>ما فيه يوم برنامجٍ الآن.</div>
              </div>
            );
          }
          const { program: pr, week: wk } = pick;
          const tbl = reportTable(data, pr.id, wk.id, seesWeek);
          return (
            <div>
              <h2 className="text-xl font-extrabold text-slate-800">تقارير اليوم</h2>
              <div className="text-xs text-slate-400 mt-1 mb-4">{pr.name} — {wk.name}{wk.date ? ` · ${wk.date}` : ''}</div>
              {days.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1 mb-4">
                  {days.map((d) => (
                    <button key={d.week.id} onClick={() => setReportDay(d.week.id)}
                      className={`shrink-0 px-3 py-2 rounded-full text-xs font-bold border ${d.week.id === wk.id ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>
                      {d.week.name}
                    </button>
                  ))}
                </div>
              )}
              {!tbl.rows.length ? (
                <div className={cardCls + ' text-center text-slate-400 text-sm py-10'}>ما فيه أحدٌ يُطالَب بتقريرٍ في هذا اليوم.</div>
              ) : (
                <div className={cardCls}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="font-bold text-slate-700">من كتب ماذا</h3>
                    <span className="text-xl font-extrabold text-brand-700">{rollText(tbl.roll)}</span>
                  </div>
                  <ReportTable tbl={tbl} onRead={(r) => { setForm({ reportId: r.reportId, userId: r.user.id }); setModal('readReport'); }} />
                </div>
              )}
            </div>
          );
        })()}

        {/* --------------------------- ملاحظات الطلاب --------------------------- */}
        {/*
          يراها القادة كلُّهم — «لأن القادة كلهم يتعاملون مع الطلاب».

          وهي شاشةٌ مستقلة عن قاعدة الأهالي عن قصد: فيها اسمُ الولد وملاحظتُه
          ومن كتبها، ولا شيء غير ذلك — لا جوّال وليّ أمرٍ ولا حالةٌ صحية.
        */}
        {view === 'studentNotes' && (isAdmin || writesReport) && (() => {
          const rows = (data.studentNotes || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
          const q = search.trim();
          const shown = q ? rows.filter((n) => (n.studentName || '').includes(q) || (n.text || '').includes(q)) : rows;
          return (
            <div>
              <h2 className="text-xl font-extrabold text-slate-800 mb-1">ملاحظات الطلاب</h2>
              <div className="text-xs text-slate-400 mb-4">السلوكية — يراها كل القادة، ويربطها المدير من التقارير.</div>
              {rows.length > 6 && (
                <div className="relative mb-4">
                  <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
                  <input className={inputCls + ' pr-9'} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث باسم الطالب أو بالنص" />
                </div>
              )}
              {!shown.length ? (
                <div className={cardCls + ' text-center text-slate-400 text-sm py-10'}>ما فيه ملاحظات بعد.</div>
              ) : (
                <div className="space-y-2.5">
                  {shown.map((n) => (
                    <div key={n.id} className={cardCls + ' py-4'}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 text-sm">{n.studentName || 'طالب'}</div>
                          <div className="text-[13px] text-slate-600 leading-8 mt-1 whitespace-pre-wrap">{n.text}</div>
                          <div className="text-[11px] text-slate-400 mt-2">{n.byName || ''}{n.byName ? ' · ' : ''}{hijri(n.at)}</div>
                        </div>
                        {isAdmin && (
                          <button onClick={() => askConfirm('حذف هذي الملاحظة من سجلّ الطالب؟',
                            () => save({ ...data, studentNotes: data.studentNotes.filter((x) => x.id !== n.id) }))}
                            className="text-slate-300 hover:text-red-500 shrink-0"><Trash2 size={15} /></button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* ------------------------------ التنبيهات ------------------------------ */}
        {view === 'notices' && isAdmin && (() => {
          const rows = (data.notices || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
          const staff = data.users.filter((u) => u.role !== 'مدير' && u.status !== 'غير نشط');
          return (
            <div>
              <div className="flex items-center justify-between mb-4 gap-3">
                <h2 className="text-xl font-extrabold text-slate-800">التنبيهات</h2>
                <button className={btnPrimary} onClick={() => { setForm({ to: [], text: '', days: 3 }); setModal('newNotice'); }}>
                  <Plus size={16} /> تنبيه جديد
                </button>
              </div>
              {/*
                من فعّل إشعارات جوّاله: به تعرف من يصله التنبيه وهو مقفول،
                ومن يحتاج تذكيرًا بالخطوات (والآيفون يحتاج إضافةً للشاشة).
              */}
              <div className={cardCls + ' mb-4'}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-700">إشعارات الجوّال</span>
                  <button className="text-[11.5px] font-bold text-brand-700 disabled:opacity-40"
                    disabled={pushWhoBusy}
                    onClick={async () => {
                      setPushWhoBusy(true);
                      setPushWhoErr('');
                      /*
                        ونُمهل «نقرأ…» لحظةً تُرى: الخادم قد يردّ في مئة
                        جزءٍ من الثانية، فتمرّ الكلمةُ بلا أن تُلحَظ، فتبقى
                        الضغطةُ كأنها لم تقع.
                      */
                      const [r] = await Promise.all([
                        api('push_who', { token: sess.current.token }),
                        new Promise((done) => setTimeout(done, 500)),
                      ]);
                      setPushWhoBusy(false);
                      /*
                        وما وصل لا يُكتب صفرًا: كان أيُّ تعثّرٍ في الشبكة يُقرأ
                        «ما فعّلها أحد» فتظنّ الفريقَ كلَّه بلا إشعارات. فالقائمة
                        تبقى كما كانت، ويُقال إن القراءة ما تمّت.
                      */
                      if (r.status !== 200 || !Array.isArray(r.body?.ids)) {
                        setPushWhoErr(r.status === 0 ? 'ما وصلنا الخادم. جرّب ثانية.' : 'ما قدرنا نقرأ. جرّب ثانية.');
                        return;
                      }
                      setPushWho(r.body.ids);
                      setPushWhoAt(Date.now());
                    }}>{pushWhoBusy ? 'نقرأ…' : 'حدّث'}</button>
                </div>
                {(() => {
                  const staffAll = data.users.filter((u) => u.role !== 'مدير' && u.status !== 'غير نشط');
                  const on = staffAll.filter((u) => (pushWho || []).includes(u.id));
                  const off = staffAll.filter((u) => !(pushWho || []).includes(u.id));
                  if (pushWho === null) {
                    return (
                      <>
                        <div className="text-[11.5px] text-slate-400 mt-2">اضغط «حدّث» لتعرف من فعّلها.</div>
                        {pushWhoErr && <div className="text-[11.5px] text-red-500 mt-1">{pushWhoErr}</div>}
                      </>
                    );
                  }
                  return (
                    <div className="text-[11.5px] mt-2 space-y-1">
                      <div className="text-slate-500"><b className="text-green-700">مفعّلة:</b> {on.map((u) => u.name).join(' · ') || '—'}</div>
                      <div className="text-slate-500"><b className="text-slate-700">ما فعّلها:</b> {off.map((u) => u.name).join(' · ') || '—'}</div>
                      {/*
                        ساعةُ القراءة: بها يُعرف أن الضغطة عملت ولو ما تغيّرت
                        القائمة — وأكثرُ الضغطات كذلك: تقرأ فتجد ما وجدتْه.
                      */}
                      {pushWhoErr
                        ? <div className="text-red-500">{pushWhoErr}</div>
                        : <div className="text-slate-400">قُرئت {clockText(pushWhoAt)} · {on.length} من {staffAll.length}</div>}
                      {/* وأكثرُ من يظنّ أنه فعّلها ولم يفعل: آيفونٌ ما أُضيف للشاشة */}
                      {!pushWhoErr && off.length > 0 && (
                        <div className="text-slate-400 leading-6">
                          ومن قال إنه فعّلها ولم يظهر: الآيفون لا يقبلها حتى يُضاف التطبيق للشاشة الرئيسية.
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
              {!rows.length ? (
                <div className={cardCls + ' text-center text-slate-400 text-sm py-10'}>ما أرسلتَ تنبيهًا بعد.</div>
              ) : (
                <div className="space-y-2.5">
                  {rows.map((n) => {
                    const tally = readTally(n, data.users);
                    const live = noticeLive(n, Date.now());
                    return (
                      <div key={n.id} className={cardCls}>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <Badge tone={live ? 'brand' : 'slate'}>{live ? tally.text : 'انتهى'}</Badge>
                          <button onClick={() => askConfirm('حذف هذا التنبيه؟',
                            () => save({ ...data, notices: data.notices.filter((x) => x.id !== n.id) }))}
                            className="text-slate-300 hover:text-red-500 shrink-0"><Trash2 size={15} /></button>
                        </div>
                        <div className="text-[13.5px] text-slate-700 leading-8 whitespace-pre-wrap">{n.text}</div>
                        {(() => {
                          const targets = noticeTargets(n);
                          const names = targets.map((id) => data.users.find((u) => u.id === id)?.name).filter(Boolean);
                          return (
                            <div className="text-[11px] text-slate-400 mt-2">
                              {targets.length ? `إلى ${names.join('، ') || 'قائد'}` : 'للجميع'} · {hijri(n.at)}
                              {n.days ? ` · ينتهي بعد ${say(n.days, 'day')}` : ' · لا ينتهي'}
                            </div>
                          );
                        })()}
                        {/*
                          والواتساب لمن لم يفعّل الإشعارات: يصله حيث هو فعلًا.
                          والإرسالُ بيدك لا بيد التطبيق — إرسالٌ تلقائيّ عبر
                          واتساب يحتاج حسابَ أعمالٍ باشتراكٍ شهري، ولا يستحقّه
                          تنبيهٌ للفريق. ولمّا كان المرسَل إليهم أكثر من واحد
                          ما فيه رقمٌ واحد يُفتح عليه، فيُفتح واتساب بلا رقم
                          فيختار المرسِل بنفسه.
                        */}
                        <a className="inline-flex items-center gap-1.5 mt-2.5 text-[11.5px] font-bold text-green-700 border border-green-200 rounded-lg px-2.5 py-1.5"
                          target="_blank" rel="noreferrer"
                          href={(() => {
                            const targets = noticeTargets(n);
                            const who = targets.length === 1 ? data.users.find((u) => u.id === targets[0]) : null;
                            const txt = encodeURIComponent(n.text || '');
                            return who?.phone ? `https://wa.me/${waIntl(who.phone)}?text=${txt}` : `https://wa.me/?text=${txt}`;
                          })()}>
                          <Send size={13} /> أرسله بواتساب
                        </a>
                        {staff.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-50 text-[11.5px] space-y-1.5">
                            {/* الردُّ أمام اسم صاحبه: به يُعرف من استوعب لا من ضغط */}
                            {tally.read.map((u) => (
                              <div key={u.id} className="flex items-start gap-2">
                                <span className="font-bold text-slate-700 shrink-0">{u.name}:</span>
                                <span className="text-slate-500">«{replyOf(n, u.id) || 'قرأه'}»</span>
                              </div>
                            ))}
                            {tally.unread.length > 0 && (
                              <div className="text-slate-500 pt-1"><b className="text-slate-700">ما ردّوا:</b> {tally.unread.map((u) => u.name).join(' · ')}</div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* ------------------------------ قائمة البرامج ------------------------------ */}
        {view === 'programs' && (
          <div>
            {/* العدّادات للمدير وحده: القائد يشتغل على يومه، لا على حجم الموسم */}
            {isAdmin && (
              <div className="grid grid-cols-2 gap-3 mb-4">
                <MiniStat label="برامج الترم" value={termPrograms.length} icon={BookOpen} />
                <MiniStat label="أيام الترم" value={termPrograms.reduce((n, p) => n + (p.weeks || []).length, 0)} icon={Calendar} />
              </div>
            )}
            <div className="flex items-center justify-between mb-5 gap-3">
              <h2 className="text-xl font-extrabold text-slate-800">البرامج</h2>
              {can('البرامج') && <button className={btnPrimary} onClick={() => { setForm({}); setModal('pickProgramType'); }}><Plus size={16} /> برنامج جديد</button>}
            </div>

            {/* المتبقّي متفرّق في الأيام، فتجميعه هنا يوفّر لفّة على كل برنامج */}
            {canMoney && termUnpaid.length > 0 && (
              <button className="w-full bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 text-right mb-5"
                onClick={() => goto('unpaid')}>
                <span className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0"><Wallet size={18} /></span>
                <span className="min-w-0">
                  <span className="block font-bold text-slate-800 text-sm">ما دفع — {termUnpaid.length}</span>
                  <span className="block text-xs text-slate-400">
                    {(() => {
                      const due = termUnpaid.reduce((s, r) => s + r.due, 0);
                      return due > 0 ? `المتوقّع ${fmt(due)} ر.س عبر برامج الموسم كلها` : 'عبر برامج الموسم كلها';
                    })()}
                  </span>
                </span>
                <ChevronLeft size={18} className="text-slate-300 mr-auto shrink-0" />
              </button>
            )}
            {termPrograms.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-10 text-center">
                <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-4"><BookOpen size={26} /></div>
                {limitedScope ? (
                  <>
                    <div className="font-bold text-slate-700 mb-1">ما فيه أيام مسندة لك</div>
                    <div className="text-sm text-slate-400">صلاحيتك محدودة بأيام معيّنة، وما فيه أيام مسندة لك في الترم {data.currentTerm} {data.currentYear}هـ. راجع المدير.</div>
                  </>
                ) : (
                  <>
                    <div className="font-bold text-slate-700 mb-1">لا توجد برامج حاليًا</div>
                    <div className="text-sm text-slate-400 mb-5">يمكنك إضافة برنامج جديد للبدء</div>
                    {can('البرامج') && <button className={btnPrimary + ' w-full'} onClick={() => { setForm({}); setModal('pickProgramType'); }}><Plus size={16} /> إضافة برنامج</button>}
                  </>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto">
                <table className="w-full text-sm min-w-[520px]">
                  <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
                    <th className="text-right px-4 py-3 font-medium">اسم البرنامج</th>
                    <th className="text-right px-4 py-3 font-medium">النوع</th>
                    <th className="text-right px-4 py-3 font-medium">الأيام</th>
                    <th className="text-right px-4 py-3 font-medium">الصافي</th>
                    <th className="text-right px-4 py-3 font-medium"></th>
                  </tr></thead>
                  <tbody>
                    {termPrograms.map((p) => {
                      const net = p.type === 'مجمع' ? L.net(p) : p.weeks.reduce((s, w) => s + L.net(w), 0);
                      return (
                        <tr key={p.id} className="border-t border-slate-50 hover:bg-slate-50/50 cursor-pointer"
                          onClick={() => { setSelectedProgramId(p.id); setProgramTab('days'); goto('programDetail'); }}>
                          <td className="px-4 py-3 font-semibold text-slate-800">
                {p.name}
                {/* سجّل نفسه من الرابط ولسه ما تأكّد وصول مبلغه */}
                {p.pending && (
                  <span className="mr-2 align-middle">
                    {/* دفع المدة كلها مقدّمًا، فما ينتظر منك تأكيدًا — ينتظر جمعته */}
                    <Badge tone={p.prepaid ? 'blue' : 'amber'}>{p.prepaid ? 'مدفوع مقدّمًا' : 'ينتظر تأكيدك'}</Badge>
                  </span>
                )}
              </td>
                          <td className="px-4 py-3"><Badge tone={p.type === 'مجمع' ? 'blue' : 'brand'}>{p.type}</Badge></td>
                          <td className="px-4 py-3 text-slate-600">{p.weeks.length}</td>
                          <td className="px-4 py-3 font-semibold text-slate-700">{canMoney ? fmt(net) + ' ر.س' : '-'}</td>
                          <td className="px-4 py-3 text-left"><ChevronLeft size={16} className="text-slate-300" /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* -------------------------------- ما دفع -------------------------------- */}
        {view === 'unpaid' && canMoney && (() => {
          const list = unpaidScope === 'all' ? allUnpaid : termUnpaid;
          const shown = search ? list.filter((r) => r.part.name.includes(search)) : list;
          const total = shown.reduce((s, r) => s + r.due, 0);
          const anyDue = shown.some((r) => r.due > 0);
          return (
            <div>
              <Breadcrumb items={[{ label: 'البرامج', onClick: () => goto('programs') }, { label: 'ما دفع' }]} />
              <h2 className="text-xl font-extrabold text-slate-800 mt-1 mb-4">ما دفع</h2>

              <div className="mb-4">
                <FilterChips
                  options={[
                    { id: 'term', label: `الترم ${data.currentTerm} ${data.currentYear} هـ`, count: termUnpaid.length },
                    { id: 'all', label: 'كل المواسم', count: allUnpaid.length },
                  ]}
                  value={unpaidScope} onChange={setUnpaidScope} />
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <MiniStat label="عددهم" value={shown.length} icon={UsersIcon} />
                <MiniStat label="المتوقّع (ر.س)" value={anyDue ? fmt(total) : '—'} icon={Wallet} tone="red" />
              </div>
              {shown.length > 0 && !anyDue && (
                <div className="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs text-slate-500 mb-3">
                  ما فيه سعر مسجّل لهذي البرامج، فما نقدر نقول كم المطلوب. حدّد السعر من
                  تبويب «رابط التسجيل» في البرنامج ويبان هنا.
                </div>
              )}

              {list.length > 3 && (
                <div className="relative mb-3">
                  <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
                  <input className={inputCls + ' pr-9'} placeholder="ابحث باسم المشترك" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
              )}

              {shown.length === 0 ? (
                <div className={emptyCls}>
                  {list.length === 0 ? 'ما فيه أحد عليه متبقّي. كل المسجّلين دافعين.' : 'ما فيه أحد بهذا الاسم.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {shown.map((r) => (
                    <div key={`${r.program.id}-${r.week?.id || 'p'}-${r.part.id}`} className={cardCls + ' flex items-center gap-3'}>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-800 truncate">{r.part.name}</div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">
                          {r.program.name}{r.week ? ` · ${r.week.name}` : ''}
                          {unpaidScope === 'all' && ` · ${seasonLabel(r.program.termKey || '')}`}
                        </div>
                      </div>
                      <div className="text-sm font-bold text-red-600 shrink-0">{r.due > 0 ? `${fmt(r.due)} ر.س` : '—'}</div>
                      {/* المطالبة تحتاج طريقًا له، فالرقم يصير زرًا لا نصًّا */}
                      {(() => {
                        const href = waLink(phoneOf(r.part), '');
                        return href ? (
                          <a href={href} target="_blank" rel="noreferrer" title="واتساب"
                            className="w-9 h-9 rounded-lg bg-[#25D366] text-white flex items-center justify-center shrink-0">
                            <Send size={15} />
                          </a>
                        ) : null;
                      })()}
                      {/* التسجيل يُفتح مباشرة عشان يحدّد طريقة الدفع بلا ما يلف على البرنامج */}
                      <button className="bg-brand-600 text-white text-xs font-semibold px-3 py-2 rounded-lg shrink-0"
                        onClick={() => {
                          setSelectedProgramId(r.program.id);
                          setSelectedWeekId(r.week?.id || null);
                          setForm(participantForm(r.part, r.program.weeks));
                          setModal('editParticipant');
                        }}>سجّل الدفع</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* ------------------------------ تفاصيل البرنامج ------------------------------ */}
        {view === 'programDetail' && program && (
          <div>
            <Breadcrumb items={[{ label: 'البرامج', onClick: () => goto('programs') }, { label: program.name }]} />
            <div className="flex items-center justify-between mb-4 mt-2 gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-800">{program.name}</h2>
                <Badge tone={isGrouped ? 'blue' : 'brand'}>{program.type}</Badge>
                {can('البرامج') && (
                  <>
                    <button onClick={() => { setForm({ name: program.name, dayPrice: program.dayPrice || '' }); setModal('editProgram'); }} className="text-slate-300 hover:text-brand-600"><Pencil size={15} /></button>
                    {isAdmin && <button onClick={() => askConfirm(`حذف برنامج «${program.name}» وكل أيامه وبياناته؟`, () => removeProgram(program.id))} className="text-slate-300 hover:text-red-500"><Trash2 size={15} /></button>}
                  </>
                )}
              </div>
              {canAttend && (
                <button className={btnGhostBox} onClick={() => { setForm({ q: '' }); setModal('studentAttendance'); }}>
                  <Search size={15} /> حضور الطلاب
                </button>
              )}
              {isGrouped && canMoney && (
                <button onClick={() => patchProgram({ status: program.status === 'مفتوح' ? 'مغلق' : 'مفتوح' })}
                  className={`flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-lg ${program.status === 'مفتوح' ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                  {program.status === 'مفتوح' ? <Unlock size={15} /> : <Lock size={15} />} {program.status}
                </button>
              )}
            </div>
            <Trace item={program} className="-mt-2 mb-4" />

            {isGrouped && (
              <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 text-sm text-blue-800 mb-5 flex items-start gap-2">
                <CalendarDays size={16} className="shrink-0 mt-0.5" />
                <span>
                  برنامج مجمّع: المشترك يُسجّل مرة وحدة ويختار الأيام اللي سجّل فيها — كلها، أو يوم واحد، أو يجي متأخر ويسجّل من اليوم الثالث.
                  الحضور لكل يوم على حدة، والحساب المالي كله على مستوى البرنامج مو على كل يوم.
                </span>
              </div>
            )}

            <Tabs value={activeProgramTab} onChange={setProgramTab} tabs={programTabs} />

            {/* أيام البرنامج */}
            {activeProgramTab === 'days' && (
              <div>
                <div className="flex justify-end mb-3">
                  {can('البرامج') && <button className={btnPrimary} onClick={() => { setForm({}); setModal('addWeek'); }}><Plus size={16} /> {isGrouped ? 'يوم جديد' : 'أسبوع/يوم جديد'}</button>}
                </div>
                {program.weeks.filter((w) => canSeeWeek(program.id, w.id)).length === 0 ? (
                  <div className={emptyCls}>
                    {program.weeks.length === 0
                      ? 'لا توجد أيام بعد. أضف أول يوم.'
                      : 'ما فيه أيام مسندة لك في هذا البرنامج. راجع المدير لو تحتاج وصول.'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {program.weeks.filter((w) => canSeeWeek(program.id, w.id)).map((w) => {
                      const st = weekState(w);
                      const inDay = isGrouped ? enrolledIn(program.participants, w.id) : (w.participants || []);
                      const roster = isGrouped ? inDay.filter((p) => !waits(p)) : null;
                      const present = isGrouped ? roster.filter((p) => program.attendance?.[w.id]?.[p.id] === 'حاضر').length : 0;
                      // تشوف من برّا أي يوم فيه ناس بانتظار تأكيدك، قبل ما تفتحه
                      const waitingHere = inDay.filter(waits).length;
                      const note = (isGrouped
                        ? (roster.length ? `${present} حاضر من ${roster.length} مسجّل` : 'ما فيه مسجّلين في هذا اليوم')
                        // الجدول اللي فوق محروس بـ`canMoney`، وهذا السطر كان منسيًّا
                        : (st === 'لم يبدأ' ? 'لم يبدأ بعد'
                          : `${say(headcount(w), 'student')}${canMoney ? ` · ${fmt(L.revenue(w))} ر.س` : ''}`))
                        + (waitingHere ? ` · ${waitingHere} بالانتظار` : '');
                      return (
                        <button key={w.id} onClick={() => { setSelectedWeekId(w.id); setWeekTab(isGrouped ? 'attendance' : 'overview'); goto('weekDetail'); }}
                          className="w-full bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 text-right hover:shadow-md transition-shadow">
                          <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${STATE_ICON[st] || 'bg-brand-50 text-brand-700'}`}>
                            <Calendar size={20} />
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="flex items-center gap-2">
                              <span className="font-bold text-slate-800">{w.name}</span>
                              {STATE_TONE[st] && <Badge tone={STATE_TONE[st]}>{st}</Badge>}
                            </span>
                            <span className="block text-xs text-slate-400 mt-0.5">{w.date ? `${w.date} · ` : ''}{note}</span>
                          </span>
                          <ChevronLeft size={18} className="text-slate-300 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* مشتركو البرنامج المجمّع */}
            {activeProgramTab === 'participants' && isGrouped && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="relative flex-1">
                    <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
                    <input className={inputCls + ' pr-9'} placeholder="ابحث باسم المشترك" value={search} onChange={(e) => setSearch(e.target.value)} />
                  </div>
                  {canEnroll && (
                    <button className={btnPrimary + ' shrink-0'} disabled={ledgerLocked}
                      onClick={() => { setForm({ accountId: data.faidAccounts[0]?.id, days: program.weeks.map((w) => w.id), amount: Number(program.dayPrice || 0) * program.weeks.length || '' }); setModal('addParticipant'); }}>
                      <Plus size={16} /> مشترك
                    </button>
                  )}
                </div>
                {allParticipants.length > 0 && canMoney && (
                  <div className="mb-3"><FilterChips options={payOptions(allParticipants)} value={payFilter} onChange={setPayFilter} /></div>
                )}
                {ledgerLocked && <div className="text-xs text-amber-600 mb-3">البرنامج مغلق — افتحه من الأعلى عشان تعدّل المشتركين.</div>}
                {program.weeks.length === 0 ? (
                  <div className={emptyCls}>أضف أيام البرنامج أول من تبويب «الأيام والحضور»، عشان تقدر تحدّد أي أيام سجّل فيها كل مشترك.</div>
                ) : (
                  <ParticipantsTable
                    participants={visibleAll}
                    accounts={data.faidAccounts}
                    showAttendance={false}
                    showMoney={canMoney}
                    weeks={program.weeks}
                    locked={ledgerLocked}
                    onEdit={canMoney ? (p) => { setForm(participantForm(p, program.weeks)); setModal('editParticipant'); } : null}
                    onReceipt={canMoney ? sendReceipt : null} recBusy={recBusy}
                    slipFor={canMoney ? slipOf : null}
                    onSlip={canMoney ? (x) => { setForm({ receipt: slipOf(x), who: x.name }); setModal('viewReceipt'); } : null}
                    onRemove={isAdmin ? (p) => askConfirm(`حذف المشترك «${p.name}»؟`, () => removeParticipant(p.id)) : null}
                  />
                )}
                <div className="mt-3 text-sm text-slate-500 flex flex-wrap items-center justify-between gap-2 px-1">
                  <span>عدد المشتركين: <b className="text-slate-800">{(program.participants || []).length}</b></span>
                  {canMoney && <span>إجمالي التحصيل: <b className="text-slate-800">{fmt(paidAmount(program.participants))} ر.س</b></span>}
                </div>
                {program.weeks.length > 0 && (
                  <div className={cardCls + ' mt-4'}>
                    <div className="text-sm font-semibold text-slate-700 mb-3">المسجّلون في كل يوم</div>
                    <div className="space-y-2">
                      {program.weeks.map((w) => (
                        <div key={w.id} className="flex items-center justify-between text-sm border-b border-slate-50 pb-2">
                          <span className="text-slate-600">{w.name}{w.date ? ` - ${w.date}` : ''}</span>
                          <span className="font-semibold text-slate-800">{enrolledIn(program.participants, w.id).length} مسجّل</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* مالية البرنامج */}
            {activeProgramTab === 'finance' && canMoney && (
              isGrouped ? (
                <LedgerFinance
                  ledger={program}
                  accounts={data.faidAccounts}
                  locked={ledgerLocked}
                  canTransfer={canTransfer}
                  onAdd={(key) => { setForm({}); setModal(`add_${key}`); }}
                  onRemove={removeLedgerItem}
                  onDistributeRest={distributeRestToFaid}
                  onTransfer={() => { setForm({ date: '' }); setModal('transferFaid'); }}
                  onUndoTransfer={() => askConfirm('إلغاء ترحيل نصيب فيض وحذف العملية من رصيد فيض؟', () => undoTransfer(activeRef, program.faidTransfer.batchId))}
                />
              ) : (
                <ProgramTotals program={program} />
              )
            )}

            {/* تقرير البرنامج */}
            {activeProgramTab === 'report' && (() => {
              // ملاحظات سلوكية عبر البرنامج كله — تُذكر فقط إن وُجدت، مختصرة بالأسماء لا بالتفصيل
              const progNotes = noteNamesProgram(data, program.id, data.students);
              // والبارزة منها بنصّها: من تكررت عليه أو فيها كلمة خطورة — لا كل ملاحظة
              const highlights = noteHighlightsProgram(data, program.id, data.students);
              const totals = programTotals(program);
              const runs = programRuns(data, program.id);
              const c = clubCounts(runs);
              // «كم واحد أتقن» سؤال اليوم: الأجوبة الصحيحة عبر أسئلة البرنامج كلها
              const correct = runs.questions.reduce((a, q) => a + questionTally(q).ok, 0);
              const clubLines = [
                c.competitions ? `أُقيمت ${say(c.competitions, 'competition')}` : '',
                c.leagues ? say(c.leagues, 'league') : '',
                c.cups ? say(c.cups, 'cup') : '',
                c.questions ? `${say(c.questions, 'question')}${correct ? ` — أجاب عليها صحيحًا ${say(correct, 'answer')}` : ''}` : '',
                // كم أتقن الوضوء: يُسأل عنه أولًا، وكان غائبًا عن التقرير
                wuduSummaryLine(data.wudu?.students, data.wudu?.steps),
              ].filter(Boolean);
              // ما كتبه كل قائد في خانة «ملاحظات سلوكية» من تقرير يومه، جدولًا تحت كل أسبوع
              const { leaders, hidden: hiddenLeaderNotes } = leaderNotesProgram(data, program.id, program, data.users);
              return (
                <>
                  <ProgramSummaryReport program={program} totals={totals} clubLines={clubLines}
                    notes={progNotes} highlights={highlights} leaderNotes={leaders} leaderNotesHidden={hiddenLeaderNotes} canMoney={canMoney} />
                  {leaders.length > 0 && (
                    <div className={cardCls + ' mb-4'}>
                      <div className="text-sm font-semibold text-slate-700 mb-2">ملاحظات القادة من تقاريرهم</div>
                      <div className="space-y-4">
                        {leaders.map((l, i) => (
                          <div key={i}>
                            <div className="text-[13px] font-semibold text-slate-700 mb-1.5">القائد: {l.name}</div>
                            <table className="w-full text-[12px] border-collapse">
                              <thead>
                                <tr className="text-slate-400">
                                  <th className="text-right font-medium py-1 px-1.5 w-24">الأسبوع</th>
                                  <th className="text-right font-medium py-1 px-1.5">الملاحظات</th>
                                </tr>
                              </thead>
                              <tbody>
                                {l.rows.map(([week, text], j) => (
                                  <tr key={j} className="border-t border-slate-100 align-top">
                                    <td className="py-1.5 px-1.5 text-slate-600 whitespace-nowrap">{week}</td>
                                    <td className="py-1.5 px-1.5 text-slate-600">{text}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ))}
                        {hiddenLeaderNotes > 0 && (
                          <div className="text-xs text-slate-400">و{say(hiddenLeaderNotes, 'note')} أخرى — راجع تقرير اليوم</div>
                        )}
                      </div>
                    </div>
                  )}
                  {progNotes.length > 0 && (
                    <div className={cardCls + ' mb-4'}>
                      <div className="text-sm font-semibold text-slate-700 mb-2">ملاحظات سلوكية في هذا البرنامج</div>
                      <div className="text-[13px] text-slate-600 leading-7">
                        {say(progNotes.length, 'student')}: {progNotes.join(' · ')}
                      </div>
                      {highlights.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                          <div className="text-xs font-bold text-amber-700 mb-1">بارزة — تكرّرت أو فيها ما يستدعي الانتباه</div>
                          {highlights.map((h, i) => (
                            <div key={i} className="text-[13px] text-slate-600">
                              {h.severe && <span className="text-red-600 font-bold">⚠ </span>}
                              {noteHighlightLine(h)}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <ClubReport data={data} program={program} />
                  {isGrouped
                    ? <GroupedReport program={program} accounts={data.faidAccounts} canMoney={canMoney} />
                    : <SeparateReport program={program} accounts={data.faidAccounts} canMoney={canMoney} />}
                </>
              );
            })()}

            {activeProgramTab === 'signup' && (() => {
              const s = { ...emptySignup(), ...(program.signup || {}) };
              const url = s.token ? `${location.origin}/r/${s.token}` : '';
              const pending = signupPending(program);
              const livePacks = (s.packages || []).filter((x) => x.hidden !== true);
              return (
                <div className="space-y-4">
                  <div className={cardCls}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800">التسجيل الذاتي</div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {s.enabled ? 'مفتوح — ولي الأمر يقدر يسجّل' : 'مقفل — ما أحد يقدر يسجّل'}
                        </div>
                        {/*
                          من بدّله ومتى. رابطٌ مقفول بلا اسمٍ ولا وقتٍ يترك
                          السؤال معلّقًا: أنا أقفلته وما انتبهت، أو أحدٌ غيري؟
                          والسطر يجيب عنه قبل أن يُسأل.
                        */}
                        {s.switched?.at && (
                          <div className="text-[11px] text-slate-400 mt-1">
                            {s.switched.on ? 'فتحه' : 'أقفله'} <b className="text-slate-600">{s.switched.by || 'غير معروف'}</b> {agoText(s.switched.at)}
                          </div>
                        )}
                      </div>
                      <button onClick={toggleSignup}
                        className={`shrink-0 w-14 h-8 rounded-full transition-colors relative ${s.enabled ? 'bg-brand-600' : 'bg-slate-200'}`}>
                        <span className={`absolute top-1 w-6 h-6 rounded-full bg-white transition-all ${s.enabled ? 'right-1' : 'right-7'}`} />
                      </button>
                    </div>
                    {/*
                      من فتح ومن سجّل. والفرق بينهما هو الخبر: إن قلّ الفاتحون
                      فالخلل في التوزيع، وإن كثروا وقلّ المسجّلون فالخلل في
                      الصفحة نفسها — السعر أو الصورة أو الشرح.
                    */}
                    {(() => {
                      const v = visits[program.id];
                      if (!v?.total) return null;
                      const joined = signupCount(program);
                      const rate = conversion(v.total, joined);
                      return (
                        <div className="mt-3 pt-3 border-t border-slate-100 text-[12.5px] text-slate-500 leading-6">
                          فتحه <b className="text-slate-800">{fmt(v.total)}</b> {people(v.total)}
                          {v.today > 0 && <span className="text-slate-400"> ({fmt(v.today)} اليوم)</span>}
                          {joined > 0 && <> · سجّل <b className="text-slate-800">{fmt(joined)}</b></>}
                          {rate && <span className="text-brand-700 font-semibold"> ← {rate}</span>}
                        </div>
                      );
                    })()}

                    {/*
                      أرقام آخر من سجّل.
                      سجلٌّ يعيش خارج البيانات المشتركة، فيبقى حين يضيع التسجيل
                      نفسه — تتصل بأصحابه فتعرف من سجّل. وهو ساعةٌ واحدة لا أكثر.
                    */}
                    {isAdmin && (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        {!signupLog ? (
                          <button className="text-xs text-brand-700 font-bold"
                            onClick={async () => {
                              const r = await api('signup_log', { token: sess.current.token });
                              setSignupLog(r.status === 200 ? (r.body?.rows || []) : []);
                            }}>
                            أرقام آخر من سجّل ←
                          </button>
                        ) : !signupLog.length ? (
                          <div className="text-xs text-slate-400">ما فيه أرقام محفوظة — السجل يحفظ آخر ساعة فقط.</div>
                        ) : (
                          <>
                            <div className="text-xs text-slate-500 mb-2">
                              <b className="text-slate-700">{signupLog.length}</b> رقمًا سجّل في آخر ساعة.
                              اتصل بهم لو ضاع تسجيلهم.
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {signupLog.map((x, i) => (
                                <a key={i} href={`https://wa.me/${waIntl(x.phone)}`} target="_blank" rel="noreferrer"
                                  className="text-[12px] border border-slate-200 rounded-lg px-2 py-1 text-slate-600" dir="ltr">
                                  {x.phone}
                                </a>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* بياناتٌ سبقت الإصلاح: وجهةٌ على برنامجٍ مقفول، والباركود يقول «مقفل» */}
                  {!s.enabled && publicProgramId === program.id && (
                    <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3 flex items-start gap-2">
                      <AlertTriangle size={16} className="shrink-0 mt-0.5 text-red-600" />
                      <div className="text-sm text-red-900">
                        <b>الرابط العام والباركود موجَّهان لهذا البرنامج، وتسجيله مقفل.</b>
                        <div className="text-[12px] mt-1 leading-6">
                          فمن يمسح الباركود يشوف «التسجيل مقفل». افتح المفتاح فوق، أو أوقف الرابط العام.
                        </div>
                        <button className="mt-2 bg-white border border-red-200 text-red-700 text-xs font-bold px-3 py-2 rounded-lg"
                          onClick={clearPublicTarget}>
                          أوقف الرابط العام
                        </button>
                      </div>
                    </div>
                  )}

                  {s.enabled && (() => {
                    // نفس الفحص اللي يوقف الرابط، معروضًا لك قبل ما ترسله لأحد
                    const noDays = !(s.openWeeks || []).length;
                    const noPkgs = isGrouped
                      && !(s.allowPerDay !== false && Number(s.price || 0) > 0)
                      && !(s.packages || []).length;
                    if (!noDays && !noPkgs) return null;
                    return (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-start gap-2">
                        <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                        <span className="text-sm text-amber-900">
                          <b>الرابط ما راح يقبل تسجيلات.</b>{' '}
                          {noDays
                            ? ((program.weeks || []).length
                              ? 'ما اخترت ولا يوم متاح للتسجيل تحت. اختر الأيام اللي تبي الأهالي يسجّلون فيها.'
                              : 'البرنامج ما فيه أيام بعد. أضف يومًا واحدًا على الأقل من تبويب الأيام، وبعدها اختره هنا.')
                            : 'ما فيه طريقة تسجيل. فعّل «التسجيل اليومي» بسعره، أو أضف باقة وحدة على الأقل.'}
                        </span>
                      </div>
                    );
                  })()}

                  {s.enabled && (
                    <>
                      <div className={cardCls}>
                        <div className="text-xs text-slate-400 mb-2">الرابط — أرسله للأهالي</div>
                        <div className="bg-slate-50 rounded-xl px-3 py-2.5 text-sm text-slate-700 break-all mb-3" dir="ltr">{url}</div>
                        <div className="flex gap-2">
                          <button className={btnPrimary + ' flex-1'}
                            onClick={() => { navigator.clipboard?.writeText(url); setSavedAt(Date.now()); }}>
                            <Copy size={16} /> نسخ
                          </button>
                          <a className={btnPrimary + ' flex-1'} target="_blank" rel="noreferrer"
                            href={`https://wa.me/?text=${encodeURIComponent(`التسجيل في ${program.name}:\n${url}`)}`}>
                            <Send size={16} /> واتساب
                          </a>
                        </div>
                        <button className="text-xs text-slate-400 mt-3 w-full text-center"
                          onClick={() => askConfirm('نولّد رابطًا جديدًا؟ القديم بيتوقف فورًا، فمن عنده الرابط القديم ما راح يقدر يسجّل.', regenerateToken, 'نعم، ولّد رابطًا جديدًا')}>
                          رابط جديد (يبطّل القديم)
                        </button>
                      </div>

                      {/*
                        الرابط العام: عنوان الفريق الثابت. الرمز فوق للدعوة
                        الخاصة، وهذا للوحة والباركود — يُطبع مرة وتبدّل وجهته.
                      */}
                      <div className="bg-white rounded-2xl border-[1.5px] border-brand-700 p-5">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="w-7 h-7 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><Link2 size={15} /></span>
                          <span className="font-bold text-slate-800 text-sm">الرابط العام</span>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 mb-3">
                          <div className="text-[10.5px] text-slate-400">يفتح الآن على</div>
                          {/* وأنت في برنامج غير الوجهة، الاسم وحده يلبس — فنقولها صريحة */}
                          <div className={`text-sm font-extrabold mt-0.5 ${
                            publicProgramId === program.id ? 'text-brand-700' : 'text-amber-700'}`}>
                            {!publicTarget ? 'ما يفتح على شي'
                              : publicProgramId === program.id ? `${publicTarget.name} ✓`
                                : `${publicTarget.name} — لا هذا البرنامج`}
                          </div>
                        </div>

                        {publicProgramId === program.id ? (
                          <>
                            <div className="bg-slate-50 rounded-xl px-3 py-2.5 text-sm text-slate-700 break-all mb-3" dir="ltr">{publicUrl}</div>
                            <div className="flex gap-2">
                              <button className={btnGhostBox + ' flex-1'}
                                onClick={() => { navigator.clipboard?.writeText(publicUrl); setSavedAt(Date.now()); }}>
                                <Copy size={16} /> نسخ
                              </button>
                              <a className={btnPrimary + ' flex-1'} target="_blank" rel="noreferrer"
                                href={`https://wa.me/?text=${encodeURIComponent(`التسجيل في ${program.name}:\n${publicUrl}`)}`}>
                                <Send size={16} /> واتساب
                              </a>
                            </div>

                            <div className="flex items-center gap-3 border border-slate-100 rounded-xl p-3 mt-3">
                              <img src={qrDataUrl(publicUrl, { size: 128 })} alt="الباركود"
                                className="w-14 h-14 rounded-lg border border-slate-200 shrink-0" />
                              <span className="flex-1 min-w-0">
                                <span className="block text-xs font-bold text-slate-800">الباركود</span>
                                <span className="block text-[10.5px] text-slate-400 mt-0.5 leading-relaxed">
                                  اطبعه مرة — يشير لهذا الرابط أبدًا.
                                </span>
                              </span>
                              <button onClick={downloadQr}
                                className="bg-slate-100 text-slate-700 text-[11.5px] font-bold px-3 py-2 rounded-lg shrink-0">حمّله</button>
                            </div>

                            <button className="w-full text-center text-[11.5px] font-bold text-red-600 bg-white border border-red-200 rounded-xl py-2.5 mt-3"
                              onClick={() => askConfirm(
                                'نوقف الرابط العام؟ يبقى هو والباركود كما هما، بس ما يفتحان على برنامج — فيشوف ولي الأمر صفحة «التسجيل مقفل».',
                                clearPublicTarget, 'نعم، أوقفه')}>
                              أوقف الرابط العام
                            </button>
                          </>
                        ) : (
                          <>
                            <button className={btnPrimary + ' w-full'}
                              onClick={() => (publicTarget
                                ? askConfirm(
                                  `رابط «${publicTarget.name}» ينتقل إلى «${program.name}». من عنده الرابط أو الباركود بيوصل لهذا البرنامج، و«${publicTarget.name}» بيوقف تسجيله الذاتي.`,
                                  () => setPublicTarget(program.id), 'نعم، انقله')
                                : setPublicTarget(program.id))}>
                              اجعله يفتح على «{program.name}»
                            </button>
                            <div className="text-[10.5px] text-slate-400 mt-2 leading-relaxed">
                              الرابط ما يتغيّر ولا الباركود — يتغيّر البرنامج اللي يفتح عليه فقط.
                            </div>
                          </>
                        )}
                      </div>

                      <div className={cardCls}>
                        {isGrouped ? (
                          <Field label="التسجيل اليومي"
                            hint="ولي الأمر يختار أي أيام يبيها، والمبلغ = السعر × عدد أيامه.">
                            <label className="flex items-center gap-2 mb-3 text-sm text-slate-700">
                              <input type="checkbox" checked={s.allowPerDay !== false}
                                onChange={(e) => patchSignup({ allowPerDay: e.target.checked })} />
                              اعرضه لولي الأمر
                            </label>
                            {s.allowPerDay !== false && (
                              <input type="number" className={inputCls} value={s.price ?? ''}
                                onChange={(e) => typeSignup({ price: e.target.value })} placeholder="سعر اليوم — 40" />
                            )}
                          </Field>
                        ) : (
                          <Field label="سعر الأسبوع (ر.س)"
                            hint="يُستخدم في الرابط فقط، وتبقى تكتب المبلغ اللي تبي في تسجيلك اليدوي.">
                            {/* المفتاح ما يظهر إلا مع باقة: بدونها إطفاؤه يقفل التسجيل كله */}
                            {livePacks.length > 0 && (
                              <label className="flex items-center gap-2 mb-3 text-sm text-slate-700">
                                <input type="checkbox" checked={s.allowPerDay !== false}
                                  onChange={(e) => patchSignup({ allowPerDay: e.target.checked })} />
                                اعرضه لولي الأمر جنب الباقات
                              </label>
                            )}
                            {(!livePacks.length || s.allowPerDay !== false) && (
                              <input type="number" className={inputCls} value={s.price ?? ''}
                                onChange={(e) => typeSignup({ price: e.target.value })} placeholder="50" />
                            )}
                          </Field>
                        )}

                        <Field label="الباقات"
                          hint={isGrouped
                            ? 'اشتراكٌ بمبلغٍ مقطوع ومدّةٍ تكتبها. تنعرض جنب اليومي، وولي الأمر يختار وحدة.'
                            : 'اشتراكٌ بمبلغٍ مقطوع ومدّةٍ تكتبها — يُقسَم على مدّته، وينزل نصيب كل جمعة في دفترها. ولا يتبع «الأسابيع المتاحة» تحت.'}>
                          {(s.packages || []).length > 0 && (
                            <div className="space-y-2 mb-3">
                              {s.packages.map((pk) => {
                                const off = pk.hidden === true;
                                const left = (program.weeks || []).filter((w) => w.status !== 'مغلق').length;
                                const total = packTotal(pk, left);
                                const span = packSpan(pk, left);
                                return (
                                <div key={pk.id} className={`flex items-center justify-between rounded-lg px-3 py-2.5 ${off ? 'bg-slate-50/60' : 'bg-slate-50'}`}>
                                  <div className="min-w-0">
                                    <div className={`text-sm font-semibold truncate ${off ? 'text-slate-400' : 'text-slate-800'}`}>{pk.name}</div>
                                    <div className="text-[11px] text-slate-400">
                                      <b className="text-slate-600">{fmt(total)} ر.س</b>
                                      {span > 0 && ` · ${span} ${isGrouped ? 'أيام' : 'جمع'} · ${fmt(Math.floor(total / span))} لل${isGrouped ? 'يوم' : 'جمعة'}`}
                                      {off && ' · مخفية'}
                                    </div>
                                    {/*
                                      عددُ الجمع المفتوحة خبرٌ عن دفاترك لا عن الباقة:
                                      المشترك ينزل اليوم في المفتوح، وفي كل جديدةٍ تنشئها.
                                      وكُتب صريحًا لئلا يُقرأ «١ من ١٠» فيُظنّ الباقةَ يومًا.
                                    */}
                                    {span > 0 && !off && (
                                      <div className="text-[11px] text-slate-400">
                                        {left > 0
                                          ? `ينزل الآن في ${left} ${isGrouped ? 'يوم' : 'جمعة'} مفتوحة، وفي كل جديدة`
                                          : 'ما فيه يومٌ مفتوح ينزل فيه'}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button className="text-slate-400 p-1" title="عدّلها"
                                      onClick={() => { setForm({ id: pk.id, name: pk.name, price: total, days: span }); setModal('addPackage'); }}>
                                      <Pencil size={15} />
                                    </button>
                                    {/*
                                      بعد ما يمشي البرنامج أسبوعين، «الموسم كامل» ظلمٌ لمن جاء
                                      اليوم الثاني — تخفيها وتبقى محفوظة للموسم الجاي.
                                    */}
                                    <button className="text-slate-400 p-1" title={off ? 'أظهرها لولي الأمر' : 'أخفها عن ولي الأمر'}
                                      onClick={() => patchSignup({ packages: s.packages.map((x) => (x.id !== pk.id ? x : { ...x, hidden: !off })) })}>
                                      {off ? <EyeOff size={15} /> : <Eye size={15} />}
                                    </button>
                                    <button className="text-red-400 p-1"
                                      onClick={() => patchSignup({ packages: s.packages.filter((x) => x.id !== pk.id) })}>
                                      <Trash2 size={15} />
                                    </button>
                                  </div>
                                </div>
                                );
                              })}
                            </div>
                          )}
                          <button className={btnGhost + ' w-full border border-dashed border-slate-300'}
                            onClick={() => { setForm({}); setModal('addPackage'); }}>
                            <Plus size={15} /> باقة جديدة
                          </button>
                        </Field>

                        <Field label={isGrouped ? 'الأيام المتاحة للتسجيل' : 'الأسابيع المتاحة للتسجيل'}
                          hint={livePacks.length
                            ? 'للتسجيل اليومي وحده. افتح الجاية فقط فما يشوف ولي الأمر عشرًا — والاشتراك ما يتبعها.'
                            : 'اللي ما تختاره ما يظهر لولي الأمر أصلًا.'}>
                          <div className="flex items-center gap-2 mb-2">
                            <button type="button" className="text-xs text-brand-600"
                              onClick={() => patchSignup({ openWeeks: program.weeks.map((w) => w.id) })}>تحديد الكل</button>
                            <span className="text-slate-200">|</span>
                            <button type="button" className="text-xs text-slate-500"
                              onClick={() => guardOpen(ifSignup({ openWeeks: [] }), () => patchSignup({ openWeeks: [] }))}>إلغاء الكل</button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {(program.weeks || []).map((w) => {
                              const on = (s.openWeeks || []).includes(w.id);
                              return (
                                <button key={w.id} type="button"
                                  onClick={() => {
                                    const openWeeks = on ? s.openWeeks.filter((x) => x !== w.id) : [...(s.openWeeks || []), w.id];
                                    guardOpen(ifSignup({ openWeeks }), () => patchSignup({ openWeeks }));
                                  }}
                                  className={`text-xs px-3 py-2 rounded-lg border text-right ${on ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>
                                  {w.name}
                                </button>
                              );
                            })}
                          </div>
                        </Field>

                        {/*
                          واحدٌ ما يُسأل عنه: نكتبه له مهما كان المفتاح، فلا
                          نعرض مفتاحًا لا أثر له.
                        */}
                        {(s.openWeeks || []).length > 1 && (
                          <Toggle label="ولي الأمر يختار أيامه"
                            hint={s.daysMode === 'fixed'
                              ? 'مطفي: ما يشوف الأيام أصلًا، ونسجّله في اللي فتحته فوق.'
                              : 'مشغّل: يختار من الأيام اللي فتحتها فوق.'}
                            on={s.daysMode !== 'fixed'}
                            onChange={(v) => patchSignup({ daysMode: v ? 'parent' : 'fixed' })} />
                        )}

                        {/*
                          اسم اليوم عندك للتنظيم («الأسبوع الثاني»)، وعند ولي الأمر
                          للفهم («يوم الجمعة ١٣ رجب»). نفس فكرة اسم طريقة الدفع.
                        */}
                        <Field label="شكل الأيام عند ولي الأمر"
                          hint="الأزرار تريح لما الأيام قليلة، والقائمة أنسب لما تكثر.">
                          <div className="flex gap-2 mb-3">
                            {[['text', 'بأسمائها'], ['number', 'مرقّمة'], ['list', 'قائمة']].map(([v, l]) => (
                              <button key={v} type="button" onClick={() => patchSignup({ dayStyle: v })}
                                className={`flex-1 py-2 rounded-lg text-xs font-medium border ${(s.dayStyle || 'text') === v ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>
                                {l}
                              </button>
                            ))}
                          </div>
                          <div className="space-y-2">
                            {(program.weeks || []).filter((w) => (s.openWeeks || []).includes(w.id)).map((w, i) => {
                              const custom = (s.dayNames || {})[w.id] || '';
                              const shown = dayLabel(s.dayStyle || 'text', w, i, custom);
                              return (
                                <div key={w.id} className="flex items-center gap-2">
                                  <span className="text-xs text-slate-500 w-24 shrink-0 truncate">{w.name}</span>
                                  <input className={inputCls} value={custom} placeholder={shown}
                                    onChange={(e) => typeSignup({ dayNames: { ...(s.dayNames || {}), [w.id]: e.target.value } })} />
                                </div>
                              );
                            })}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-2">
                            اتركه فاضيًا فيشوف الاسم المكتوب في الرمادي.
                          </div>
                        </Field>

                        <Field label="طرق الدفع المعروضة" hint="تفاصيل التحويل (الآيبان أو الجوال) والاسم اللي يشوفه ولي الأمر تكتبها في الإعدادات ← طرق الدفع.">
                          <div className="space-y-2">
                            {data.faidAccounts.map((a) => {
                              const on = (s.accounts || []).includes(a.id);
                              return (
                                <button key={a.id} type="button"
                                  onClick={() => patchSignup({ accounts: on ? s.accounts.filter((x) => x !== a.id) : [...(s.accounts || []), a.id] })}
                                  className={`w-full text-right px-3 py-2.5 rounded-lg border flex items-center justify-between ${on ? 'border-brand-600 bg-brand-50' : 'border-slate-200'}`}>
                                  <span className="text-sm text-slate-800">
                                    {a.name}
                                    {a.publicName && a.publicName !== a.name && (
                                      <span className="text-xs text-slate-400"> ← يشوفه «{a.publicName}»</span>
                                    )}
                                  </span>
                                  <span className="text-xs text-slate-400">
                                    {a.needsReceipt ? 'يطلب إيصال' : a.transferInfo ? 'فيه تفاصيل تحويل' : 'بلا تفاصيل — يُدفع عند الحضور'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </Field>

                        <Field label="أسئلة خاصة بهذا البرنامج" hint="تنضاف للنموذج العام، وتظهر في هذا الرابط فقط.">
                          {(s.extraFields || []).length > 0 && (
                            <div className="space-y-2 mb-3">
                              {s.extraFields.map((f) => (
                                <div key={f.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                                  <div className="min-w-0">
                                    <div className="text-sm text-slate-800 truncate">{f.label}</div>
                                    <div className="text-[11px] text-slate-400">
                                      {f.type === 'choice' ? (f.options || []).join(' / ') : f.type === 'number' ? 'رقم' : 'نص'}
                                      {f.required ? ' · مطلوب' : ' · اختياري'}
                                    </div>
                                  </div>
                                  <button className="text-red-400 p-1 shrink-0"
                                    onClick={() => patchSignup({ extraFields: s.extraFields.filter((x) => x.id !== f.id) })}>
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                          <button className={btnGhost + ' w-full border border-dashed border-slate-300'}
                            onClick={() => { setForm({ scope: 'program', type: 'text' }); setModal('addSignupField'); }}>
                            <Plus size={15} /> سؤال جديد
                          </button>
                        </Field>
                      </div>

                      {/* ---------------- محتوى الصفحة: صور ونصوص يكتبها صاحب البرنامج ---------------- */}

                      <div className={cardCls}>
                        <div className="font-bold text-slate-800 mb-1">صورة الإعلان</div>
                        <div className="text-xs text-slate-400 mb-3">تطلع فوق صفحة ولي الأمر. تُصغَّر تلقائيًا.</div>
                        {s.poster ? (
                          <>
                            <img src={`/api/img/${s.poster}`} alt="إعلان البرنامج" className="w-full rounded-xl mb-3" />
                            <div className="flex gap-2">
                              <ImagePick label="تغيير" busy={form.imgBusy} onPick={(f) => uploadImage(f, 'poster')} />
                              <button className={btnGhost} onClick={() => patchSignup({ poster: '' })}>حذف</button>
                            </div>
                          </>
                        ) : (
                          <ImagePick label="اختر صورة" wide busy={form.imgBusy} onPick={(f) => uploadImage(f, 'poster')} />
                        )}
                      </div>

                      <div className={cardCls}>
                        <div className="font-bold text-slate-800 mb-1">معرض الصور</div>
                        <div className="text-xs text-slate-400 mb-3">صور من الموسم أو الأنشطة، يتصفحها ولي الأمر تحت التفاصيل.</div>
                        <div className="flex flex-wrap gap-2">
                          {(s.gallery || []).map((id) => (
                            <div key={id} className="relative">
                              <img src={`/api/img/${id}`} alt="" className="w-20 h-16 object-cover rounded-lg" />
                              <button
                                onClick={() => patchSignup({ gallery: s.gallery.filter((x) => x !== id) })}
                                className="absolute -top-1.5 -left-1.5 bg-white border border-slate-200 rounded-full p-0.5 text-red-500 shadow-sm">
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                          <ImagePick label="+" square busy={form.imgBusy} onPick={(f) => uploadImage(f, 'gallery')} />
                        </div>
                      </div>

                      {form.imgError && <div className="text-red-500 text-xs px-1">{form.imgError}</div>}

                      <div className={cardCls}>
                        <div className="text-sm font-medium text-slate-600 mb-1.5">الحقائق الثلاث</div>
                        <div className="text-xs text-slate-400 mb-3 leading-6">
                          تنزل شريطًا فوق النموذج يُمسح بالعين. الفاضية منها تُطوى.
                        </div>
                        <div className="grid grid-cols-3 gap-2 mb-5">
                          {[['day', 'اليوم', 'الجمعة'], ['time', 'الوقت', '٤ — ٨ م'], ['age', 'العمر', '٧ — ١٤']].map(([k, lab, ph]) => (
                            <div key={k}>
                              <label className="block text-[11px] text-slate-400 mb-1">{lab}</label>
                              <input className={inputCls + ' text-center'} value={s.facts?.[k] || ''}
                                onChange={(e) => typeSignup({ facts: { ...(s.facts || {}), [k]: e.target.value } })}
                                placeholder={ph} />
                            </div>
                          ))}
                        </div>

                        <Field label="وش يصير في اليوم؟"
                          hint="كل سطر شارة عند ولي الأمر. ابدأ السطر بإيموجي إن بغيت له أيقونة.">
                          <textarea className={inputCls + ' h-32 leading-7'} value={s.details || ''}
                            onChange={(e) => typeSignup({ details: e.target.value })}
                            placeholder={'⚽ بطولة كرة قدم\n🫧 ملعب صابوني\n🏅 ميداليات ذهبية'} />
                        </Field>

                        <Field label="سطر الطمأنة — اختياري"
                          hint="يطلع سطرًا رماديًا هامسًا تحت الأنشطة. مثال: طاقم سعودي · توجيهات تربوية · ثامن موسم">
                          <input className={inputCls} value={s.trust || ''}
                            onChange={(e) => typeSignup({ trust: e.target.value })}
                            placeholder="طاقم سعودي · توجيهات تربوية" />
                        </Field>
                        <Field label="تنبيه أعلى الصفحة — اختياري" hint="يطلع في صندوق بارز قبل النموذج.">
                          <input className={inputCls} value={s.notice || ''}
                            onChange={(e) => typeSignup({ notice: e.target.value })}
                            placeholder="مثال: جهّز إيصال التحويل قبل ما تبدأ" />
                        </Field>
                      </div>

                      {/* الإيصال واحدٌ للفريق: شكله لا يتبدّل ببرنامج */}
                      <div className={cardCls}>
                        <div className="font-bold text-slate-800 mb-1">الإيصال</div>
                        <div className="text-xs text-slate-400 mb-4 leading-6">
                          يُصدر لمّا تضغط «وصل» على مشترك — لا لحظة ما يسجّل، لأن المبلغ ما وصلك بعد.
                          وتلقاه بعدها على المشترك في القائمة، ترسله متى ما طلبه.
                        </div>
                        <Field label="عبارتك في ذيل الإيصال" hint="فرّغها فما تظهر.">
                          <textarea className={inputCls + ' h-20 leading-7'} value={data.receipt?.note ?? ''}
                            onChange={(e) => saveTyping({ ...data, receipt: { ...(data.receipt || {}), note: e.target.value } })}
                            placeholder={defaultReceipt().note} />
                        </Field>
                        <div className="text-sm font-medium text-slate-600 mb-2">الحقول</div>
                        <div className="border border-slate-100 rounded-xl divide-y divide-slate-50">
                          {REC_FIELDS.map(([id, label]) => (
                            <Toggle key={id} label={label} on={recOn(data.receipt, id)}
                              onChange={(v) => save({
                                ...data,
                                receipt: { ...(data.receipt || {}), fields: { ...(data.receipt?.fields || {}), [id]: v } },
                              })} />
                          ))}
                        </div>
                        <div className="text-xs text-slate-400 mt-2.5 leading-6">
                          ورقم الإيصال والتاريخ والمبلغ ثابتة ما تنشال — ورقةٌ بلا واحدٍ منها ما هي إيصالًا.
                        </div>
                      </div>

                      <div className={cardCls}>
                        <div className="font-bold text-slate-800 mb-1">المكان</div>
                        <div className="text-xs text-slate-400 mb-4">
                          مكان واحد للفريق، يطلع في كل رابط وكل رسالة. تكتبه مرة، ولو بدّلتم الجامع تعدّله هنا وحده.
                        </div>
                        <Field label="اسم المكان">
                          <input className={inputCls} value={data.place?.name || ''}
                            onChange={(e) => saveTyping({ ...data, place: { ...(data.place || {}), name: e.target.value } })}
                            placeholder="جامع الأمير سلطان — حي النهضة" />
                        </Field>
                        <Field label="رابط الخريطة — اختياري" hint="افتح قوقل ماب، اضغط «مشاركة»، وألصق الرابط هنا.">
                          <input className={inputCls} dir="ltr" value={data.place?.map || ''}
                            onChange={(e) => saveTyping({ ...data, place: { ...(data.place || {}), map: e.target.value } })}
                            placeholder="https://maps.app.goo.gl/…" />
                          {data.place?.map && !mapHref(data.place.map) && (
                            <div className="text-red-500 text-xs mt-1.5">الرابط مو واضح. ألصق رابط قوقل ماب كما هو.</div>
                          )}
                        </Field>

                        {/* البرنامج الذي يقع في غير مكان الفريق يكتب مكانه، ويغلب */}
                        <div className="border-t border-slate-100 pt-4">
                          {(ownPlace === program.id || s.place?.name || s.place?.map) ? (
                            <>
                              <div className="flex items-center justify-between mb-3">
                                <div className="text-sm font-semibold text-slate-700">وهذا البرنامج في مكان ثاني</div>
                                <button className="text-xs text-red-500 font-semibold"
                                  onClick={() => { setOwnPlace(''); patchSignup({ place: { name: '', map: '' } }); }}>
                                  شِله
                                </button>
                              </div>
                              <Field label="اسم المكان">
                                <input className={inputCls} value={s.place?.name || ''}
                                  onChange={(e) => typeSignup({ place: { ...(s.place || {}), name: e.target.value } })}
                                  placeholder="جامع آخر — حي آخر" />
                              </Field>
                              <Field label="رابط الخريطة — اختياري">
                                <input className={inputCls} dir="ltr" value={s.place?.map || ''}
                                  onChange={(e) => typeSignup({ place: { ...(s.place || {}), map: e.target.value } })}
                                  placeholder="https://maps.app.goo.gl/…" />
                              </Field>
                              <div className="text-xs text-slate-400">
                                يغلب على مكان الفريق في هذا البرنامج وحده. واتركه فاضيًا فيرجع لمكان الفريق.
                              </div>
                            </>
                          ) : (
                            <button className={btnGhostBox + ' w-full'} onClick={() => setOwnPlace(program.id)}>
                              <MapPin size={15} /> هذا البرنامج في مكان ثاني
                            </button>
                          )}
                        </div>
                      </div>

                      <div className={cardCls}>
                        <div className="font-bold text-slate-800 mb-1">واتساب</div>
                        <div className="text-xs text-slate-400 mb-4">رقم واحد للفريق، يُستخدم في كل البرامج.</div>
                        <Field label="رقم التواصل">
                          <input className={inputCls} dir="ltr" value={data.waNumber || ''}
                            onChange={(e) => saveTyping({ ...data, waNumber: e.target.value })} placeholder="0557821586" />
                          {data.waNumber && !waIntl(data.waNumber) && (
                            <div className="text-red-500 text-xs mt-1.5">الرقم مو واضح. اكتبه كذا: 0557821586</div>
                          )}
                        </Field>

                        <div className="border-t border-slate-100 mt-4 pt-4">
                          <div className="text-xs text-slate-400 mb-3 leading-6">
                            نصوص صفحة الرابط المنتهي. الرابط المنتهي ما عاد يدلّ على برنامج،
                            فهي واحدة لكل الروابط.
                          </div>
                          <Field label="عنوان صفحة «التسجيل مقفل»">
                            <input className={inputCls} value={data.closedTitle ?? ''}
                              onChange={(e) => saveTyping({ ...data, closedTitle: e.target.value })}
                              placeholder={CLOSED.title} />
                          </Field>
                          <Field label="الشرح تحته" hint="فرّغه لو ما تبي شرحًا.">
                            <textarea className={inputCls} rows={2} value={data.closedText ?? ''}
                              onChange={(e) => saveTyping({ ...data, closedText: e.target.value })}
                              placeholder={CLOSED.text} />
                          </Field>
                          <Field label="رابط قروب الأهالي لصفحة «التسجيل مقفل»" hint="لو كتبته يوديهم زر «تواصل معنا» إلى القروب بدل رقم الفريق. رابط chat.whatsapp.com فقط.">
                            <input className={inputCls} dir="ltr" value={data.closedLink ?? ''}
                              onChange={(e) => saveTyping({ ...data, closedLink: e.target.value })}
                              placeholder="https://chat.whatsapp.com/..." />
                            {data.closedLink && !waGroupLink(data.closedLink) && (
                              <div className="text-red-500 text-xs mt-1.5">الرابط مو واضح. لازم يبدأ بـ chat.whatsapp.com</div>
                            )}
                          </Field>
                        </div>

                        <Toggle label="زر «تواصل معنا» في صفحة التسجيل" on={s.waContact !== false}
                          onChange={(v) => patchSignup({ waContact: v })} />

                        {/* كل برنامج ومجموعته، فالوجهة على البرنامج لا على الفريق */}
                        {s.waContact !== false && (() => {
                          const c = s.contact || { mode: 'number', link: '' };
                          const grp = c.mode === 'group';
                          const pick = (mode) => patchSignup({ contact: { ...c, mode } });
                          return (
                            <div className="bg-slate-50 rounded-xl p-3 mb-4">
                              <div className="text-xs text-slate-500 mb-2.5">يوديهم إلى:</div>
                              <div className="grid grid-cols-2 gap-2">
                                <button onClick={() => pick('number')}
                                  className={`rounded-lg py-2.5 text-sm font-semibold border ${grp ? 'bg-white border-slate-200 text-slate-600' : 'bg-brand-600 border-brand-600 text-white'}`}>
                                  رقم الفريق
                                </button>
                                <button onClick={() => pick('group')}
                                  className={`rounded-lg py-2.5 text-sm font-semibold border ${grp ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-slate-200 text-slate-600'}`}>
                                  مجموعة واتساب
                                </button>
                              </div>
                              {grp ? (
                                <div className="mt-3">
                                  <input className={inputCls} dir="ltr" value={c.link || ''}
                                    onChange={(e) => typeSignup({ contact: { ...c, link: e.target.value } })}
                                    placeholder="https://chat.whatsapp.com/…" />
                                  <div className={`text-xs mt-1.5 ${c.link && !waGroupLink(c.link) ? 'text-red-500' : 'text-slate-400'}`}>
                                    {c.link && !waGroupLink(c.link)
                                      ? 'هذا مو رابط واتساب. الزر يرجع لرقم الفريق حتى تصلحه.'
                                      : 'من المجموعة: «دعوة عبر رابط» ← انسخ ← ألصقه هنا.'}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-xs text-slate-400 mt-2.5" dir="ltr">
                                  {data.waNumber || '—'}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <Toggle label="التحويل لواتساب بعد التسجيل"
                          hint="يشوف صفحة النجاح ورقمه المرجعي، ثم ينتقل."
                          on={s.waRedirect !== false} onChange={(v) => patchSignup({ waRedirect: v })} />

                        {/*
                          الرقم يجعله يرسل لك رسالةً فيها مرجعه، فتعرف أنه سجّل.
                          والمجموعة تُدخله على الأهالي، ورابطُها ما يحمل رسالة —
                          فما يُكتب معه شيء، ويسقط معه محرّر النص.
                        */}
                        {s.waRedirect !== false && (() => {
                          const r = s.redirect || { mode: 'number', link: '' };
                          const grp = r.mode === 'group';
                          const c = s.contact || {};
                          return (
                            <div className="bg-slate-50 rounded-xl p-3 mb-4 mt-3">
                              <div className="text-xs text-slate-500 mb-2.5">يوديه إلى:</div>
                              <div className="grid grid-cols-2 gap-2">
                                <button onClick={() => patchSignup({ redirect: { ...r, mode: 'number' } })}
                                  className={`rounded-lg py-2.5 text-sm font-semibold border ${grp ? 'bg-white border-slate-200 text-slate-600' : 'bg-brand-600 border-brand-600 text-white'}`}>
                                  رقم الفريق
                                </button>
                                <button onClick={() => patchSignup({ redirect: { ...r, mode: 'group' } })}
                                  className={`rounded-lg py-2.5 text-sm font-semibold border ${grp ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-slate-200 text-slate-600'}`}>
                                  مجموعة البرنامج
                                </button>
                              </div>
                              {grp ? (
                                <div className="mt-3">
                                  <input className={inputCls} dir="ltr" value={r.link || ''}
                                    onChange={(e) => typeSignup({ redirect: { ...r, link: e.target.value } })}
                                    placeholder="https://chat.whatsapp.com/…" />
                                  <div className={`text-xs mt-1.5 ${r.link && !waGroupLink(r.link) ? 'text-red-500' : 'text-slate-400'}`}>
                                    {r.link && !waGroupLink(r.link)
                                      ? 'هذا مو رابط واتساب. التحويل يرجع لرقم الفريق حتى تصلحه.'
                                      : 'يدخل المجموعة مباشرة، وما تنكتب له رسالة — فما يوصلك خبرُ تسجيله في واتساب.'}
                                  </div>
                                  {/* مجموعةٌ واحدة للبرنامج غالبًا، فلا تُلصق مرتين */}
                                  {waGroupLink(c.link) && c.link !== r.link && (
                                    <button className="text-xs text-brand-600 font-semibold mt-2"
                                      onClick={() => patchSignup({ redirect: { ...r, link: c.link } })}>
                                      نفس مجموعة زر «تواصل معنا»
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="text-xs text-slate-400 mt-2.5" dir="ltr">{data.waNumber || '—'}</div>
                              )}
                            </div>
                          );
                        })()}

                        {s.waRedirect !== false && (s.redirect?.mode !== 'group' || !waGroupLink(s.redirect?.link)) && (
                          <div className="mt-4">
                            <Field label="نص الرسالة الجاهزة" hint="اضغط المتغيّر ينضاف للنص. وتقدر تمسحه وتكتب اللي تبي.">
                              <textarea className={inputCls + ' h-24 leading-7'}
                                value={s.waTemplate ?? (data.waTemplate || '')}
                                onChange={(e) => typeSignup({ waTemplate: e.target.value })}
                                placeholder={DEFAULT_WA_TEMPLATE} />
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {varNames({ fields: fieldsFor(data, program) }).map((v) => (
                                  <button key={v} type="button"
                                    onClick={() => patchSignup({ waTemplate: `${s.waTemplate ?? (data.waTemplate || '')}${'{' + v + '}'}` })}
                                    className="bg-brand-50 text-brand-700 rounded-lg px-2 py-1 text-[11px] font-semibold">
                                    {'{' + v + '}'}
                                  </button>
                                ))}
                              </div>
                            </Field>
                            <button className="text-xs text-brand-600 font-semibold"
                              onClick={() => save({
                                ...data,
                                waTemplate: s.waTemplate ?? (data.waTemplate || ''),
                                programs: data.programs.map((p) => (p.id !== program.id ? p
                                  : { ...p, signup: { ...emptySignup(), ...(p.signup || {}), waTemplate: '' } })),
                              })}>
                              اجعله النص العام لكل البرامج
                            </button>
                          </div>
                        )}
                      </div>

                      <div className={cardCls}>
                        <button className="w-full flex items-center justify-between"
                          onClick={() => setForm({ ...form, showTexts: !form.showTexts })}>
                          <span className="font-bold text-slate-800">نصوص الصفحة</span>
                          <span className="text-xs text-slate-400">{form.showTexts ? 'إخفاء' : 'تعديل الكلمات'}</span>
                        </button>
                        {form.showTexts && (
                          <div className="mt-4">
                            <div className="text-xs text-slate-400 mb-4">
                              اكتب ما تبي، أو اتركه فاضيًا فيختفي العنصر من الصفحة.
                            </div>
                            {TEXT_LABELS.map(([key, label]) => {
                              const custom = (s.texts || {})[key] !== undefined;
                              return (
                                <div key={key} className="mb-3">
                                  <div className="flex items-center justify-between mb-1.5">
                                    <label className="text-sm font-medium text-slate-600">{label}</label>
                                    {custom && (
                                      <button className="text-[11px] text-slate-400" onClick={() => resetText(key)}>
                                        رجّع الأصلي
                                      </button>
                                    )}
                                  </div>
                                  <input className={inputCls} value={(s.texts || {})[key] ?? ''}
                                    placeholder={TEXTS[key]}
                                    onChange={(e) => patchText(key, e.target.value)} />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {pending.length > 0 && (
                    <div className={cardCls}>
                      <div className="font-bold text-slate-800 mb-1">ينتظر تأكيدك ({pending.length})</div>
                      <div className="text-xs text-slate-400 mb-4 leading-relaxed">
                        الإيصال قدامك. «وصل» يدخل المبلغ في الإيراد وينقله لقائمة الحضور،
                        و«ما وصل» يحذف التسجيل — ويقعد شهرًا في صندوق المحذوفات لو غلطت.
                      </div>
                      <div className="space-y-2.5">
                        {pending.map((row) => {
                          const { part, where, weekId, amount } = row;
                          const acc = (data.faidAccounts.find((a) => a.id === part.accountId) || {}).name || 'بلا حساب';
                          const late = arrearsOf(part.studentId, part.name, program.id);
                          const old = part.submittedAt && Date.now() - part.submittedAt > 14 * 24 * 3600 * 1000;
                          return (
                            <div key={part.id}
                              className={`border rounded-xl p-3 ${late.length ? 'border-red-200 bg-red-50' : old ? 'border-orange-200 bg-orange-50' : 'border-amber-200 bg-amber-50'}`}>
                              <div className="flex gap-3">
                                {/* الإيصال ظاهر لا مخبّى خلف زر: القرار يُؤخذ عليه */}
                                <button type="button" className="w-14 h-[4.5rem] rounded-lg overflow-hidden shrink-0 border border-slate-200 bg-white flex items-center justify-center"
                                  onClick={() => part.receipt && (setForm({ receipt: part.receipt, who: part.name }), setModal('viewReceipt'))}>
                                  {!part.receipt ? (
                                    <span className="text-[9.5px] text-slate-400 leading-tight text-center px-1">بلا<br />إيصال</span>
                                  ) : part.receipt.type === 'application/pdf' ? (
                                    <FileText size={20} className="text-slate-400" />
                                  ) : (
                                    <img src={slipSrc(part.receipt)} alt="الإيصال" className="w-full h-full object-cover" />
                                  )}
                                </button>
                                <div className="min-w-0 flex-1">
                                  <div className="font-semibold text-sm text-slate-800 truncate">{part.name}</div>
                                  {late.length > 0 && (
                                    <div className="text-[11px] text-red-600 font-bold mt-0.5">
                                      ⚠️ عليه {arrearsText(late)} من {late.map((r) => r.label).join(' · ')}
                                    </div>
                                  )}
                                  <div className="text-[11px] text-slate-500 mt-0.5">{where} · {fmt(amount)} ر.س · {acc}</div>
                                  <div className={`text-[11px] mt-0.5 ${old ? 'text-orange-600 font-bold' : 'text-slate-400'}`}>
                                    سجّل {agoText(part.submittedAt) || '— بلا تاريخ'}
                                  </div>
                                  <div className="flex gap-1.5 mt-2">
                                    <button className="flex-1 bg-green-600 text-white text-xs font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-1"
                                      onClick={() => confirmPending(part.id, weekId)}>
                                      <Check size={14} /> وصل
                                    </button>
                                    <button className="flex-1 bg-white border border-red-200 text-red-600 text-xs font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-1"
                                      onClick={() => askDropPending(row)}>
                                      <X size={14} /> ما وصل
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <button className={btnPrimary + ' w-full mt-3'}
                        onClick={() => askConfirm(`تأكيد وصول مبالغ ${say(pending.length, 'signup')}؟ بتدخل الإيراد.`, confirmAllPending, 'نعم، وصلت')}>
                        <Check size={16} /> تأكيد الكل
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* ------------------------------ تفاصيل اليوم ------------------------------ */}
        {view === 'weekDetail' && program && week && !canSeeWeek(program.id, week.id) && (
          <div className={emptyCls}>ما عندك صلاحية الوصول لهذا اليوم.</div>
        )}

        {view === 'weekDetail' && program && week && canSeeWeek(program.id, week.id) && (
          <div>
            <Breadcrumb items={[
              { label: 'البرامج', onClick: () => goto('programs') },
              { label: program.name, onClick: () => goto('programDetail') },
              { label: week.name },
            ]} />
            <div className="flex items-center justify-between mb-5 mt-2 gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-800">{week.name}</h2>
                {can('البرامج') && (
                  <>
                    <button onClick={() => { setForm({ name: week.name, date: week.date || '' }); setModal('editWeek'); }} className="text-slate-300 hover:text-brand-600"><Pencil size={15} /></button>
                    {isAdmin && <button onClick={() => askConfirm(`حذف «${week.name}» وكل بياناته؟`, () => removeWeek(week.id))} className="text-slate-300 hover:text-red-500"><Trash2 size={15} /></button>}
                  </>
                )}
              </div>
              {/*
                الزر يقول ما يفعله لا ما هو فيه: كان مكتوبًا عليه «مكتمل» وهو
                مقفل، فيُقرأ خبرًا لا أمرًا — ويُظنّ اليومُ منتهيًا لا مخفيًّا.
              */}
              <button onClick={() => {
                const status = week.status === 'مفتوح' ? 'مغلق' : 'مفتوح';
                /* إقفال اليوم ينقص أيام الباقة كذلك، فقد يُقفل الرابطَ من حيث لا تنتبه */
                const next = { ...program, weeks: (program?.weeks || []).map((w) => (w.id === week.id ? { ...w, status } : w)) };
                guardOpen(next, () => patchWeek({ status }));
              }}
                className={`flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-lg ${week.status === 'مفتوح' ? 'bg-slate-100 text-slate-600' : 'bg-brand-600 text-white'}`}>
                {week.status === 'مفتوح' ? <><Lock size={15} /> اقفلها</> : <><Unlock size={15} /> افتحها</>}
              </button>
            </div>

            {isGrouped ? (
              /* برنامج مجمّع: اليوم للحضور فقط */
              <div>
                <div className={cardCls + ' mb-4'}>
                  <div className="text-sm text-slate-500 mb-2">التاريخ (هـ)</div>
                  <input className={inputCls} value={week.date} onChange={(e) => typeWeek({ date: e.target.value })} placeholder="1447/01/19" />
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="relative flex-1">
                    <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
                    <input className={inputCls + ' pr-9'} placeholder="ابحث باسم المشترك" value={search} onChange={(e) => setSearch(e.target.value)} />
                  </div>
                  <button onClick={() => markAll('حاضر', visibleDayRoster)} disabled={week.status === 'مغلق'} className="text-xs font-semibold text-green-700 bg-green-50 px-3 py-2.5 rounded-lg shrink-0 disabled:opacity-40">الكل حاضر</button>
                  <WaitingChip count={dayWaiting.length} />
                  {/* التسجيل من داخل اليوم نفسه: اللي يجي متأخر ويبي يسجّل وأنت تحضّر */}
                  {canEnroll && (
                    <button className={btnPrimary + ' shrink-0'} disabled={week.status === 'مغلق' || ledgerLocked}
                      onClick={() => { setForm({ accountId: data.faidAccounts[0]?.id, days: [week.id], amount: Number(program.dayPrice || 0) || '' }); setModal('addParticipant'); }}>
                      <Plus size={16} /> تسجيل
                    </button>
                  )}
                </div>
                {dayRoster.length > 0 && canMoney && (
                  <div className="mb-3"><FilterChips options={payOptions(dayRoster)} value={payFilter} onChange={setPayFilter} /></div>
                )}
                {dayAttendanceRows.length === 0 ? (
                  <div className={emptyCls}>
                    {search ? 'ما فيه نتائج بهذا الاسم.'
                      : dayWaiting.length > 0
                      ? 'ما فيه أحد في الحضور بعد. تحت في «الانتظار» اللي سجّلوا من الرابط — أكّدهم وينتقلون هنا.'
                      : (program.participants || []).length === 0
                        ? 'ما فيه مشتركون بعد. سجّلهم من تبويب «المشتركون» في صفحة البرنامج.'
                        : 'ما فيه أحد مسجّل في هذا اليوم. تقدر تسجّل مشترك جديد أو تعدّل أيام مشترك موجود من تبويب «المشتركون».'}
                  </div>
                ) : (
                  <AttendanceTable
                    participants={dayAttendanceRows}
                    onConfirmWaiting={canConfirmPending ? (p) => confirmPending(p.id) : null}
                    statusOf={(p) => attendanceOf(p, week.id)}
                    subscriptionOf={(p) => enrolledDays(p, program.weeks).length}
                    totalDays={program.weeks.length}
                    locked={week.status === 'مغلق'}
                    onSet={(p, s) => setAttendance(p.id, s, week.id)}
                    onEdit={canMoney ? (p) => { setForm(participantForm(p, program.weeks)); setModal('editParticipant'); } : null}
                    onReceipt={canMoney ? sendReceipt : null} recBusy={recBusy}
                    slipFor={canMoney ? slipOf : null}
                    onSlip={canMoney ? (x) => { setForm({ receipt: slipOf(x), who: x.name }); setModal('viewReceipt'); } : null}
                  />
                )}
                <div className="mt-3 text-sm text-slate-500 px-1 flex flex-wrap gap-x-4 gap-y-1">
                  <span>الحاضرون اليوم: <b className="text-slate-800">{dayRoster.filter((p) => attendanceOf(p, week.id) === 'حاضر').length}</b> من {dayRoster.length} مسجّل</span>
                  {dayRoster.length !== (program.participants || []).length && (
                    <span className="text-slate-400">(إجمالي مشتركي البرنامج: {(program.participants || []).length})</span>
                  )}
                </div>
                {/* الانتظار: تحت قائمة الحضور مباشرة، في نفس اليوم اللي سجّلوا فيه */}
                <WaitingList
                  items={visibleDayWaiting}
                  hidden={dayWaiting.length - visibleDayWaiting.length}
                  accounts={data.faidAccounts}
                  canMoney={canMoney}
                  canConfirm={canConfirmPending}
                  locked={week.status === 'مغلق'}
                  onConfirm={(p) => confirmPending(p.id)}
                  onConfirmAttend={(p) => confirmAndAttend(p.id, week.id)}
                  onConfirmAll={() => confirmMany(visibleDayWaiting)}
                  onReceipt={(p) => { setForm({ receipt: p.receipt, who: p.name }); setModal('viewReceipt'); }}
                  onDrop={(p) => askDropPending(p, week.name, null)}
                  arrearsOf={(p) => arrearsOf(p.studentId, p.name, program.id)}
                  arrearsText={arrearsText}
                />
              </div>
            ) : (
              /* برنامج منفصل: مالية + مشاركون + تقرير لهذا اليوم */
              <>
                <Tabs value={activeWeekTab} onChange={setWeekTab} tabs={weekTabs} />

                {activeWeekTab === 'overview' && (
                  <div className="space-y-3">
                    <div className={cardCls + ' flex items-center justify-between'}>
                      <span className="text-sm text-slate-500">حالة اليوم</span>
                      <Badge tone={STATE_TONE[weekState(week)] || 'slate'}>{weekState(week)}</Badge>
                    </div>
                    <InfoRow icon={UsersIcon} label={isQuick(week) ? 'الطلاب المسجلين' : 'الطلاب'} value={say(headcount(week), 'student')} />
                    {canMoney && <InfoRow icon={TrendingUp} label="إجمالي الإيراد" value={`${fmt(L.revenue(week))} ر.س`} />}
                    <InfoRow icon={Calendar} label="التاريخ" value={week.date || 'ما تحدد'} />

                    {isQuick(week) ? (
                      <>
                        <button className={btnPrimary + ' w-full mt-2'} disabled={ledgerLocked}
                          onClick={() => { setForm({ quickCount: week.quickCount || 0, quickRevenue: week.quickRevenue || '', date: week.date || '' }); setModal('quickRegister'); }}>
                          <Pencil size={16} /> {weekState(week) === 'لم يبدأ' ? 'تسجيل الطلاب والإيراد' : 'تعديل التسجيل'}
                        </button>
                        <button onClick={() => askConfirm('تحويل هذا اليوم لتسجيل بالأسماء؟ المبلغ المسجّل حاليًا ينتقل لبند «تحصيل إضافي» فما يضيع من الحساب.', () => patchWeek(quickToNamed(week)), 'نعم، حوّله')}
                          className="w-full text-xs text-slate-500 py-2 hover:text-brand-700">أو سجّل الطلاب بأسمائهم وحضورهم</button>
                      </>
                    ) : (
                      <>
                        <button className={btnPrimary + ' w-full mt-2'} onClick={() => setWeekTab('participants')}>
                          <UsersIcon size={16} /> الطلاب والحضور
                        </button>
                        {!(week.participants || []).length && (
                          <button onClick={() => patchWeek({ mode: 'quick' })} className="w-full text-xs text-slate-500 py-2 hover:text-brand-700">
                            أو سجّل بالعدد والمبلغ فقط (أسرع)
                          </button>
                        )}
                      </>
                    )}
                    {weekState(week) !== 'لم يبدأ' && (
                      <button className="w-full text-sm font-semibold text-brand-800 bg-brand-50 py-3 rounded-xl" onClick={() => setWeekTab('report')}>
                        عرض التقرير
                      </button>
                    )}
                  </div>
                )}

                {activeWeekTab === 'finance' && canMoney && (
                  <div className="space-y-4">
                    <div className={cardCls}>
                      <div className="text-sm text-slate-500 mb-2">التاريخ (هـ)</div>
                      <input className={inputCls} value={week.date} onChange={(e) => typeWeek({ date: e.target.value })} placeholder="1447/01/19" />
                    </div>
                    <LedgerFinance
                      ledger={week}
                      accounts={data.faidAccounts}
                      locked={ledgerLocked}
                      canTransfer={canTransfer}
                      onAdd={(key) => { setForm({}); setModal(`add_${key}`); }}
                      onRemove={removeLedgerItem}
                      onDistributeRest={distributeRestToFaid}
                      onTransfer={() => { setForm({ date: week.date || '' }); setModal('transferFaid'); }}
                      onUndoTransfer={() => askConfirm('إلغاء ترحيل نصيب فيض وحذف العملية من رصيد فيض؟', () => undoTransfer(activeRef, week.faidTransfer.batchId))}
                    />
                  </div>
                )}

                {activeWeekTab === 'participants' && (() => {
                  /*
                    مشتركو الموسم الذين لم ينزل نصيبهم في هذا الأسبوع رغم أنه
                    مفتوحٌ لهم — وقعت حين يُقفل أسبوعٌ وقت التسجيل ثم يُفتح، أو
                    حين يُنشأ أسبوعٌ بطريقةٍ لا تمرّ على جرّ المشتركين التلقائي.
                  */
                  const missingSeats = canEnroll ? missingSubSeats(program.weeks, week.id, uid) : [];
                  return (
                  <div>
                    {/*
                      مدفوعٌ مقدّمًا ولم يُسجَّل حضوره ولا غيابه: ما دام معلّقًا لا يدخل
                      إيراد البرنامج ويبقى «محفوظًا» في «كم معك» أبدًا. ومن لم يُسجَّل
                      حاضرًا حتى أُقفل أسبوعه فهو غائب، فلا نجعل صاحب التطبيق يضغط
                      الأربعين واحدًا واحدًا.
                    */}
                    {(() => {
                      const awaiting = roster.filter((x) => x.pending && x.prepaid);
                      if (!awaiting.length) return null;
                      return (
                        <button
                          className="w-full mb-3 text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 rounded-xl px-3.5 py-3 text-right flex items-center justify-between gap-2 disabled:opacity-50"
                          disabled={ledgerLocked}
                          data-testid="mark-prepaid-absent"
                          onClick={() => askConfirm(
                            `تسجيل ${say(awaiting.length, 'student')} غائبين؟ كلهم «مدفوع مقدّمًا» ولم يُسجَّل حضورهم. ينزل مبلغهم في إيراد هذا الأسبوع، ولا يتغيّر رصيد أي حساب.`,
                            () => markAll('غائب', awaiting),
                            'نعم، سجّلهم غائبين',
                          )}>
                          <span>فيه {say(awaiting.length, 'student')} «مدفوع مقدّمًا» لم يُسجَّل حضورهم.</span>
                          <span className="shrink-0">{ledgerLocked ? 'افتح الأسبوع أولًا' : 'سجّلهم غائبين ←'}</span>
                        </button>
                      );
                    })()}
                    {missingSeats.length > 0 && (
                      <button
                        className="w-full mb-3 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-3 text-right flex items-center justify-between gap-2"
                        disabled={ledgerLocked}
                        onClick={() => patchLedger(activeRef, (w) => ({ participants: [...(w.participants || []), ...missingSeats] }))}>
                        <span>
                          فيه {say(missingSeats.length, 'student')} مشتركٌ بالموسم، نصيبهم من هذا الأسبوع ما نزل بعد:
                          {' '}{missingSeats.map((x) => x.name).join(' · ')}
                        </span>
                        <span className="shrink-0">أكملهم ←</span>
                      </button>
                    )}
                    <div className="flex items-center gap-2 mb-3">
                      <div className="relative flex-1">
                        <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
                        <input className={inputCls + ' pr-9'} placeholder="ابحث باسم الطالب" value={search} onChange={(e) => setSearch(e.target.value)} />
                      </div>
                      <button onClick={() => markAll('حاضر', visibleParticipants)} disabled={ledgerLocked}
                        title="يعلّم المعروضين حاليًا فقط" className="text-xs font-semibold text-green-700 bg-green-50 px-3 py-2.5 rounded-lg shrink-0 disabled:opacity-40">الكل حاضر</button>
                      <WaitingChip count={waiting.length} />
                      {canEnroll && (
                        <button className={btnPrimary + ' shrink-0'} disabled={ledgerLocked} onClick={() => { setForm({ accountId: data.faidAccounts[0]?.id }); setModal('addParticipant'); }}>
                          <Plus size={16} /> مشارك
                        </button>
                      )}
                    </div>
                    {/* ناسٌ سُجّلوا حديثًا وليسوا في هذا اليوم — غالبُهم ضاع صفُّه */}
                    {canEnroll && !ledgerLocked && recoverable(7).length > 0 && (
                      <button className="w-full mb-3 text-xs font-bold text-brand-800 bg-brand-50 border border-brand-100 rounded-xl px-3 py-2.5 text-right"
                        onClick={() => {
                          setForm({
                            days: 7, picked: recoverable(7).map((x) => x.id),
                            accountId: data.faidAccounts[0]?.id,
                            amount: Number(program.dayPrice || program.signup?.price || 0) || '',
                          });
                          setModal('putBack');
                        }}>
                        مسجّلون حديثًا وما هم في هذا اليوم: {say(recoverable(7).length, 'student')} — أرجعهم ←
                      </button>
                    )}
                    {roster.length > 0 && canMoney && (
                      <div className="mb-3"><FilterChips options={payOptions(roster)} value={payFilter} onChange={setPayFilter} /></div>
                    )}
                    {ledgerLocked && <div className="text-xs text-amber-600 mb-3">اليوم مقفل — افتحه من الأعلى عشان تعدّل.</div>}
                    {isQuick(week) && canMoney && (
                      <div className="bg-brand-50 border border-brand-100 rounded-xl px-4 py-3 text-sm text-brand-900 mb-3">
                        هذا اليوم مسجّل بالعدد والمبلغ ({say(week.quickCount, 'student')} · {fmt(week.quickRevenue)} ر.س).
                        أول ما تسجّل طالبًا باسمه يتحوّل للأسماء، والمبلغ ينتقل لبند «تحصيل إضافي».
                      </div>
                    )}
                    {!weekAttendanceRows.length ? (
                      <div className={emptyCls}>
                        {search ? 'ما فيه نتائج بهذا الاسم.'
                          : waiting.length > 0
                          ? 'ما فيه أحد في الحضور بعد. تحت في «الانتظار» اللي سجّلوا من الرابط — أكّدهم وينتقلون هنا.'
                          : canEnroll ? 'ما فيه طلاب بعد. اضغط «+ مشارك» وسجّل أول واحد.' : 'ما فيه طلاب بعد.'}
                      </div>
                    ) : !canMoney ? (
                      // بلا صلاحية مالية: واجهة تحضير صرفة، نفس تجربة البرنامج المجمّع
                      <AttendanceTable
                        participants={weekAttendanceRows}
                        onConfirmWaiting={canConfirmPending ? (p) => confirmPending(p.id) : null}
                        statusOf={(p) => p.attendance || 'معلق'}
                        locked={ledgerLocked}
                        onSet={(p, st) => setAttendance(p.id, st)}
                      />
                    ) : (
                      <ParticipantsTable
                        participants={weekAttendanceRows}
                        onConfirmWaiting={canConfirmPending ? (p) => confirmPending(p.id) : null}
                        accounts={data.faidAccounts}
                        showAttendance
                        showMoney={canMoney}
                        statusOf={(p) => p.attendance || 'معلق'}
                        onSetAttendance={(p, s) => setAttendance(p.id, s)}
                        locked={ledgerLocked}
                        onEdit={canMoney ? (p) => { setForm(participantForm(p)); setModal('editParticipant'); } : null}
                        onReceipt={canMoney ? sendReceipt : null} recBusy={recBusy}
                        slipFor={canMoney ? slipOf : null}
                        onSlip={canMoney ? (x) => { setForm({ receipt: slipOf(x), who: x.name }); setModal('viewReceipt'); } : null}
                        onRemove={isAdmin ? (p) => askConfirm(`حذف «${p.name}»؟`, () => removeParticipant(p.id)) : null}
                      />
                    )}
                    {/* الانتظار: تحت قائمة الحضور مباشرة، في نفس الأسبوع اللي سجّلوا فيه */}
                    <WaitingList
                      items={visibleWaiting}
                      hidden={waiting.length - visibleWaiting.length}
                      accounts={data.faidAccounts}
                      canMoney={canMoney}
                      canConfirm={canConfirmPending}
                      locked={ledgerLocked}
                      onConfirm={(p) => confirmPending(p.id)}
                      onConfirmAttend={(p) => confirmAndAttend(p.id, week.id)}
                      onConfirmAll={() => confirmMany(visibleWaiting)}
                      onReceipt={(p) => { setForm({ receipt: p.receipt, who: p.name }); setModal('viewReceipt'); }}
                      onDrop={(p) => askDropPending(p, isGrouped ? 'البرنامج' : week.name,
                        activeRef.kind === 'week' ? activeRef.weekId : null)}
                      arrearsOf={(p) => arrearsOf(p.studentId, p.name, program.id)}
                      arrearsText={arrearsText}
                    />
                  </div>
                  );
                })()}

                {activeWeekTab === 'report' && (() => {
                  /*
                    ما سُوّي من النادي يدخل نصّ المشاركة كما يدخل الشاشة —
                    ومن لا صلاحية له في النادي لا يراه في الاثنين.
                  */
                  const seesClub = can('النادي');
                  const runs = seesClub ? weekRuns(data, program.id, week.id) : null;
                  const clubLines = runs
                    ? clubRows(data, program, runs, week).map((r) => [r.name, r.kind].filter(Boolean).join(' — '))
                    : [];
                  return (
                  <>
                  {/*
                    تقارير القادة عن هذا اليوم.

                    للمدير وحده: هو من يطالب بها ويقرؤها. ومنها يربط الملاحظة
                    بسجلّ الطالب — بيده هو، لأن ما يُكتب في سجلّ ولدٍ يبقى معه.
                  */}
                  {isAdmin && (() => {
                    const roll = reportRoll(data, program.id, week.id, seesWeek);
                    const loose = unassigned([
                      ...(runs?.competitions || []),
                      ...(runs?.tournaments || []),
                    ]);
                    if (!roll.total && !loose.length) return null;
                    const nameOfRun = (r) => data.competitions.find((c) => c.id === r.compId)?.name || r.name || 'نشاط';
                    return (
                      <div className={cardCls + ' mb-3'}>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <h3 className="font-bold text-slate-700">تقارير اليوم</h3>
                          <span className="text-xl font-extrabold text-brand-700">{rollText(roll)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden mb-3">
                          <div className="h-full bg-brand-600 rounded-full"
                            style={{ width: `${roll.total ? Math.round((roll.done.length / roll.total) * 100) : 0}%` }} />
                        </div>
                        <div className="divide-y divide-slate-50">
                          {/*
                            جدول «من كتب ماذا» — مبنيٌّ من تقاريرهم هم.

                            القائمةُ كانت تقول من كتب ومن لم يكتب، ولا تقول
                            ماذا كتب. وسؤالُ صاحب التطبيق من أوّل يوم: «أعرف
                            قائد عبدالله أقام مسابقة ودوري» — وهذا يجيبه في
                            سطر. وأعمدتُه خاناتُ التقرير كما ضبطها، فإن حذف
                            خانةً سقط عمودُها.
                          */}
                          {(() => {
                            const tbl = reportTable(data, program.id, week.id, seesWeek);
                            if (!tbl.rows.length) return null;
                            return (
                              <ReportTable tbl={tbl}
                                onRead={(r) => { setForm({ reportId: r.reportId, userId: r.user.id }); setModal('readReport'); }}
                                remind={(r) => (r.user.phone
                                  ? `https://wa.me/${waIntl(r.user.phone)}?text=${encodeURIComponent(`تقرير ${week.name} ما وصلني بعد.`)}`
                                  : `https://wa.me/?text=${encodeURIComponent(`${r.user.name}: تقرير ${week.name} ما وصلني بعد.`)}`)}
                                hint="اضغط اسم القائد لتقرأ تقريره كاملًا وتربط ملاحظته بطالب." />
                            );
                          })()}
                        </div>
                        {loose.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-100">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-xs font-bold text-amber-700">غير مُسنَد</span>
                              <Badge tone="amber">{loose.length}</Badge>
                            </div>
                            {loose.map((r) => (
                              <div key={r.id} className="flex items-center justify-between gap-2 py-1.5">
                                <span className="text-[13px] text-slate-600 truncate">{nameOfRun(r)}</span>
                                <button className="shrink-0 text-[11px] font-bold text-brand-700 border border-brand-200 rounded-lg px-2.5 py-1.5"
                                  onClick={() => { setForm({ runId: r.id, isTournament: !r.compId, supervisors: [], helper: r.helper || '' }); setModal('assignRun'); }}>
                                  أسنِدها
                                </button>
                              </div>
                            ))}
                            <div className="text-[11px] text-slate-400 mt-1.5">ما أُقيم بلا مشرفٍ لا يسقط من التقارير — يظهر هنا حتى تُسنِده.</div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                    {seesClub && <ClubReport data={data} program={program} week={week} />}
                    <WeekReport week={week} accounts={data.faidAccounts} canMoney={canMoney} programName={program.name}
                      term={termText(program.termKey)} club={clubLines} extra={(() => {
                        /*
                          ملخّصُ اليوم وصناديقُه الثلاثة الجديدة.

                          والقيمي منها لا يصل جهازَ من لا يملك صلاحيته أصلًا —
                          فالورقة تطلع بلا صندوقه بلا حاجةٍ إلى شرطٍ هنا.
                        */
                        const qs = qiyamiOfDay(data, program.id, week.id)
                          .map((q) => ({ title: q.title, by: supervisorNames(q, data.users).join(' و') }));
                        const notes = noteNames(data, program.id, week.id, data.students);
                        const roll = isAdmin ? reportRoll(data, program.id, week.id, seesWeek) : null;
                        // غيابُه يعني القسم غير مُستخدَم أصلًا — لا أن لا أحد أتقن هذا الأسبوع
                        const wuduWeek = (data.wudu?.students || []).length
                          ? { week: wuduStats(data.wudu.students, data.wudu.steps).week } : null;
                        return {
                          qiyami: qs, notes, wudu: wuduWeek,
                          reports: roll && roll.total ? rollText(roll) : '',
                          // والجدولُ نفسه يدخل الورقة: من كتب ماذا، لا كم عددُهم
                          reportTable: isAdmin ? reportTable(data, program.id, week.id, seesWeek) : null,
                          summary: (names) => daySummary({
                            comps: runs?.competitions.length || 0, qiyami: qs, noteNames: notes, roll, wudu: wuduWeek,
                          }, { names }),
                        };
                      })()} />
                  </>
                  );
                })()}
              </>
            )}
          </div>
        )}

        {/* --------------------------------- فيض --------------------------------- */}
        {view === 'faid' && (
          <div>
            <div className="flex items-start justify-between gap-3 mb-1">
              <h2 className="text-lg sm:text-xl font-bold text-slate-800">فيض</h2>
              {/* الأرقام تبين لكل من يطالع جوالك، فتنطمس بضغطة وتبقى العمليات */}
              <button onClick={() => setHideMoney(!hideMoney)} title={hideMoney ? 'أظهر الأرقام' : 'أخفِ الأرقام'}
                className="shrink-0 text-slate-400 hover:text-brand-700 p-1">
                {hideMoney ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div className="text-sm text-slate-400 mb-4">رصيد الفريق — يتغيّر فقط بالعمليات اليدوية أو بترحيل نصيب فيض من البرامج.</div>

            {/* الرصيد والاستثمار ما لهما موسم، والإيراد والمصروف يتبعان هذا الاختيار */}
            <div className="mb-4">
              <FilterChips
                options={[
                  { id: 'term', label: `الترم ${data.currentTerm} ${data.currentYear} هـ` },
                  { id: 'all', label: 'كل المواسم' },
                  ...(unTermed.length ? [{ id: 'none', label: 'بلا موسم', count: unTermed.length }] : []),
                ]}
                value={faidScope} onChange={setFaidScope} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <StatCard label="الرصيد الحالي — كل المواسم" value={riyal(balance)} icon={Wallet} tone={balance >= 0 ? 'green' : 'red'} />
              <StatCard label={`إيراد ${scopeName}`} value={riyal(totalRevenue)} icon={TrendingUp} tone="brand" />
              <StatCard label={`مصروفات ${scopeName}`} value={riyal(totalExpenses)} icon={TrendingDown} tone="red" />
            </div>

            {/*
              العمليات القديمة انحفظت قبل ما يصير للعملية موسم. المُرحّل من برنامج
              رجع لموسمه من نفسه، واليدوي نعرضه ونقترح موسمه من تاريخه — ما ندسّه.
            */}
            {faidScope !== 'none' && unTermed.length > 0 && (
              <div className="bg-amber-50 border border-amber-100 rounded-2xl px-4 py-3 mb-6 text-sm text-amber-900 flex items-start gap-2 flex-wrap">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span className="min-w-0 flex-1">
                  فيه <b>{unTermed.length}</b> عملية يدوية بلا موسم — ما تدخل حساب أي ترم.
                  {guessableFaid.length > 0 && <> نقدر نرجّع <b>{guessableFaid.length}</b> منها لمواسمها حسب تواريخها.</>}
                </span>
                <span className="flex gap-2 shrink-0">
                  {guessableFaid.length > 0 && canTransfer && (
                    <button className="bg-amber-600 text-white text-xs font-semibold px-3 py-2 rounded-lg"
                      onClick={() => askConfirm(`نرجّع ${guessableFaid.length} عملية لمواسمها حسب تواريخها؟ تقدر تغيّر أي وحدة بعدين.`, applyGuessedTerms)}>
                      رجّعها
                    </button>
                  )}
                  <button className="bg-white border border-amber-200 text-amber-800 text-xs font-semibold px-3 py-2 rounded-lg"
                    onClick={() => setFaidScope('none')}>أشوفها</button>
                </span>
              </div>
            )}
            {faidScope === 'none' && (
              <div className="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 mb-6 text-xs text-slate-500">
                هذي عمليات ما لها موسم، فما تدخل حساب أي ترم. حدّد موسم كل وحدة من زر «الموسم» في سطرها.
              </div>
            )}

            {/* الاستثمار محجوز على أمد بعيد، فيُعرض على حدة وما يُجمع مع الرصيد */}
            <div className={cardCls + ' mb-6'}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm text-slate-500 mb-1 flex items-center gap-1.5">
                    <Layers size={15} className="text-brand-500" /> الاستثمار
                  </div>
                  <div className="text-2xl font-extrabold text-brand-700">{riyal(investmentBalance)}</div>
                  <div className="text-[11px] text-slate-400 mt-1">محجوز على أمد بعيد — ما يُحسب ضمن رصيد الفريق.</div>
                </div>
                {canTransfer && (
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button className="bg-brand-600 text-white text-xs font-semibold px-3 py-2 rounded-lg whitespace-nowrap"
                      onClick={() => { setForm({ dir: 'in', accountId: data.faidAccounts[0]?.id }); setModal('investment'); }}>
                      تحويل للاستثمار
                    </button>
                    {investmentBalance > 0 && (
                      <button className="bg-slate-100 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg whitespace-nowrap"
                        onClick={() => { setForm({ dir: 'out', accountId: data.faidAccounts[0]?.id }); setModal('investment'); }}>
                        سحب منه
                      </button>
                    )}
                    <button className="bg-slate-100 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg whitespace-nowrap"
                      onClick={() => { setForm({ target: 'invest' }); setModal('opening'); }}>
                      + رصيد افتتاحي
                    </button>
                  </div>
                )}
              </div>
              {investmentBalance > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="text-[11px] text-slate-400 mb-2">مصدره</div>
                  <div className="space-y-1.5">
                    {accountStats.filter((a) => a.invested !== 0).map((a) => (
                      <div key={a.id} className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">{a.name}</span>
                        <span className="text-slate-800 font-semibold">{riyal(a.invested)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
              <h3 className="font-bold text-slate-700">الحسابات</h3>
              <div className="flex items-center gap-3">
                {canTransfer && (
                  <button onClick={() => { setForm({ target: 'account', accountId: data.faidAccounts[0]?.id }); setModal('opening'); }}
                    className="text-xs text-slate-500 flex items-center gap-1"><Plus size={14} /> رصيد افتتاحي</button>
                )}
                <button onClick={() => { setForm({ value: '' }); setModal('addFaidAccount'); }} className="text-xs text-brand-600 flex items-center gap-1"><Plus size={14} /> حساب جديد</button>
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {accountStats.map((a) => {
                // الرصيد من العمليات كلها، والوارد والصادر من الموسم المعروض
                const s = scopedStats.find((x) => x.id === a.id) || a;
                return (
                <div key={a.id} className={cardCls + ' relative group'}>
                  <div className="text-sm text-slate-500 mb-1">{a.name}</div>
                  <div className={`text-lg sm:text-xl font-bold ${a.balance >= 0 ? 'text-slate-800' : 'text-red-600'}`}>{riyal(a.balance)}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{hideMoney ? '••• · •••' : `وارد ${fmt(s.revenue)} · صادر ${fmt(s.expenses)}`}</div>
                  {isAdmin && (
                    <button className="text-[11px] text-brand-600 mt-2 block"
                      onClick={() => { setForm({ id: a.id, transferInfo: a.transferInfo || '', publicName: a.publicName || '', needsReceipt: !!a.needsReceipt, name: a.name }); setModal('transferInfo'); }}>
                      {a.transferInfo ? 'تفاصيل التحويل ✓' : '+ تفاصيل التحويل'}
                    </button>
                  )}
                  {isAdmin && !accountInUse(a.id) && (
                    <button onClick={() => askConfirm(`حذف حساب «${a.name}»؟`, () => removeFaidAccount(a.id))}
                      className="absolute top-3 left-3 text-slate-200 hover:text-red-500"><Trash2 size={14} /></button>
                  )}
                </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-700">الحركة المالية — {scopeName}</h3>
              <button className={btnPrimary} onClick={() => { setForm({}); setModal('addFaid'); }}><Plus size={16} /> عملية يدوية</button>
            </div>

            <Tabs value={faidTab} onChange={(t) => { setFaidTab(t); if (t === 'analysis') clearFaidDrill(); }} tabs={[
              { id: 'txns', label: 'العمليات' },
              { id: 'analysis', label: 'وين راحت الفلوس' },
              { id: 'cash', label: 'كم معك' },
            ]} />

            {faidTab === 'cash' && (
              <CashScreen
                rows={cashList} totals={cashSum} handovers={handoverRows(data)}
                settle={isAdmin ? settleSubRests(data) : null}
                onSettle={(plan) => askConfirm(
                  `إنزال ${fmt(plan.total)} ر.س من بقايا ${plan.items.length} اشتراكًا إيرادًا لبرامجها؟ رصيد الحسابات لا يتغيّر، ويرتفع إيراد أسابيعها ونصيب فيض والمدرسة تبعًا له.`,
                  () => save(plan.data),
                  'نعم، أنزلها',
                )}
                onOpen={(id) => { setForm({ accountId: id }); setModal('cashAccount'); }}
                onHandover={() => { setForm({}); setModal('handover'); }}
                onUndo={isAdmin ? (h) => askConfirm(
                  `إلغاء تسليم ${fmt(h.amount)} ر.س من ${h.fromName} إلى ${h.toName}؟`,
                  () => save({
                    ...data,
                    handovers: data.handovers.filter((x) => x.id !== h.id),
                    trash: intoTrash('handover', h, { label: `${fmt(h.amount)} ر.س · ${h.fromName} ← ${h.toName}` }),
                  }),
                ) : null}
              />
            )}

            {faidTab === 'analysis' && (
              <FaidAnalysis
                breakdown={faidBreakdown}
                onDrill={drillFaid}
              />
            )}

            {faidTab === 'txns' && <>
            {(faidProject || faidPayee) && (
              <div className="bg-brand-50 border border-brand-100 rounded-xl px-4 py-3 mb-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="text-sm text-brand-900">
                  معروض:{' '}
                  {faidProject && <b>{faidProject}</b>}
                  {faidProject && faidPayee && ' · '}
                  {faidPayee && <b>{faidPayee}</b>}
                  <span className="mr-2 text-brand-700">({fmt(sumAmt(shownFaid))} ر.س من {shownFaid.length} عملية)</span>
                </div>
                <button onClick={clearFaidDrill} className="text-xs text-brand-700 font-semibold hover:underline">إلغاء الفلترة</button>
              </div>
            )}
            {faidTransactions.length > 0 && (
              <div className="mb-3">
                <FilterChips
                  options={[
                    { id: 'الكل', label: 'الكل', count: faidTransactions.length },
                    { id: 'إيراد', label: 'الإيرادات', count: faidTransactions.filter((t) => t.type === 'إيراد').length },
                    { id: 'مصروف', label: 'المصروفات', count: faidTransactions.filter((t) => t.type === 'مصروف').length },
                  ]}
                  value={faidFilter} onChange={setFaidFilter} />
                {faidFilter !== 'الكل' && (
                  <div className="mt-2 text-sm text-slate-500 px-1">
                    إجمالي {faidFilter === 'إيراد' ? 'الإيرادات' : 'المصروفات'} المعروضة:{' '}
                    <b className={faidFilter === 'إيراد' ? 'text-green-700' : 'text-red-600'}>{fmt(sumAmt(shownFaid))} ر.س</b>
                  </div>
                )}
              </div>
            )}
            {shownFaid.length === 0 ? (
              <div className={emptyCls}>
                {faidTransactions.length === 0 ? 'لا توجد عمليات بعد.'
                  : `ما فيه ${faidFilter === 'إيراد' ? 'إيرادات' : 'مصروفات'} مسجّلة.`}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto">
                <table className="w-full text-sm min-w-[760px]">
                  <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
                    <th className="text-right px-4 py-3 font-medium">البيان</th>
                    <th className="text-right px-4 py-3 font-medium">البند / المستفيد</th>
                    <th className="text-right px-4 py-3 font-medium">الحساب</th>
                    <th className="text-right px-4 py-3 font-medium">النوع</th>
                    <th className="text-right px-4 py-3 font-medium">التاريخ</th>
                    <th className="text-right px-4 py-3 font-medium">الموسم</th>
                    <th className="text-right px-4 py-3 font-medium">المبلغ</th>
                    <th className="text-right px-4 py-3 font-medium"></th>
                  </tr></thead>
                  <tbody>
                    {shownFaid.map((t) => (
                      <tr key={t.id} className="border-t border-slate-50">
                        <td className="px-4 py-3 text-slate-700">
                          {t.note || '-'}
                          {t.source && <span className="mr-2"><Badge tone="blue">مُرحّل من برنامج</Badge></span>}
                          <Trace item={t} className="mt-1" />
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {t.project && <div className="text-slate-700 text-xs font-semibold">{t.project}</div>}
                          {t.payee && <div className="text-slate-400 text-[11px]">← {t.payee}</div>}
                          {!t.project && !t.payee && <span className="text-slate-300">-</span>}
                        </td>
                        <td className="px-4 py-3"><Badge tone="slate">{t.accountName}</Badge></td>
                        <td className="px-4 py-3"><Badge tone={t.type === 'إيراد' ? 'green' : 'red'}>{t.type}</Badge></td>
                        <td className="px-4 py-3 text-slate-500">{t.date || '-'}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {/* الموسم يُغيَّر من هنا مباشرة: العملية القديمة تلقى مكانها بضغطة */}
                          {canTransfer ? (
                            <select className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 max-w-[9rem]"
                              value={t.termKey || ''} onChange={(e) => setTxnTerm(t, e.target.value)}>
                              <option value="">بلا موسم</option>
                              {seasonKeys.map((k) => <option key={k} value={k}>{seasonLabel(k)}</option>)}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-500">{t.termKey ? seasonLabel(t.termKey) : 'بلا موسم'}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{fmt(t.amount)} ر.س</td>
                        <td className="px-4 py-3 text-left">
                          <button onClick={() => askConfirm(t.source ? 'هذي عملية مُرحّلة من برنامج. حذفها يرجّع البرنامج لحالة «غير مُرحّل». تأكد؟' : 'حذف هذه العملية؟', () => deleteFaidTxn(t))}
                            className="text-slate-300 hover:text-red-500"><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </>}
          </div>
        )}

        {/* -------------------------------- النادي -------------------------------- */}
        {view === 'competitions' && (can('النادي') || can('القيمي')) && (() => {
          /*
            القيمي صلاحيةٌ مستقلة، فقد يملكها من لا يملك النادي — فيدخل على
            قسمه وحده، ولا يُترك بلا باب.
          */
          const tabs = [
            ...(can('النادي') ? [
              { id: 'comps', label: 'المسابقات' },
              { id: 'league', label: 'الدوري والكأس' },
              { id: 'question', label: 'سؤال اليوم' },
              { id: 'wudu', label: 'تعليم الوضوء' },
            ] : []),
            ...(can('القيمي') ? [{ id: 'qiyami', label: 'القيمي' }] : []),
          ];
          const tab = tabs.some((t) => t.id === clubTab) ? clubTab : tabs[0]?.id;
          const editClub = canWritePerm(effectiveUser, 'النادي');
          const wudu = data.wudu || { steps: DEFAULT_WUDU_STEPS(), students: [] };
          return (
          <div>
            <h2 className="text-xl font-extrabold text-slate-800">النادي</h2>
            <div className="text-xs text-slate-400 mt-0.5 mb-4">المسابقات والدوري وسؤال اليوم وتعليم الوضوء{can('القيمي') ? ' والقيمي' : ''}.</div>
            <Tabs value={tab} onChange={setClubTab} tabs={tabs} />

            {tab === 'wudu' && (() => {
              const stats = wuduStats(wudu.students, wudu.steps);
              return (
                <div>
                  <div className="flex items-center justify-between mb-3 gap-3">
                    <h3 className="font-bold text-slate-700">تعليم الوضوء</h3>
                    {editClub && (
                      <div className="flex items-center gap-2">
                        <button className={btnGhostBox}
                          onClick={() => { setForm({ steps: wudu.steps.map((s) => ({ ...s })) }); setModal('editWuduSteps'); }}>
                          <Pencil size={14} /> الخطوات
                        </button>
                        <button className={btnPrimary}
                          onClick={() => { setForm({ name: '', notes: '' }); setModal('wuduStudent'); }}>
                          <Plus size={16} /> طالب
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mb-4">
                    قائمة طلابٍ مستقلة لتعليم الوضوء — تسجّلهم بنفسك، وتعلّم كل ما أتقنوه من خطواته.
                  </div>

                  {wudu.students.length > 0 && (
                    <div className="grid grid-cols-2 gap-2.5 mb-4">
                      <div className={cardCls + ' text-center py-3'}>
                        <div className="text-2xl font-extrabold text-slate-800">{stats.total}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">طالب</div>
                      </div>
                      <div className={cardCls + ' text-center py-3'}>
                        <div className="text-2xl font-extrabold text-green-700">{stats.mastered}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">أتقنوا الوضوء</div>
                      </div>
                      <div className={cardCls + ' text-center py-3'}>
                        <div className="text-2xl font-extrabold text-amber-600">{stats.week}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">أتقنوا هذا الأسبوع</div>
                      </div>
                      <div className={cardCls + ' text-center py-3'}>
                        <div className="text-2xl font-extrabold text-brand-700">{stats.avg}٪</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">متوسط الإتقان</div>
                      </div>
                    </div>
                  )}

                  {!wudu.students.length ? (
                    <div className={emptyCls}>ما فيه طلاب بعد. أضف أول طالب.</div>
                  ) : (
                    <div className="space-y-2.5">
                      {wudu.students.map((st) => {
                        const pct = wuduPercent(st, wudu.steps);
                        const mastered = wuduMastered(st, wudu.steps);
                        return (
                          <div key={st.id} className={cardCls}>
                            <div className="flex items-start gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <div className="font-bold text-slate-800">{st.name}</div>
                                  {mastered && <Badge tone="green">أتقن الوضوء</Badge>}
                                </div>
                                {st.notes && <div className="text-[11px] text-slate-400 mt-0.5">{st.notes}</div>}
                                <Trace item={st} className="mt-1.5" />
                              </div>
                              {editClub && (
                                <>
                                  <button onClick={() => { setForm({ ...st }); setModal('wuduStudent'); }}
                                    className="text-slate-400 hover:text-brand-700 shrink-0"><Pencil size={16} /></button>
                                  <button onClick={() => askConfirm(`حذف «${st.name}»؟`, () => removeWuduStudent(st.id))}
                                    className="text-slate-300 hover:text-red-500 shrink-0"><Trash2 size={16} /></button>
                                </>
                              )}
                            </div>
                            <div className="mt-3 pt-3 border-t border-slate-100">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-bold text-slate-700">نسبة الإتقان</span>
                                <span className={`text-xs font-bold ${mastered ? 'text-green-700' : 'text-brand-700'}`}>
                                  {wuduDone(st, wudu.steps)} من {wudu.steps.length} · {pct}٪
                                </span>
                              </div>
                              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-3">
                                <div className={`h-full rounded-full ${mastered ? 'bg-green-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {wudu.steps.map((step) => {
                                  const on = Boolean(st.steps?.[step.id]);
                                  return (
                                    <button key={step.id} disabled={!editClub} onClick={() => toggleWuduStep(st.id, step.id)}
                                      title={step.text}
                                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border flex items-center gap-0.5 leading-tight disabled:opacity-60 ${
                                        on ? 'bg-green-50 border-green-200 text-green-700' : 'bg-white border-slate-200 text-slate-500'}`}>
                                      {on && <Check size={10} />} {step.text}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {tab === 'qiyami' && (() => {
              const rows = (data.qiyami || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
              const canAdd = canWritePerm(effectiveUser, 'القيمي');
              return (
                <div>
                  <div className="flex items-center justify-between mb-3 gap-3">
                    <h3 className="font-bold text-slate-700">القيمي</h3>
                    {canAdd && (
                      <button className={btnPrimary} onClick={() => setForm({
                        supervisors: [], helper: effectiveUser && effectiveUser.role !== 'مدير' ? (effectiveUser.name || '') : '',
                        title: '', points: '', qa: '', video: '', ...onToday,
                      }) || setModal('editQiyami')}><Plus size={16} /> قيمي</button>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mb-4">
                    واحدٌ يُلقي موضوعًا، ويوثَّق بنقاطه أو بسؤالٍ وجواب أو بمقطعٍ يُعرض. ولا يراه إلا من أُعطي صلاحيته.
                  </div>
                  {!rows.length ? (
                    <div className={cardCls + ' text-center text-slate-400 text-sm py-10'}>ما فيه قيمي مسجَّل بعد.</div>
                  ) : (
                    <div className="space-y-2.5">
                      {rows.map((q) => {
                        const pg = data.programs.find((x) => x.id === q.programId);
                        const wk = (pg?.weeks || []).find((x) => x.id === q.weekId);
                        const embed = videoEmbed(q.video);
                        return (
                          <div key={q.id} className={cardCls}>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-bold text-slate-800">{q.title}</div>
                                <div className="text-[11px] text-slate-400 mt-1">
                                  {supervisorNames(q, data.users).join(' · ') || 'بلا ملقٍ'}
                                  {pg ? ` · ${pg.name}` : ''}{wk ? ` — ${wk.name}` : ''}
                                </div>
                              </div>
                              {canAdd && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button onClick={() => setForm({ ...q }) || setModal('editQiyami')}
                                    className="text-slate-400 hover:text-brand-700"><Pencil size={15} /></button>
                                  <button onClick={() => askConfirm(`حذف «${q.title}»؟`,
                                    () => save({ ...data, qiyami: data.qiyami.filter((x) => x.id !== q.id) }))}
                                    className="text-slate-300 hover:text-red-500"><Trash2 size={15} /></button>
                                </div>
                              )}
                            </div>
                            {q.points && (
                              <div className="mt-3 bg-slate-50 rounded-xl px-3 py-2.5">
                                <div className="text-[11px] font-bold text-slate-400 mb-1">النقاط الرئيسة</div>
                                <div className="text-[13px] text-slate-700 leading-8 whitespace-pre-wrap">{q.points}</div>
                              </div>
                            )}
                            {q.qa && (
                              <div className="mt-2 bg-slate-50 rounded-xl px-3 py-2.5">
                                <div className="text-[11px] font-bold text-slate-400 mb-1">سؤال وجواب</div>
                                <div className="text-[13px] text-slate-700 leading-8 whitespace-pre-wrap">{q.qa}</div>
                              </div>
                            )}
                            {/* اليوتيوب يُعرض من عنده، فلا يُحمَّل من خادمنا ولا يُحسب على نقله */}
                            {embed && (
                              <div className="mt-3 rounded-xl overflow-hidden bg-black aspect-video">
                                <iframe src={embed} title={q.title} allowFullScreen className="w-full h-full border-0"
                                  allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture" />
                              </div>
                            )}
                            {!embed && q.video && (
                              <a href={q.video} target="_blank" rel="noopener noreferrer"
                                className="mt-3 flex items-center gap-2 text-brand-700 text-xs font-bold">
                                <Video size={15} /> افتح المقطع
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {tab === 'comps' && (
              <div>
                <div className="flex items-center justify-between mb-3 gap-3">
                  <h3 className="font-bold text-slate-700">بنك المسابقات</h3>
                  <button className={btnPrimary} onClick={() => { setForm({ levels: [], tools: [], photos: [] }); setModal('editCompetition'); }}><Plus size={16} /> مسابقة</button>
                </div>
                <div className="text-xs text-slate-400 mb-4">كل مسابقة بفكرتها وأدواتها وصورها — مرجع تعيد استخدامه السنوات الجاية.</div>
                <FilterChips
                  options={['الكل', ...LEVELS].map((lv) => ({
                    id: lv, label: lv,
                    count: lv === 'الكل' ? data.competitions.length
                      : data.competitions.filter((c) => (c.levels || []).includes(lv)).length,
                  }))}
                  value={setupLevel} onChange={setSetupLevel} />
                <div className="h-3" />
                {(() => {
                  const list = data.competitions.filter((c) => setupLevel === 'الكل' || (c.levels || []).includes(setupLevel));
                  return !list.length ? (
                    <div className={emptyCls}>ما فيه مسابقات بعد. أضف أول مسابقة وتصير مرجعًا للسنوات الجاية.</div>
                  ) : (
                    <div className="space-y-2.5">
                      {list.map((c) => {
                        const runs = usedIn(data, c.id);
                        return (
                          <button key={c.id} onClick={() => { setSelectedCompId(c.id); goto('competitionDetail'); }}
                            className="w-full bg-white rounded-2xl border border-slate-100 p-4 text-right hover:shadow-md transition-shadow">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                {c.author && <div className="text-[11px] text-slate-400 mb-0.5">فكرة: {c.author}</div>}
                                <div className="font-bold text-slate-800">{c.name}</div>
                                <div className="text-xs text-slate-400 mt-0.5 line-clamp-2">{c.idea || 'ما فيه وصف للفكرة'}</div>
                              </div>
                              <div className="flex flex-wrap gap-1 justify-end shrink-0">
                                {(c.levels || []).map((lv) => <Badge key={lv} tone="brand">{lv}</Badge>)}
                              </div>
                            </div>
                            <div className="flex items-center flex-wrap gap-3 mt-3 text-[11px] text-slate-400">
                              {(c.tools || []).length > 0 && <span>🧰 {c.tools.length} أداة</span>}
                              {(c.photos || []).length > 0 && <span>📷 {say(c.photos.length, 'photo')}</span>}
                              <span className={runs.length ? 'text-brand-700 font-semibold' : ''}>
                                {runs.length ? `سُوّيت ${say(runs.length, 'time')}` : 'ما سُوّيت بعد'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}

            {tab === 'league' && (
              <div>
                <div className="flex items-center justify-between mb-3 gap-3">
                  <h3 className="font-bold text-slate-700">الدوري والكأس</h3>
                  <button className={btnPrimary}
                    onClick={() => { setForm({ type: LEAGUE, levels: [], teamNames: ['', ''], ...onToday, supervisors: effectiveUser && effectiveUser.role !== 'مدير' ? [effectiveUser.id] : [], helper: '' }); setModal('editTournament'); }}>
                    <Plus size={16} /> جديد
                  </button>
                </div>
                <div className="text-xs text-slate-400 mb-4">
                  الدوري: كل فريق يلاقي الباقين وجدول نقاط. والكأس: شجرة إقصاء للنهائي.
                </div>
                {!data.tournaments.length ? (
                  <div className={emptyCls}>ما فيه دوري ولا كأس بعد.</div>
                ) : (
                  <div className="space-y-2.5">
                    {data.tournaments.map((t) => {
                      const p = data.programs.find((x) => x.id === t.programId);
                      const w = (p?.weeks || []).find((x) => x.id === t.weekId);
                      const ch = champion(t);
                      return (
                        <button key={t.id} onClick={() => { setSelectedTourId(t.id); goto('tournamentDetail'); }}
                          className="w-full bg-white rounded-2xl border border-slate-100 p-4 text-right hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800">{t.name}</div>
                              <div className="text-xs text-slate-400 mt-0.5">
                                {p ? `${p.name}${w ? ` · ${w.name}` : ''}` : 'بلا برنامج'}
                              </div>
                            </div>
                            <Badge tone={t.type === CUP ? 'amber' : 'brand'}>{t.type === CUP ? 'كأس' : 'دوري'}</Badge>
                          </div>
                          <div className="flex items-center flex-wrap gap-3 mt-3 text-[11px] text-slate-400">
                            <span>{t.teams.length} فرق{t.players ? ` × ${t.players}` : ''}</span>
                            {ch && <span className="text-brand-700 font-semibold">🏆 {ch.name}</span>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'question' && (
              <div>
                <div className="flex items-center justify-between mb-3 gap-3">
                  <h3 className="font-bold text-slate-700">أسئلة اليوم</h3>
                  <button className={btnPrimary}
                    onClick={() => { setForm({ mode: 'choice', levels: [], options: [{ id: uid(), text: '' }, { id: uid(), text: '' }], open: true, texts: {} }); setModal('editQuestion'); }}>
                    <Plus size={16} /> سؤال
                  </button>
                </div>
                <div className="text-xs text-slate-400 mb-4">
                  تكتب السؤال وتعلّم الصحيح، ويطلع لك رابط ترسله للأهالي — يجاوبون بلا تسجيل دخول.
                </div>
                {!data.questions.length ? (
                  <div className={emptyCls}>ما فيه أسئلة بعد.</div>
                ) : (() => {
                  const fixedId = data.questionLink?.questionId || '';
                  const allAnswers = data.questions.reduce((n, q) => n + (q.answers || []).length, 0);
                  return (
                  <>
                    {/*
                      قرعةٌ على أكثر من سؤال، من هنا.
                      كانت لا تُفتح إلا من داخل سؤالٍ بعينه، وهي في حقيقتها
                      على مجموعةٍ — فمكانُها فوق القائمة لا تحت واحدٍ منها.
                    */}
                    {data.questions.length > 1 && allAnswers > 0 && (
                      <button className={btnGhostBox + ' w-full mb-3'}
                        onClick={() => {
                          setSelectedQId(data.questions[0].id);
                          setForm({ pool: 'ok', count: 1, skipPast: false, scope: 'all', odds: 'once' });
                          setModal('draw');
                        }}>
                        🎲 اسحب على أكثر من سؤال
                      </button>
                    )}
                    <div className="space-y-2.5">
                    {data.questions.map((q) => {
                      const tally = questionTally(q);
                      const timed = Number(q.closesAt || 0);
                      const over = timed > 0 && timed <= Date.now();
                      return (
                        <button key={q.id} onClick={() => { setSelectedQId(q.id); goto('questionDetail'); }}
                          className="w-full bg-white rounded-2xl border border-slate-100 p-4 text-right hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between gap-3">
                            <div className="font-bold text-slate-800 min-w-0">{q.text}</div>
                            <Badge tone={q.open === false || over ? 'slate' : 'green'}>
                              {q.open === false ? 'مقفل' : over ? 'انتهى وقته' : 'مفتوح'}
                            </Badge>
                          </div>
                          <div className="flex items-center flex-wrap gap-3 mt-3 text-[11px] text-slate-400">
                            <span>{q.mode === 'choice' ? 'اختيارات' : 'مفتوح'}</span>
                            <span><b className="text-slate-700">{tally.total}</b> جاوبوا</span>
                            {tally.ok > 0 && <span className="text-green-700 font-semibold">{tally.ok} صح</span>}
                            {tally.check > 0 && <span className="text-amber-700 font-semibold">{tally.check} تنتظر مراجعتك</span>}
                            {q.id === fixedId && <span className="text-brand-700 font-semibold">الرابط الثابت يفتح عليه</span>}
                            {timed > 0 && !over && <span className="text-amber-700">مؤقّت</span>}
                          </div>
                        </button>
                      );
                    })}
                    </div>
                  </>
                  );
                })()}
              </div>
            )}
          </div>
          );
        })()}

        {/* بطاقة المسابقة: الفكرة والأدوات والصور */}
        {view === 'competitionDetail' && competition && (
          <div>
            <Breadcrumb items={[{ label: 'النادي', onClick: () => goto('competitions') }, { label: competition.name }]} />
            <div className="flex items-center justify-between gap-2 mb-4 mt-2">
              <div className="min-w-0">
                {competition.author && <div className="text-[11px] text-slate-400 mb-0.5">فكرة: {competition.author}</div>}
                <div className="flex items-center flex-wrap gap-2 min-w-0">
                  <h2 className="text-lg font-bold text-slate-800 truncate">{competition.name}</h2>
                  {(competition.levels || []).map((lv) => <Badge key={lv} tone="brand">{lv}</Badge>)}
                </div>
                <Trace item={competition} className="mt-1" />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => { setForm({ ...competition, levels: competition.levels || [], tools: competition.tools || [], photos: competition.photos || [] }); setModal('editCompetition'); }}
                  className="text-slate-400 hover:text-brand-700"><Pencil size={16} /></button>
                {isAdmin && <button onClick={() => askConfirm(`حذف مسابقة «${competition.name}»؟`, () => { removeCompetition(competition.id); goto('competitions'); })}
                  className="text-slate-300 hover:text-red-500"><Trash2 size={16} /></button>}
              </div>
            </div>

            {/* أين سُوّيت. البنك مرجعٌ عابرٌ للمواسم، وهذا سجلّ تنفيذه */}
            <div className={cardCls + ' mb-3'}>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="text-sm font-semibold text-slate-700">استُخدمت في</div>
                <button className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                  onClick={() => { setForm({ compId: competition.id, ...onToday, supervisors: effectiveUser && effectiveUser.role !== 'مدير' ? [effectiveUser.id] : [], helper: '' }); setModal('addRun'); }}>
                  + سجّل جمعة
                </button>
              </div>
              {(() => {
                const runs = usedIn(data, competition.id);
                return !runs.length ? (
                  <div className="text-sm text-slate-400">ما سُوّيت في أي جمعة بعد.</div>
                ) : (
                  <div className="space-y-1.5">
                    {runs.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-50 last:border-0">
                        <div className="min-w-0">
                          <div className="text-sm text-slate-700 truncate">
                            {r.programName || 'برنامج محذوف'}{r.weekName ? ` — ${r.weekName}` : ''}
                          </div>
                          {r.termKey && <div className="text-[11px] text-slate-400">{r.termKey.split('-')[0]}</div>}
                        </div>
                        <button onClick={() => askConfirm('شيل هذي الجمعة من سجلّ المسابقة؟', () => removeRun(r.id))}
                          className="text-slate-300 hover:text-red-500 shrink-0"><X size={14} /></button>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className={cardCls + ' mb-3'}>
              <div className="text-sm font-semibold text-slate-700 mb-2">فكرة المسابقة</div>
              <div className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
                {competition.idea || <span className="text-slate-400">ما تكتبت الفكرة بعد. اضغط ✏️ فوق واكتبها.</span>}
              </div>
            </div>

            <div className={cardCls + ' mb-3'}>
              <div className="text-sm font-semibold text-slate-700 mb-3">الأدوات المطلوبة</div>
              {!(competition.tools || []).length ? (
                <div className="text-sm text-slate-400">ما فيه أدوات مسجّلة.</div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {competition.tools.map((t) => (
                    <span key={t.id} className="bg-brand-50 text-brand-800 rounded-xl px-3 py-2 text-sm font-medium">
                      {t.name}{t.qty > 1 && <span className="text-brand-500 mr-1.5">×{t.qty}</span>}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className={cardCls}>
              <div className="text-sm font-semibold text-slate-700 mb-3">صور مرجعية</div>
              {!(competition.photos || []).length ? (
                <div className="text-sm text-slate-400">ما فيه صور. أضفها من التعديل عشان تكون مرجعًا بصريًا.</div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {competition.photos.map((ph) => (
                    <img key={ph.id} src={photoSrc(ph)} alt="" className="w-full h-32 object-cover rounded-xl border border-slate-100" />
                  ))}
                </div>
              )}
            </div>

            {competition.participants > 0 && (
              <div className="mt-3"><InfoRow icon={UsersIcon} label="عدد المشاركين آخر مرة" value={`${competition.participants}`} /></div>
            )}
          </div>
        )}

        {/* الدوري: جدولٌ أو شجرة، ونتائجه تُكتب في مكانها */}
        {view === 'tournamentDetail' && tournament && can('النادي') && (() => {
          const p = data.programs.find((x) => x.id === tournament.programId);
          const w = (p?.weeks || []).find((x) => x.id === tournament.weekId);
          const ch = champion(tournament);
          const score = (key, side, val) => (
            <input type="number" inputMode="numeric" min="0" value={val === '' || val === undefined ? '' : val}
              onChange={(e) => setScore(tournament.id, key, side, e.target.value)}
              className="w-12 text-center bg-slate-50 border border-slate-200 rounded-lg py-1 text-sm font-bold text-slate-800" />
          );
          return (
            <div>
              <Breadcrumb items={[{ label: 'النادي', onClick: () => { setClubTab('league'); goto('competitions'); } }, { label: tournament.name }]} />
              <div className="flex items-center justify-between gap-2 mb-4 mt-2">
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <h2 className="text-lg font-bold text-slate-800 truncate">{tournament.name}</h2>
                    <Badge tone={tournament.type === CUP ? 'amber' : 'brand'}>{tournament.type === CUP ? 'الكأس' : 'الدوري'}</Badge>
                    {(tournament.levels || []).map((lv) => <Badge key={lv} tone="slate">{lv}</Badge>)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {p ? `${p.name}${w ? ` — ${w.name}` : ''}` : 'بلا برنامج'}
                    {' · '}{tournament.teams.length} فرق{tournament.players ? ` × ${tournament.players} لاعبًا` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => setForm({
                    ...tournament, levels: tournament.levels || [], teamNames: tournament.teams.map((t) => t.name),
                  }) || setModal('editTournament')} className="text-slate-400 hover:text-brand-700"><Pencil size={16} /></button>
                  {isAdmin && <button onClick={() => askConfirm(`حذف «${tournament.name}»؟`, () => { removeTournament(tournament.id); setClubTab('league'); goto('competitions'); })}
                    className="text-slate-300 hover:text-red-500"><Trash2 size={16} /></button>}
                </div>
              </div>

              {ch && (
                <div className="bg-brand-700 text-white rounded-2xl p-4 text-center mb-3">
                  <div className="text-2xl">🏆</div>
                  <div className="font-extrabold mt-1">{ch.name}</div>
                  <div className="text-[11px] text-brand-200 mt-0.5">البطل</div>
                </div>
              )}

              {tournament.type === LEAGUE ? (
                <>
                  <div className={cardCls + ' mb-3 p-0 overflow-hidden'}>
                    <div className="grid grid-cols-[1fr_2.6rem_2.6rem_2.6rem_3rem] gap-1 px-4 py-2.5 bg-slate-50 text-[11px] font-bold text-slate-400">
                      <span>الفريق</span><span className="text-center">لعب</span><span className="text-center">فاز</span>
                      <span className="text-center">فارق</span><span className="text-center">نقاط</span>
                    </div>
                    {leagueTable(tournament).map((r, i) => (
                      <div key={r.id} className={`grid grid-cols-[1fr_2.6rem_2.6rem_2.6rem_3rem] gap-1 px-4 py-2.5 text-sm border-t border-slate-50 ${i === 0 ? 'bg-brand-50 font-bold text-brand-800' : 'text-slate-700'}`}>
                        <span className="truncate">{r.name}</span>
                        <span className="text-center tabular-nums">{r.played}</span>
                        <span className="text-center tabular-nums">{r.won}</span>
                        <span className="text-center tabular-nums">{r.diff > 0 ? `+${r.diff}` : r.diff}</span>
                        <span className="text-center tabular-nums font-bold">{r.points}</span>
                      </div>
                    ))}
                  </div>
                  {(() => {
                    const legs = leagueRounds(tournament);
                    const nm = (id) => tournament.teams.find((t) => t.id === id)?.name || '';
                    return (
                      <div className={cardCls}>
                        <div className="text-sm font-semibold text-slate-700 mb-3">المباريات</div>
                        {Array.from({ length: legs }, (_, leg) => (
                          <div key={leg} className={leg ? 'mt-4' : ''}>
                            {legs > 1 && (
                              <div className="text-[11px] font-bold text-slate-400 mb-2">الجولة {ROUND_ORD[leg] || leg + 1}</div>
                            )}
                            <div className="space-y-2">
                              {leagueFixtures(tournament.teams, legs).filter((fx) => fx.leg === leg).map((fx) => {
                                const m = matchOf(tournament, fx) || {};
                                return (
                                  <div key={`${fx.aId}-${fx.bId}-${fx.leg}`} className="flex items-center gap-2 bg-slate-50 rounded-xl px-3 py-2">
                                    <span className="flex-1 text-sm text-slate-700 truncate text-left">{nm(fx.aId)}</span>
                                    {score(fx, 'a', m.aScore)}
                                    <span className="text-slate-300 text-xs">×</span>
                                    {score(fx, 'b', m.bScore)}
                                    <span className="flex-1 text-sm text-slate-700 truncate">{nm(fx.bId)}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                        {/* الوقت يُعرف أثناء اليوم لا قبله، فالجولة تُزاد حين يتّسع */}
                        {tournament.teams.length > 1 && (
                          <div className="flex gap-2 mt-4">
                            {legs < LEAGUE_ROUNDS_MAX && (
                              <button className={btnGhostBox + ' flex-1'}
                                onClick={() => save({ ...data, tournaments: data.tournaments.map((t) => (t.id === tournament.id ? addRound(t) : t)) })}>
                                <Plus size={15} /> جولة
                              </button>
                            )}
                            {canDropRound(tournament) && (
                              <button className={btnGhost + ' shrink-0'}
                                onClick={() => save({ ...data, tournaments: data.tournaments.map((t) => (t.id === tournament.id ? dropRound(t) : t)) })}>
                                شِل الجولة {ROUND_ORD[legs - 1] || legs}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </>
              ) : (
                <div className="space-y-3">
                  {cupBracket(tournament).rounds.map((rd) => (
                    <div key={rd.name} className={cardCls}>
                      <div className="text-sm font-semibold text-slate-700 mb-3">{rd.name}</div>
                      <div className="space-y-2">
                        {rd.games.map((g) => (
                          <div key={`${g.round}-${g.slot}`} className="bg-slate-50 rounded-xl px-3 py-2">
                            {g.bye ? (
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-bold text-slate-700">{g.aName || g.bName}</span>
                                <span className="text-[11px] text-slate-400">يعبر بلا مباراة</span>
                              </div>
                            ) : !g.aId || !g.bId ? (
                              <div className="text-sm text-slate-400">ينتظر الدور اللي قبله</div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className={`flex-1 text-sm truncate text-left ${g.winner === g.aId ? 'font-bold text-brand-800' : 'text-slate-700'}`}>{g.aName}</span>
                                {score({ round: g.round, slot: g.slot }, 'a', g.aScore)}
                                <span className="text-slate-300 text-xs">×</span>
                                {score({ round: g.round, slot: g.slot }, 'b', g.bScore)}
                                <span className={`flex-1 text-sm truncate ${g.winner === g.bId ? 'font-bold text-brand-800' : 'text-slate-700'}`}>{g.bName}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="text-[11px] text-slate-400 px-1">التعادل ما يمرّر أحدًا — لازم تفصل النتيجة.</div>
                </div>
              )}
            </div>
          );
        })()}

        {/* سؤال اليوم: رابطه، وأجوبته مصحّحةً */}
        {view === 'questionDetail' && question && can('النادي') && (() => {
          const url = question.token ? `${location.origin}/q/${question.token}` : '';
          const tally = questionTally(question);
          const optText = (id) => (question.options || []).find((o) => o.id === id)?.text || '';
          const inDraw = drawPool(question, { pool: 'ok' }).length;
          const draws = [...(question.draws || [])].sort((a, b) => (b.at || 0) - (a.at || 0));
          const fixedQ = data.questions.find((x) => x.id === data.questionLink?.questionId) || null;
          const onFixed = fixedQ?.id === question.id;
          /** تعديلٌ على السؤال نفسه — لا على رمزه ولا حالته، فتلك لها بابها. */
          const saveQuestion = (patch) =>
            save({ ...data, questions: data.questions.map((x) => (x.id === question.id ? { ...x, ...patch } : x)) });
          return (
            <div>
              <Breadcrumb items={[{ label: 'النادي', onClick: () => { setClubTab('question'); goto('competitions'); } }, { label: 'سؤال' }]} />
              <div className="flex items-start justify-between gap-2 mb-4 mt-2">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-800">{question.text}</h2>
                  <div className="flex items-center flex-wrap gap-2 mt-1.5">
                    <Badge tone={question.open === false ? 'slate' : 'green'}>{question.open === false ? 'مقفل' : 'مفتوح'}</Badge>
                    <Badge tone="slate">{question.mode === 'choice' ? 'اختيارات' : 'جواب مفتوح'}</Badge>
                    {(question.levels || []).map((lv) => <Badge key={lv} tone="brand">{lv}</Badge>)}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => setForm({
                    ...question, levels: question.levels || [], options: question.options || [],
                    alsoOkText: (question.alsoOk || []).join('\n'), texts: question.texts || {},
                  }) || setModal('editQuestion')} className="text-slate-400 hover:text-brand-700"><Pencil size={16} /></button>
                  {isAdmin && <button onClick={() => askConfirm('حذف السؤال وأجوبته؟', () => { removeQuestion(question.id); setClubTab('question'); goto('competitions'); })}
                    className="text-slate-300 hover:text-red-500"><Trash2 size={16} /></button>}
                </div>
              </div>

              <div className={cardCls + ' mb-3'}>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="text-sm font-semibold text-slate-700">رابط الأهالي</div>
                  <button onClick={() => toggleQuestion(question.id)}
                    className={`text-xs font-semibold ${question.open === false ? 'text-green-700' : 'text-slate-400'}`}>
                    {question.open === false ? 'افتحه' : 'اقفله'}
                  </button>
                </div>
                {question.switched?.at && (
                  <div className="text-[11px] text-slate-400 mb-2">
                    {question.switched.on ? 'فتحه' : 'أقفله'} <b className="text-slate-600">{question.switched.by || 'غير معروف'}</b> {agoText(question.switched.at)}
                  </div>
                )}
                <div className="bg-slate-50 rounded-xl px-3 py-2.5 text-sm text-slate-700 break-all mb-3" dir="ltr">{url}</div>
                <div className="flex gap-2">
                  <button className={btnPrimary + ' flex-1'}
                    onClick={() => { navigator.clipboard?.writeText(url); setSavedAt(Date.now()); }}>
                    <Copy size={16} /> نسخ
                  </button>
                  <a className={btnPrimary + ' flex-1'} target="_blank" rel="noreferrer"
                    href={`https://wa.me/?text=${encodeURIComponent(`${question.text}\n${url}`)}`}>
                    <Send size={16} /> واتساب
                  </a>
                </div>
                <button className={btnGhost + ' w-full mt-1'}
                  onClick={() => { setForm({ ...question, texts: question.texts || {} }); setModal('questionTexts'); }}>
                  نصوص الصفحة
                </button>
                {question.open === false && <div className="text-[11px] text-amber-700 mt-2">مقفل — اللي يفتحه يشوف «انتهى وقت الجواب».</div>}

                {/*
                  الرابط الثابت.
                  عنوانٌ واحد للفريق يُنشر مرةً في القروب، والسؤال تحته يتبدّل
                  كل أسبوع — فلا تموت الرسالة التي أرسلتَها أول مرة، ولا تحتاج
                  أن ترسل رابطًا جديدًا كلما جدّ سؤال. ومثله رابط التسجيل تمامًا.
                */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-700">الرابط الثابت</div>
                      <div className="text-[11px] text-slate-400 mt-0.5" dir="ltr">{location.origin}/q</div>
                    </div>
                    <button
                      onClick={() => linkSet({ publicQuestionId: onFixed ? '' : question.id })}
                      className={`shrink-0 text-xs font-bold rounded-lg px-3 py-2 ${onFixed ? 'bg-brand-50 text-brand-700 border border-brand-200' : 'bg-slate-100 text-slate-600'}`}>
                      {onFixed ? 'يفتح على هذا ✓' : 'خلّه يفتح على هذا'}
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    {onFixed
                      ? 'انشر هذا العنوان مرة وحدة، وكل أسبوع بدّل السؤال اللي يفتح عليه — بلا رابط جديد.'
                      : fixedQ
                        ? `يفتح الآن على «${fixedQ.text || 'سؤال بلا نص'}».`
                        : 'ما يفتح على شيء حاليًا.'}
                  </div>
                </div>

                {/*
                  المؤقّت.
                  «أربع وعشرون ساعة» كما طُلبت، ومعها ساعةٌ وستٌّ واثنتا عشرة —
                  فالسؤال الذي يُرسل قبل اللقاء بساعة ليس كالذي يُترك ليومين.
                  والإقفال يقع عند الخادم لا في الصفحة وحدها.
                */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="text-[13px] font-semibold text-slate-700 mb-2">المؤقّت</div>
                  <div className="flex flex-wrap gap-2">
                    {[[1, 'ساعة'], [6, '٦ ساعات'], [12, '١٢ ساعة'], [24, '٢٤ ساعة'], [48, 'يومين']].map(([h, lb]) => (
                      <button key={h} type="button"
                        onClick={() => linkSet({ questionId: question.id, closesAt: Date.now() + h * 3600000 })}
                        className="text-xs font-semibold border border-slate-200 text-slate-600 rounded-lg px-3 py-2">
                        {lb}
                      </button>
                    ))}
                    {question.closesAt > 0 && (
                      <button type="button"
                        onClick={() => linkSet({ questionId: question.id, closesAt: 0 })}
                        className="text-xs font-semibold border border-red-200 text-red-600 rounded-lg px-3 py-2">
                        شِل المؤقّت
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-2">
                    {!question.closesAt ? 'بلا مؤقّت — يبقى مفتوحًا حتى تقفله بيدك.'
                      : question.closesAt <= Date.now() ? 'انتهى وقته.'
                        : `يقفل ${new Date(question.closesAt).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' })}.`}
                  </div>
                </div>

                {/*
                  وبعد الجواب: بابٌ إلى التسجيل.
                  السؤال يجمع الأهالي، والتسجيل هو المقصود — فمن جاوب وجد
                  الطريق أمامه بدل «شكرًا لك» وباب مغلق.
                */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="text-[13px] font-semibold text-slate-700 mb-2">بعد الجواب</div>
                  <select className={inputCls} value={question.thenProgramId || ''}
                    onChange={(e) => saveQuestion({ thenProgramId: e.target.value })}>
                    <option value="">ما فيه — يشوف «شكرًا لك» وخلاص</option>
                    {data.programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        سجّله في «{p.name}»{p.signup?.enabled ? '' : ' (تسجيله مقفل)'}
                      </option>
                    ))}
                  </select>
                  {question.thenProgramId && (
                    <div className="mt-3">
                      <Toggle label="يحوّله على طول"
                        hint={question.thenAuto !== false
                          ? 'يقرأ «شكرًا لك» لحظتين، ثم تفتح له صفحة التسجيل من نفسها. وأكثر الناس ما يضغط زرًّا.'
                          : 'يشوف زرًّا يضغطه لو حبّ — ومن ما ضغطه راح ولا سجّل.'}
                        on={question.thenAuto !== false}
                        onChange={(v) => saveQuestion({ thenAuto: v })} />
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400 mt-2">
                    ما يصير شيءٌ من هذا إلا إذا كان تسجيل البرنامج مفتوحًا فعلًا — فما نرسل أحدًا لباب مقفول.
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 mb-3">
                {[['جاوبوا', tally.total, 'text-slate-800'], ['صح', tally.ok, 'text-green-700'],
                  ['خطأ', tally.no, 'text-red-700'], ['راجعها', tally.check, 'text-amber-700']].map(([lb, v, cl]) => (
                  <div key={lb} className="bg-white rounded-2xl border border-slate-100 p-3 text-center">
                    <div className={`text-xl font-extrabold tabular-nums ${cl}`}>{v}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{lb}</div>
                  </div>
                ))}
              </div>

              {/* القرعة: تُسحب أمام الأولاد، وتبقى مكتوبة بعدها */}
              <div className={cardCls + ' mb-3'}>
                <button className={btnPrimary + ' w-full'} disabled={!(question.answers || []).length}
                  onClick={() => { setForm({ pool: 'ok', count: 1, skipPast: false }); setModal('draw'); }}>
                  🎲 اسحب فائزًا
                </button>
                <div className="text-[11px] text-slate-400 text-center mt-2">
                  {inDraw ? `${inDraw} اسمًا داخل القرعة.` : 'ما جاوب أحدٌ صح بعد.'}
                </div>
                {draws.length > 0 && (
                  <div className="mt-4">
                    <div className="text-sm font-semibold text-slate-700 mb-1">سجلّ القرعة</div>
                    <div className="divide-y divide-slate-100">
                      {draws.map((d) => (
                        <div key={d.id} className="py-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="text-sm font-extrabold text-slate-800 truncate">{(d.winners || []).join(' · ') || '—'}</div>
                            <div className="text-[10px] text-slate-400 shrink-0">
                              {agoText(d.at)} · من {d.poolSize}{d.by ? ` · سحبها ${d.by}` : ''}
                            </div>
                          </div>
                          {/* ومن نُودي فما جاء يبقى مكتوبًا: به يُعرف لماذا تبدّل الاسم */}
                          {(d.absent || []).length > 0 && (
                            <div className="text-[10.5px] text-slate-400 mt-0.5 leading-6">
                              غاب فنزل بدله: {d.absent.join(' · ')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-2">السجلّ يتراكم ولا يُمحى.</div>
                  </div>
                )}
              </div>

              <div className={cardCls}>
                <div className="text-sm font-semibold text-slate-700 mb-3">الأجوبة</div>
                {!(question.answers || []).length ? (
                  <div className="text-sm text-slate-400">ما وصل جواب بعد.</div>
                ) : (
                  <div className="space-y-2">
                    {[...question.answers].sort((a, b) => (b.at || 0) - (a.at || 0)).map((a) => {
                      const v = answerVerdict(question, a);
                      const tone = v === 'ok' ? 'text-green-700' : v === 'no' ? 'text-red-700' : 'text-amber-700';
                      return (
                        <div key={a.id} className="flex items-center gap-2 bg-slate-50 rounded-xl px-3 py-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-slate-800 truncate">{a.student}</div>
                            <div className="text-xs text-slate-500 truncate">
                              {question.mode === 'choice' ? optText(a.optionId) : a.text}
                            </div>
                          </div>
                          <span className={`text-sm font-bold shrink-0 ${tone}`}>
                            {v === 'ok' ? '✓' : v === 'no' ? '✗' : 'راجعها'}
                          </span>
                          <div className="flex gap-1 shrink-0">
                            <button onClick={() => markAnswer(question.id, a.id, 'ok')}
                              className={`w-7 h-7 rounded-lg text-xs font-bold ${a.mark === 'ok' ? 'bg-green-600 text-white' : 'bg-white border border-slate-200 text-slate-400'}`}>✓</button>
                            <button onClick={() => markAnswer(question.id, a.id, 'no')}
                              className={`w-7 h-7 rounded-lg text-xs font-bold ${a.mark === 'no' ? 'bg-red-600 text-white' : 'bg-white border border-slate-200 text-slate-400'}`}>✗</button>
                            {isAdmin && <button onClick={() => askConfirm(`حذف جواب «${a.student}»؟`, () => removeAnswer(question.id, a.id))}
                              className="w-7 h-7 rounded-lg text-slate-300 hover:text-red-500"><X size={13} className="mx-auto" /></button>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {tally.check > 0 && (
                  <div className="text-[11px] text-slate-400 mt-3">
                    «راجعها» تعني إن الجواب قريبٌ من الصحيح وما طابقه — فما يُحسب خطأً حتى تحكم أنت.
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {view === 'khayr' && canKhayr && (
          <div>
            <h2 className="text-xl font-extrabold text-slate-800">خيركم</h2>
            <div className="text-sm text-slate-400 mb-5 mt-1">
              التسميع والمتابعة — {say(khayr.students.length, 'student')}
            </div>
            <Tabs
              tabs={[{ id: 'report', label: 'التقرير' }, { id: 'sessions', label: 'الجلسات' }, { id: 'students', label: 'الطلاب' }]}
              value={khayrTab} onChange={setKhayrTab} />

            {khayrTab === 'report' && (
              <div>
                <FilterChips
                  options={[
                    { id: 'term', label: 'هذا الموسم', count: termKhayrSessions.length },
                    { id: 'all', label: 'كل المواسم', count: khayr.sessions.length },
                  ]}
                  value={khayrScope} onChange={setKhayrScope} />
                <div className="h-4" />
                {!khayr.students.length ? (
                  <div className={emptyCls}>ما فيه طلاب بعد. أضفهم من تبويب «الطلاب».</div>
                ) : (
                  <>
                    <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto">
                      <table className="w-full text-sm min-w-[560px]">
                        <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
                          <th className="text-right px-4 py-3 font-medium">الطالب</th>
                          <th className="text-right px-3 py-3 font-medium">المحفوظ</th>
                          <th className="text-right px-3 py-3 font-medium">دورات</th>
                          <th className="text-right px-3 py-3 font-medium">متراكم</th>
                          <th className="text-right px-3 py-3 font-medium">حضور</th>
                          <th className="text-right px-3 py-3 font-medium">غياب</th>
                          <th className="text-right px-3 py-3 font-medium">مراجعة</th>
                          <th className="text-right px-3 py-3 font-medium">تثبيت</th>
                          <th className="text-right px-3 py-3 font-medium">حفظ</th>
                        </tr></thead>
                        <tbody>
                          {khayrRows(khayr.students, scopedKhayrSessions, khayr.sessions).map((r) => (
                            <tr key={r.student.id} className="border-t border-slate-50">
                              <td className="px-4 py-3 font-semibold text-slate-800" data-testid={`span-${r.student.id}`}>{r.student.name}{spanText(r.span) && <div className="text-[11px] font-normal text-slate-400 leading-4 mt-0.5 max-w-[150px]">حفظ: {spanText(r.span)}</div>}</td>
                              <td className="px-3 py-3 text-slate-700 leading-5" data-testid={`mem-${r.student.id}`}>{r.mem ? <>{r.mem.text}<div className="text-slate-400 text-[11px]">{r.mem.pages} وجهًا</div></> : <span className="text-slate-300">—</span>}</td>
                              <td className="px-3 py-3 text-slate-600 whitespace-nowrap">{r.mem ? <>{r.mem.cycles}{r.mem.curPercent > 0 && <span className="text-slate-400 text-xs"> + {r.mem.curPercent}٪</span>}</> : <span className="text-slate-300">—</span>}</td>
                              <td className={`px-3 py-3 font-bold ${r.carry > 0 ? 'text-amber-600' : 'text-green-600'}`}>{r.carry}</td>
                              <td className="px-3 py-3 text-slate-600 leading-5">{r.attended}{r.percent != null && <div className={`text-[11px] font-semibold ${r.percent < 70 ? 'text-amber-600' : 'text-green-600'}`} data-testid={`pct-${r.student.id}`}>{r.percent}٪</div>}</td>
                              <td className="px-3 py-3 text-slate-400">{r.absent}</td>
                              <td className="px-3 py-3 text-slate-600">{r.review}</td>
                              <td className="px-3 py-3 text-slate-600">{r.tathbit}</td>
                              <td className="px-3 py-3 text-slate-600">{r.hifz}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-2 leading-6">
                      الأوجه عن {khayrScope === 'all' ? 'كل المواسم' : 'هذا الموسم'}، والمتراكم دَين قائم ما يتصفّر بانتهاء الترم.
                    </div>
                    <button className={btnPrimary + ' w-full mt-3'} onClick={shareKhayrReport}>
                      <Copy size={16} /> نسخ التقرير
                    </button>
                    {/*
                      ورقتان لا واحدة: المختصرُ يُرفع لمن فوقك — أعدادٌ ونسبةٌ
                      ولا أسماءَ إلا الأعلى حفظًا ومن عليه متراكم — والكاملُ
                      لك أنت: كلُّ طالبٍ بسطره كما في الجدول أعلاه.
                    */}
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <button className={btnGhostBox + ' disabled:opacity-40'} disabled={!!khayrBusy} onClick={() => khayrSheet('brief')}>
                        <FileText size={16} /> {khayrBusy === 'brief' ? 'نجهّزها…' : 'ورقة مختصرة'}
                      </button>
                      <button className={btnGhostBox + ' disabled:opacity-40'} disabled={!!khayrBusy} onClick={() => khayrSheet('full')}>
                        <FileText size={16} /> {khayrBusy === 'full' ? 'نجهّزها…' : 'ورقة كاملة'}
                      </button>
                    </div>
                    {khayrMsg && <div className="text-xs text-brand-700 text-center mt-2">{khayrMsg}</div>}
                  </>
                )}
              </div>
            )}

            {khayrTab === 'sessions' && (
              <div>
                {editKhayr && (
                  <button className={btnPrimary + ' w-full mb-4'}
                    onClick={() => { setForm({ date: '' }); setModal('khayrSessionNew'); }}>
                    <Plus size={16} /> جلسة جديدة
                  </button>
                )}
                {!termKhayrSessions.length ? (
                  <div className={emptyCls}>ما فيه جلسات في هذا الموسم بعد.</div>
                ) : (
                  <div className="space-y-2.5">
                    {[...termKhayrSessions].sort((a, b) => String(b.date).localeCompare(String(a.date))).map((se) => {
                      const done = Object.keys(se.entries || {}).length;
                      return (
                        <button key={se.id} onClick={() => { setSelectedKhayrSessionId(se.id); goto('khayrSession'); }}
                          className="w-full bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3 text-right hover:shadow-md transition-shadow">
                          <span className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><CalendarDays size={20} /></span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-bold text-slate-800">{se.date}</span>
                            <span className="block text-xs text-slate-400 mt-0.5">سُجّل {done} من {khayr.students.length}</span>
                          </span>
                          <ChevronLeft size={18} className="text-slate-300 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {khayrTab === 'students' && (
              <div>
                {editKhayr && (
                  <button className={btnPrimary + ' w-full mb-4'}
                    onClick={() => { setForm({ review: '', tathbit: '', hifz: '', reviewUnit: 'parts', memUnit: 'parts', memTarget: 3 }); setModal('khayrStudent'); }}>
                    <Plus size={16} /> طالب جديد
                  </button>
                )}
                {!khayr.students.length ? (
                  <div className={emptyCls}>ما فيه طلاب بعد. أضف أول طالب.</div>
                ) : (
                  <div className="space-y-2.5">
                    {khayr.students.map((st) => {
                      const linked = data.users.find((u) => u.id === st.userId);
                      const stop = stopText(stopsOf(st, khayr.sessions).hifz);
                      const cyc = reviewCycles(st, khayr.sessions);
                      const drift = cycleDrift(st);
                      return (
                        <div key={st.id} className="bg-white rounded-2xl border border-slate-100 p-4">
                          <div className="flex items-start gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="font-bold text-slate-800">{st.name}</div>
                              {/* موضعه أول ما يُقرأ: هذا اللي يحتاجه الشيخ كل جلسة */}
                              {stop && <div className="text-[11px] text-brand-700 font-semibold mt-0.5">وصل إلى: {stop}</div>}
                              {memRangeText(st) && (
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  محفوظه: {memRangeText(st)} · {partsText(cyc.total)}
                                </div>
                              )}
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                الورد: مراجعة {partsText(st.wird?.review || 0)} · تثبيت {st.wird?.tathbit || 0} · حفظ {st.wird?.hifz || 0}
                              </div>
                              {can('المستخدمون والصلاحيات') && (
                                <div className="mt-1.5">
                                  {linked
                                    ? <Badge tone="brand">مرتبط بحساب: {linked.name}</Badge>
                                    : <Badge tone="slate">بلا حساب</Badge>}
                                </div>
                              )}
                              <Trace item={st} className="mt-1.5" />
                            </div>
                            {editKhayr && (
                              <>
                                <button onClick={() => { setForm(khayrStudentForm(st)); setModal('khayrStudent'); }}
                                  className="text-slate-400 hover:text-brand-700 shrink-0"><Pencil size={16} /></button>
                                <button onClick={() => askConfirm(`حذف «${st.name}» وكل تسميعه؟`, () => removeKhayrStudent(st.id))}
                                  className="text-slate-300 hover:text-red-500 shrink-0"><Trash2 size={16} /></button>
                              </>
                            )}
                          </div>

                          {/* الدورة تتجمّع من نفسها: ما نطلب من الشيخ يعلّم بدايتها ولا نهايتها */}
                          {cyc.total > 0 && (
                            <div className="mt-3 pt-3 border-t border-slate-100">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-xs font-bold text-slate-700">الدورة الحالية</span>
                                <span className="text-[11px] text-slate-400">
                                  {cyc.current.marks.length ? `${cyc.current.marks.length} جلسة` : 'ما بدأت'}
                                  {cyc.done.length ? ` · اكتملت ${cyc.done.length}` : ''}
                                </span>
                              </div>
                              <CycleBar total={cyc.total} done={cyc.current.pages} />
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-green-700">
                                  {cyc.current.pages} من {cyc.total} وجه · {Math.round((cyc.current.pages / cyc.total) * 100)}%
                                </span>
                                <span className="text-slate-400">باقٍ {cyc.total - cyc.current.pages} وجهًا</span>
                              </div>

                              {/* الانزلاق: يسمّع نفس القدر كل جلسة ويبدو منضبطًا، والدورة تطول */}
                              {drift && !drift.ok && (
                                <div className="mt-2.5 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
                                  <div className="text-[11.5px] font-bold text-amber-800">
                                    دورته صارت {drift.need} جلسة — وهدفكم {drift.target}
                                  </div>
                                  <div className="text-[11px] text-amber-700 mt-1 leading-relaxed">
                                    ارفع ورد المراجعة إلى <b>{partsText(drift.suggest)}</b>. المحفوظ يكبر كل أسبوع
                                    والورد ثابت، فالدورة تطول من نفسها وما أحد ينتبه.
                                  </div>
                                </div>
                              )}
                              {drift?.ok && (
                                <div className="text-[11px] text-green-700 mt-2">
                                  ✓ بورده الحالي يمرّ على محفوظه في {drift.need} جلسة — وهدفكم {drift.target}.
                                </div>
                              )}

                              {cyc.done.length > 0 && (
                                <details className="mt-2.5">
                                  <summary className="text-[11px] text-slate-500 cursor-pointer font-semibold">
                                    الدورات المكتملة ({cyc.done.length})
                                  </summary>
                                  <div className="mt-1.5 space-y-1">
                                    {[...cyc.done].reverse().map((c, i) => (
                                      <div key={i} className="flex items-center justify-between gap-2 text-[11px] border-t border-slate-50 pt-1.5">
                                        <span className="text-slate-500 min-w-0 truncate">
                                          {c.pages} وجهًا · {c.marks.map((m) => m.pages).join(' + ')}
                                        </span>
                                        <Badge tone={c.marks.length <= cycleTarget(st) ? 'green' : 'amber'}>
                                          {c.marks.length} جلسة
                                        </Badge>
                                      </div>
                                    ))}
                                  </div>
                                </details>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {view === 'khayrSession' && canKhayr && khayrSession && (
          <div>
            <Breadcrumb items={[{ label: 'خيركم', onClick: () => { setKhayrTab('sessions'); goto('khayr'); } }, { label: khayrSession.date }]} />
            <div className="flex items-center gap-2 mb-1 mt-2">
              <h2 className="text-lg font-bold text-slate-800">جلسة {khayrSession.date}</h2>
              {editKhayr && (
                <button onClick={() => askConfirm(`حذف جلسة ${khayrSession.date} وكل تسميعها؟`, () => removeKhayrSession(khayrSession.id))}
                  className="text-slate-300 hover:text-red-500"><Trash2 size={15} /></button>
              )}
            </div>
            <div className="text-sm text-slate-400 mb-5">
              {editKhayr ? 'اضغط اسم الطالب وسجّل تسميعه.' : 'للقراءة فقط.'}
            </div>
            {!khayr.students.length ? (
              <div className={emptyCls}>ما فيه طلاب بعد. أضفهم من تبويب «الطلاب».</div>
            ) : (
              <div className="space-y-2.5">
                {/*
                  جدولٌ لا بطاقات.

                  كانت البطاقةُ لكل طالب، فتقرأ أرقامَ الثلاثة في سطرٍ متّصل
                  («مراجعة 11 · تثبيت 4 · حفظ 3») وتقارنها بغيرها بالعين. وطلب
                  صاحبُ التطبيق جدولًا: الأعمدةُ فوق مرةً واحدة، والأسماءُ
                  تحتها — فالعمودُ الواحد يُقرأ نازلًا، ويبين من قصّر في نظرة.
                */}
                <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                  <table className="w-full text-right" style={{ tableLayout: 'fixed' }}>
                    <thead>
                      <tr className="bg-slate-50 text-slate-400 text-[10.5px] font-extrabold">
                        <th className="px-2 py-2" style={{ width: '30%' }}>الطالب</th>
                        {PARTS.map((p) => (
                          <th key={p.id} className="px-1 py-2 text-center" style={{ width: '14%' }}>{p.label}</th>
                        ))}
                        <th className="px-2 py-2" style={{ width: '28%' }}>الملاحظات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {khayr.students.map((st) => {
                        const entry = khayrSession.entries?.[st.id];
                        const before = carryBefore(st, khayrSession);
                        const after = carryAfter(before, entry, st.wird?.hifz);
                        const note = String(entry?.note || '').trim();
                        const stop = stopText(stopsOf(st, khayr.sessions).hifz);
                        return (
                          <tr key={st.id} className="border-t border-slate-50 align-middle">
                            <td className="px-2 py-2 overflow-hidden">
                              {/* يُفتح للمشاهد أيضًا: التفاصيل داخله، والمنع في النافذة لا في بابها */}
                              <button className="text-right w-full"
                                onClick={() => { setForm(khayrEntryForm(st, khayrSession)); setModal('khayrEntry'); }}>
                                <span className="block text-[12.5px] font-extrabold text-slate-800 truncate underline decoration-slate-200 underline-offset-4">
                                  {st.name}
                                </span>
                              </button>
                              {/* والمتراكمُ تحت اسمه: دَينُ الحفظ يُعرف بنظرةٍ بلا فتح */}
                              {entry && (
                                <span className={`inline-block text-[9px] font-extrabold rounded px-1.5 py-px mt-1 ${
                                  entry.present === false || after > before ? 'bg-red-50 text-red-700'
                                    : after > 0 ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}`}>
                                  متراكم {after}
                                </span>
                              )}
                            </td>
                            {!entry ? (
                              // ومن لم يُسجَّل بعدُ يُقال فيه ذلك: صفرٌ في خانته يُقرأ «حضر وما سمّع»
                              <td colSpan={4} className="px-2 py-2 text-[11px] text-slate-300">
                                ما سُجّل بعد{stop && <span className="text-brand-700 font-semibold"> · وصل إلى {stop}</span>}
                              </td>
                            ) : entry.present === false ? (
                              <>
                                <td colSpan={3} className="px-1 py-2 text-center text-[11.5px]">
                                  <span className="text-red-700 font-extrabold">غائب</span>
                                  {Number(entry.due || 0) > 0 && <span className="text-slate-300"> · حُمّل {Number(entry.due)}</span>}
                                </td>
                                <td className="px-2 py-2 text-[11.5px] text-slate-500 truncate">{note || <span className="text-slate-300">—</span>}</td>
                              </>
                            ) : (
                              <>
                                {PARTS.map((p) => {
                                  // `pagesOf` تجمع المدى الثاني، فالجدول يقول ما تقوله بقية الشاشات
                                  const n = pagesOf(entry, p.id);
                                  return (
                                    <td key={p.id} className={`px-1 py-2 text-center text-[13.5px] font-extrabold ${n ? 'text-slate-700' : 'text-slate-300'}`}>
                                      {n || '—'}
                                    </td>
                                  );
                                })}
                                <td className="px-2 py-2 text-[11.5px] text-slate-500 truncate">{note || <span className="text-slate-300">—</span>}</td>
                              </>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="text-[10.5px] text-slate-400 px-3 py-2 bg-slate-50/60 border-t border-slate-50 leading-6">
                    الأرقام أوجهٌ سمّعها اليوم · والمتراكم دَينُ الحفظ. واضغط الاسم لتفتح تسميعه.
                  </div>
                </div>
                {/*
                  تقريرُ الجلسة من الجلسة نفسها: الشيخ يُنهي التسميع وهو فيها،
                  فما يُخرجه يكون في يده لا في شاشةٍ أخرى يبحث عنها.
                */}
                <div className="pt-2 space-y-2">
                  <button className={btnPrimary + ' w-full'} onClick={shareKhayrSession}>
                    <Send size={16} /> مشاركة تقرير الجلسة
                  </button>
                  <button className={btnGhostBox + ' w-full disabled:opacity-40'}
                    disabled={!!khayrBusy} onClick={() => khayrSheet('session')}>
                    <FileText size={16} /> {khayrBusy === 'session' ? 'نجهّز الورقة…' : 'ورقة الجلسة PDF'}
                  </button>
                  {khayrMsg && <div className="text-xs text-brand-700 text-center">{khayrMsg}</div>}
                </div>
              </div>
            )}
          </div>
        )}

        {view === 'daily' && myDailyStudent && (
          <DailyTasmee
            sessions={(data.daily?.sessions || []).filter((x) => x.userId === currentUser?.id)}
            onSave={addDaily} onBack={() => goto('home')}
            asr={{
              check: () => api('asr_info', { token: sess.current.token }),
              run: (audio: string) => api('asr', { token: sess.current.token, audio }),
            }} />
        )}

        {view === 'khayrMe' && myKhayrStudent && (() => {
          const scoped = khayrScope === 'all' ? khayr.sessions : termKhayrSessions;
          const t = studentTotals(myKhayrStudent, scoped);
          const carry = studentTotals(myKhayrStudent, khayr.sessions).carry;
          const log = studentSessions(myKhayrStudent, scoped);
          return (
            <div>
              <Breadcrumb items={[{ label: 'الرئيسية', onClick: () => goto('home') }, { label: 'خيركم' }]} />
              <h2 className="text-xl font-extrabold text-slate-800 mt-2">سجلّي في خيركم</h2>
              <div className="text-sm text-slate-400 mb-4 mt-1">
                {khayrScope === 'all' ? 'كل المواسم' : `الترم ${data.currentTerm} ${data.currentYear} هـ`}
              </div>
              <FilterChips
                options={[
                  { id: 'term', label: 'هذا الموسم', count: termKhayrSessions.length },
                  { id: 'all', label: 'كل المواسم', count: khayr.sessions.length },
                ]}
                value={khayrScope} onChange={setKhayrScope} />
              <div className="grid grid-cols-2 gap-3 my-4">
                <MiniStat label="يوم حضور" value={t.attended} icon={CalendarDays} />
                <MiniStat label="أوجه متراكمة" value={carry} icon={AlertTriangle} tone={carry > 0 ? 'red' : 'green'} />
                <MiniStat label="وجه حفظ" value={t.hifz} icon={BookMarked} />
                <MiniStat label="وجه مراجعة" value={t.review} icon={RotateCcw} />
              </div>

              {/* دورته يشوفها كما يشوفها شيخه — نفس الرقم، بلا تعديل */}
              {(() => {
                const cyc = reviewCycles(myKhayrStudent, khayr.sessions);
                if (!cyc.total) return null;
                return (
                  <div className={cardCls + ' mb-4'}>
                    <div className="flex items-baseline justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-slate-700">دورة مراجعتك</span>
                      <span className="text-[11px] text-slate-400">
                        {memRangeText(myKhayrStudent)} · {partsText(cyc.total)}
                      </span>
                    </div>
                    <CycleBar total={cyc.total} done={cyc.current.pages} />
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-green-700">
                        {cyc.current.pages} من {cyc.total} وجه · {Math.round((cyc.current.pages / cyc.total) * 100)}%
                      </span>
                      <span className="text-slate-400">
                        باقٍ {cyc.total - cyc.current.pages} وجهًا
                        {cyc.done.length ? ` · أتممت ${cyc.done.length} دورة` : ''}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className={cardCls}>
                <div className="text-sm font-semibold text-slate-700 mb-3">آخر الجلسات</div>
                {!log.length ? (
                  <div className="text-sm text-slate-400">ما فيه جلسات مسجّلة لك بعد.</div>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {log.map(({ session: se, entry }) => (
                      <div key={se.id} className="py-3 first:pt-0 last:pb-0">
                        <div className="text-xs text-slate-400 mb-1">{se.date}</div>
                        {entry.present === false ? (
                          <div className="text-sm text-slate-400">
                            غائب{Number(entry.due || 0) > 0 ? ` · تراكم عليك ${entry.due} وجهًا` : ''}
                          </div>
                        ) : (
                          PARTS.map((p) => {
                            const pages = Number(entry[p.id]?.pages || 0);
                            const txt = rangeText(entry[p.id]);
                            if (!pages && !txt) return null;
                            return (
                              <div key={p.id} className="text-sm text-slate-600 leading-7">
                                <span className="font-bold text-brand-700">{p.label}</span>
                                {txt ? ` ${txt}` : ''}{pages ? ` · ${pages} وجهًا` : ''}
                              </div>
                            );
                          })
                        )}
                        {entry.note && <div className="bg-slate-50 rounded-xl px-3 py-2 text-xs text-slate-500 mt-2 leading-6">{entry.note}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-3 text-center">للقراءة فقط — الشيخ وحده يسجّل التسميع.</div>
            </div>
          );
        })()}

        {view === 'trips' && canTrips && (() => {
          const listed = participantOnly ? openMine : tripsInScope;
          const income = listed.reduce((n, t) => n + tripIncome(t), 0);
          const spent = listed.reduce((n, t) => n + tripExpenses(t), 0);
          const net = income - spent;
          return (
          <div>
            <div className="flex items-center justify-between mb-1 gap-3">
              <h3 className="font-bold text-slate-700">السفرات</h3>
              {can('السفرات') && <button className={btnPrimary} onClick={() => { setForm({}); setModal('addTrip'); }}><Plus size={16} /> سفرة جديدة</button>}
            </div>
            <div className="text-sm text-slate-400 mb-4">إيرادات ومصروفات كل سفرة على حدة - مستقلة عن فيض</div>

            {!participantOnly && (
            <FilterChips
              options={[
                { id: 'term', label: `الترم ${data.currentTerm} ${data.currentYear} هـ`, count: data.trips.filter((t) => t.termKey === termKey).length },
                { id: 'all', label: 'كل المواسم', count: data.trips.length },
                ...(data.trips.some((t) => !t.termKey)
                  ? [{ id: 'none', label: 'بلا موسم', count: data.trips.filter((t) => !t.termKey).length }] : []),
              ]}
              value={tripScope} onChange={setTripScope} />
            )}

            {/* الصافي كلمة قبل أن يكون رقمًا: فائض أو عجز */}
            <div className="grid grid-cols-3 gap-2 my-4">
              <MiniStat label="الإيرادات" value={fmt(income)} icon={TrendingUp} tone="green" />
              <MiniStat label="المصروفات" value={fmt(spent)} icon={TrendingDown} tone="red" />
              <MiniStat label={net < 0 ? 'عجز' : 'فائض'} value={fmt(Math.abs(net))} icon={Wallet} tone={net < 0 ? 'red' : 'green'} />
            </div>

            {tripScope === 'none' && listed.length > 0 && (
              <button className="w-full text-right bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-4 text-sm text-amber-900"
                onClick={() => save({ ...data, trips: data.trips.map((t) => (t.termKey ? t : { ...t, termKey })) })}>
                حدّد موسم هذي السفرات كلها: <b>الترم {data.currentTerm} {data.currentYear} هـ</b>
              </button>
            )}

            {listed.length === 0 ? (
              <div className={emptyCls}>{participantOnly ? 'ما فيه سفرة مفتوحة الآن.' : data.trips.length === 0 ? 'لا توجد سفرات بعد. أضف أول سفرة.' : 'ما فيه سفرات في هذا النطاق.'}</div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto">
                <table className="w-full text-sm min-w-[620px]">
                  <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
                    <th className="text-right px-4 py-3 font-medium">اسم السفرة</th>
                    <th className="text-right px-4 py-3 font-medium">التاريخ</th>
                    <th className="text-right px-4 py-3 font-medium">الإيرادات</th>
                    <th className="text-right px-4 py-3 font-medium">المصروفات</th>
                    <th className="text-right px-4 py-3 font-medium">الصافي</th>
                    <th className="text-right px-4 py-3 font-medium"></th>
                  </tr></thead>
                  <tbody>
                    {listed.map((t) => (
                      <tr key={t.id} className="border-t border-slate-50 hover:bg-slate-50/50 cursor-pointer" onClick={() => { setSelectedTripId(t.id); goto('tripDetail'); }}>
                        <td className="px-4 py-3 font-semibold text-slate-800">{t.name}{t.closed && <span className="mr-2 text-[10px] font-bold bg-slate-100 text-slate-500 rounded px-1.5 py-0.5 align-middle">مقفلة</span>}</td>
                        <td className="px-4 py-3 text-slate-500">{t.date || '-'}</td>
                        <td className="px-4 py-3 text-green-600">{fmt(tripIncome(t))} ر.س</td>
                        <td className="px-4 py-3 text-red-500">{fmt(tripExpenses(t))} ر.س</td>
                        <td className={`px-4 py-3 font-semibold ${tripNet(t) >= 0 ? 'text-slate-800' : 'text-red-600'}`}>{fmt(tripNet(t))} ر.س</td>
                        <td className="px-4 py-3 text-left"><ChevronLeft size={16} className="text-slate-300" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          );
        })()}

        {view === 'tripDetail' && trip && (
          <div>
            <Breadcrumb items={[{ label: 'السفرات', onClick: () => goto(myOnlyTrip ? 'home' : 'trips') }, { label: trip.name }]} />
            <div className="flex items-center gap-2 mb-5 mt-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-800">{trip.name}</h2>
              {trip.closed && <span data-testid="trip-closed-badge" className="text-[11px] font-bold bg-slate-100 text-slate-500 rounded-md px-2 py-1">🔒 مقفلة</span>}
              {isAdmin && <button onClick={() => askConfirm(`حذف سفرة «${trip.name}»؟`, () => removeTrip(trip.id))} className="text-slate-300 hover:text-red-500"><Trash2 size={15} /></button>}
            </div>
            <Trace item={trip} className="-mt-3 mb-5" />
            {isAdmin && (
              <div className="flex gap-2 mb-3">
                <button type="button" data-testid="trip-lock" className="flex-1 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-700 py-2.5"
                  onClick={() => (trip.closed
                    ? patchTrip({ closed: false })
                    : askConfirm(`إقفال سفرة «${trip.name}»؟ لا يُضاف فيها ولا يُعدَّل ولا يُحذف شيء، حتى من مسؤولها، إلى أن تفتحها أنت.`, () => patchTrip({ closed: true, closedAt: Date.now() }), 'نعم، أقفلها'))}>
                  {trip.closed ? '🔓 افتح السفرة' : '🔒 أقفل السفرة'}
                </button>
                <button type="button" data-testid="trip-copy" className="flex-1 text-xs font-bold rounded-lg border border-slate-200 bg-white text-slate-700 py-2.5"
                  onClick={() => { setForm({ name: `${trip.name} (نسخة)`, date: '' }); setModal('copyTrip'); }}>
                  انسخ لسفرة جديدة
                </button>
              </div>
            )}
            {!tripEntrantOnly && (
              <div className={cardCls + ' mb-3'}>
                <div className="text-sm text-slate-500 mb-2">التاريخ (هـ)</div>
                <input className={inputCls + (trip.closed ? ' opacity-60' : '')} disabled={Boolean(trip.closed)} value={trip.date} onChange={(e) => typeTrip({ date: e.target.value })} placeholder="1447/03/01" />
              </div>
            )}

            {tripEntrantOnly ? (
              <>
                {(() => {
                  const canEnter = (trip.entrants || []).includes(effectiveUser?.id);
                  const me = tripBalances(trip).find((b) => b.name === (effectiveUser?.payerName || '').trim());
                  return (
                    <>
                      {/* حسابه هو: ما دفع وما استلم وما بقي له — وحده */}
                      {me && (
                        <TripMyAccount balance={me}
                          onReceive={!trip.closed ? (owed) => { setForm({ amount: owed > 0 ? owed : '', slip: null }); setModal('tripReceive'); } : null}
                          received={(trip.settlements || []).filter((x) => x.self)}
                          onUndo={!trip.closed ? removeTripSettlement : null} />
                      )}
                      <TripItems
                        title={canEnter ? 'مصروفاتك' : 'ما دفعتَه'} subtitle={canEnter ? 'تعدّل وتحذف ما أدخلتَه أنت.' : 'ما دُفع باسمك.'}
                        items={trip.expenseItems} tone="red"
                        onAdd={canEnter && !trip.closed ? () => {
                          setForm({ itemKey: 'expenseItems', day: currentDay(trip), cat: '', sub: '', paidBy: '' });
                          setModal('addTripItem');
                        } : null}
                        // يصحّح ما أدخله هو وحده: لو أخطأ في مبلغٍ أو دافع. وبند غيره (ولو باسمه) للقراءة فقط
                        onEdit={canEnter && !trip.closed ? openEditExpense : null}
                        onRemove={canEnter && !trip.closed ? (id) => removeTripItem('expenseItems', id) : null}
                        canTouch={(it) => it.by === effectiveUser?.id} />
                    </>
                  );
                })()}
              </>
            ) : (<>
            <div className="grid grid-cols-3 gap-2 mb-4">
              <MiniStat label="الإيراد" value={fmt(tripIncome(trip))} icon={TrendingUp} tone="green" />
              <MiniStat label="المصروفات" value={fmt(tripExpenses(trip))} icon={TrendingDown} tone="red" />
              <MiniStat label="الصافي" value={fmt(tripNet(trip))} icon={Wallet} tone={tripNet(trip) >= 0 ? 'brand' : 'red'} />
            </div>

            {tripCanWrite && <TripReport trip={trip} />}
            {!tripCanWrite && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-3 mb-3 text-xs text-amber-900 leading-6">
                المبالغ محجوبة عنك في هذه السفرة، فلا تسجّل فيها. يسجّل فيها المدير أو من اختاره مسؤولًا عنها.
              </div>
            )}
            {/* من يدير السفرة: لصاحب التطبيق وحده، والحجب في الخادم لا هنا */}
            {isAdmin ? (
              <TripManagers trip={trip} users={data.users || []} onChange={(patch) => patchTrip(patch)} />
            ) : (trip.managers || []).includes(effectiveUser?.id) && (
              <div className="bg-brand-50 border border-brand-100 rounded-xl px-3.5 py-3 mb-3 text-xs text-brand-800 leading-6">
                أنت مسؤول عن هذه السفرة: ترى كل شيء فيها وتسجّل المصروفات والتسويات. ولا ترى غيرها.
              </div>
            )}

            <TripCrew
              trip={trip}
              readOnly={!tripWrite}
              onSettle={(person, owed) => { setForm({ person, amount: owed > 0 ? owed : '', date: trip.date || '' }); setModal('tripSettle'); }}
              onAddPerson={addTripPerson}
              onRemoveSettlement={(sid) => askConfirm('حذف هذه التسوية؟', () => removeTripSettlement(sid))} />

            <div className="h-3" />

            <TripDays trip={trip} />

            <div className="h-3" />

            <TripItems
              title="المصروفات" subtitle="كل بند باسمه: أكل، سكن، مواصلات… ومن دفعه ولأي يوم"
              items={trip.expenseItems} tone="red" users={data.users || []}
              onAdd={!tripWrite ? null : () => {
                setForm({ itemKey: 'expenseItems', day: currentDay(trip), cat: '', sub: '', paidBy: '' });
                setModal('addTripItem');
              }}
              onEdit={!tripWrite ? null : openEditExpense}
              onRemove={!tripWrite ? null : (id) => removeTripItem('expenseItems', id)} />

            <div className="h-3" />

            <TripItems
              title="الإيرادات" subtitle="اشتراكات المشاركين، دعم، أي دخل للسفرة"
              items={trip.incomeItems} tone="green"
              onAdd={!tripWrite ? null : () => { setForm({ itemKey: 'incomeItems' }); setModal('addTripItem'); }}
              onRemove={!tripWrite ? null : (id) => removeTripItem('incomeItems', id)} />
            </>)}
          </div>
        )}

        {/* ------------------------------- الإعدادات ------------------------------- */}
        {view === 'settings' && (
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 mb-4">الإعدادات</h2>

            {/* المظهر فوق التبويبات: يخصّ الجهاز لا الفريق، فما ينتمي لأي تبويب */}
            <div className={cardCls + ' mb-5 flex items-center gap-3'}>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-700">المظهر</div>
                <div className="text-[11px] text-slate-400 mt-0.5">لهذا الجهاز وحده — زميلك يختار مظهره.</div>
              </div>
              <div className="flex gap-2 shrink-0">
                {[['light', 'فاتح'], ['dark', 'داكن']].map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setTheme(v)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold border ${theme === v ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <Tabs value={settingsTab} onChange={(t) => { setSettingsTab(t); setForm({}); }} tabs={[
              { id: 'users', label: 'المستخدمون والصلاحيات' },
              { id: 'terms', label: 'السنوات والفصول' },
              { id: 'signup', label: 'نموذج التسجيل' },
              { id: 'reportFields', label: 'خانات تقرير اليوم' },
              { id: 'pay', label: 'طرق الدفع' },
              { id: 'states', label: 'حالات المشتركين' },
              { id: 'trash', label: `المحذوفات${(data.trash || []).length ? ` (${data.trash.length})` : ''}` },
              { id: 'backup', label: 'النسخ الاحتياطي' },
            ]} />


            {/* ---------------------- خانات تقرير اليوم ---------------------- */}
            {/*
              الخانات بيد المدير: يضيف ويحذف ويرتّب ويجعلها إجبارية أو
              اختيارية. والافتراضُ هو الثلاث كما كانت.

              والمحذوفةُ تُطوى ولا تُمحى، لأن تقارير الأيام الماضية كُتبت فيها
              — فلو مُحيت لقُرئ ما كُتب بلا عنوانٍ يقول ما هو.
            */}
            {settingsTab === 'reportFields' && (() => {
              const live = reportFields(data);
              const gone = allReportFields(data).filter((f) => f.hidden);
              const write = (list) => save({ ...data, reportFields: list });
              const all = () => (Array.isArray(data.reportFields) && data.reportFields.length
                ? data.reportFields : defaultReportFields());
              const patch = (id, p) => write(all().map((f) => (f.id === id ? { ...f, ...p } : f)));
              const move = (id, dir) => {
                const list = [...all()];
                const i = list.findIndex((f) => f.id === id);
                const j = i + dir;
                if (i < 0 || j < 0 || j >= list.length) return;
                [list[i], list[j]] = [list[j], list[i]];
                write(list);
              };
              return (
                <div className="space-y-3">
                  <div className={cardCls}>
                    <div className="text-sm font-bold text-slate-800 mb-1">خانات تقرير اليوم</div>
                    <div className="text-xs text-slate-400 leading-6">
                      ما يكتبه كل قائد آخر يوم البرنامج. تضيف وتحذف وترتّب، وتجعل الخانة إجبارية أو اختيارية.
                      والإجبارية لا يُرسَل التقرير بدونها — ومن لا شيء عنده يكتب «لا يوجد».
                    </div>
                  </div>

                  {live.map((f, i) => (
                    <div key={f.id} className={cardCls}>
                      <div className="flex items-center gap-2 mb-3">
                        <span className="w-6 h-6 rounded-lg bg-brand-700 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">{ORDINALS_N[i] || i + 1}</span>
                        <input className={inputCls} value={f.label}
                          onChange={(e) => patch(f.id, { label: e.target.value })} placeholder="اسم الخانة" />
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex gap-1.5 flex-1">
                          {[{ v: true, l: 'إجبارية' }, { v: false, l: 'اختيارية' }].map((o) => (
                            <button key={String(o.v)} type="button" onClick={() => patch(f.id, { required: o.v })}
                              className={`flex-1 py-2 rounded-lg text-xs font-semibold border ${(f.required !== false) === o.v ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>{o.l}</button>
                          ))}
                        </div>
                        <button type="button" onClick={() => move(f.id, -1)} disabled={i === 0}
                          className="w-9 h-9 rounded-lg border border-slate-200 text-slate-500 disabled:opacity-30">↑</button>
                        <button type="button" onClick={() => move(f.id, 1)} disabled={i === live.length - 1}
                          className="w-9 h-9 rounded-lg border border-slate-200 text-slate-500 disabled:opacity-30">↓</button>
                        <button type="button" className="w-9 h-9 rounded-lg border border-slate-200 text-slate-300 hover:text-red-500 flex items-center justify-center"
                          onClick={() => askConfirm(`حذف خانة «${f.label}»؟ ما كُتب فيها في التقارير الماضية يبقى ويُقرأ.`,
                            () => patch(f.id, { hidden: true }), 'نعم، احذفها')}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}

                  <button className={btnGhostBox + ' w-full'} onClick={() => write([
                    ...all(), { id: uid(), label: 'خانة جديدة', required: true, hidden: false },
                  ])}><Plus size={16} /> خانة</button>

                  {gone.length > 0 && (
                    <div className={cardCls}>
                      <div className="text-xs font-bold text-slate-500 mb-2">خانات محذوفة</div>
                      <div className="text-[11px] text-slate-400 mb-3 leading-6">
                        ما عادت تظهر للقادة، وما كُتب فيها باقٍ في تقارير الأيام الماضية. وتقدر ترجعها.
                      </div>
                      {gone.map((f) => (
                        <div key={f.id} className="flex items-center justify-between gap-2 py-2 border-t border-slate-50">
                          <span className="text-sm text-slate-600 truncate">{f.label}</span>
                          <button className="text-[11px] font-bold text-brand-700 border border-brand-200 rounded-lg px-2.5 py-1.5"
                            onClick={() => patch(f.id, { hidden: false })}>أرجعها</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ---------------------- حدّا المستمر والمتقطع ---------------------- */}
            {settingsTab === 'states' && (() => {
              const set = (k, v) => save({ ...data, settings: { ...data.settings, [k]: Math.max(1, Number(v) || 1) } });
              const counts = stateCounts(data.students, data.programs, stOpts);
              return (
                <div className="space-y-4">
                  <div className={cardCls}>
                    <div className="text-sm font-bold text-slate-800 mb-1">متى يصير «مستمرًا»؟</div>
                    <div className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                      إذا حضر ولو مرة في آخر <b className="text-slate-600">{stOpts.near}</b> أيام من البرنامج.
                    </div>
                    <Stepper value={data.settings?.stateNear ?? NEAR} onChange={(v) => set('stateNear', v)} min={1} max={30} />
                  </div>

                  <div className={cardCls}>
                    <div className="text-sm font-bold text-slate-800 mb-1">ومتى يصير «متقطعًا»؟</div>
                    <div className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                      إذا حضر في آخر <b className="text-slate-600">{stOpts.far}</b> أيام لكن ما حضر في آخر {stOpts.near}.
                      وما حضر في السبعة كلها = <b className="text-red-600">منقطع</b>.
                    </div>
                    <Stepper value={data.settings?.stateFar ?? FAR} onChange={(v) => set('stateFar', v)} min={1} max={60} />
                  </div>

                  <div className={cardCls}>
                    <div className="text-sm font-bold text-slate-800 mb-3">على هذي الأرقام، مشتركوك اليوم</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {STATES.map((s) => (
                        <div key={s} className="rounded-xl border border-slate-100 px-3 py-2.5 flex items-center justify-between">
                          <Badge tone={TONES[s]}>{s}</Badge>
                          <span className="text-lg font-extrabold text-slate-800">{counts[s]}</span>
                        </div>
                      ))}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-3 leading-relaxed">
                      نعدّ <b className="text-slate-600">بأيام البرنامج</b> لا بالتاريخ: اللي برنامجه واقف في الإجازة
                      ما هو منقطعًا — البرنامج هو الواقف.
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* -------------------------- صندوق المحذوفات -------------------------- */}
            {settingsTab === 'trash' && (() => {
              const list = sortedTrash(data.trash);
              return (
                <div>
                  <div className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                    كل محذوف يقعد هنا {say(TRASH_DAYS, 'day')} ثم يمضي من نفسه. ترجّعه بضغطة، أو تمسحه الآن.
                  </div>
                  {!list.length ? (
                    <div className={emptyCls}>الصندوق فاضي.</div>
                  ) : (
                    <>
                      <div className="flex justify-end mb-3">
                        <button className={btnDanger}
                          onClick={() => askConfirm(`مسح ${say(list.length, 'record')} من الصندوق نهائيًا؟ ما لها رجعة بعدها.`, emptyTrash, 'نعم، امسح الكل')}>
                          <Trash2 size={15} /> امسح الصندوق
                        </button>
                      </div>
                      <div className="space-y-2.5">
                        {list.map((t) => (
                          <div key={t.id} className={cardCls + ' flex items-center gap-3'}>
                            <span className="min-w-0 flex-1">
                              <span className="block font-bold text-slate-800 text-sm truncate">{t.label}</span>
                              <span className="block text-[11px] text-slate-400 mt-0.5">
                                {kindLabel(t.kind)} · حذفه {t.by || 'غير معروف'} {agoText(t.at)}
                              </span>
                              <span className="block text-[11px] text-amber-600 mt-0.5">{leftText(t)}</span>
                            </span>
                            <button onClick={() => restoreTrash(t)}
                              className="px-3 py-2 rounded-lg text-xs font-bold bg-brand-50 text-brand-700 shrink-0 flex items-center gap-1">
                              <RotateCcw size={14} /> أرجعه
                            </button>
                            <button onClick={() => askConfirm(`مسح «${t.label}» نهائيًا؟`, () => removeFromTrash(t.id))}
                              className="text-red-400 shrink-0"><Trash2 size={16} /></button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })()}

            {settingsTab === 'users' && (
              <div>
                <div className="flex justify-end mb-3">
                  <button className={btnPrimary} onClick={() => { setForm({ permissions: [] }); setModal('addUser'); }}><Plus size={16} /> مستخدم جديد</button>
                </div>
                {data.users.length === 0 ? (
                  <div className={emptyCls}>لا يوجد مستخدمون بعد. الصلاحيات تُدار من هنا فقط، ولا تتكرر عند تغيير الترم.</div>
                ) : (
                  <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto">
                    <table className="w-full text-sm min-w-[900px]">
                      <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
                        <th className="text-right px-4 py-3 font-medium">اسم المستخدم</th>
                        <th className="text-right px-4 py-3 font-medium">الدور</th>
                        <th className="text-right px-4 py-3 font-medium">الصلاحيات</th>
                        <th className="text-right px-4 py-3 font-medium">نطاق الأيام</th>
                        <th className="text-right px-4 py-3 font-medium">آخر ٣ دخلات</th>
                        <th className="text-right px-4 py-3 font-medium">الحالة</th>
                        <th className="text-right px-4 py-3 font-medium"></th>
                      </tr></thead>
                      <tbody>
                        {data.users.map((u) => (
                          <tr key={u.id} className="border-t border-slate-50">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-800">{u.name}</div>
                              <div className="text-[11px] text-slate-400" dir="ltr">{u.username}</div>
                            </td>
                            <td className="px-4 py-3"><Badge tone="brand">{u.role}</Badge></td>
                            <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{u.permissions.length ? u.permissions.map((p) => <Badge key={p} tone="slate">{p}</Badge>) : <span className="text-slate-300 text-xs">-</span>}</div></td>
                            <td className="px-4 py-3">{u.accessScope === 'limited' ? <Badge tone="amber">{(u.allowedWeeks || []).length} محدد</Badge> : <Badge tone="slate">الكل</Badge>}</td>
                            <td className="px-4 py-3 text-[11.5px] text-slate-500">
                              {(u.logins || []).length
                                ? u.logins.map((t) => agoText(t)).join(' · ')
                                : <span className="text-slate-300">لم يدخل بعد</span>}
                            </td>
                            <td className="px-4 py-3"><Badge tone={u.status === 'نشط' ? 'green' : 'slate'}>{u.status}</Badge></td>
                            <td className="px-4 py-3 text-left whitespace-nowrap">
                              <button onClick={() => { setForm({ ...u, password: '' }); setModal('editUser'); }} className="text-slate-300 hover:text-brand-600 align-middle"><Pencil size={14} /></button>
                              <button onClick={() => toggleUserStatus(u.id)} className="text-xs text-brand-600 hover:underline mr-3">{u.status === 'نشط' ? 'تعطيل' : 'تفعيل'}</button>
                              <button onClick={() => askConfirm(`حذف المستخدم «${u.name}»؟`, () => removeUser(u.id))} className="text-slate-300 hover:text-red-500 mr-3 align-middle"><Trash2 size={14} /></button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {settingsTab === 'terms' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className={cardCls}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="font-semibold text-slate-700">السنوات</div>
                    <button onClick={() => { setForm({ value: '' }); setModal('addYear'); }} className="text-brand-600"><Plus size={18} /></button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.years.map((y) => (
                      <span key={y} className="inline-flex items-center gap-1 bg-brand-100 text-brand-700 rounded-full pr-2.5 pl-1 py-1 text-xs font-semibold">
                        {y} هـ
                        <button onClick={() => removeYearOrTerm('year', y)} className="text-brand-400 hover:text-red-500"><X size={13} /></button>
                      </span>
                    ))}
                  </div>
                </div>
                <div className={cardCls}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="font-semibold text-slate-700">الفصول</div>
                    <button onClick={() => { setForm({ value: '' }); setModal('addTerm'); }} className="text-brand-600"><Plus size={18} /></button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.terms.map((t) => (
                      <span key={t} className="inline-flex items-center gap-1 bg-brand-100 text-brand-700 rounded-full pr-2.5 pl-1 py-1 text-xs font-semibold">
                        الترم {t}
                        <button onClick={() => removeYearOrTerm('term', t)} className="text-brand-400 hover:text-red-500"><X size={13} /></button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'signup' && (
              <div className="space-y-4">
                <div className="text-sm text-slate-500">
                  هذي الخانات اللي يعبّيها ولي الأمر في كل روابط التسجيل. تعدّلها هنا مرة، وتنطبق على الكل.
                </div>
                <div className={cardCls}>
                  <div className="space-y-2">
                    {[...pinnedFields, ...freeFields].map((f) => {
                      const locked = LOCKED_FIELDS.includes(f.id);
                      const i = freeFields.findIndex((x) => x.id === f.id);
                      return (
                        <div key={f.id} className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3 py-2.5">
                          <div className="min-w-0">
                            {/*
                              التسمية تُكتب بلغتك: «جوال ولي الأمر» أو «رقم الأب»
                              أو ما تشاء. والمقفولتان مقفولتان في موضعهما ونوعهما
                              وإلزامهما لا في اسمهما — الاسم كلامٌ يُقال للناس.
                            */}
                            <button className="text-sm text-slate-800 truncate flex items-center gap-1.5 text-right"
                              onClick={() => { setForm({ id: f.id, label: f.label }); setModal('renameField'); }}>
                              <span className="truncate">{f.label}</span>
                              <Pencil size={12} className="text-slate-300 shrink-0" />
                              {locked && <span className="text-[11px] text-slate-400">🔒</span>}
                            </button>
                            <div className="text-[11px] text-slate-400">
                              {f.type === 'choice' ? (f.options || []).join(' / ') : f.type === 'number' ? 'رقم' : f.type === 'phone' ? 'جوال' : 'نص'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {/* الاسم والجوال ترتيبهما ثابت في الصفحة، فلا أسهم لهما */}
                            {!locked && (
                              <div className="flex flex-col">
                                <button className="text-slate-400 disabled:opacity-25 leading-none px-1" disabled={i === 0}
                                  title="فوق" onClick={() => moveSignupField(f.id, -1)}>▲</button>
                                <button className="text-slate-400 disabled:opacity-25 leading-none px-1" disabled={i === freeFields.length - 1}
                                  title="تحت" onClick={() => moveSignupField(f.id, 1)}>▼</button>
                              </div>
                            )}
                            <select className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 disabled:opacity-50"
                              disabled={locked} value={f.required ? 'req' : 'opt'}
                              onChange={(e) => save({
                                ...data,
                                signupFields: data.signupFields.map((x) => (x.id === f.id ? { ...x, required: e.target.value === 'req' } : x)),
                              })}>
                              <option value="req">مطلوب</option>
                              <option value="opt">اختياري</option>
                            </select>
                            {!locked && isAdmin && (
                              <button className="text-red-400 p-1"
                                onClick={() => askConfirm(`حذف خانة «${f.label}» من كل الروابط؟`, () => save({
                                  ...data,
                                  signupFields: data.signupFields.filter((x) => x.id !== f.id),
                                  trash: intoTrash('signupField', f, { label: f.label }),
                                }))}>
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button className={btnGhost + ' w-full mt-3 border border-dashed border-slate-300'}
                    onClick={() => { setForm({ scope: 'global', type: 'text' }); setModal('addSignupField'); }}>
                    <Plus size={15} /> خانة جديدة
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs text-slate-500 flex items-start gap-2">
                  <ShieldCheck size={15} className="shrink-0 mt-0.5 text-slate-400" />
                  <span>
                    <b>اسم الطالب</b> و<b>جوال ولي الأمر</b> مقفولان وما ينحذفان:
                    الاسم هو المشترك نفسه، والجوال يمنع تكرار ولي الأمر لو سجّل مرة ثانية.
                    وترتيبهما ثابت في الصفحة — الاسم أول وتحته الجوال، ويُسأل مرة وحدة مهما
                    كثر الأبناء. والخانات الباقية ترتّبها بالأسهم.
                  </span>
                </div>

                <div className="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs text-slate-500">
                  رابط كل برنامج تفتحه من داخله: <b>البرامج ← افتح البرنامج ← تبويب «رابط التسجيل»</b>.
                  وهناك تحدد سعره وأيامه وطرق الدفع، وتقدر تضيف أسئلة تخصّه وحده.
                </div>
              </div>
            )}

            {settingsTab === 'pay' && (
              <div className="space-y-4">
                <div className="text-sm text-slate-500">
                  هذي حساباتك. اللي تعطيه تفاصيل تحويل يقدر يظهر لولي الأمر في روابط التسجيل،
                  وتقدر تعدّله وقت ما تبي.
                </div>
                {data.faidAccounts.map((a) => (
                  <div key={a.id} className={cardCls}>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800">{a.name}</div>
                        {a.publicName && a.publicName !== a.name && (
                          <div className="text-xs text-slate-400 mt-0.5">ولي الأمر يشوفه «{a.publicName}»</div>
                        )}
                      </div>
                      {a.needsReceipt && <Badge tone="amber">يطلب إيصال</Badge>}
                    </div>
                    <div className="bg-slate-50 rounded-xl px-3 py-2.5 mb-3">
                      <div className="text-[11px] text-slate-400 mb-0.5">الآيبان أو رقم الجوال</div>
                      <div className="text-sm text-slate-800 break-all font-mono" dir="ltr">
                        {a.transferInfo || '—'}
                      </div>
                    </div>
                    <button className={btnGhost + ' w-full border border-slate-200'}
                      onClick={() => { setForm({ id: a.id, transferInfo: a.transferInfo || '', publicName: a.publicName || '', needsReceipt: !!a.needsReceipt, name: a.name }); setModal('transferInfo'); }}>
                      <Pencil size={15} /> تعديل
                    </button>
                  </div>
                ))}
                <div className="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs text-slate-500 flex items-start gap-2">
                  <ShieldCheck size={15} className="shrink-0 mt-0.5 text-slate-400" />
                  <span>
                    تفاصيل التحويل تظهر لولي الأمر فقط لما تختار الحساب في «طرق الدفع المعروضة»
                    داخل رابط البرنامج. الحساب اللي ما تختاره ما تخرج بياناته أبدًا.
                  </span>
                </div>
              </div>
            )}

            {settingsTab === 'backup' && (
              <div className="space-y-4">
                {/* النص القديم كان يقول إن البيانات في المتصفح — صار غلط بعد ما صارت عند الفريق */}
                <div className="bg-brand-50 border border-brand-100 rounded-2xl px-4 py-3 text-sm text-brand-900 flex items-start gap-2">
                  <ShieldCheck size={16} className="shrink-0 mt-0.5" />
                  <span>بياناتك محفوظة عند الفريق، وتوصل كل الأجهزة — مو داخل هذا المتصفح.</span>
                </div>

                {isAdmin && (
                  <div className={cardCls}>
                    <div className="font-semibold text-slate-700 mb-1">النسخ التلقائي</div>
                    <div className="text-xs text-slate-400 mb-4">
                      {scheduleText(backupPlan)}:
                      لقطة تُحفظ في الخادم، ونسخة ترحل لمجلدك في درايف.
                    </div>

                    {/*
                      كل كم؟
                      اليومية تترك بينك وبين نسختك يومًا كاملًا — لو مات
                      الصندوق ليلًا ضاع شغل اليوم. ومن أراد أن يُضيّق الفجوة
                      اختار ساعاتٍ بدل يوم، فتصير الخسارة القصوى تلك الساعات.
                    */}
                    <div className="mb-4">
                      <span className="block text-[11px] text-slate-400 mb-1.5">كل كم؟</span>
                      <div className="flex flex-wrap gap-2">
                        {[[0, 'يوم'], [12, '١٢ ساعة'], [6, '٦ ساعات'], [4, '٤ ساعات']].map(([v, lb]) => (
                          <button key={v} type="button"
                            onClick={() => save({ ...data, backupSchedule: { ...backupPlan, every: v } })}
                            className={`text-xs font-semibold rounded-lg px-3 py-2 border ${backupPlan.every === v
                              ? 'bg-brand-700 text-white border-brand-700' : 'bg-white border-slate-200 text-slate-600'}`}>
                            {lb}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* الموعد يعيش مع البيانات لا مع الكود، فيتغيّر من هنا بلا نشرة */}
                    {/* واليوم والساعة لا معنى لهما مع «كل أربع ساعات»، فما يُعرضان */}
                    {backupPlan.every === 0 && (
                    <div className="flex gap-2 mb-4">
                      <label className="flex-1 min-w-0">
                        <span className="block text-[11px] text-slate-400 mb-1">اليوم</span>
                        <select className={inputCls} value={backupPlan.day}
                          onChange={(e) => save({ ...data, backupSchedule: { ...backupPlan, day: Number(e.target.value) } })}>
                          {/* اليومية هي الأصل: الأسبوعية تترك ستة أيامٍ بلا شبكة تحتها */}
                          <option value={EVERY_DAY}>كل يوم</option>
                          {DAY_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
                        </select>
                      </label>
                      <label className="flex-1 min-w-0">
                        <span className="block text-[11px] text-slate-400 mb-1">الساعة</span>
                        <select className={inputCls} value={backupPlan.hour}
                          onChange={(e) => save({ ...data, backupSchedule: { ...backupPlan, hour: Number(e.target.value) } })}>
                          {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
                        </select>
                      </label>
                    </div>
                    )}

                    {backup.status ? (
                      <div className="bg-slate-50 rounded-xl px-4 py-3 mb-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">آخر نسخة</span>
                          <b className="text-slate-800">{hijriish(backup.status.at)}</b>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <span className="text-slate-500">درايف</span>
                          <span className={backup.status.drive === 'تم' ? 'text-green-600 font-semibold' : 'text-amber-600'}>
                            {backup.status.drive}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <span className="text-slate-500">اللقطات المحفوظة</span>
                          <b className="text-slate-800">{(backup.status.snapshots || []).length}</b>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 mb-3">
                        ما صارت نسخة تلقائية بعد. اضغط الزر تحت لتجربتها الآن.
                      </div>
                    )}

                    <button className={btnPrimary + ' w-full'} disabled={backup.busy} onClick={sendBackupNow}>
                      <RotateCcw size={16} /> {backup.busy ? 'جاري الإرسال...' : 'أرسل نسخة الآن'}
                    </button>
                    {/* لكل بطاقةٍ رسالتُها: رسالةٌ واحدة تُعرض في ثلاثة مواضع تُقرأ غلطًا */}
                    {backup.msg && backup.who === 'plan' && <div className="text-xs text-slate-500 mt-2 text-center">{backup.msg}</div>}

                    {(backup.status?.snapshots || []).length > 0 && (
                      <div className="mt-4">
                        <div className="text-xs text-slate-400 mb-2">
                          اللقطات المحفوظة. من كلٍّ منها طريقان.
                        </div>
                        <div className="space-y-2">
                          {backup.status.snapshots.map((stamp) => (
                            <div key={stamp} className="flex items-center gap-2 border border-slate-200 rounded-xl px-3 py-2">
                              <span className="text-xs text-slate-600 font-semibold shrink-0">{stamp}</span>
                              {/* الأول والأسلم: ما ضاع يرجع، وشغل اليوم ما يُمسّ */}
                              <button disabled={backup.busy}
                                className="mr-auto text-xs font-bold bg-brand-600 text-white rounded-lg px-2.5 py-1.5 disabled:opacity-40"
                                onClick={() => recoverMissing(stamp, true)}>
                                أرجع المفقودين
                              </button>
                              <button disabled={backup.busy}
                                className="text-xs text-red-600 border border-red-200 rounded-lg px-2.5 py-1.5 disabled:opacity-40"
                                onClick={() => restoreSnapshot(stamp)}>
                                استرجاع كامل
                              </button>
                            </div>
                          ))}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                          «أرجع المفقودين» يقارن اللقطة بالحاضر ويُرجع ما اختفى بلا سجلِّ حذف وحده.
                          و«استرجاع كامل» يستبدل كل شيء بحالته في ذاك اليوم — يقول لك كم يمضي قبل ما يمضي،
                          ويحفظ حالك قبله فتقدر ترجع عنه.
                        </div>
                        {/*
                          الرجعة عن الاسترجاع.
                          لا تظهر إلا بعد استرجاعٍ وقع في هذي الجلسة: زرٌّ دائمٌ
                          يقول «ارجع» بلا شيءٍ يُرجَع منه يُربك أكثر مما يطمئن.
                        */}
                        {backup.undo && (
                          <button disabled={backup.busy}
                            className={btnGhostBox + ' w-full mt-3'}
                            onClick={() => askConfirm(
                              'نرجع عن الاسترجاع؟ بترجع بياناتك لحالتها قبله بالضبط.',
                              undoRestore,
                              'نعم، ارجع عنه',
                            )}>
                            <RotateCcw size={15} /> ارجع عن الاسترجاع
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/*
                  دفتر التسجيلات.
                  كان بلا زر، فهو تأمينٌ لا يصل إليه صاحبُه — وذاك أسوأ من
                  ألّا يكون. وهو غير «أرجع المسجّلين»: ذاك يبني من قاعدة
                  الطلاب فيرجع الاسم بلا مالِه، وهذا يرجع كما وصل.
                */}
                <div className={cardCls}>
                  <div className="font-semibold text-slate-700 mb-1">دفتر التسجيلات</div>
                  <div className="text-xs text-slate-400 mb-4 leading-relaxed">
                    كل تسجيلٍ يجي من رابط الأهالي يُكتب — ساعة وصوله — في دفترٍ خارج البيانات،
                    ما ينمحي بحفظةٍ ولا باسترجاع ولا بمحوٍ كامل. وهذا يقابله بمشتركيك،
                    ويُرجع من ضاع بمبلغه وباقته وإيصاله.
                  </div>
                  <button className={btnPrimary + ' w-full'} disabled={backup.busy} onClick={() => matchSubs()}>
                    <Layers size={16} /> {backup.busy ? 'جاري...' : 'طابق دفتر التسجيلات'}
                  </button>
                  {/* وأجوبةُ سؤال اليوم مثلها: تُكتب ساعةَ وصولها، فتُطابَق وتُرجع */}
                  <button className={btnGhost + ' w-full mt-2'} disabled={backup.busy} onClick={() => matchAnswers()}>
                    طابق دفتر أجوبة سؤال اليوم
                  </button>
                  <div className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    ومن ضغطتَ عليه «ما وصل» يبقى مرفوضًا — الدفتر يحفظ ما وصل، لا ما قبِلتَه.
                  </div>
                  {/* لكل بطاقةٍ رسالتُها: رسالةٌ واحدة تُعرض في ثلاثة مواضع تُقرأ غلطًا */}
                  {backup.msg && backup.who === 'subs' && <div className="text-xs text-slate-500 mt-3 text-center">{backup.msg}</div>}
                </div>

                {/*
                  دفتر المال.
                  كل حركةٍ مالية لها مفتاحٌ خارج ملف البيانات، ما يمرّ عليه حذفٌ
                  ولا استرجاع. وهنا يُقرأ: «كم ضاع؟» بالريال، لا بعدد السطور.
                */}
                <div className={cardCls}>
                  <div className="font-semibold text-slate-700 mb-1">دفتر المال</div>
                  <div className="text-xs text-slate-400 mb-4 leading-relaxed">
                    كل مصروفٍ وتحصيلٍ وترحيلٍ وتسليمٍ واشتراك يُكتب — ساعة حفظه — في دفترٍ خارج
                    البيانات، ما ينمحي بحفظةٍ ولا باسترجاع. وهذا يقابله بحساباتك ويقول إن نقص شيء.
                  </div>
                  <button className={btnPrimary + ' w-full'} disabled={backup.busy} onClick={matchMoney}>
                    <Layers size={16} /> {backup.busy ? 'جاري...' : 'طابق دفتر المال'}
                  </button>
                  <button className={btnGhost + ' w-full mt-2'} disabled={backup.busy} onClick={seedMoney}>
                    أسّس الدفتر بما عندك الآن
                  </button>
                  <div className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    التأسيس يُضغط مرةً واحدة: يكتب حساباتك الحالية في الدفتر، لأن ما وقع قبل
                    إنشائه ما كان له بابٌ يُكتب منه. وبعدها يكتب نفسه.
                  </div>
                  {/* لكل بطاقةٍ رسالتُها: رسالةٌ واحدة تُعرض في ثلاثة مواضع تُقرأ غلطًا */}
                  {backup.msg && backup.who === 'mal' && <div className="text-xs text-slate-500 mt-3 text-center">{backup.msg}</div>}
                </div>

                <div className={cardCls}>
                  <div className="font-semibold text-slate-700 mb-1">أخذ نسخة احتياطية</div>
                  <div className="text-xs text-slate-400 mb-4">
                    فيها كل شي: البرامج والأيام والمشاركين والحضور وحسابات فيض والمستخدمين.
                  </div>
                  <button className={btnPrimary + ' w-full'} onClick={copyBackup}><Layers size={16} /> نسخ البيانات</button>
                  <div className="text-xs text-slate-400 mt-2 mb-4">
                    الصقها في ملاحظات جوالك أو أرسلها لنفسك في واتساب واحتفظ فيها.
                  </div>
                  <button className="w-full bg-brand-50 text-brand-800 text-sm font-semibold px-4 py-2.5 rounded-lg flex items-center gap-1.5 justify-center" onClick={downloadBackup}>
                    <FileText size={16} /> تنزيل كملف
                  </button>
                  <div className="text-xs text-slate-400 mt-2">
                    التنزيل ما يشتغل في كل البيئات. لو ما نزّل شي، استخدم النسخ فوق.
                  </div>
                </div>

                <div className={cardCls}>
                  <div className="font-semibold text-slate-700 mb-1">استرجاع نسخة</div>
                  <div className="text-xs text-red-500 mb-4">تنبيه: الاسترجاع يستبدل كل البيانات الحالية.</div>
                  <input type="file" accept="application/json,.json" className="block w-full text-sm text-slate-500 mb-3 file:mr-0 file:ml-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-800"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => previewRestore(String(r.target.result || ''));
                      r.readAsText(f);
                    }} />
                  <textarea className={inputCls + ' h-24 font-mono text-xs'} dir="ltr" placeholder='أو الصق محتوى النسخة هنا'
                    value={form.restoreText || ''} onChange={(e) => previewRestore(e.target.value)} />

                  {form.restore && (
                    <div className="bg-brand-50 rounded-xl px-4 py-3 text-sm text-brand-900 mt-3">
                      <div className="font-semibold mb-1">النسخة سليمة، وفيها:</div>
                      <div className="text-xs">{form.restore.programs} برنامج · {say(form.restore.weeks, 'day')} · {form.restore.users} مستخدم · {form.restore.txns} عملية فيض</div>
                      <button className={btnDanger + ' w-full mt-3'}
                        onClick={() => askConfirm('استبدال كل البيانات الحالية بهذه النسخة؟ ما فيه تراجع.', applyRestore, 'نعم، استرجع')}>
                        <RotateCcw size={15} /> استرجاع هذه النسخة
                      </button>
                    </div>
                  )}
                </div>

                {form.msg && <div className="text-sm text-brand-700 text-center">{form.msg}</div>}
              </div>
            )}
          </div>
        )}
        {/* ---------------------------- أولياء الأمور ---------------------------- */}
        {view === 'guardians' && canGuardians && (() => {
          const q = normalizeName(guardianSearch);
          const digits = normalizePhone(guardianSearch);
          // القائمة بأسماء الطلاب — هم اللي تشتغل عليهم، وولي الأمر تفصيل تحت الاسم
          /**
           * البحث بالكلمات: «عبدالعزيز القاسم» تلقى «عبدالعزيز محمد القاسم».
           * المقارنة النصّية كانت تخفيه لأن «محمد» واقفة بينهما.
           */
          const missingCount = data.students.filter((s) => !s.guardianId).length;
          const list = data.students.filter((s) => {
            if (guardianMissingOnly && s.guardianId) return false;
            if (statusFilter !== 'الكل' && studentState(data.programs, s.id, stOpts) !== statusFilter) return false;
            if (!guardianSearch.trim()) return true;
            const g = data.guardians.find((x) => x.id === s.guardianId);
            if (nameMatches(s.name, guardianSearch)) return true;
            if (g && nameMatches(g.name, guardianSearch)) return true;
            if (digits && g && normalizePhone(g.phone).includes(digits)) return true;
            if (q && normalizeName(s.school || '').includes(q)) return true;
            return false;
          }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          const counts = stateCounts(data.students, data.programs, stOpts);

          return (
            <div>
              <div className="flex items-center justify-between mb-1 gap-3">
                <h2 className="text-xl font-extrabold text-slate-800">المشتركين</h2>
                <button className={btnPrimary} onClick={() => { setForm({}); setModal('newPerson'); }}><Plus size={16} /> مشترك</button>
              </div>
              <div className="text-sm text-slate-400 mb-4">
                الطلاب وأولياء أمورهم — تعيش عبر المواسم كلها، مو داخل ترم واحد.
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className={cardCls + ' text-center'}>
                  <div className="text-2xl font-extrabold text-brand-700">{data.students.length}</div>
                  <div className="text-xs text-slate-400 mt-1">طالب</div>
                </div>
                <div className={cardCls + ' text-center'}>
                  <div className="text-2xl font-extrabold text-brand-700">{data.guardians.length}</div>
                  <div className="text-xs text-slate-400 mt-1">ولي أمر</div>
                </div>
              </div>

              {/* من سُجّل بلا جوال ولي أمر — ما له طريق تطالبه ولا تسأل عنه إلا تدوّر عليه بالاسم */}
              {missingCount > 0 && (
                <button
                  className={`w-full text-right rounded-2xl px-4 py-3 mb-4 flex items-center justify-between gap-2 border ${
                    guardianMissingOnly ? 'bg-amber-100 border-amber-300' : 'bg-amber-50 border-amber-200'}`}
                  onClick={() => setGuardianMissingOnly(!guardianMissingOnly)}>
                  <span className="text-sm text-amber-900">
                    فيه <b>{missingCount}</b> طالب بلا رقم ولي أمر
                  </span>
                  <span className="text-xs font-semibold text-amber-700 shrink-0">
                    {guardianMissingOnly ? 'إلغاء التصفية ✕' : 'أظهرهم فقط'}
                  </span>
                </button>
              )}

              {duplicates.length > 0 && (
                <button className="w-full text-right bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-4 flex items-start gap-2"
                  onClick={() => { setForm({}); setModal('duplicates'); }}>
                  <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                  <span className="text-sm text-amber-900">
                    فيه <b>{duplicates.length}</b> تكرار محتمل — راجعه واختر تدمج ولا لا.
                  </span>
                </button>
              )}
              {/* كلُّ الأزواج أُبقي فيها كل واحد: يبقى طريقٌ صغير إلى النافذة لمن أراد إعادتها */}
              {duplicates.length === 0 && (data.dupIgnored || []).length > 0 && (
                <button type="button" data-testid="dup-open-ignored" className="w-full text-right text-[11px] text-slate-400 mb-3 px-1"
                  onClick={() => { setForm({}); setModal('duplicates'); }}>
                  أبقيتَ كل واحدٍ في {(data.dupIgnored || []).length} من الاشتباهات — عرضها
                </button>
              )}

              <div className="relative mb-3">
                <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input className={inputCls + ' pr-9'} value={guardianSearch} onChange={(e) => setGuardianSearch(e.target.value)}
                  placeholder="ابحث باسم الطالب أو ولي أمره أو الجوال" />
              </div>

              {/* التصفية بالحالة، ومعها عدد كل حالة عشان تعرف توزيعهم بلا ما تفتحها */}
              <select className={inputCls + ' mb-4'} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="الكل">الكل ({counts['الكل']})</option>
                {STATES.map((st) => <option key={st} value={st}>{st} ({counts[st]})</option>)}
              </select>

              {list.length === 0 ? (
                <div className={emptyCls}>
                  {data.students.length === 0
                    ? 'ما فيه مشتركين بعد. أضف واحدًا، أو خلّهم يسجّلون بأنفسهم من رابط التسجيل.'
                    : 'ما فيه نتيجة لهذا البحث.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {list.map((s) => {
                    const g = data.guardians.find((x) => x.id === s.guardianId);
                    const regs = historyOf(s.id);
                    const state = studentState(data.programs, s.id, stOpts);
                    const wa = waLink(g?.phone, '');
                    return (
                      <div key={s.id} className="bg-white rounded-2xl border border-slate-100 p-4 flex items-center gap-3">
                        {/*
                          طالبٌ ذهب وليُّ أمره: كان الصفُّ يفتح على وليٍّ لا وجود
                          له، فتقول الشاشة «ما لقيت ولي الأمر هذا» وينتهي الأمر —
                          فما يُفتح ولا يُحذف، يبقى في القائمة أبدًا. فيفتح على
                          نفسه، وله شاشتُه وزرُّ حذفه.
                        */}
                        <button className="min-w-0 flex-1 text-right flex items-center gap-3"
                          onClick={() => {
                            if (g) { setSelectedGuardianId(s.guardianId); goto('guardianDetail'); return; }
                            setSelectedStudentId(s.id); goto('lostStudent');
                          }}>
                          <span className="w-10 h-10 rounded-full bg-brand-100 text-brand-800 font-bold flex items-center justify-center shrink-0">
                            {(s.name || '؟').slice(0, 1)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-slate-800 truncate">{s.name}</span>
                            <span className="block text-xs text-slate-400 truncate">
                              {[s.age && `${s.age} سنة`, s.grade, s.school].filter(Boolean).join(' · ') || 'بلا تفاصيل'}
                            </span>
                            {g ? (
                              <span className="block text-xs text-slate-500 mt-1 truncate">
                                {g.name} · <span dir="ltr">{formatPhone(g.phone)}</span>
                              </span>
                            ) : (
                              <span className="block text-xs text-amber-700 font-semibold mt-1">بلا وليّ أمر</span>
                            )}
                            {s.health && <span className="block text-[11px] text-amber-700 mt-1 truncate">⚠ {s.health}</span>}
                          </span>
                        </button>
                        <div className="shrink-0 text-left flex flex-col items-end gap-1">
                          <Badge tone={TONES[state]}>{state}</Badge>
                          {regs.length > 0 && <span className="text-[10px] text-slate-400">{say(regs.length, 'signup')}</span>}
                        </div>
                        {/* المطالبة والسؤال عن الغائب يحتاجان طريقًا له، لا رقمًا يُقرأ */}
                        {wa && (
                          <a href={wa} target="_blank" rel="noreferrer" title="واتساب"
                            className="w-9 h-9 rounded-lg bg-[#25D366] text-white flex items-center justify-center shrink-0">
                            <Send size={15} />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/*
          طالبٌ ذهب وليُّ أمره.
          يقع هذا حين يُحذف وليٌّ من جهازٍ ويُعدَّل ابنُه من آخر، أو من بياناتٍ
          قديمة. وكان يبقى في القائمة لا يُفتح ولا يُحذف — فحذفُ الأبناء يمرّ
          عبر وليّهم، ووليُّه ذهب. فله بابُه: يُوصَل بوليٍّ موجود، أو يُحذف.
        */}
        {view === 'lostStudent' && canGuardians && (() => {
          const s = data.students.find((x) => x.id === selectedStudentId);
          if (!s) return <div className={emptyCls}>ما لقيت هذا الطالب.</div>;
          const regs = historyOf(s.id);
          return (
            <div>
              <Breadcrumb items={[{ label: 'المشتركين', onClick: () => goto('guardians') }, { label: s.name }]} />
              <h2 className="text-xl font-extrabold text-slate-800 mt-2 mb-1">{s.name}</h2>
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-3 text-sm text-amber-900 leading-6 mb-4">
                وليُّ أمره ما عاد موجودًا في قاعدة البيانات.
                {regs.length > 0 && <> وله <b>{regs.length}</b> تسجيلًا في البرامج — تبقى كما هي مهما فعلت هنا.</>}
              </div>

              <Field label="اربطه بوليّ أمر">
                <select className={inputCls} value=""
                  onChange={(e) => {
                    const gid = e.target.value;
                    if (!gid) return;
                    save({ ...data, students: data.students.map((x) => (x.id === s.id ? { ...x, guardianId: gid } : x)) });
                    setSelectedGuardianId(gid);
                    goto('guardianDetail');
                  }}>
                  <option value="">— اختر وليّ أمر —</option>
                  {data.guardians.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                    .map((x) => <option key={x.id} value={x.id}>{x.name}{x.phone ? ` · ${x.phone}` : ''}</option>)}
                </select>
              </Field>

              {/* أو يكتب جوّاله: يُربط بوليٍّ يملك هذا الرقم، وإلا يُنشأ له وليٌّ جديد */}
              <Field label="أو سجّل جوال وليّ أمره" hint="إن كان الرقم لوليٍّ موجود رُبط به، وإلا أُنشئ وليٌّ جديد.">
                <input className={inputCls} data-testid="lost-phone" dir="ltr" inputMode="tel" placeholder="05XXXXXXXX"
                  value={form.lostPhone || ''} onChange={(e) => setForm({ ...form, lostPhone: e.target.value, lostError: '' })} />
                <input className={inputCls + ' mt-2'} data-testid="lost-name" placeholder="اسم وليّ الأمر (اختياري)"
                  value={form.lostName || ''} onChange={(e) => setForm({ ...form, lostName: e.target.value })} />
                {form.lostError && <div className="text-red-500 text-xs mt-1.5">{form.lostError}</div>}
                <button type="button" data-testid="lost-save" className={btnPrimary + ' w-full mt-2'}
                  onClick={() => {
                    const r = attachGuardianByPhone({ guardians: data.guardians, students: data.students, newId: uid }, s.id, { phone: form.lostPhone, name: form.lostName });
                    if (r.error) { setForm({ ...form, lostError: r.error }); return; }
                    save({ ...data, guardians: r.guardians, students: r.students });
                    setForm({});
                    setSelectedGuardianId(r.guardian.id);
                    goto('guardianDetail');
                  }}>
                  سجّل الجوال واربطه
                </button>
              </Field>

              {isAdmin && (
                <button className="w-full text-red-600 border border-red-200 bg-red-50 rounded-xl py-3 text-sm font-semibold mt-2"
                  onClick={() => askConfirm(
                    `حذف «${s.name}» من قاعدة البيانات؟ تسجيلاته في البرامج تبقى كما هي.`,
                    () => { removeStudent(s.id); goto('guardians'); })}>
                  احذفه من قاعدة البيانات
                </button>
              )}
            </div>
          );
        })()}

        {view === 'guardianDetail' && canGuardians && (() => {
          const g = data.guardians.find((x) => x.id === selectedGuardianId);
          if (!g) return <div className={emptyCls}>ما لقيت ولي الأمر هذا.</div>;
          const { kids, regs, paid } = guardianSummary(g);
          return (
            <div>
              <Breadcrumb items={[{ label: 'المشتركين', onClick: () => goto('guardians') }, { label: g.name || 'بلا اسم' }]} />

              <div className={cardCls + ' mb-4'}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-lg text-slate-800">{g.name || 'بلا اسم'}</div>
                    <a className="text-sm text-brand-600 block mt-1" dir="ltr" href={`tel:0${normalizePhone(g.phone)}`}>{formatPhone(g.phone)}</a>
                    {g.altPhone && <div className="text-xs text-slate-400 mt-0.5" dir="ltr">{formatPhone(g.altPhone)}</div>}
                    {g.notes && <div className="text-sm text-slate-500 mt-2">{g.notes}</div>}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button className="text-slate-400 p-1.5" onClick={() => { setForm({ ...g }); setModal('editGuardian'); }}><Pencil size={16} /></button>
                    {isAdmin && <button className="text-red-400 p-1.5"
                      onClick={() => askConfirm(
                        regs.length > 0
                          ? `حذف «${g.name}» وأبناءه من قاعدة أولياء الأمور؟ تسجيلاتهم في البرامج ومبالغها تبقى كما هي.`
                          : `حذف «${g.name}» وأبناءه؟`,
                        () => removeGuardian(g.id))}><Trash2 size={16} /></button>}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100 text-center">
                  <div><div className="font-bold text-slate-800">{kids.length}</div><div className="text-[11px] text-slate-400">طالب</div></div>
                  <div><div className="font-bold text-slate-800">{regs.length}</div><div className="text-[11px] text-slate-400">تسجيل</div></div>
                  <div><div className="font-bold text-brand-700">{fmt(paid)}</div><div className="text-[11px] text-slate-400">ريال مدفوع</div></div>
                </div>
              </div>

              <div className="flex items-center justify-between mb-3 gap-3">
                <h3 className="font-bold text-slate-700">الأبناء</h3>
                <button className={btnPrimary} onClick={() => { setForm({ guardianId: g.id }); setModal('editStudent'); }}><Plus size={16} /> طالب</button>
              </div>

              {kids.length === 0 ? (
                <div className={emptyCls}>ما فيه أبناء مسجّلون تحته.</div>
              ) : (
                <div className="space-y-3">
                  {kids.map((s) => {
                    const hist = historyOf(s.id);
                    return (
                      <div key={s.id} className={cardCls}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800">{s.name}</div>
                            <div className="text-xs text-slate-400 mt-1">
                              {[s.age && `${s.age} سنة`, s.grade, s.school].filter(Boolean).join(' · ') || 'بلا تفاصيل'}
                            </div>
                            {s.health && (
                              <div className="text-xs text-amber-700 bg-amber-50 rounded-lg px-2 py-1 mt-2 inline-flex items-center gap-1">
                                <AlertTriangle size={12} /> {s.health}
                              </div>
                            )}
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <button className="text-slate-400 p-1.5" onClick={() => { setForm({ ...s }); setModal('editStudent'); }}><Pencil size={16} /></button>
                            {isAdmin && (
                              <button className="text-red-400 p-1.5"
                                onClick={() => askConfirm(`حذف «${s.name}» من قاعدة البيانات؟ تسجيلاته في البرامج تبقى كما هي.`, () => removeStudent(s.id))}><Trash2 size={16} /></button>
                            )}
                          </div>
                        </div>
                        {hist.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                            {hist.map(({ program, week, part }, i) => (
                              <div key={i} className="flex items-center justify-between text-xs gap-2">
                                <span className="text-slate-600 truncate">{program.name}{week ? ` · ${week.name}` : ''}</span>
                                <span className="shrink-0 text-slate-400">
                                  {part.pending ? <Badge tone="amber">يحتاج تأكيد</Badge>
                                    : part.accountId === 'unpaid' ? <Badge tone="red">ما دفع</Badge>
                                    : `${fmt(part.amount)} ر.س`}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* ------------------------------- التقارير ------------------------------- */}
        {view === 'reports' && canMoney && (
          <TermReport programs={termPrograms} year={data.currentYear} term={data.currentTerm} balance={balance}
            onOpenProgram={(p) => { setSelectedProgramId(p.id); setProgramTab('days'); goto('programDetail'); }}
            onCompare={() => goto('seasons')} />
        )}

        {/* ---------------------------- مقارنة المواسم ---------------------------- */}
        {view === 'seasons' && canMoney && (
          <SeasonsReport programs={visiblePrograms} terms={data.terms} onBack={() => goto('reports')}
            onOpenProgram={(r) => {
              // البرنامج قد يكون من موسم ثانٍ، فنوقف في موسمه أول عشان ما تختلط عليه الشاشة
              const { year, term } = parseTermKey(r.key);
              if (year && term && r.key !== termKey) save({ ...data, currentYear: year, currentTerm: term });
              setSelectedProgramId(r.id); setProgramTab('days'); goto('programDetail');
            }}
            onOpenSeason={(key) => {
              const { year, term } = parseTermKey(key);
              // فتح الموسم = الوقوف فيه، مثل ما لو اخترته من شاشة البداية
              save({ ...data, ...(year ? { currentYear: year } : {}), ...(term ? { currentTerm: term } : {}) });
              goto('reports');
            }} />
        )}
      </main>

      {/* شريط التنقل السفلي */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-100">
        <div className="max-w-md mx-auto flex justify-around px-1 py-2">
          {navItems.slice(0, 5).map((n) => {
            const on = isNavActive(n.id);
            return (
              <button key={n.id} onClick={() => goto(n.id)}
                className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[10px] font-semibold ${on ? 'text-brand-800' : 'text-slate-400'}`}>
                <n.icon size={20} />
                {n.label}
              </button>
            );
          })}
        </div>
      </nav>
      </div>

      {/* --------------------------------- المودالات --------------------------------- */}
      {/* اختيار نوع البرنامج أولًا، مثل التصميم */}
      {modal === 'pickProgramType' && (
        <Modal title="إضافة برنامج جديد" onClose={closeModal}>
          <div className="text-sm text-slate-400 -mt-3 mb-4">اختر نوع البرنامج</div>
          <div className="space-y-3">
            <PickCard icon={Calendar} title="منفصل" note="كل يوم برنامج مستقل بمشاركيه وحسابه"
              onClick={() => { setForm({ type: 'منفصل', weekCount: 8 }); setModal('addProgram'); }} />
            <PickCard icon={Layers} title="مجمع" note="عدة أيام في برنامج واحد، والمشترك يختار أيامه"
              onClick={() => { setForm({ type: 'مجمع', weekCount: 4 }); setModal('addProgram'); }} />
          </div>
        </Modal>
      )}

      {modal === 'addProgram' && (
        <Modal title={`إضافة برنامج ${form.type || 'منفصل'}`} onClose={closeModal}>
          <Field label="اسم البرنامج"><input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder="مثال: جمعة الرواد" /></Field>
          <Field label={form.type === 'مجمع' ? 'عدد الأيام' : 'عدد الأسابيع'}
            hint={Number(form.weekCount || 0) > 0
              ? `سيتم إنشاء ${form.weekCount} ${form.type === 'مجمع' ? 'يوم داخل البرنامج' : 'أسبوع مستقل'}. تقدر تزيد أو تحذف بعدين.`
              : 'تقدر تبدأ بصفر وتضيف الأيام يدويًا.'}>
            <Stepper value={form.weekCount ?? (form.type === 'مجمع' ? 4 : 8)} min={0} max={60}
              onChange={(v) => setForm({ ...form, weekCount: v })} />
          </Field>
          {form.type === 'مجمع' && (
            <Field label="سعر اليوم (اختياري)" hint="لو حطيته، يُقترح مبلغ كل مشترك تلقائيًا حسب عدد أيامه، وتقدر تعدّله دايم.">
              <input type="number" className={inputCls} value={form.dayPrice || ''} onChange={(e) => setForm({ ...form, dayPrice: e.target.value })} placeholder="مثال: 50" />
            </Field>
          )}
          {(() => {
            const picSources = data.programs.filter((p) => p.signup?.poster || (p.signup?.gallery || []).length);
            if (!picSources.length) return null;
            return (
              <Field label="نسخ الصور من برنامج سابق (اختياري)"
                hint="يأخذ معه صورة الإعلان وصور المعرض كما هي بلا إعادة رفع — تقدر تغيّرها بعدين من صفحة التسجيل.">
                <select className={inputCls} value={form.copyImagesFrom || ''} onChange={(e) => setForm({ ...form, copyImagesFrom: e.target.value })}>
                  <option value="">بلا نسخ</option>
                  {picSources.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
            );
          })()}
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={addProgram}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'editProgram' && (
        <Modal title="تعديل البرنامج" onClose={closeModal}>
          <Field label="اسم البرنامج"><input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          {isGrouped && (
            <Field label="سعر اليوم (اختياري)" hint="يُستخدم لاقتراح مبلغ المشترك حسب عدد أيامه فقط، وما يغيّر المبالغ المسجّلة سابقًا.">
              <input type="number" className={inputCls} value={form.dayPrice ?? ''} onChange={(e) => setForm({ ...form, dayPrice: e.target.value })} placeholder="مثال: 50" />
            </Field>
          )}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'}
              onClick={() => { if (form.name) { patchProgram({ name: form.name.trim(), ...(isGrouped ? { dayPrice: Number(form.dayPrice || 0) } : {}) }); closeModal(); } }}>حفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'addWeek' && (
        <Modal title={isGrouped ? 'يوم جديد' : 'أسبوع/يوم جديد'} onClose={closeModal}>
          <Field label="الاسم"><input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder={isGrouped ? 'اليوم الأول' : 'الأسبوع الخامس'} /></Field>
          <Field label="التاريخ (هـ)"><input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1447/02/01" /></Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={addWeek}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'renameField' && (
        <Modal title="تسمية الخانة" onClose={closeModal}>
          <Field label="اللي يقرأه ولي الأمر" hint="تنطبق على كل روابط التسجيل.">
            <input className={inputCls} value={form.label ?? ''} autoFocus
              onChange={(e) => setForm({ ...form, label: e.target.value, error: '' })} />
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={() => {
              const label = (form.label || '').trim();
              if (!label) { setForm({ ...form, error: 'اكتب التسمية' }); return; }
              save({ ...data, signupFields: data.signupFields.map((x) => (x.id === form.id ? { ...x, label } : x)) });
              closeModal();
            }}>حفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'editWeek' && week && (
        <Modal title="تعديل اليوم" onClose={closeModal}>
          <Field label="الاسم" hint="سمّه زي ما تبي: «جمعة ١٩ محرم»، «اليوم الرياضي»، أو أي اسم يناسبك.">
            <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="التاريخ (هـ)">
            <input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1447/01/19" />
          </Field>
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={() => { if (form.name?.trim()) { patchWeek({ name: form.name.trim(), date: form.date || '' }); closeModal(); } }}>حفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {/*
        إرجاع المسجّلين إلى يومهم.
        الناس باقون في قاعدة الطلاب، والمفقود ربطُهم باليوم — فيُختارون ويرجعون
        دفعة. والمبلغ والحساب يُكتبان مرة واحدة للجميع، لأنهم دفعوا سواءً.
      */}
      {modal === 'putBack' && (() => {
        const list = recoverable(Number(form.days) || 7);
        const picked = new Set(form.picked || []);
        const toggle = (id) => {
          const n = new Set(picked);
          if (n.has(id)) n.delete(id); else n.add(id);
          setForm({ ...form, picked: [...n] });
        };
        return (
          <Modal title="أرجع المسجّلين إلى هذا اليوم" onClose={closeModal}>
            <div className="text-xs text-slate-500 leading-relaxed mb-4">
              هؤلاء مسجّلون في قاعدة الطلاب وما هم في <b className="text-slate-700">{activeLedger?.name || 'هذا اليوم'}</b>.
              اختر من تبيه ويرجع بمبلغه — ثم راجع من دفع فعلًا.
            </div>
            <Field label="سُجّلوا خلال">
              <select className={inputCls} value={form.days || 7}
                onChange={(e) => { const d = Number(e.target.value); setForm({ ...form, days: d, picked: recoverable(d).map((x) => x.id) }); }}>
                <option value={1}>اليوم</option>
                <option value={3}>٣ أيام</option>
                <option value={7}>أسبوع</option>
                <option value={30}>شهر</option>
              </select>
            </Field>
            <div className="flex gap-2">
              <Field label="المبلغ لكل واحد (ر.س)">
                <input className={inputCls} type="number" inputMode="numeric" value={form.amount ?? ''}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </Field>
              <Field label="طريقة الدفع">
                <select className={inputCls} value={form.accountId || ''}
                  onChange={(e) => setForm({ ...form, accountId: e.target.value })}>
                  {data.faidAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  <option value="unpaid">ما دفع</option>
                </select>
              </Field>
            </div>
            {!list.length ? (
              <div className="text-sm text-slate-400 py-6 text-center">ما فيه أحد في هذي المدة.</div>
            ) : (
              <>
                <div className="flex items-center justify-between mt-4 mb-2">
                  <span className="text-xs font-bold text-slate-600">{say(list.length, 'student')} · المختار {picked.size}</span>
                  <button className="text-xs text-brand-700 font-bold"
                    onClick={() => setForm({ ...form, picked: picked.size === list.length ? [] : list.map((x) => x.id) })}>
                    {picked.size === list.length ? 'إلغاء الكل' : 'اختر الكل'}
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto -mx-1 px-1 space-y-1.5">
                  {list.map((s) => (
                    <button key={s.id} type="button" onClick={() => toggle(s.id)}
                      className={`w-full text-right border rounded-xl px-3 py-2.5 flex items-center gap-2.5 ${picked.has(s.id) ? 'border-brand-300 bg-brand-50' : 'border-slate-200'}`}>
                      <span className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center ${picked.has(s.id) ? 'bg-brand-600 border-brand-600' : 'border-slate-300'}`}>
                        {picked.has(s.id) && <Check size={11} className="text-white" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-800 truncate">{s.name}</span>
                        <span className="block text-[11px] text-slate-400 truncate">
                          {s.age ? `${s.age} سنة · ` : ''}{s.guardian?.name || 'بلا ولي أمر'}
                          {s.guardian?.phone ? ` · ${s.guardian.phone}` : ''}
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">{agoText(s.createdAt) || ''}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="flex gap-2 mt-5">
              <button className={btnPrimary + ' flex-1'} disabled={!picked.size} onClick={putBack}>
                أرجع {picked.size ? `${picked.size}` : ''}
              </button>
              <button className={btnGhost} onClick={closeModal}>إلغاء</button>
            </div>
          </Modal>
        );
      })()}

      {(modal === 'addParticipant' || modal === 'editParticipant') && (
        <Modal title={modal === 'addParticipant' ? (isGrouped ? 'إضافة مشترك' : 'إضافة مشارك') : 'تعديل المشارك'} onClose={closeModal}>
          {/*
            الاسم يبحث في قاعدة المشتركين وأنت تكتب: تختار الموجود فينربط تسجيله
            بسجلّه (فتعرف بعدين كم برنامجًا حضر وكم دفع)، أو تكمل باسم جديد.
          */}
          <Field label="اسم الطالب"
            hint={form.studentId ? undefined : (canGuardians ? 'اكتب الاسم — لو مسجّل عندك من قبل بيطلع لك.' : undefined)}>
            <input className={inputCls} value={form.name || ''} autoComplete="off"
              onChange={(e) => setForm({ ...form, name: e.target.value, studentId: null, unlinked: false, error: '' })} />
          </Field>

          {form.studentId && (() => {
            const s = data.students.find((x) => x.id === form.studentId);
            const g = s && data.guardians.find((x) => x.id === s.guardianId);
            return (
              <div className="-mt-2 mb-4 bg-brand-50 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                <div className="text-xs text-brand-900 min-w-0">
                  <b>مربوط بسجلّه</b>
                  {g && <span className="text-brand-700"> · ولي الأمر: {g.name}</span>}
                  {s?.health && <span className="block text-amber-700 mt-0.5">⚠ {s.health}</span>}
                </div>
                <button type="button" className="text-xs text-slate-500 shrink-0" onClick={() => setForm({ ...form, studentId: null, unlinked: true })}>فك</button>
              </div>
            );
          })()}

          {/*
            المتأخرات تُقال هنا لأن هنا لحظة القرار: هو واقف قدامك الآن.
            بعد ما تسجّله وتمشي، ما عاد لك عليه سبيل إلا مكالمة.
          */}
          {(() => {
            const late = arrearsOf(form.studentId, form.name, program?.id);
            if (!late.length) return null;
            return (
              <div className="-mt-2 mb-4 bg-red-50 border border-red-200 rounded-xl px-3.5 py-3">
                <div className="text-sm font-bold text-red-700">⚠️ عليه متأخرات: {arrearsText(late)}</div>
                <div className="mt-1.5 space-y-0.5">
                  {late.map((r, i) => (
                    <div key={i} className="text-[11px] text-red-600">
                      {r.label} — {r.known ? `${fmt(r.due)} ر.س` : 'بلا مبلغ مسجّل'}
                      {r.program.termKey ? ` · ${seasonLabel(r.program.termKey)}` : ''}
                    </div>
                  ))}
                </div>
                <div className="text-[11px] text-red-500 mt-1.5 leading-relaxed">
                  ما يمنع تسجيله — بس تعرفها الآن وهو قدامك، لا بعد سنة.
                </div>
              </div>
            );
          })()}

          {canGuardians && !form.studentId && (form.name || '').trim().length >= 2 && (() => {
            const hits = searchStudents(data.students, form.name, 5);
            if (!hits.length) return null;
            return (
              <div className="-mt-2 mb-4 border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                {hits.map((s) => {
                  const g = data.guardians.find((x) => x.id === s.guardianId);
                  return (
                    <button key={s.id} type="button" className="w-full text-right px-3 py-2.5 hover:bg-slate-50"
                      onClick={() => setForm({ ...form, name: s.name, studentId: s.id, unlinked: false, error: '' })}>
                      <div className="text-sm font-semibold text-slate-800">{s.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {[g?.name, s.school, s.age && `${s.age} سنة`].filter(Boolean).join(' · ') || 'بلا تفاصيل'}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })()}

          {/*
            بدونه يمشي التسجيل مثل ما كان؛ ومعه يدخل الطالب قاعدة المشتركين
            ويصير لك طريق توصله — وهو نفسه اللي يمنع تكرار ولي الأمر.
          */}
          {canGuardians && (
            <Field label="جوال ولي الأمر (اختياري)"
              hint="تكتبه فيدخل الطالب قائمة المشتركين وتقدر تكلّمه من «ما دفع». وتقدر تتركه فاضيًا.">
              <input className={inputCls} dir="ltr" inputMode="tel" value={form.gPhone || ''}
                onChange={(e) => setForm({ ...form, gPhone: e.target.value, error: '' })} placeholder="05xxxxxxxx" />
            </Field>
          )}

          <Field label="طريقة الدفع / التصنيف">
            <select className={inputCls} value={form.accountId || data.faidAccounts[0]?.id || ''}
              onChange={(e) => setForm({ ...form, accountId: e.target.value, ...(e.target.value === 'unpaid' ? { amount: 0 } : {}) })}>
              {data.faidAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              <option value="unpaid">ما دفع</option>
            </select>
          </Field>
          {isGrouped && (
            <Field label="الأيام المسجّل فيها" hint="يقدر يسجّل كل الأيام، أو يوم واحد، أو يجي متأخر ويسجّل من اليوم الثالث.">
              <div className="flex items-center gap-2 mb-2">
                <button type="button" onClick={() => toggleAllParticipantDays(true)} className="text-xs text-brand-600 hover:underline">تحديد الكل</button>
                <span className="text-slate-200">|</span>
                <button type="button" onClick={() => toggleAllParticipantDays(false)} className="text-xs text-slate-500 hover:underline">إلغاء الكل</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(program?.weeks || []).map((w) => {
                  const on = (form.days || []).includes(w.id);
                  return (
                    <button key={w.id} type="button" onClick={() => toggleParticipantDay(w.id)}
                      className={`text-xs px-3 py-2 rounded-lg border text-right ${on ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>
                      {w.name}{w.date ? <span className={`block text-[10px] ${on ? 'text-brand-200' : 'text-slate-400'}`}>{w.date}</span> : null}
                    </button>
                  );
                })}
              </div>
              <div className="text-xs text-slate-500 mt-2">مسجّل في <b>{(form.days || []).length}</b> من {say((program?.weeks || []).length, 'day')}</div>
            </Field>
          )}
          {/* الاشتراك في التسجيل اليدوي: نفس خيارَي الرابط، لمن يدفع عندك */}
          {modal === 'addParticipant' && !isGrouped && (() => {
            const { left, packs } = packsHere();
            if (!packs.length) return null;
            const pick = 'w-full text-right px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 mb-2';
            const on = 'border-brand-600 bg-brand-50';
            const off = 'border-slate-200';
            return (
              <Field label="التسجيل">
                {packs.map((pk) => (
                  <button key={pk.id} type="button" className={`${pick} ${form.packId === pk.id ? on : off}`}
                    onClick={() => setForm({ ...form, packId: pk.id, amount: pk.total, amountTouched: false, error: '' })}>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-800">{pk.name}</span>
                      <span className="block text-[11px] text-slate-400">{say(pk.span, 'friday')}</span>
                    </span>
                    <span className="shrink-0 font-bold text-brand-700">{fmt(pk.total)}</span>
                  </button>
                ))}
                <button type="button" className={`${pick} ${form.packId ? off : on}`}
                  onClick={() => setForm({ ...form, packId: '', error: '' })}>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">هذي الجمعة</span>
                    <span className="block text-[11px] text-slate-400">{week?.name || 'اليوم اللي أنت فيه'}</span>
                  </span>
                </button>
              </Field>
            );
          })()}
          {/* مبلغ الاشتراك مقطوع، والقسمة على الدفاتر تُحسب — فما يُكتب بيد */}
          {form.packId && form.accountId !== 'unpaid' && (() => {
            const { left, packs } = packsHere();
            const pk = packs.find((x) => x.id === form.packId);
            if (!pk) return null;
            /**
             * من جاء متأخّرًا تبدأ باقته من جمعته، فما مضى ما يمسّه. ونصيب
             * الجمعة قسمةُ المبلغ على المدّة المعلنة — لا على ما بقي منها.
             */
            const mine = left.slice(0, pk.span);
            const each = Math.floor(pk.total / Math.max(1, pk.span));
            return (
              <div className="bg-brand-50 border border-brand-100 rounded-xl px-3.5 py-2.5 text-[12px] text-brand-800 font-semibold leading-7 mb-4">
                يدفع <b>{fmt(pk.total)} ر.س</b> — ينزل <b>{fmt(each)}</b> في دفتر كل جمعة.
                {mine.length > 0 && (
                  <><br /><span className="font-normal">يبدأ من <b>{mine[0].name}</b> — {mine.length} من {pk.span}.</span></>
                )}
              </div>
            );
          })()}
          {!form.packId && form.accountId !== 'unpaid' && (
            <Field
              label={isGrouped ? 'مبلغ الاشتراك (ر.س)' : 'المبلغ (ر.س)'}
              hint={isGrouped
                ? (Number(program?.dayPrice || 0) > 0
                  ? `مقترح من سعر اليوم (${fmt(program.dayPrice)} ر.س × ${say((form.days || []).length, 'day')}). تقدر تعدّله.`
                  : 'المبلغ المدفوع فعليًا عن الأيام المسجّل فيها، يُحتسب مرة وحدة.')
                : undefined}>
              <input type="number" className={inputCls} value={form.amount ?? ''}
                onChange={(e) => setForm({ ...form, amount: e.target.value, amountTouched: true })} />
            </Field>
          )}
          {/* واقفٌ قدامك الآن فعلًا — فلا تحتاج تدوّر عليه بعدها في قائمة الحضور */}
          {modal === 'addParticipant' && selectedWeekId
            && (!isGrouped || (form.days || []).includes(selectedWeekId)) && (
            <label className="flex items-center gap-2.5 mb-4 px-3.5 py-3 rounded-xl border border-slate-200 cursor-pointer select-none">
              <input type="checkbox" checked={Boolean(form.attendToday)}
                onChange={(e) => setForm({ ...form, attendToday: e.target.checked })} />
              <span className="text-sm text-slate-700"><b>حاضر اليوم</b> — يُسجَّل «حاضر» فورًا مع الإضافة.</span>
            </label>
          )}
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={modal === 'addParticipant' ? addParticipant : saveParticipantEdit}>
              {modal === 'addParticipant' ? 'إضافة' : 'حفظ'}
            </button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'studentAttendance' && program && (
        <Modal title="حضور الطلاب" onClose={closeModal} wide>
          <Field label="اسم الطالب" hint="يبحث داخل هذا البرنامج فقط — بالاسم، ولو ما كان مربوطًا برقم جوال.">
            <div className="relative">
              <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
              <input className={inputCls + ' pr-9'} autoFocus value={form.q || ''}
                onChange={(e) => setForm({ ...form, q: e.target.value })} placeholder="مثال: محمد عبدالله" />
            </div>
          </Field>
          {(() => {
            const q = (form.q || '').trim();
            if (q.length < 2) {
              // قبل أن يكتب شيئًا: أكثر خمسةٍ حضورًا في هذا البرنامج
              const top = topAttendance(program, 5);
              if (!top.length) return null;
              return (
                <div className={cardCls} data-testid="top-attendance">
                  <div className="text-sm font-bold text-slate-700 mb-2.5">أكثر خمسة حضورًا</div>
                  <div className="space-y-1.5">
                    {top.map((r, i) => (
                      <div key={r.name} className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 shrink-0 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold flex items-center justify-center">{i + 1}</span>
                          <span className="font-semibold text-slate-800 truncate">{r.name}</span>
                        </span>
                        <Badge tone={r.attended === r.total ? 'green' : 'brand'}>حضر {r.attended} من {r.total}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
            const results = programAttendanceSearch(q);
            if (!results.length) return <div className={emptyCls}>ما فيه طالب بهذا الاسم في هذا البرنامج.</div>;
            return (
              <div className="space-y-2.5">
                {results.map((r) => (
                  <div key={r.name} className={cardCls}>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="font-bold text-slate-800">{r.name}</div>
                      <Badge tone={r.attended === r.total ? 'green' : r.attended ? 'brand' : 'slate'}>
                        حضر {r.attended} من {r.total}
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      {r.rows.map((row, i) => (
                        <div key={i} className="flex items-center justify-between text-[12px] border-t border-slate-50 pt-1.5">
                          <span className="text-slate-500">{row.weekName || '—'}</span>
                          <Badge tone={row.status === 'حاضر' ? 'green' : row.status === 'غائب' ? 'red' : 'slate'}>{row.status}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
          <div className="flex gap-2 mt-5"><button className={btnGhost + ' flex-1'} onClick={closeModal}>إغلاق</button></div>
        </Modal>
      )}

      {modal === 'add_collections' && (
        <LedgerItemModal title="تحصيل إضافي" accounts={data.faidAccounts} form={form} setForm={setForm}
          accountLabel="استلم في حساب" notePlaceholder="مثال: تحصيل عام للبرنامج"
          hint="يُضاف لإيراد البرنامج. ما يمس رصيد فيض إلا لما ترحّل نصيب فيض."
          onSubmit={() => addLedgerItem('collections')} onClose={closeModal} />
      )}
      {modal === 'add_expenseItems' && (
        <LedgerItemModal title="مصروف برنامج" accounts={data.faidAccounts} form={form} setForm={setForm}
          accountLabel="صُرف من حساب" notePlaceholder="مثال: ميداليات"
          hint="يُخصم من إيراد البرنامج قبل التوزيع بين المدرسة وفيض."
          onSubmit={() => addLedgerItem('expenseItems')} onClose={closeModal} />
      )}
      {modal === 'add_schoolPayouts' && (
        <LedgerItemModal title="نصيب مدارس الرواد" accounts={data.faidAccounts} form={form} setForm={setForm}
          accountLabel="صُرف من حساب" notePlaceholder="مثال: تسليم نقدي"
          hint="جزء من الصافي بعد خصم المصروفات."
          onSubmit={() => addLedgerItem('schoolPayouts')} onClose={closeModal} />
      )}
      {modal === 'add_faidPayouts' && (
        <LedgerItemModal title="نصيب فريق فيض" accounts={data.faidAccounts} form={form} setForm={setForm}
          accountLabel="الحساب المرجعي" notePlaceholder="مثال: نصيب الفريق"
          hint="بعد تسجيله تقدر ترحّله لرصيد فيض بضغطة زر من لوحة التوزيع."
          onSubmit={() => addLedgerItem('faidPayouts')} onClose={closeModal} />
      )}

      {modal === 'transferFaid' && activeLedger && (
        <Modal title="ترحيل نصيب فيض إلى الرصيد" onClose={closeModal} wide>
          <div className="bg-brand-50 rounded-xl px-4 py-3 mb-4 text-sm text-brand-800">
            المبلغ المُرحّل: <b>{fmt(L.faid(activeLedger))} ر.س</b>
            <div className="text-xs text-brand-600 mt-1">راح تُسجَّل عملية «إيراد» في فيض، ويقدر ترجع عنها بإلغاء الترحيل.</div>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <button type="button" onClick={() => setForm({ ...form, splitMode: !form.splitMode, splitRows: [{}, {}], error: '' })}
              className={`text-xs px-3 py-1.5 rounded-lg border ${form.splitMode ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>
              تقسيم المبلغ على أكثر من حساب
            </button>
          </div>

          {!form.splitMode ? (
            <Field label="يدخل في حساب">
              <select className={inputCls} value={form.accountId || ''} onChange={(e) => setForm({ ...form, accountId: e.target.value, error: '' })}>
                <option value="">اختر الحساب</option>
                {data.faidAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          ) : (
            <Field label="توزيع المبلغ على الحسابات">
              <div className="space-y-2">
                {(form.splitRows || [{}, {}]).map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select className={inputCls} value={row.accountId || ''} onChange={(e) => updateSplitRow(idx, { accountId: e.target.value })}>
                      <option value="">الحساب</option>
                      {data.faidAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                    <input type="number" className={inputCls} placeholder="المبلغ" value={row.amount || ''} onChange={(e) => updateSplitRow(idx, { amount: e.target.value })} />
                    <button type="button" onClick={() => removeSplitRow(idx)} className="text-slate-400 hover:text-red-500 shrink-0"><X size={16} /></button>
                  </div>
                ))}
                <button type="button" onClick={addSplitRow} className="text-xs text-brand-600 flex items-center gap-1"><Plus size={14} /> إضافة حساب</button>
                <div className="text-xs text-slate-400 pt-1">
                  المجموع: {fmt(sumAmt(form.splitRows))} من {fmt(L.faid(activeLedger))} ر.س
                </div>
              </div>
            </Field>
          )}

          <Field label="البيان"><input className={inputCls} value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder={isGrouped ? `نصيب فيض - ${program?.name}` : `نصيب فيض - ${program?.name} - ${week?.name}`} /></Field>
          <Field label="التاريخ (هـ)"><input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1447/02/01" /></Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={doTransferFaid}><Send size={15} /> ترحيل</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'addFaid' && (
        <Modal title="عملية يدوية - فيض" onClose={closeModal} wide>
          <Field label="النوع">
            <div className="flex gap-2">
              {['إيراد', 'مصروف'].map((t) => (
                <button key={t} onClick={() => setForm({ ...form, type: t })}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${(form.type || 'إيراد') === t ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>{t}</button>
              ))}
            </div>
          </Field>

          <div className="flex items-center gap-2 mb-4">
            <button type="button" onClick={() => setForm({ ...form, splitMode: !form.splitMode, splitRows: [{}, {}] })}
              className={`text-xs px-3 py-1.5 rounded-lg border ${form.splitMode ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>
              تقسيم المبلغ على أكثر من حساب
            </button>
          </div>

          {!form.splitMode && (
            <>
              <Field label="الحساب">
                <select className={inputCls} value={form.accountId || ''} onChange={(e) => setForm({ ...form, accountId: e.target.value, error: '' })}>
                  <option value="">اختر الحساب</option>
                  {data.faidAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </Field>
              <Field label="المبلغ (ر.س)"><input type="number" className={inputCls} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value, error: '' })} /></Field>
            </>
          )}

          {form.splitMode && (
            <Field label="توزيع المبلغ على الحسابات">
              <div className="space-y-2">
                {(form.splitRows || [{}, {}]).map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select className={inputCls} value={row.accountId || ''} onChange={(e) => updateSplitRow(idx, { accountId: e.target.value })}>
                      <option value="">الحساب</option>
                      {data.faidAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                    <input type="number" className={inputCls} placeholder="المبلغ" value={row.amount || ''} onChange={(e) => updateSplitRow(idx, { amount: e.target.value })} />
                    <button type="button" onClick={() => removeSplitRow(idx)} className="text-slate-400 hover:text-red-500 shrink-0"><X size={16} /></button>
                  </div>
                ))}
                <button type="button" onClick={addSplitRow} className="text-xs text-brand-600 flex items-center gap-1"><Plus size={14} /> إضافة حساب</button>
                <div className="text-xs text-slate-400 pt-1">الإجمالي: {fmt(sumAmt(form.splitRows))} ر.س</div>
              </div>
            </Field>
          )}

          <Field label="البند" hint="على وش صُرف أو منين جا: برنامج خيركم، رواتب، تشغيلي…">
            <input className={inputCls} list="faid-projects" value={form.project || ''} onChange={(e) => setForm({ ...form, project: e.target.value })} placeholder="برنامج خيركم" />
            <datalist id="faid-projects">{faidValues('project').map((v) => <option key={v} value={v} />)}</datalist>
          </Field>
          <Field label="المستفيد (اختياري)" hint="مين استلم المبلغ: فهد، عبدالعزيز…">
            <input className={inputCls} list="faid-payees" value={form.payee || ''} onChange={(e) => setForm({ ...form, payee: e.target.value })} placeholder="فهد" />
            <datalist id="faid-payees">{faidValues('payee').map((v) => <option key={v} value={v} />)}</datalist>
          </Field>
          <Field label="البيان"><input className={inputCls} value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="مثال: راتب الترم الأول" /></Field>
          <Field label="التاريخ (هـ)"><input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1448/02/01" /></Field>
          <Field label="الموسم" hint="على أي ترم تنحسب هذي العملية. الرصيد ما يتأثر — بس الإيراد والمصروف.">
            <select className={inputCls} value={form.termKey === undefined ? termKey : form.termKey}
              onChange={(e) => setForm({ ...form, termKey: e.target.value })}>
              {seasonKeys.map((k) => <option key={k} value={k}>{seasonLabel(k)}</option>)}
              <option value="">بلا موسم</option>
            </select>
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={addFaidAdjustment}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'addFaidAccount' && (
        <Modal title="حساب فيض جديد" onClose={closeModal}>
          <Field label="اسم الحساب"><input className={inputCls} value={form.value || ''} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="مثال: أبو فارس" /></Field>
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={addFaidAccount}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {(modal === 'addUser' || modal === 'editUser') && (
        <Modal title={modal === 'editUser' ? 'تعديل المستخدم' : (data.users.length === 0 ? 'أنشئ حسابك أنت أولًا' : 'مستخدم جديد')} onClose={closeModal} wide>
          {modal === 'addUser' && data.users.length === 0 && (
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 text-sm text-amber-900 mb-4 flex items-start gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>أول ما تضيف مستخدم، يصير الدخول إجباريًا. فأنشئ <b>حسابك أنت</b> أول (بدور مدير)، وبعدها ضيف بقية الفريق — وإلا انقفلت برّا التطبيق.</span>
            </div>
          )}
          <Field label="الاسم"><input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="الجوال — اختياري" hint="منه يصله تذكير التقرير بضغطة. وبدونه تختار الرقم بنفسك من واتساب.">
            <input className={inputCls} dir="ltr" inputMode="tel" value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="05xxxxxxxx" />
          </Field>
          <Field label="اسم المستخدم" hint="اللي يكتبه عند الدخول. حروف إنجليزية وأرقام بدون مسافات.">
            <input className={inputCls} dir="ltr" value={form.username || ''} onChange={(e) => setForm({ ...form, username: e.target.value, error: '' })} placeholder="saad" />
          </Field>
          <Field label={modal === 'editUser' ? 'كلمة مرور جديدة (اتركها فاضية لو ما تبي تغيّرها)' : 'كلمة المرور'}>
            <input className={inputCls} dir="ltr" value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value, error: '' })} placeholder="••••••" />
          </Field>
          <Field label="الدور" hint={modal === 'addUser' && data.users.length === 0
            ? 'أول حساب لازم يكون مديرًا — هذا حسابك أنت.'
            : 'دور «مدير» يملك كل الصلاحيات ويقدر يدير المستخدمين.'}>
            <select className={inputCls} disabled={modal === 'addUser' && data.users.length === 0}
              value={modal === 'addUser' && data.users.length === 0 ? 'مدير' : (form.role || ROLES[0])}
              onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="الصلاحيات (الأقسام التي يقدر يشوفها)" hint="دور «مدير» يملك كل الصلاحيات تلقائيًا.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PERMS.map((p) => (
                <button key={p} type="button" onClick={() => togglePerm(p)}
                  className={`text-xs px-3 py-2 rounded-lg border text-right ${(form.permissions || []).includes(p) ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>{p}</button>
              ))}
            </div>
            {/*
              «يشوف فقط» ما تُعرض إلا لخيركم: الوعد بها في قسمٍ لم تُحرَس فيه
              الأزرارُ كذبٌ على صاحب التطبيق. تُضاف لغيرها متى حُرست فيه.
            */}
            {['خيركم', 'القيمي'].filter((perm) => (form.permissions || []).includes(perm)).map((perm) => (() => {
              const ro = (form.readOnly || []).includes(perm);
              const set = (v) => setForm({
                ...form,
                readOnly: v ? [...(form.readOnly || []).filter((x) => x !== perm), perm]
                  : (form.readOnly || []).filter((x) => x !== perm),
              });
              return (
                <div key={perm} className="bg-slate-50 rounded-xl p-3 mt-3">
                  <div className="text-xs text-slate-500 mb-2.5">{perm}:</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => set(false)}
                      className={`rounded-lg py-2.5 text-sm font-semibold border ${ro ? 'bg-white border-slate-200 text-slate-600' : 'bg-brand-600 border-brand-600 text-white'}`}>
                      يعدّل
                    </button>
                    <button type="button" onClick={() => set(true)}
                      className={`rounded-lg py-2.5 text-sm font-semibold border ${ro ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-slate-200 text-slate-600'}`}>
                      يشوف فقط
                    </button>
                  </div>
                  {ro && (
                    <div className="text-xs text-slate-400 mt-2 leading-6">
                      {perm === 'القيمي'
                        ? 'يقرأ القيمي ومقاطعه، وما أمامه إضافةٌ ولا قلمٌ ولا سلة.'
                        : 'يقرأ الطلاب والجلسات والتقرير، وما أمامه إضافةٌ ولا قلمٌ ولا سلة.'}
                    </div>
                  )}
                </div>
              );
            })())}
          </Field>
          <Field label="اسمه في السفرات" hint="لو يدفع في السفرات اربطه باسمه: يدخل بحسابه فيرى ما دفع وما استلم وما بقي له (وحده، لا غيره).">
            <div className="flex flex-wrap gap-1.5" data-testid="payer-link">
              {[...new Set([...TRIP_CREW, ...(data.trips || []).flatMap((t) => tripPeople(t))])].map((n) => (
                <button key={n} type="button" data-testid={`link-${n}`}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border ${form.payerName === n ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}
                  onClick={() => setForm({ ...form, payerName: form.payerName === n ? '' : n })}>{n}</button>
              ))}
            </div>
            <input className={inputCls + ' mt-2'} value={form.payerName || ''} onChange={(e) => setForm({ ...form, payerName: e.target.value })} placeholder="أو اكتب الاسم كما يُكتب دافعًا" />
          </Field>
          {/* مخرجٌ لمن لا يحضر يوم البرنامج، فلا تصير البطاقة ضجيجًا يُتجاهَل */}
          <Field label="تقرير اليوم">
            <div className="flex gap-2">
              {[{ v: false, l: 'يُطالَب به' }, { v: true, l: 'لا يُطالَب' }].map((o) => (
                <button key={String(o.v)} type="button" onClick={() => setForm({ ...form, noReport: o.v })}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${Boolean(form.noReport) === o.v ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>{o.l}</button>
              ))}
            </div>
          </Field>
          <Field label="نطاق الوصول للأيام">
            <div className="flex gap-2 mb-2">
              {[{ v: 'all', l: 'كل الأيام' }, { v: 'limited', l: 'أيام محددة فقط' }].map((o) => (
                <button key={o.v} type="button" onClick={() => setForm({ ...form, accessScope: o.v })}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${(form.accessScope || 'all') === o.v ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>{o.l}</button>
              ))}
            </div>
            {form.accessScope === 'limited' && (
              <div className="text-xs text-brand-800 bg-brand-50 border border-brand-100 rounded-lg px-3 py-2 mb-2">
                الأيام اللي تحددها له يقدر يحضّرها ويسجّل فيها، حتى لو ما علّمت له صلاحية «الأسابيع والحضور».
              </div>
            )}
            {/*
              «يُطالَب به» بلا يومٍ واحد مختار لا يُطالِب أحدًا فعليًا — المطالبة
              تمرّ من هذي الأيام نفسها (mustReport في taqreer.js)، فمن حدّد
              له «يُطالَب» وترك القائمة فارغة يظنّه مطالَبًا وهو ليس كذلك،
              ولا يظهر اسمه عند أحد.
            */}
            {form.accessScope === 'limited' && !form.noReport && !(form.allowedWeeks || []).length && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2">
                ⚠️ حدّدتَه «يُطالَب بتقرير» لكن ما اخترت له أي يوم تحت — فلن يُطالَب فعليًا
                ولن يظهر اسمه في تقارير اليوم حتى تختار له يومًا واحدًا على الأقل.
              </div>
            )}
            {form.accessScope === 'limited' && (() => {
              /*
                القائمة كانت كل أيام كل البرامج من كل المواسم في صندوق واحد —
                تطول مع كل ترم يمر. صارت سطرًا لكل برنامج ينفتح على أيامه،
                وما تعرض إلا برامج الموسم إلا لو طلب القديمة.
              */
              const q = scopeQuery.trim();
              const pool = scopeOld ? data.programs : allTermPrograms;
              const list = !q ? pool
                : pool.filter((p) => p.name.includes(q) || (p.weeks || []).some((w) => w.name.includes(q)));
              const picked = form.allowedWeeks || [];
              const countIn = (p) => picked.filter((a) => a.programId === p.id).length;
              const toggleAll = (p) => {
                const ids = (p.weeks || []).map((w) => w.id);
                const allOn = ids.length > 0 && ids.every((id) => picked.some((a) => a.programId === p.id && a.weekId === id));
                setForm({
                  ...form,
                  allowedWeeks: allOn
                    ? picked.filter((a) => a.programId !== p.id)
                    : [...picked.filter((a) => a.programId !== p.id), ...ids.map((id) => ({ programId: p.id, weekId: id }))],
                });
              };
              return (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs text-slate-500">مختار <b className="text-slate-800">{picked.length}</b> يوم</span>
                    <button type="button" className="text-xs text-brand-600"
                      onClick={() => setScopeOld(!scopeOld)}>
                      {scopeOld ? 'الموسم الحالي فقط' : 'أظهر المواسم السابقة'}
                    </button>
                  </div>
                  {pool.length > 4 && (
                    <input className={inputCls + ' mb-2'} value={scopeQuery} onChange={(e) => setScopeQuery(e.target.value)}
                      placeholder="ابحث باسم البرنامج أو اليوم" />
                  )}
                  <div className="max-h-72 overflow-y-auto border border-slate-100 rounded-lg p-2 space-y-1">
                    {list.length === 0 && (
                      <div className="text-xs text-slate-400 p-2">
                        {pool.length === 0 ? 'ما فيه برامج في هذا الموسم.' : 'ما فيه برنامج بهذا الاسم.'}
                      </div>
                    )}
                    {list.map((p) => {
                      const on = scopeOpen.includes(p.id);
                      const n = countIn(p);
                      return (
                        <div key={p.id} className="rounded-lg">
                          <div className="flex items-center gap-2">
                            <button type="button" className="flex-1 min-w-0 flex items-center gap-2 px-2 py-2 text-right hover:bg-slate-50 rounded-lg"
                              onClick={() => setScopeOpen(on ? scopeOpen.filter((x) => x !== p.id) : [...scopeOpen, p.id])}>
                              <ChevronLeft size={14} className={`text-slate-300 shrink-0 transition-transform ${on ? 'rotate-90' : '-rotate-90'}`} />
                              <span className="text-sm text-slate-800 truncate">{p.name}</span>
                              <span className={`text-[11px] shrink-0 mr-auto ${n ? 'text-brand-700 font-semibold' : 'text-slate-400'}`}>
                                {n} من {(p.weeks || []).length}
                              </span>
                            </button>
                            <button type="button" onClick={() => toggleAll(p)}
                              className="text-[11px] text-slate-500 border border-slate-200 rounded-lg px-2 py-1.5 shrink-0">الكل</button>
                          </div>
                          {on && (
                            <div className="pr-6">
                              {(p.weeks || []).length === 0 && <div className="text-[11px] text-slate-400 px-2 py-1.5">ما فيه أيام في هذا البرنامج.</div>}
                              {(p.weeks || []).map((w) => (
                                <label key={w.id} className="flex items-center gap-2 px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50 rounded cursor-pointer">
                                  <input type="checkbox" checked={picked.some((a) => a.programId === p.id && a.weekId === w.id)} onChange={() => toggleAllowedWeek(p.id, w.id)} />
                                  {w.name}
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </Field>
          {/*
            تظهر فقط لمن ضُيّق نطاقُه ويومٌ واحد على الأقل مفتوحٌ له —
            قبلها ما فيه يومٌ يؤكّد فيه شيئًا، فالخانة بلا معنى.
          */}
          {form.accessScope === 'limited' && (form.allowedWeeks || []).length > 0 && (
            <Field label="صلاحية التأكيد" hint="يأكّد وصول مبلغ من سجّل من الرابط العام في أيامه، بلا ما يرى مبلغًا ولا حسابًا.">
              <div className="flex gap-2">
                {[{ v: false, l: 'لا' }, { v: true, l: 'نعم' }].map((o) => (
                  <button key={String(o.v)} type="button" onClick={() => setForm({ ...form, canConfirm: o.v })}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border ${Boolean(form.canConfirm) === o.v ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>{o.l}</button>
                ))}
              </div>
            </Field>
          )}
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={saveUser}>{modal === 'editUser' ? 'حفظ' : 'إضافة'}</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'editCompetition' && (
        <Modal title={form.id ? 'تعديل المسابقة' : 'مسابقة جديدة'} onClose={closeModal} wide>
          {/* أول خانة: الفكرة لها صاحب، ويبقى اسمه معها في بنك المسابقات */}
          <Field label="صاحب الفكرة" hint="مين جاب هذي المسابقة. اختياري.">
            <input className={inputCls} value={form.author || ''} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="مثال: عبدالله" />
          </Field>
          <Field label="اسم المسابقة">
            <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder="مثال: سباق الأقماع" />
          </Field>
          <Field label="فكرة المسابقة" hint="اشرحها بحيث أي أحد يقراها بعد سنة يقدر ينفذها.">
            <textarea className={inputCls + ' h-28'} value={form.idea || ''} onChange={(e) => setForm({ ...form, idea: e.target.value })}
              placeholder="تُقسّم المجموعة فريقين، وكل فريق يمرّر الكورة بين الأقماع بدون ما تطيح…" />
          </Field>
          {/* المسابقة الوحدة تصلح لأكثر من مرحلة، فتُكتب مرة وتظهر في القائمتين */}
          <Field label="المرحلة" hint="تقدر تختار أكثر من وحدة. والفاضي يعني تصلح للكل.">
            <LevelPicker value={form.levels || []} onChange={(levels) => setForm({ ...form, levels })} />
          </Field>

          <Field label="الأدوات المطلوبة" hint="اسم الأداة وكميتها. مثال: أقماع ٦، كورة ٢.">
            <div className="flex gap-2 mb-2">
              <input className={inputCls} value={form.toolName || ''} onChange={(e) => setForm({ ...form, toolName: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTool(); } }} placeholder="أقماع" />
              <input type="number" className={inputCls + ' w-24'} value={form.toolQty || ''} onChange={(e) => setForm({ ...form, toolQty: e.target.value })} placeholder="العدد" />
              <button type="button" onClick={addTool} className="bg-brand-50 text-brand-800 px-4 rounded-lg text-sm font-semibold shrink-0">إضافة</button>
            </div>
            {(form.tools || []).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {form.tools.map((t) => (
                  <span key={t.id} className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-700 rounded-lg pr-3 pl-1.5 py-1.5 text-sm">
                    {t.name}{t.qty > 1 && <span className="text-slate-400">×{t.qty}</span>}
                    <button type="button" onClick={() => removeTool(t.id)} className="text-slate-400 hover:text-red-500"><X size={13} /></button>
                  </span>
                ))}
              </div>
            )}
          </Field>

          <Field label="صور مرجعية" hint="تُصغَّر وتُرفع للخادم، فما تثقّل بيانات الفريق.">
            <input type="file" accept="image/*" multiple disabled={form.imgBusy}
              onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }}
              className="block w-full text-sm text-slate-500 file:mr-0 file:ml-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-800 disabled:opacity-50" />
            {form.imgBusy && <div className="text-xs text-slate-400 mt-2">جاري الرفع…</div>}
            {form.imgError && <div className="text-xs text-red-500 mt-2">{form.imgError}</div>}
            {(form.photos || []).length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-3">
                {form.photos.map((ph) => (
                  <div key={ph.id} className="relative">
                    <img src={photoSrc(ph)} alt="" className="w-full h-20 object-cover rounded-lg border border-slate-100" />
                    <button type="button" onClick={() => removePhoto(ph.id)}
                      className="absolute top-1 left-1 bg-white/90 rounded-full p-1 text-slate-500 hover:text-red-500"><X size={12} /></button>
                  </div>
                ))}
              </div>
            )}
          </Field>

          <Field label="تاريخ التنفيذ (هـ) — اختياري">
            <input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1448/02/10" />
          </Field>
          <Field label="عدد المشاركين — اختياري">
            <input type="number" className={inputCls} value={form.participants || ''} onChange={(e) => setForm({ ...form, participants: e.target.value })} />
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={saveCompetition}>{form.id ? 'حفظ' : 'إضافة'}</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {/* في أي جمعة سُوّيت هذي المسابقة */}
      {modal === 'addRun' && (
        <Modal title="سجّل جمعة" onClose={closeModal}>
          <WeekPicker programs={data.programs} form={form} setForm={setForm} />
          <SupervisorPicker users={data.users} value={form.supervisors || []} helper={form.helper || ''}
            onChange={(supervisors) => setForm({ ...form, supervisors })}
            onHelper={(helper) => setForm({ ...form, helper })} />
          {/* اليوم المحسوب يوم الإقامة لا يوم تسجيلها في البنك */}
          <div className="text-[11px] text-slate-400 -mt-2 mb-3">اليوم المحسوب هو يوم الإقامة، لا يوم تسجيلها في بنك المسابقات.</div>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={addRun}>سجّل</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {/*
        قراءة تقرير قائدٍ عن يومه، ومنه يُربط ما كتبه بسجلّ صاحبه.

        والربط بيد المدير وحده — هكذا أرادها صاحب التطبيق: يكتبها القائد
        نصًّا، ولا تدخل سجلَّ ولدٍ إلا بعد أن يقرأها مَن يقرأ.
      */}
      {modal === 'readReport' && (() => {
        const r = (data.dayReports || []).find((x) => x.id === form.reportId);
        if (!r) return null;
        const who = data.users.find((u) => u.id === r.userId);
        return (
          <Modal title={`تقرير ${who?.name || 'قائد'}`} onClose={closeModal} wide>
            <div className="text-[11px] text-slate-400 mb-4">{hijri(r.at)}</div>
            {/*
              كلُّ الخانات تُقرأ — حتى المحذوفة منها — لأن ما كُتب في يومه
              يبقى خبرَ ذلك اليوم ولو غُيّر النموذج بعده.

              وزرُّ الربط تحت كلِّ خانة، لا تحت «الطلاب» وحدها: الخانات صارت
              بيد المدير يحذفها ويضيفها، فلا يُبنى الربطُ على خانةٍ قد تُحذف.
            */}
            {allReportFields(data).map((f) => {
              const val = fieldValue(r, f.id);
              if (!val.trim() && f.hidden) return null;
              return (
                <div key={f.id} className="mb-4">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs font-bold text-slate-500">{f.label}</span>
                    {f.hidden && <Badge tone="slate">خانة محذوفة</Badge>}
                  </div>
                  <div className="bg-slate-50 rounded-xl px-3 py-2.5 text-[13.5px] text-slate-700 leading-8 whitespace-pre-wrap">
                    {val || '—'}
                  </div>
                  {/*
                    والربطُ للمدير وحده — صارت النافذةُ تُفتح لمن أُعطي «قراءة
                    تقارير اليوم»، وما كُتب في سجلّ ولدٍ يبقى معه، فلا يكتبه
                    إلا من يُسأل عنه.
                  */}
                  {val.trim() && isAdmin && (
                    <button className={btnGhostBox + ' w-full mt-2'}
                      onClick={() => setForm({ ...form, noteText: val, picked: [], error: '' }) || setModal('linkNote')}>
                      <Plus size={15} /> اربطها بطالب
                    </button>
                  )}
                </div>
              );
            })}
            <button className={btnGhost + ' w-full'} onClick={closeModal}>إغلاق</button>
          </Modal>
        );
      })()}

      {modal === 'linkNote' && (() => {
        const r = (data.dayReports || []).find((x) => x.id === form.reportId);
        const who = data.users.find((u) => u.id === r?.userId);
        /*
          طلاب البرنامج بأسمائهم — بلا حاضرٍ ولا غائبٍ ولا عدد مرات. الحضور
          له شاشته، ولا يُخلط بملاحظةٍ سلوكية.
        */
        const pool = [];
        const seen = new Set();
        for (const src of [program?.participants || [], week?.participants || []]) {
          for (const p of src) {
            const key = p.studentId || p.id;
            if (!key || seen.has(key) || !String(p.name || '').trim()) continue;
            seen.add(key);
            pool.push({ key, id: p.studentId || '', name: p.name });
          }
        }
        const q = (form.q || '').trim();
        const shown = q ? pool.filter((p) => p.name.includes(q)) : pool;
        const picked = form.picked || [];
        const link = () => {
          const text = String(form.noteText || '').trim();
          if (!text) { setForm({ ...form, error: 'اكتب نصّ الملاحظة' }); return; }
          if (!picked.length) { setForm({ ...form, error: 'اختر الطالب' }); return; }
          const rows = picked.map((key) => {
            const p = pool.find((x) => x.key === key);
            return {
              id: uid(),
              ...noteOn(p?.id || key, text, r?.userId || '', {
                programId: program?.id || '', weekId: week?.id || '',
                studentName: p?.name || '', byName: who?.name || '',
              }),
            };
          });
          save({ ...data, studentNotes: [...(data.studentNotes || []), ...rows] });
          closeModal();
        };
        return (
          <Modal title="على مَن هذي الملاحظة؟" onClose={closeModal} wide>
            <Field label="نصّ الملاحظة" hint="كما كتبها صاحبُها — ولك أن تختصرها قبل أن تدخل سجلّ الطالب.">
              <textarea rows={3} className={inputCls + ' leading-8'} value={form.noteText || ''}
                onChange={(e) => setForm({ ...form, noteText: e.target.value, error: '' })} />
            </Field>
            {pool.length > 6 && (
              <div className="relative mb-3">
                <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
                <input className={inputCls + ' pr-9'} value={form.q || ''} onChange={(e) => setForm({ ...form, q: e.target.value })} placeholder="ابحث بالاسم…" />
              </div>
            )}
            <div className="text-xs font-bold text-slate-400 mb-1.5">طلاب البرنامج</div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-50 mb-3">
              {!shown.length && <div className="text-sm text-slate-400 py-6 text-center">ما فيه طلاب مسجَّلون.</div>}
              {shown.map((p) => {
                const on = picked.includes(p.key);
                return (
                  <button key={p.key} type="button" onClick={() => setForm({
                    ...form, error: '',
                    picked: on ? picked.filter((x) => x !== p.key) : [...picked, p.key],
                  })} className="w-full flex items-center gap-3 py-2.5 text-right">
                    <span className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${on ? 'bg-brand-700 border-brand-700 text-white' : 'border-slate-300'}`}>
                      {on && <Check size={13} />}
                    </span>
                    <span className="text-sm font-semibold text-slate-700 truncate">{p.name}</span>
                  </button>
                );
              })}
            </div>
            {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
            <div className="flex gap-2">
              <button className={btnPrimary + ' flex-1'} onClick={link}>
                اربطها{picked.length > 1 ? ` بـ${say(picked.length, 'student')}` : ''}
              </button>
              <button className={btnGhost} onClick={() => setModal('readReport')}>رجوع</button>
            </div>
            <div className="text-[11px] text-slate-400 mt-2 text-center">تنطبق على أكثر من واحد؟ اختر عدّة أسماء.</div>
          </Modal>
        );
      })()}

      {modal === 'assignRun' && (
        <Modal title="أسنِدها لمن أقامها" onClose={closeModal}>
          <SupervisorPicker users={data.users} value={form.supervisors || []} helper={form.helper || ''}
            onChange={(supervisors) => setForm({ ...form, supervisors })}
            onHelper={(helper) => setForm({ ...form, helper })} />
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={() => {
              const sup = (form.supervisors || []).filter(Boolean).slice(0, SUPERVISOR_MAX);
              const helper = String(form.helper || '').trim();
              save(form.isTournament
                ? { ...data, tournaments: data.tournaments.map((t) => (t.id !== form.runId ? t : { ...t, supervisors: sup, helper })) }
                : { ...data, clubRuns: data.clubRuns.map((r) => (r.id !== form.runId ? r : { ...r, supervisors: sup, helper })) });
              closeModal();
            }}>احفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'editQiyami' && (
        <Modal title={form.id ? 'تعديل القيمي' : 'قيمي جديد'} onClose={closeModal} wide>
          {/*
            الملقي يُكتب اسمه، ولا تُعرض قائمةُ القادة.

            طلبها صاحبُ التطبيق صريحةً: «تشيل الخيارات بحيث ما يطلع له
            القادة، فقط كتابة». وقد يكون الملقي ضيفًا أو طالبًا، فالقائمةُ
            تحصره في الفريق بلا سبب.
          */}
          <Field label="الملقي — إجباري">
            <input className={inputCls} value={form.helper || ''}
              onChange={(e) => setForm({ ...form, helper: e.target.value, error: '' })}
              placeholder="اكتب اسم من ألقاه" />
          </Field>
          <Field label="العنوان — إجباري">
            <input className={inputCls} value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value, error: '' })}
              placeholder="برّ الوالدين" />
          </Field>
          <WeekPicker programs={data.programs} form={form} setForm={setForm} />
          <Field label="النقاط الرئيسة — اختياري">
            <textarea rows={4} className={inputCls + ' leading-8'} value={form.points || ''}
              onChange={(e) => setForm({ ...form, points: e.target.value })} placeholder={'• النقطة الأولى\n• النقطة الثانية'} />
          </Field>
          <Field label="سؤال وجواب — اختياري">
            <textarea rows={3} className={inputCls + ' leading-8'} value={form.qa || ''}
              onChange={(e) => setForm({ ...form, qa: e.target.value })} placeholder={'س: …\nج: …'} />
          </Field>
          <Field label="رابط الفيديو — اختياري" hint="يوتيوب يُعرض داخل القسم ويُشغَّل منه، وغيره يُفتح بضغطة.">
            <input className={inputCls} dir="ltr" value={form.video || ''}
              onChange={(e) => setForm({ ...form, video: e.target.value })} placeholder="https://youtu.be/…" />
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={saveQiyami}>احفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'newNotice' && (
        <Modal title="تنبيه جديد" onClose={closeModal}>
          <Field label="إلى مَن" hint="اختر بالاسم من تبيه، أي عدد، أو اتركه على «الكل».">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setForm({ ...form, to: [] })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${!(form.to || []).length ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>الكل</button>
              {data.users.filter((u) => u.role !== 'مدير' && u.status !== 'غير نشط').map((u) => {
                const picked = (form.to || []).includes(u.id);
                return (
                  <button key={u.id} type="button"
                    onClick={() => setForm({ ...form, to: picked ? form.to.filter((id) => id !== u.id) : [...(form.to || []), u.id] })}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${picked ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>{u.name}</button>
                );
              })}
            </div>
          </Field>
          <Field label="النص">
            <textarea rows={4} className={inputCls + ' leading-8'} value={form.text || ''}
              onChange={(e) => setForm({ ...form, text: e.target.value, error: '' })}
              placeholder="الجمعة الجاية البداية ٣:٣٠ لا ٤:٠٠" />
          </Field>
          <Field label="ينتهي بعد" hint="ينزل وحده بعد المدّة، فلا تتكدّس التنبيهات القديمة عندهم.">
            <div className="flex flex-wrap gap-2">
              {NOTICE_SPANS.map((s) => (
                <button key={s.days} type="button" onClick={() => setForm({ ...form, days: s.days })}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${Number(form.days || 0) === s.days ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>{s.label}</button>
              ))}
            </div>
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={saveNotice}><Send size={16} /> أرسل التنبيه</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'editTournament' && (
        <Modal title={form.id ? 'تعديل' : 'دوري أو كأس جديد'} onClose={closeModal} wide>
          <Field label="الاسم">
            <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })}
              placeholder="كأس كرة القدم" />
          </Field>
          <Field label="النوع" hint="الدوري: كل فريق يلاقي الباقين وجدول نقاط. الكأس: شجرة إقصاء للنهائي.">
            <div className="flex gap-2">
              {[[LEAGUE, 'الدوري'], [CUP, 'الكأس']].map(([id, lb]) => (
                <button key={id} type="button" onClick={() => setForm({ ...form, type: id })}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${(form.type || LEAGUE) === id ? 'bg-brand-700 text-white border-brand-700' : 'border-slate-200 text-slate-600'}`}>{lb}</button>
              ))}
            </div>
          </Field>
          <WeekPicker programs={data.programs} form={form} setForm={setForm} />
          <SupervisorPicker users={data.users} value={form.supervisors || []} helper={form.helper || ''}
            onChange={(supervisors) => setForm({ ...form, supervisors })}
            onHelper={(helper) => setForm({ ...form, helper })} label="المشرفون عليه" />
          <Field label="المرحلة" hint="اختياري.">
            <LevelPicker value={form.levels || []} onChange={(levels) => setForm({ ...form, levels })} />
          </Field>
          <Field label="لاعبو كل فريق — اختياري">
            <input type="number" inputMode="numeric" className={inputCls} value={form.players || ''}
              onChange={(e) => setForm({ ...form, players: e.target.value })} placeholder="8" />
          </Field>
          <Field label="الفرق" hint="اكتب اسم كل فريق. وتغيير عددها يبدأ النتائج من جديد.">
            <div className="space-y-2">
              {(form.teamNames || []).map((n, i) => (
                <div key={i} className="flex gap-2">
                  <input className={inputCls} value={n}
                    onChange={(e) => setForm({ ...form, error: '', teamNames: form.teamNames.map((x, j) => (j === i ? e.target.value : x)) })}
                    placeholder={`فريق ${i + 1}`} />
                  {form.teamNames.length > 2 && (
                    <button type="button" onClick={() => setForm({ ...form, teamNames: form.teamNames.filter((_, j) => j !== i) })}
                      className="text-slate-300 hover:text-red-500 px-2"><X size={15} /></button>
                  )}
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setForm({ ...form, teamNames: [...(form.teamNames || []), ''] })}
              className="text-xs font-semibold text-brand-700 mt-2">+ فريق</button>
            {(form.teamNames || []).filter((x) => String(x).trim()).length > 0 && Number(form.players) > 0 && (
              <div className="text-[11px] text-slate-400 mt-2">
                {(form.teamNames || []).filter((x) => String(x).trim()).length} فرق × {form.players} = {(form.teamNames || []).filter((x) => String(x).trim()).length * Number(form.players)} لاعبًا
              </div>
            )}
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={saveTournament}>{form.id ? 'حفظ' : 'إضافة'}</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'editQuestion' && (
        <Modal title={form.id ? 'تعديل السؤال' : 'سؤال جديد'} onClose={closeModal} wide>
          <Field label="السؤال">
            <textarea className={inputCls + ' h-20'} value={form.text || ''}
              onChange={(e) => setForm({ ...form, text: e.target.value, error: '' })} placeholder="كم عدد أركان الإسلام؟" />
          </Field>
          <Field label="نوع الجواب">
            <div className="flex gap-2">
              {[['choice', 'اختيارات'], ['open', 'مفتوح']].map(([id, lb]) => (
                <button key={id} type="button" onClick={() => setForm({ ...form, mode: id, error: '' })}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${(form.mode || 'choice') === id ? 'bg-brand-700 text-white border-brand-700' : 'border-slate-200 text-slate-600'}`}>{lb}</button>
              ))}
            </div>
          </Field>

          {(form.mode || 'choice') === 'choice' ? (
            <Field label="الاختيارات" hint="اضغط الدائرة عشان تعلّم الصحيح.">
              <div className="space-y-2">
                {(form.options || []).map((o, i) => (
                  <div key={o.id} className="flex gap-2 items-center">
                    <button type="button" onClick={() => setForm({ ...form, correctId: o.id, error: '' })}
                      className={`w-8 h-8 shrink-0 rounded-full border-2 text-sm font-bold ${form.correctId === o.id ? 'bg-green-600 border-green-600 text-white' : 'border-slate-200 text-slate-300'}`}>✓</button>
                    <input className={inputCls} value={o.text}
                      onChange={(e) => setForm({ ...form, error: '', options: form.options.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
                      placeholder={`اختيار ${i + 1}`} />
                    {form.options.length > 2 && (
                      <button type="button" onClick={() => setForm({ ...form, options: form.options.filter((_, j) => j !== i) })}
                        className="text-slate-300 hover:text-red-500 px-1"><X size={15} /></button>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => setForm({ ...form, options: [...(form.options || []), { id: uid(), text: '' }] })}
                className="text-xs font-semibold text-brand-700 mt-2">+ اختيار</button>
            </Field>
          ) : (
            <>
              <Field label="الجواب الصحيح" hint="يتصحّح لحاله. «خمسه» و«خمسة» و«٥» و«5» كلها وحدة.">
                <input className={inputCls} value={form.answer || ''}
                  onChange={(e) => setForm({ ...form, answer: e.target.value, error: '' })} placeholder="خمسة" />
              </Field>
              <Field label="أجوبة أخرى مقبولة — اختياري" hint="سطر لكل جواب. لما تعرف صيغةً صحيحة ما يلحقها التنظيف.">
                <textarea className={inputCls + ' h-20'} value={form.alsoOkText || ''}
                  onChange={(e) => setForm({ ...form, alsoOkText: e.target.value })} placeholder={'خمسة أركان\nخمس'} />
              </Field>
            </>
          )}

          <Field label="لمين — اختياري">
            <LevelPicker value={form.levels || []} onChange={(levels) => setForm({ ...form, levels })} />
          </Field>
          <WeekPicker programs={data.programs} form={form} setForm={setForm} optional />
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={saveQuestion}>{form.id ? 'حفظ' : 'إضافة'}</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {/* القرعة: إعدادٌ قصير، ثم تقليبٌ، ثم فائز */}
      {modal === 'draw' && question && (() => {
        const pool = form.pool === 'all' ? 'all' : 'ok';
        const odds = form.odds === 'each' ? 'each' : 'once';
        /**
         * على أيّ الأسئلة؟
         *
         * `one` هذا السؤال وحده، و`all` الأسئلة كلها، و`some` ما تختاره منها.
         * وثلاثتها شيءٌ واحد عند الحساب: قائمةُ معرّفات.
         */
        const scope = ['all', 'some'].includes(form.scope) ? form.scope : 'one';
        const picked = new Set(form.qids || [question.id]);
        const qs = scope === 'one' ? [question]
          : scope === 'all' ? data.questions
            : data.questions.filter((x) => picked.has(x.id));
        const ids = qs.map((x) => x.id);
        const past = pastWinnersMany(qs);
        const names = drawPoolMany(qs, { pool, odds, exclude: form.skipPast ? past : [] });
        // ومع «مرةً لكل جواب» يتكرّر الاسم في الكيس، والفائزون لا يتكرّرون
        const heads = new Set(names.map((n) => n.trim().replace(/\s+/g, ' '))).size;
        const count = Math.min(Number(form.count) || 1, Math.max(1, heads));
        const start = async () => {
          // وقرعةٌ سابقةٌ في النافذة نفسها لا تترك أثرها على هذي
          setForm((f) => ({ ...f, step: 'spin', reel: names, error: '', sealed: false, busy: false }));
          const [drawn] = await Promise.all([
            drawWinners(ids, { pool, odds, count, skipPast: Boolean(form.skipPast) }),
            // التقليب يكمل مشهده حتى لو رجع الخادم في لحظة
            new Promise((done) => setTimeout(done, 2600)),
          ]);
          if (!drawn) { setForm((f) => ({ ...f, step: '', error: 'ما تمت القرعة. تأكد من النت وجرّب.' })); return; }
          // يُكشف واحدًا واحدًا: أول اسمٍ الآن، وما بعده بضغطةٍ منك
          setForm((f) => ({ ...f, step: 'done', drawn, at: 1 }));
        };
        /**
         * الفائز التالي: تقليبٌ ثانٍ ثم اسم.
         *
         * القرعة كلُّها حُسمت في الخادم من أول ضغطة — وهذا شرطُ نزاهتها، فلا
         * يُعاد السحب ولا يُنتقى منه. لكن **عرضَها** دفعةً واحدة يُفسد المشهد:
         * أربعةُ أسماء تهبط على الشاشة معًا فلا ينتظر أحد. فتُكشف واحدًا
         * واحدًا، بينها تقليبٌ أقصر، والأسماءُ المكشوفة تبقى فوق.
         *
         * ولا يُقلَّب على من فاز: بقاؤه في الكيس يوهم أنه قد يعود.
         */
        const reveal = async () => {
          const won = (form.drawn?.winners || []).slice(0, form.at || 1);
          const left = names.filter((n) => !won.includes(n));
          setForm((f) => ({ ...f, step: 'spin', reel: left.length ? left : names }));
          await new Promise((done) => setTimeout(done, 1800));
          setForm((f) => ({ ...f, step: 'done', at: (f.at || 1) + 1 }));
        };
        /**
         * «غاب» — يُنادى فلا يجيب، فينزل بدله.
         *
         * والتقليبُ هنا على البدلاء وحدهم لا على الكيس كلِّه: هؤلاء من يمكن
         * أن ينزل، فلا نُري الأولاد أسماءً لا حظَّ لها في هذي اللحظة.
         */
        const absent = async (name) => {
          const d = form.drawn;
          if (!d?.id || form.busy) return;
          const shown = new Set([...(d.winners || []), ...(d.absent || [])]);
          const bench = (d.order || []).filter((n) => !shown.has(n));
          setForm((f) => ({ ...f, busy: true, ...(bench.length ? { step: 'spin', reel: bench } : {}) }));
          const [next] = await Promise.all([
            markDrawAbsent(d.id, name),
            new Promise((done) => setTimeout(done, bench.length ? 1500 : 0)),
          ]);
          if (!next) {
            setForm((f) => ({ ...f, busy: false, step: 'done', error: 'ما انحفظ الغياب. تأكد من النت وجرّب.' }));
            return;
          }
          setForm((f) => ({ ...f, busy: false, step: 'done', drawn: next, error: '' }));
        };
        const pick = 'flex-1 text-center border rounded-lg py-2 text-sm font-semibold';
        const on = 'bg-brand-700 text-white border-brand-700';
        const off = 'bg-white border-slate-200 text-slate-500';

        if (form.step === 'spin') {
          return (
            <Modal title="القرعة" onClose={() => {}}>
              <DrawReel names={form.reel || names} />
              <div className="text-[11px] text-slate-400 text-center mt-3">القرعة حُسمت أول ما ضغطت — والتقليب عرض.</div>
            </Modal>
          );
        }

        if (form.step === 'done' && form.drawn) {
          const win = form.drawn.winners || [];
          const want = Math.max(1, Number(form.drawn.count) || win.length || 1);
          const gone = form.drawn.absent || [];
          const at = Math.min(Math.max(1, form.at || 1), Math.max(1, win.length));
          const shown = win.slice(0, at);
          /*
            خلص الكيس: غاب من غاب وما بقي بديل. فيُقال صريحًا — وإلا وقف
            الشيخ ينتظر اسمًا لن يجيء.
          */
          const dry = drawShort(form.drawn) > 0 && at >= win.length;
          // آخرُ ما خرج ينتظر جوابك: جاء أو ما جاء
          const last = at >= win.length;
          const all = form.sealed || dry;
          const share = `${question.text}\n\n🎉 ${win.join(' · ')}\nمن بين ${form.drawn.poolSize} ${form.drawn.pool === 'all' ? 'جاوبوا' : 'جاوبوا صح'}`;
          const here = () => (last ? setForm({ ...form, sealed: true }) : reveal());
          return (
            <Modal title={want > 1 ? `الفائزون (${Math.min(at, win.length)} من ${want})` : 'الفائز'}
              onClose={all ? closeModal : () => {}}>
              <div className="bg-brand-700 rounded-2xl py-6 px-4 text-center text-white">
                {/* ولا تهليلَ على كيسٍ خالٍ: ما خرج أحدٌ يُهنَّأ */}
                <div className="text-3xl">{shown.length ? '🎉' : '🤲'}</div>
                {/* المكشوفون يبقون فوق، وآخرُهم أبرزُهم — هو الذي خرج الآن */}
                {shown.map((n, i) => (
                  <div key={n} className={i === shown.length - 1
                    ? 'text-[21px] font-extrabold mt-1.5 leading-8'
                    : 'text-[15px] font-bold mt-1 leading-6 text-brand-100'}>
                    {want > 1 && <span className="text-brand-300 text-[13px] ml-1.5">{i + 1}.</span>}{n}
                  </div>
                ))}
                {!shown.length && <div className="text-[15px] font-bold mt-1.5">ما بقي أحد</div>}
                <div className="text-[11px] text-brand-200 mt-2">
                  من بين {form.drawn.poolSize} {form.drawn.pool === 'all' ? 'جاوبوا' : 'جاوبوا صح'}
                </div>
              </div>
              {/* من نُودي فما جاء: يبقى مكتوبًا، فيُعرف لماذا تبدّل الاسم */}
              {gone.length > 0 && (
                <div className="text-[11px] text-slate-400 text-center mt-2.5 leading-6">
                  غاب فنزل بدله: {gone.join(' · ')}
                </div>
              )}
              {form.error && <div className="text-red-500 text-xs text-center mt-2">{form.error}</div>}
              {dry ? (
                <>
                  <div className="text-[11px] text-slate-400 text-center mt-3 leading-6">
                    ما بقي في الكيس أحد — خرج من خرج وغاب. والقرعة مكتوبة كما جرت.
                  </div>
                  <button className={btnPrimary + ' w-full mt-4'} onClick={closeModal}>تمام</button>
                </>
              ) : !all ? (
                <>
                  <button className={btnPrimary + ' w-full mt-4'} disabled={form.busy} onClick={here}>
                    <Check size={16} /> حاضر{last ? '' : ` — واسحب التالي (${at + 1} من ${want})`}
                  </button>
                  <button className={btnGhost + ' w-full mt-1'} disabled={form.busy}
                    onClick={() => absent(shown[shown.length - 1])}>
                    {form.busy ? 'نسحب بدله…' : 'غائب · اسحب بدله'}
                  </button>
                </>
              ) : (
                <>
                  <a className={btnGhostBox + ' w-full mt-3'} target="_blank" rel="noreferrer"
                    href={`https://wa.me/?text=${encodeURIComponent(share)}`}>
                    <Send size={16} /> شارك في القروب
                  </a>
                  <div className="text-[11px] text-slate-400 text-center mt-3">انكتبت في سجلّ القرعة.</div>
                  <button className={btnPrimary + ' w-full mt-4'} onClick={closeModal}>تمام</button>
                </>
              )}
            </Modal>
          );
        }

        return (
          <Modal title="القرعة" onClose={closeModal}>
            <Field label="على أي سؤال؟" hint="تقدر تجمع أسئلة الشهر في قرعة وحدة.">
              <div className="flex gap-2">
                {[['one', 'هذا السؤال'], ['all', 'كل الأسئلة'], ['some', 'أسئلة أختارها']].map(([id, lb]) => (
                  <button key={id} type="button"
                    onClick={() => setForm({ ...form, scope: id, qids: id === 'some' ? [question.id] : undefined, error: '' })}
                    className={`${pick} ${scope === id ? on : off}`}>{lb}</button>
                ))}
              </div>
            </Field>
            {scope === 'some' && (
              <div className="-mt-2 mb-4 space-y-1.5 max-h-52 overflow-y-auto">
                {data.questions.map((x) => {
                  const chosen = picked.has(x.id);
                  return (
                    <button key={x.id} type="button"
                      onClick={() => {
                        const next = new Set(picked);
                        if (chosen) next.delete(x.id); else next.add(x.id);
                        setForm({ ...form, qids: [...next], error: '' });
                      }}
                      className={`w-full text-right rounded-lg px-3 py-2 text-[13px] border ${chosen ? 'border-brand-600 bg-brand-50 text-brand-800 font-semibold' : 'border-slate-200 text-slate-600'}`}>
                      <span className="truncate block">{x.text || 'سؤال بلا نص'}</span>
                      <span className="text-[11px] text-slate-400">{(x.answers || []).length} جوابًا</span>
                    </button>
                  );
                })}
              </div>
            )}
            <Field label="من يدخل؟">
              <div className="flex gap-2">
                {[['ok', 'اللي جاوبوا صح'], ['all', 'كل من جاوب']].map(([id, lb]) => (
                  <button key={id} type="button" onClick={() => setForm({ ...form, pool: id, error: '' })}
                    className={`${pick} ${pool === id ? on : off}`}>{lb}</button>
                ))}
              </div>
            </Field>
            {/*
              الحظّ. ولا واحدٌ منهما أصحّ من الآخر — ولذلك يُختار، ولا يُفرض
              واحدٌ بصمت: الأول يكافئ الحضور، والثاني يكافئ المواظبة.
            */}
            {qs.length > 1 && (
              <Field label="الحظّ" hint={odds === 'each'
                ? 'من جاوب عشرة أسئلة اسمه عشر مرات في الكيس — تكافئ المواظبة.'
                : 'من جاوب سؤالًا ومن جاوب عشرة سواء — تكافئ الحضور.'}>
                <div className="flex gap-2">
                  {[['once', 'مرة لكل ولد'], ['each', 'مرة لكل جواب']].map(([id, lb]) => (
                    <button key={id} type="button" onClick={() => setForm({ ...form, odds: id, error: '' })}
                      className={`${pick} ${odds === id ? on : off}`}>{lb}</button>
                  ))}
                </div>
              </Field>
            )}
            <Field label="كم فائزًا؟">
              <div className="flex gap-2">
                {[1, 2, 3, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setForm({ ...form, count: n, error: '' })}
                    className={`${pick} ${count === n ? on : off}`} disabled={n > heads}>{n}</button>
                ))}
              </div>
            </Field>
            {past.length > 0 && (
              <Toggle label="استثنِ من فاز قبل" hint={`${past.join(' · ')}`}
                on={Boolean(form.skipPast)} onChange={(v) => setForm({ ...form, skipPast: v })} />
            )}
            <div className="text-[11px] text-slate-400 mt-2">
              {!names.length ? 'ما بقي أحد في القرعة.'
                : odds === 'each'
                  ? `${heads} ولدًا، و${names.length} ورقة في الكيس${qs.length > 1 ? ` من ${qs.length} أسئلة` : ''}.`
                  : `${heads} اسمًا داخل القرعة${qs.length > 1 ? ` من ${qs.length} أسئلة` : ''}.`}
            </div>
            {form.error && <div className="text-red-500 text-xs mt-2">{form.error}</div>}
            <button className={btnPrimary + ' w-full mt-5'} disabled={!names.length} onClick={start}>اسحب</button>
          </Modal>
        );
      })()}

      {/*
        تفصيلُ ما وجده الحارس.
        قراءةٌ لا تصليح: يريك ما وجد لتقرّر أنت — فالخللُ الذي يُصلَّح بلا
        علمك خللٌ ثانٍ. ولكل سطرٍ مثالٌ أو مثالان، لأن «٣ إيصالات مكرّرة»
        خبرٌ لا يُعمل به، و«R-14 عند سعد وخالد» خبرٌ يُصلَّح.
      */}
      {modal === 'watch' && (
        <Modal title="فحص الحارس" onClose={closeModal} wide>
          {!watchRows.length ? (
            <div className="text-center py-8">
              <div className="text-3xl mb-2">✓</div>
              <div className="text-sm font-bold text-slate-700">ما وجد شيئًا.</div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {watchRows.map((r) => (
                <div key={r.id}
                  className={`rounded-xl border px-3.5 py-3 ${r.tone === 'bad' ? 'bg-red-50 border-red-200' : r.tone === 'warn' ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[13.5px] font-bold ${r.tone === 'bad' ? 'text-red-900' : r.tone === 'warn' ? 'text-amber-900' : 'text-slate-700'}`}>
                    {r.title}
                  </div>
                  {r.hints.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5">
                      {r.hints.map((h, i) => (
                        <li key={i} className="text-[11.5px] text-slate-500 leading-5">— {h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="text-[11px] text-slate-400 mt-4 leading-relaxed">
            الحارس يقرأ ولا يصلّح. وهو يمرّ مع كل تبدّل، فما يحتاج زرًّا تضغطه.
          </div>
          <button className={btnPrimary + ' w-full mt-4'} onClick={closeModal}>تمام</button>
        </Modal>
      )}

      {/* نصوص صفحة السؤال: ما يكتبه صاحب الفريق يفوز */}
      {modal === 'questionTexts' && (
        <Modal title="نصوص الصفحة" onClose={closeModal} wide>
          <div className="text-xs text-slate-400 mb-4">
            اللي تكتبه يفوز، والفاضي يعني «شِله من الصفحة» — إلا رسائل الخطأ، الفاضي فيها يرجّع الأصل.
            وتقدر تستعمل <span className="font-mono">{'{الطالب}'}</span> في نص الشكر.
          </div>
          {Object.keys(Q_TEXTS).map((k) => (
            <Field key={k} label={QT_LABELS[k] || k}>
              <input className={inputCls} value={(form.texts || {})[k] ?? ''}
                onChange={(e) => setForm({ ...form, texts: { ...(form.texts || {}), [k]: e.target.value } })}
                placeholder={Q_TEXTS[k]} />
            </Field>
          ))}
          <div className="text-xs font-bold text-slate-500 mt-5 mb-2">رسائل الخطأ</div>
          {Object.keys(Q_ERRORS).map((k) => (
            <Field key={k} label={QT_LABELS[k] || k}>
              <input className={inputCls} value={(form.texts || {})[k] ?? ''}
                onChange={(e) => setForm({ ...form, texts: { ...(form.texts || {}), [k]: e.target.value } })}
                placeholder={Q_ERRORS[k]} />
            </Field>
          ))}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={() => {
              save({ ...data, questions: data.questions.map((q) => (q.id !== form.id ? q : { ...q, texts: form.texts || {} })) });
              closeModal();
            }}>حفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'tripSettle' && trip && (() => {
        const b = tripBalances(trip).find((x) => x.name === form.person);
        return (
          <Modal title={`سدّدت لـ ${form.person || ''}`} onClose={closeModal}>
            {b && (
              <div className="bg-slate-50 rounded-xl p-3 mb-4 text-xs text-slate-600 leading-6">
                دفع {fmt(b.paid)} · أُعطي {fmt(b.settled)} · الباقي له <b className="text-slate-800">{fmt(b.owed)}</b> ر.س
              </div>
            )}
            <Field label="المبلغ الذي أعطيته (ر.س)" hint="المبلغ يبدأ بالباقي له كاملًا، وغيّره لو أعطيته جزءًا.">
              <input type="number" className={inputCls} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value, error: '' })} />
            </Field>
            <Field label="كيف سدّدت؟">
              <div className="flex flex-wrap gap-1.5">
                {HOW.map((h) => (
                  <button key={h} type="button" data-testid={`how-${h}`}
                    className={`px-4 py-2.5 rounded-lg text-sm font-semibold border ${form.how === h ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}
                    onClick={() => setForm({ ...form, how: form.how === h ? '' : h })}>{h}</button>
                ))}
              </div>
            </Field>
            <Field label="التاريخ (هـ)">
              <input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1448/06/04" />
            </Field>
            <Field label="ملاحظة">
              <input className={inputCls} value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="مثال: حساب اليوم الأول" />
            </Field>
            {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
            <div className="flex gap-2 mt-5">
              <button className={btnPrimary + ' flex-1'} onClick={addTripSettlement}>سجّل التسوية</button>
              <button className={btnGhost} onClick={closeModal}>إلغاء</button>
            </div>
          </Modal>
        );
      })()}

      {modal === 'tripReceive' && trip && (
        <Modal title="سدّد لي" onClose={closeModal}>
          <Field label={<>المبلغ الذي وصلك (ر.س) <span className="text-red-500">*</span></>}>
            <input type="number" data-testid="receive-amount" className={inputCls} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value, error: '' })} />
          </Field>
          <Field label={<>الحوالة <span className="text-red-500">*</span></>} hint="إلزامي: صورة الحوالة أو نصّها، ولا يُقبل بدونهما.">
            {form.slip ? (
              <div className="flex items-center gap-3">
                <img src={slipSrc(form.slip)} alt="" className="w-16 h-16 object-cover rounded-lg border border-slate-200" data-testid="receive-slip-preview" />
                <button type="button" className="text-xs text-red-500" onClick={() => setForm({ ...form, slip: null })}>إزالة</button>
              </div>
            ) : (
              <label className="block">
                <span className={btnGhost + ' inline-block cursor-pointer'}>{form.slipBusy ? 'جاري الرفع...' : 'ارفق صورة الحوالة'}</span>
                <input type="file" accept="image/*" data-testid="receive-slip" className="hidden" disabled={Boolean(form.slipBusy)}
                  onChange={(e) => { attachSlip(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            )}
          </Field>
          <Field label="أو الصق نصّ الحوالة">
            <textarea rows={3} data-testid="receive-proof" className={inputCls} value={form.proof || ''} maxLength={600}
              onChange={(e) => setForm({ ...form, proof: e.target.value, error: '' })} placeholder="انسخ رسالة الحوالة من البنك والصقها هنا" />
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} data-testid="receive-save" disabled={Boolean(form.slipBusy)} onClick={saveReceived}>سجّل</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'addTripItem' && (() => {
        const isExp = form.itemKey === 'expenseItems';
        if (!isExp) {
          return (
            <Modal title="إيراد جديد" onClose={closeModal}>
              <Field label="البند" hint="مثال: اشتراكات المشاركين، دعم">
                <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder="اشتراكات" />
              </Field>
              <Field label="المبلغ (ر.س)">
                <input type="number" className={inputCls} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </Field>
              {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
              <div className="flex gap-2 mt-5">
                <button className={btnPrimary + ' flex-1'} onClick={() => addTripItem(form.itemKey)}>إضافة</button>
                <button className={btnGhost} onClick={closeModal}>إلغاء</button>
              </div>
            </Modal>
          );
        }
        const days = [...new Set((trip?.expenseItems || []).map((x) => x.day).filter(Boolean))];
        const next = nextDay(trip);
        const crew = [...new Set([...TRIP_CREW, ...tripPeople(trip)])];
        const chip = (on) => `px-4 py-2.5 rounded-lg text-sm font-semibold border ${on ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`;
        return (
          <Modal title={form.editId ? 'تعديل مصروف' : 'مصروف جديد'} onClose={closeModal}>
            <Field label={<>من دفع؟ <span className="text-red-500">*</span></>}>
              <div className="flex flex-wrap gap-1.5">
                {crew.map((n) => (
                  <button key={n} type="button" className={chip(form.paidBy === n)} onClick={() => setForm({ ...form, paidBy: form.paidBy === n ? '' : n, other: false, error: '' })}>{n}</button>
                ))}
                {/* دفع غير هؤلاء: يكتب اسمه هنا ويُحفظ في شباب السفرة فيظهر خيارًا بعدها */}
                <button type="button" data-testid="payer-plus" className={chip(form.other)}
                  onClick={() => setForm({ ...form, other: !form.other, paidBy: form.other ? '' : (crew.includes(form.paidBy) ? '' : form.paidBy), error: '' })}>+ آخر</button>
              </div>
              {form.other && (
                <input className={inputCls + ' mt-2'} data-testid="payer-new" value={form.paidBy || ''} onChange={(e) => setForm({ ...form, paidBy: e.target.value, error: '' })}
                  placeholder="اسم من دفع" autoFocus />
              )}
            </Field>
            <Field label="وش شريت؟">
              <div className="flex flex-wrap gap-1.5">
                {TRIP_CATS.map((c) => (
                  <button key={c} type="button" className={chip(form.cat === c)} onClick={() => setForm({ ...form, cat: c, sub: c === 'أكل وشرب' ? form.sub : '', nights: c === 'سكن' ? form.nights : 1, error: '' })}>{c}</button>
                ))}
              </div>
              {form.cat === 'سكن' && !form.editGrp && (
                <div className="mt-2" data-testid="stay-days">
                  <div className="text-[11px] text-slate-400 mb-1.5">كم يومًا يغطي؟ يُقسَّم المبلغ على الأيام.</div>
                  <div className="flex flex-wrap gap-1.5">
                    {STAY_DAYS.map((n) => (
                      <button key={n} type="button" data-testid={`stay-${n}`}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold border ${(form.nights || 1) === n ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}
                        onClick={() => { setForm({ ...form, nights: n }); setTimeout(() => document.getElementById('trip-amount')?.focus(), 50); }}>{stayLabel(n)}</button>
                    ))}
                  </div>
                </div>
              )}
              {form.cat === 'أكل وشرب' && (
                <div className="flex flex-wrap gap-1.5 mt-2" data-testid="food-subs">
                  {FOOD_SUBS.map((c) => (
                    <button key={c} type="button" className={chip(form.sub === c) + ' !py-2 !px-3 !text-xs'}
                      onClick={() => { setForm({ ...form, sub: form.sub === c ? '' : c, error: '' }); setTimeout(() => document.getElementById('trip-amount')?.focus(), 50); }}>{c}</button>
                  ))}
                </div>
              )}
              {form.cat === 'أخرى' && (
                <input className={inputCls + ' mt-2'} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder="اكتب وش شريت بالضبط" autoFocus />
              )}
            </Field>
 <Field label="المبلغ (ر.س)">
              <input id="trip-amount" type="number" inputMode="numeric" className={inputCls} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value, error: '' })} />
            </Field>
            <Field label="اليوم" hint="يقع في آخر يوم كتبته. وإذا بدأ يوم جديد اضغط «+ يوم جديد». وما صُرف قبل السفرة (حجز وتجهيز) اختر له «قبل السفرة».">
              <div className="flex flex-wrap gap-1.5">
                <button type="button" data-testid="pre-day" className={chip(form.day === PRE_DAY)} onClick={() => setForm({ ...form, day: PRE_DAY })}>{PRE_DAY}</button>
                {days.filter((d) => d !== PRE_DAY).map((d) => (
                  <button key={d} type="button" className={chip(form.day === d)} onClick={() => setForm({ ...form, day: d })}>{d}</button>
                ))}
                {!days.includes(next) && (
                  <button type="button" data-testid="new-day" className={chip(form.day === next) + ' border-dashed'} onClick={() => setForm({ ...form, day: next })}>+ يوم جديد ({next})</button>
                )}
              </div>
            </Field>
            {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
            {form.added > 0 && <div className="text-green-600 text-xs mb-2">أُضيف {say(form.added, 'item')} — كمّل أو أغلق.</div>}
            <div className="flex gap-2 mt-5">
              <button className={btnPrimary + ' flex-1'} data-testid="trip-item-save" onClick={() => addTripItem(form.itemKey)}>{form.editId ? 'حفظ التعديل' : 'إضافة'}</button>
              {!form.editId && <button className={btnGhost + ' !text-brand-700 font-bold'} data-testid="add-again" onClick={() => addTripItem(form.itemKey, true)}>إضافة وآخر</button>}
              <button className={btnGhost} onClick={closeModal}>{form.editId ? 'إلغاء' : 'إغلاق'}</button>
            </div>
          </Modal>
        );
      })()}

      {modal === 'copyTrip' && trip && (
        <Modal title="نسخ السفرة" onClose={closeModal}>
          <div className="text-xs text-slate-500 leading-6 mb-3">
            سفرةٌ جديدة بنفس الشباب ومن يديرها ومن يُدخِل فيها. لا يُنسخ مصروفٌ ولا إيرادٌ ولا تسوية، وتبقى هذه السفرة كما هي.
          </div>
          <Field label="اسم السفرة الجديدة"><input className={inputCls} data-testid="copy-name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="التاريخ (هـ)"><input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1449/01/10" /></Field>
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} data-testid="copy-save" onClick={doCopyTrip}>أنشئ النسخة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'addTrip' && (
        <Modal title="سفرة جديدة" onClose={closeModal}>
          <Field label="اسم السفرة"><input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: سفرة القصيم" /></Field>
          <Field label="التاريخ (هـ)"><input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1447/03/01" /></Field>
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={addTrip}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'khayrSessionNew' && (
        <Modal title="جلسة جديدة" onClose={closeModal}>
          <Field label="تاريخ الجلسة (هـ)" hint="الجلسة تنحفظ في الموسم المفتوح عندك الآن.">
            <input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1448/03/13" />
          </Field>
          {form.error && <div className="text-xs text-red-500 mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={addKhayrSession}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'khayrStudent' && (
        <Modal title={form.id ? 'تعديل الطالب' : 'طالب جديد'} onClose={closeModal} wide>
          <Field label="اسم الطالب">
            <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="سعد المطيري" />
          </Field>
          <Field label="جوال ولي الأمر (اختياري)">
            <input className={inputCls} dir="ltr" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="05xxxxxxxx" />
          </Field>
          <Field label="الورد المطلوب في الجلسة"
            hint="المراجعة تُقال بالأجزاء، والتثبيت والحفظ بالأوجه. الحفظ وحده هو اللي يتراكم لو قصّر عنه.">
            <div className="grid grid-cols-3 gap-2">
              {PARTS.map((p) => (
                <div key={p.id}>
                  <div className="text-[11px] text-slate-400 text-center mb-1">
                    {p.label} {p.id === 'review' ? '' : <span className="text-slate-300">(أوجه)</span>}
                  </div>
                  <input type="number" className={inputCls + ' text-center'} value={form[p.id] ?? ''}
                    onChange={(e) => setForm({ ...form, [p.id]: e.target.value })} placeholder="0" />
                </div>
              ))}
            </div>
            <UnitPick value={form.reviewUnit || 'parts'} onChange={(u) => setForm({ ...form, reviewUnit: u })}
              className="mt-2" label="وحدة المراجعة" />
          </Field>

          {/*
            حدّ المحفوظ: منه تُحسب دورة المراجعة كلها. الشيخ يكتبه مرة، ويزيده
            كل ما أتمّ الطالب جزءًا — وما فيه مكان ثانٍ يدخله فيه.
          */}
          <Field label="محفوظ الطالب"
            hint="من وين إلى وين يحفظ، وكم مقداره. منه يعرف التطبيق متى تكتمل دورة مراجعته.">
            <div className="flex gap-2 mb-2">
              <select className={inputCls} value={form.memFrom || ''} onChange={(e) => setForm({ ...form, memFrom: e.target.value })}>
                <option value="">— من سورة —</option>
                {SURAHS.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
              <select className={inputCls} value={form.memTo || ''} onChange={(e) => setForm({ ...form, memTo: e.target.value })}>
                <option value="">— إلى سورة —</option>
                {SURAHS.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 96 }}
                value={form.memAmount ?? ''} onChange={(e) => setForm({ ...form, memAmount: e.target.value })} placeholder="0" />
              <UnitPick value={form.memUnit || 'parts'} onChange={(u) => setForm({ ...form, memUnit: u })} />
            </div>
            {/*
              الجهة الثانية.

              منهم من يحفظ من أول المصحف نازلًا ومن آخره صاعدًا، فمحفوظُه
              قطعتان. والخانةُ الواحدة تكذب عليه: يُكتب «من النساء إلى هود»
              وهو يحفظ معها جزأين من الآخر، فيُصحَّح المقدارُ بيدٍ ويبقى
              المدى خطأً. والزرُّ رماديٌّ صغير: ما يضغطه إلا صاحب الحالة.
            */}
            {!form.memX ? (
              <button type="button" className="text-[11px] font-semibold text-slate-400 hover:text-brand-700 mt-2.5"
                onClick={() => setForm({ ...form, memX: { from: '', to: '', amount: '', unit: form.memUnit || 'parts' } })}>
                + محفوظ من جهة ثانية
              </button>
            ) : (
              <div className="mt-3 pt-3 border-t border-dashed border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-500">الجهة الثانية</span>
                  <button type="button" className="text-[11px] text-red-400"
                    onClick={() => setForm({ ...form, memX: null })}>شِلها</button>
                </div>
                <div className="flex gap-2 mb-2">
                  <select className={inputCls} value={form.memX.from || ''}
                    onChange={(e) => setForm({ ...form, memX: { ...form.memX, from: e.target.value } })}>
                    <option value="">— من سورة —</option>
                    {SURAHS.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                  <select className={inputCls} value={form.memX.to || ''}
                    onChange={(e) => setForm({ ...form, memX: { ...form.memX, to: e.target.value } })}>
                    <option value="">— إلى سورة —</option>
                    {SURAHS.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 96 }}
                    value={form.memX.amount ?? ''} placeholder="0"
                    onChange={(e) => setForm({ ...form, memX: { ...form.memX, amount: e.target.value } })} />
                  <UnitPick value={form.memX.unit || 'parts'}
                    onChange={(u) => setForm({ ...form, memX: { ...form.memX, unit: u } })} />
                </div>
              </div>
            )}
            {/* والمجموع من الجهتين: هو الذي تُقاس عليه الدورة */}
            {(Number(form.memAmount || 0) > 0 || Number(form.memX?.amount || 0) > 0) && (() => {
              const first = toPages(form.memAmount, form.memUnit || 'parts');
              const second = toPages(form.memX?.amount, form.memX?.unit || form.memUnit || 'parts');
              return (
                <div className="text-[11px] text-brand-700 font-semibold mt-2">
                  {second > 0 && `${first} + ${second} = `}{partsText(first + second)}
                </div>
              );
            })()}
          </Field>

          <Field label="هدف الدورة (بالجلسات)" hint="في كم جلسة تبون يمرّ على محفوظه كاملًا؟ الجلسة أسبوعية.">
            <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 96 }}
              value={form.memTarget ?? 3} onChange={(e) => setForm({ ...form, memTarget: e.target.value })} placeholder="3" />
          </Field>
          {can('المستخدمون والصلاحيات') && (
            <Field label="الحساب المرتبط" hint="اربطه بحسابه في التطبيق فيشوف سجلّه هو فقط لما يدخل، بلا تعديل.">
              <select className={inputCls} value={form.userId || ''} onChange={(e) => setForm({ ...form, userId: e.target.value })}>
                <option value="">بلا حساب</option>
                {data.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </Field>
          )}
          {form.error && <div className="text-xs text-red-500 mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={saveKhayrStudent}>حفظ</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'wuduStudent' && (
        <Modal title={form.id ? 'تعديل الطالب' : 'طالب جديد'} onClose={closeModal}>
          <Field label="اسم الطالب">
            <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="سعد المطيري" />
          </Field>
          <Field label="ملاحظات (اختياري)">
            <textarea className={inputCls} rows={3} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          {form.error && <div className="text-xs text-red-500 mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={saveWuduStudent}>حفظ</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'editWuduSteps' && (
        <Modal title="خطوات الوضوء" onClose={closeModal} wide>
          <div className="text-xs text-slate-400 mb-4">
            عدّل نصّ أي خطوة أو احذفها أو أضف خطوات جديدة. حذف خطوة لا يمحو تقدّم من أتقنها — يبقى محفوظًا بلا أثر ظاهر.
          </div>
          <div className="space-y-2 mb-3">
            {(form.steps || []).map((s, i) => (
              <div key={s.id} className="flex items-center gap-2">
                <input className={inputCls} value={s.text}
                  onChange={(e) => setForm({ ...form, steps: form.steps.map((x, j) => (j !== i ? x : { ...x, text: e.target.value })) })} />
                <button type="button" className="text-slate-300 hover:text-red-500 shrink-0"
                  onClick={() => setForm({ ...form, steps: form.steps.filter((_, j) => j !== i) })}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="text-[11px] font-semibold text-slate-400 hover:text-brand-700 mb-4"
            onClick={() => setForm({ ...form, steps: [...(form.steps || []), { id: uid(), text: '' }] })}>
            + خطوة جديدة
          </button>
          {form.error && <div className="text-xs text-red-500 mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-2">
            <button className={btnPrimary + ' flex-1'} onClick={() => { saveWuduSteps(form.steps); closeModal(); }}>حفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'khayrEntry' && khayrSession && (() => {
        const st = khayr.students.find((s) => s.id === form.studentId);
        if (!st) return null;
        const before = carryBefore(st, khayrSession);
        /*
          وحفظُه في الجلسة قد يكون من موضعين، فيُقرأ بـ`pagesOf` كما تقرؤه
          بقيّةُ التطبيق. وكان يُقرأ من `hifz.pages` وحدها، فيظهر له متراكمٌ
          في النافذة غيرُ الذي يُحفظ لحظةَ الضغط — رقمان لشيءٍ واحد.
        */
        const after = carryAfter(before, form.present === false
          ? { present: false, due: form.due }
          : { present: true, hifz: form.hifz }, st.wird?.hifz);
        const said = pagesOf(form, 'hifz');
        const need = Number(st.wird?.hifz || 0);
        return (
          <Modal title={`تسميع ${st.name}`} onClose={closeModal} wide>
            {/*
              المشاهد يفتحها ليقرأ ما سُمّع، ولا يكتب.
              و`fieldset` المعطّل يقفل ما بداخله كله دفعةً واحدة — أزرارَ
              الحضور والقوائم والأرقام — فما ننسى خانةً تُركت مفتوحة.
            */}
            <fieldset disabled={!editKhayr} className="min-w-0 border-0 p-0 m-0">
            <div className="flex gap-2 mb-5">
              {[['حاضر', true], ['غائب', false]].map(([label, val]) => (
                <button key={label} type="button" onClick={() => setForm({ ...form, present: val })}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold border transition-colors ${
                    form.present === val
                      ? (val ? 'bg-brand-700 text-white border-brand-700' : 'bg-red-600 text-white border-red-600')
                      : 'bg-white text-slate-500 border-slate-200'}`}>
                  {label}
                </button>
              ))}
            </div>

            {form.present === false ? (
              <Field label="أوجه متراكمة عليه"
                hint="تحمّله ورده كاملًا لو غاب بلا عذر، أو تحط صفرًا لو كان معذورًا. القرار لك — التطبيق ما يعرف مين معذور.">
                <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 120 }}
                  value={form.due ?? ''} onChange={(e) => setForm({ ...form, due: e.target.value })} placeholder="0" />
              </Field>
            ) : (
              PARTS.map((p) => {
                const val = form[p.id] || {};
                /**
                 * يختار المدى فيُكتب العدد من نفسه: «من الناس إلى المسد» = وجهان.
                 * والآيتان تدخلان الحساب، فـ«النساء ١ إلى النساء ٥٢» أحد عشر
                 * وجهًا لا واحدًا — كان الحساب بحدود السور، فيبلع نصف السورة.
                 * وما نلمس رقمًا كتبه الشيخ بيده: هو يعرف وين وقف بالضبط.
                 */
                const set = (patch) => {
                  const next = { ...val, ...patch };
                  const movedRange = ['from', 'to', 'fromAya', 'toAya'].some((k) => k in patch);
                  let unit = null;
                  if (movedRange && !next.pagesTouched) {
                    const auto = pagesBetween(next.from, next.to, next.fromAya, next.toAya);
                    if (auto !== null) {
                      next.pages = auto;
                      next.auto = true;
                      // المحسوب أوجه بطبعه، فنقلب الوحدة له بدل ما يُقرأ أجزاءً
                      if (p.id === 'review') unit = 'pages';
                    }
                  }
                  setForm({ ...form, [p.id]: next, ...(unit ? { reviewUnit: unit } : {}) });
                };
                /** المدى الثاني: نفس الحساب التلقائي، وأوجهه دائمًا أوجه. */
                const x = val.extra;
                const setExtra = (patch) => {
                  const next = { ...(x || {}), ...patch };
                  if (['from', 'to', 'fromAya', 'toAya'].some((k) => k in patch) && !next.pagesTouched) {
                    const auto = pagesBetween(next.from, next.to, next.fromAya, next.toAya);
                    if (auto !== null) { next.pages = auto; next.auto = true; }
                  }
                  setForm({ ...form, [p.id]: { ...val, extra: next } });
                };
                return (
                  <div key={p.id} className="border border-slate-100 rounded-2xl p-4 mb-3">
                    <div className="flex items-center justify-between mb-3">
                      <Badge tone="brand">{p.label}</Badge>
                      {/* المراجعة تُقال بالأجزاء، فما نعرض للشيخ «60» وهو يقصد ثلاثة */}
                      <span className="text-[11px] text-slate-400">
                        المطلوب {p.id === 'review' ? partsText(st.wird?.review || 0) : (st.wird?.[p.id] || 0)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[11px] text-slate-400 w-8 shrink-0">من</span>
                      <select className={inputCls} value={val.from || ''} onChange={(e) => set({ from: e.target.value })}>
                        <option value="">— السورة —</option>
                        {SURAHS.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 76 }}
                        value={val.fromAya ?? ''} onChange={(e) => set({ fromAya: e.target.value })} placeholder="آية" />
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[11px] text-slate-400 w-8 shrink-0">إلى</span>
                      <select className={inputCls} value={val.to || ''} onChange={(e) => set({ to: e.target.value })}>
                        <option value="">— السورة —</option>
                        {SURAHS.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 76 }}
                        value={val.toAya ?? ''} onChange={(e) => set({ toAya: e.target.value })} placeholder="آية" />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] text-slate-400 shrink-0">{p.id === 'review' ? 'سمّع' : 'عدد الأوجه'}</span>
                      <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 90 }}
                        value={val.pages ?? ''} placeholder="0"
                        onChange={(e) => set({ pages: e.target.value, pagesTouched: true, auto: false })} />
                      {p.id === 'review' && (
                        <UnitPick value={form.reviewUnit || 'parts'} onChange={(u) => setForm({ ...form, reviewUnit: u })} />
                      )}
                    </div>
                    {val.auto && (
                      <div className="text-[10.5px] text-slate-400 mt-1.5">
                        محسوبة من المدى — عدّلها لو وقف في نص وجه.
                      </div>
                    )}

                    {/*
                      الأصل موضع واحد، وبعضهم يسمّع من موضعين. فالزر رمادي صغير
                      ما يضغطه إلا صاحب الحالة، والبطاقة تبقى كما هي عند الباقين.

                      والأقسام الثلاثة فيه سواء بطلب صاحب التطبيق: من سمّع من
                      موضعين سمّع من موضعين، لا فرق بين مراجعةٍ وتثبيتٍ وحفظ —
                      منهم من يحفظ من أول المصحف نازلًا ومن آخره صاعدًا. والحسابُ
                      والمتراكمُ والورقةُ تجمع المديَين لكل قسمٍ أصلًا، فما احتاج
                      شيئًا غير فتح الباب.
                    */}
                    {!x && (
                      <button type="button" onClick={() => setExtra({ from: '', to: '' })}
                        className="text-[11px] font-semibold text-slate-400 hover:text-brand-700 mt-2.5">
                        + مدى ثانٍ
                      </button>
                    )}
                    {x && (
                      <div className="mt-3 pt-3 border-t border-dashed border-slate-200">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-bold text-slate-500">المدى الثاني</span>
                          <button type="button" className="text-[11px] text-red-400"
                            onClick={() => setForm({ ...form, [p.id]: { ...val, extra: undefined } })}>شِله</button>
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[11px] text-slate-400 w-8 shrink-0">من</span>
                          <select className={inputCls} value={x.from || ''} onChange={(e) => setExtra({ from: e.target.value })}>
                            <option value="">— السورة —</option>
                            {SURAHS.map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                          <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 76 }}
                            value={x.fromAya ?? ''} onChange={(e) => setExtra({ fromAya: e.target.value })} placeholder="آية" />
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[11px] text-slate-400 w-8 shrink-0">إلى</span>
                          <select className={inputCls} value={x.to || ''} onChange={(e) => setExtra({ to: e.target.value })}>
                            <option value="">— السورة —</option>
                            {SURAHS.map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                          <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 76 }}
                            value={x.toAya ?? ''} onChange={(e) => setExtra({ toAya: e.target.value })} placeholder="آية" />
                        </div>
                        <div className="flex items-center gap-2">
                          {/* والمدى الثاني أوجهٌ دائمًا، فيُسمّى كما يُسمّى الأول في قسمه */}
                          <span className="text-[11px] text-slate-400 shrink-0">{p.id === 'review' ? 'سمّع' : 'عدد الأوجه'}</span>
                          <input type="number" className={inputCls + ' text-center'} style={{ maxWidth: 90 }}
                            value={x.pages ?? ''} placeholder="0"
                            onChange={(e) => setExtra({ pages: e.target.value, pagesTouched: true, auto: false })} />
                          {p.id === 'review' && <span className="text-[11px] text-slate-400">وجهًا</span>}
                        </div>
                        {x.auto && <div className="text-[10.5px] text-slate-400 mt-1.5">محسوبة من المدى.</div>}
                      </div>
                    )}
                    {/* والتثبيت من موضعين: مجموعُه يُقال هنا، فما يُجمع في الرأس */}
                    {p.id !== 'review' && Number(x?.pages || 0) > 0 && (
                      <div className="mt-2 bg-green-50 text-green-700 rounded-lg px-3 py-2 text-[11.5px] font-bold">
                        {Number(val.pages || 0)} + {Number(x.pages)} = {partsText(Number(val.pages || 0) + Number(x.pages))}
                      </div>
                    )}
                    {/* رقم واحد ووحدته — والباقي يُحسب: كم يعني بالأوجه، وكم قطع من دورته */}
                    {p.id === 'review' && (Number(val.pages || 0) > 0 || Number(x?.pages || 0) > 0) && (() => {
                      const first = toPages(val.pages, form.reviewUnit || 'parts');
                      const second = Number(x?.pages || 0);
                      const said = first + second;
                      const total = memorizedPages(st);
                      const cyc = reviewCycles(st, khayr.sessions.filter((y) => String(y.date || '') < String(khayrSession.date || '')));
                      const pct = total ? Math.min(100, Math.round(((cyc.current.pages + said) / total) * 100)) : 0;
                      return (
                        <div className="mt-2 bg-green-50 text-green-700 rounded-lg px-3 py-2 text-[11.5px] font-bold">
                          {/* المديان يُجمعان قبل كل شي: الدورة والمتراكم يقرآن المجموع */}
                          {second > 0 && `${first} + ${second} = `}
                          {partsText(said)}
                          {total > 0 && ` · قطع ${pct}% من دورته`}
                        </div>
                      );
                    })()}
                  </div>
                );
              })
            )}

            <Field label="ملاحظة الشيخ (اختيارية)">
              <textarea className={inputCls} rows={3} value={form.note || ''}
                onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="اكتب ملاحظتك…" />
            </Field>

            <div className={`rounded-xl px-4 py-3 text-sm font-semibold mb-4 ${
              after > before ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : after < before ? 'bg-green-50 text-green-700 border border-green-200'
                  : 'bg-slate-50 text-slate-600 border border-slate-200'}`}>
              {form.present === false
                ? `المتراكم عليه بعد هذي الجلسة: ${after} ${after === 1 ? 'وجه' : 'أوجه'}`
                : `سمّع ${said} من ${need} — المتراكم عليه بعد هذي الجلسة: ${after} ${after === 1 ? 'وجه' : 'أوجه'}`}
            </div>

            </fieldset>
            {editKhayr
              ? (
                <>
                  <div className="flex gap-2"><button className={btnPrimary + ' flex-1'} onClick={saveKhayrEntry}>حفظ التسميع</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
                  {/*
                    ومسحُ التسميع هنا بعد أن صارت الشاشةُ جدولًا: كان زرًّا
                    في البطاقة، ولا يسع الجدولَ عمودٌ لأجله. وهو موضعُه
                    الأصحّ: من فتح تسميعه هو من يمسحه.
                  */}
                  {khayrSession.entries?.[form.studentId] && (
                    <button className="w-full text-[11.5px] font-bold text-red-400 hover:text-red-600 mt-3"
                      onClick={() => askConfirm(`مسح تسميع «${st.name}» في هذي الجلسة؟`,
                        () => { clearKhayrEntry(khayrSession.id, form.studentId); closeModal(); })}>
                      امسح تسميعه في هذي الجلسة
                    </button>
                  )}
                </>
              )
              : (
                <>
                  <div className="text-[11px] text-slate-400 text-center mb-3">للقراءة فقط.</div>
                  <button className={btnGhostBox + ' w-full'} onClick={closeModal}>إغلاق</button>
                </>
              )}
          </Modal>
        );
      })()}

      {modal === 'addYear' && (
        <Modal title="إضافة سنة" onClose={closeModal}>
          <Field label="السنة (هـ)"><input className={inputCls} value={form.value || ''} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="1449" /></Field>
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={() => addYearOrTerm('year')}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {modal === 'addTerm' && (
        <Modal title="إضافة فصل" onClose={closeModal}>
          <Field label="اسم الفصل"><input className={inputCls} value={form.value || ''} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="الترم الثالث" /></Field>
          <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={() => addYearOrTerm('term')}>إضافة</button><button className={btnGhost} onClick={closeModal}>إلغاء</button></div>
        </Modal>
      )}

      {/* تسجيل الطلاب والإيراد للبرنامج المنفصل — شاشة 10 بالتصميم */}
      {modal === 'quickRegister' && week && (
        <Modal title="تسجيل الطلاب والإيراد" onClose={closeModal}>
          <Field label="عدد الطلاب">
            <Stepper value={form.quickCount ?? 0} min={0} max={999} onChange={(v) => setForm({ ...form, quickCount: v })} />
          </Field>
          <Field label="مبلغ الإيراد (ريال)" hint="إجمالي اللي تحصّل من الطلاب في هذا اليوم.">
            <input type="number" className={inputCls} value={form.quickRevenue ?? ''}
              onChange={(e) => setForm({ ...form, quickRevenue: e.target.value })} placeholder="1500" />
          </Field>
          <Field label="التاريخ (هـ)">
            <input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1447/01/19" />
          </Field>
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={() => {
              patchWeek({ quickCount: Number(form.quickCount || 0), quickRevenue: Number(form.quickRevenue || 0), date: form.date || '' });
              closeModal();
            }}>حفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'transferInfo' && (
        <Modal title={`تفاصيل تحويل «${form.name}»`} onClose={closeModal}>
          <div className="text-sm text-slate-500 mb-4">
            تظهر لولي الأمر في رابط التسجيل لما يختار هذا الحساب. اتركها فاضية لو الدفع عند الحضور (كاش).
          </div>
          <Field label="الاسم اللي يشوفه ولي الأمر" hint="اتركه فاضيًا لو تبيه نفس اسم الحساب. مثال: حساب «أبو فارس» عندك، وولي الأمر يشوف «STC Pay».">
            <input className={inputCls} value={form.publicName ?? ''}
              onChange={(e) => setForm({ ...form, publicName: e.target.value })} placeholder={form.name} />
          </Field>
          <Field label="الآيبان أو رقم الجوال">
            <input className={inputCls} dir="ltr" value={form.transferInfo || ''}
              onChange={(e) => setForm({ ...form, transferInfo: e.target.value })}
              placeholder="SA00 0000 0000 0000 0000 0000" />
          </Field>
          <label className="flex items-start gap-2 mb-4 text-sm text-slate-700">
            <input type="checkbox" className="mt-1" checked={!!form.needsReceipt}
              onChange={(e) => setForm({ ...form, needsReceipt: e.target.checked })} />
            <span>
              يطلب إيصال
              <span className="block text-xs text-slate-400 mt-0.5">
                ما يكمل التسجيل إلا لو أرفق صورة التحويل. علّمها للراجحي و STC، واتركها للكاش.
              </span>
            </span>
          </label>
          <div className="flex gap-2 mt-2">
            <button className={btnPrimary + ' flex-1'}
              onClick={() => {
                save({ ...data, faidAccounts: data.faidAccounts.map((a) => (a.id === form.id ? {
                  ...a, transferInfo: (form.transferInfo || '').trim(), publicName: (form.publicName || '').trim(),
                  needsReceipt: !!form.needsReceipt,
                } : a)) });
                closeModal();
              }}>حفظ</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'opening' && (() => {
        const toInvest = form.target === 'invest';
        return (
          <Modal title={toInvest ? 'رصيد الاستثمار الافتتاحي' : 'رصيد الحساب الافتتاحي'} onClose={closeModal}>
            <div className="text-sm text-slate-500 mb-4">
              اللي كان موجودًا عندك قبل التطبيق. يزيد الرصيد، و<b>ما يُحسب إيرادًا</b> في أي موسم —
              فتقارير المواسم تبقى صادقة.
            </div>
            {!toInvest && (
              <Field label="الحساب">
                <select className={inputCls} value={form.accountId || ''}
                  onChange={(e) => setForm({ ...form, accountId: e.target.value, error: '' })}>
                  {accountStats.map((a) => <option key={a.id} value={a.id}>{a.name} — {fmt(a.balance)} ر.س</option>)}
                </select>
              </Field>
            )}
            <Field label="المبلغ (ر.س)">
              <input type="number" className={inputCls} value={form.amount ?? ''}
                onChange={(e) => setForm({ ...form, amount: e.target.value, error: '' })} placeholder="1000" />
            </Field>
            <Field label="ملاحظة (اختياري)">
              <input className={inputCls} value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="رصيد افتتاحي" />
            </Field>
            {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
            <div className="flex gap-2 mt-2">
              <button className={btnPrimary + ' flex-1'} onClick={addOpening}>حفظ</button>
              <button className={btnGhost} onClick={closeModal}>إلغاء</button>
            </div>
          </Modal>
        );
      })()}

      {modal === 'investment' && (() => {
        const dirIn = (form.dir || 'in') === 'in';
        const acc = accountStats.find((a) => a.id === form.accountId);
        const cap = dirIn ? (acc?.balance ?? 0) : investmentBalance;
        return (
          <Modal title={dirIn ? 'تحويل للاستثمار' : 'سحب من الاستثمار'} onClose={closeModal}>
            <div className="text-sm text-slate-500 mb-4">
              {dirIn
                ? 'المبلغ يطلع من الحساب ويُحجز في الاستثمار، فينقص رصيد الفريق بقدره. وما يُحسب مصروفًا في التقارير.'
                : 'المبلغ يرجع من الاستثمار للحساب، فيزيد رصيد الفريق بقدره.'}
            </div>
            <Field label={dirIn ? 'من حساب' : 'إلى حساب'}>
              <select className={inputCls} value={form.accountId || ''}
                onChange={(e) => setForm({ ...form, accountId: e.target.value, error: '' })}>
                {accountStats.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} — {fmt(a.balance)} ر.س</option>
                ))}
              </select>
            </Field>
            <Field label="المبلغ (ر.س)" hint={`المتاح: ${fmt(cap)} ر.س`}>
              <input type="number" className={inputCls} value={form.amount ?? ''}
                onChange={(e) => setForm({ ...form, amount: e.target.value, error: '' })} placeholder="100" />
            </Field>
            <Field label="التاريخ (هـ)">
              <input className={inputCls} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="1448/02/01" />
            </Field>
            <Field label="ملاحظة (اختياري)">
              <input className={inputCls} value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </Field>
            {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
            <div className="flex gap-2 mt-2">
              <button className={btnPrimary + ' flex-1'} onClick={moveInvestment}>{dirIn ? 'حوّل' : 'اسحب'}</button>
              <button className={btnGhost} onClick={closeModal}>إلغاء</button>
            </div>
          </Modal>
        );
      })()}

      {/*
        عرضُ الإيصال لا يتفرّع على نصِّ النوع وحده.
        كان يقرأ `type` فيرسم صورةً لكل ما ليس PDF — ولو جاء النوع فاضيًا أو
        غير متوقَّع (وهو يجي من جهاز ولي الأمر، ولا يُوثق به) رسم صورةً على
        ملفٍ ليس صورة، فيطلع فراغٌ لا يقول شيئًا. فصار الرابط ظاهرًا دائمًا،
        والصورةُ تُجرَّب فإن تعثّرت انزاحت وبقي الرابط مكانها.
      */}
      {modal === 'viewReceipt' && form.receipt && (() => {
        const src = slipSrc(form.receipt);
        const type = String(form.receipt.type || '');
        const pdf = type === 'application/pdf' || /\.pdf$/i.test(String(form.receipt.name || ''));
        return (
          <Modal title={`إيصال ${form.who || ''}`} onClose={closeModal} wide>
            {pdf ? (
              // تُرسم أولى صفحاته صورةً، ومن تعثّر عنده الرسم فتحه بالزر
              <ReceiptPdf src={src} name={form.receipt.name} />
            ) : (
              <img src={src} alt="الإيصال" className="w-full rounded-xl border border-slate-100"
                onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            )}
            {/* الرابط لا يختفي أبدًا: هو آخرُ ما يبقى إن تعثّر كل ما فوقه */}
            <a className={btnPrimary + ' w-full mt-3'} href={src} target="_blank" rel="noreferrer">
              <FileText size={16} /> افتح الإيصال في صفحة
            </a>
            <div className="text-[11px] text-slate-400 mt-2 text-center break-all" dir="ltr">{src}</div>
          </Modal>
        );
      })()}

      {modal === 'addPackage' && (() => {
        const unit = isGrouped ? 'يوم' : 'جمعة';
        const left = (program?.weeks || []).filter((w) => w.status !== 'مغلق').length;
        const total = Number(form.price || 0);
        const span = Math.round(Number(form.days || 0));
        const each = span > 0 ? Math.floor(total / span) : 0;
        const rest = span > 0 ? total - each * span : 0;
        return (
          <Modal title={form.id ? 'تعديل الباقة' : 'باقة جديدة'} onClose={closeModal}>
            <Field label="اسم الباقة">
              <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder="مثال: الموسم كامل" />
            </Field>
            <div className="flex gap-3">
              <div className="flex-1">
                <Field label="المبلغ (ر.س)">
                  <input type="number" className={inputCls} value={form.price ?? ''}
                    onChange={(e) => setForm({ ...form, price: e.target.value, error: '' })} placeholder="300" />
                </Field>
              </div>
              <div className="w-[42%]">
                <Field label={`المدّة (${unit === 'يوم' ? 'أيام' : 'جمع'})`}>
                  <input type="number" className={inputCls} value={form.days ?? ''}
                    onChange={(e) => setForm({ ...form, days: e.target.value, error: '' })} placeholder="10" />
                </Field>
              </div>
            </div>
            {/**
             * المدّة عددٌ تكتبه، وما تُحصى من الأيام المنشأة: أنت تنشئ الجمعة
             * كلما جاءت وتقفل ما مضى، فلو عددنا الموجود قال الإعلان «يوم واحد».
             * والقسمة تُحسب أمامك، وما تُعرض على ولي الأمر.
             */}
            <div className={`rounded-xl px-3.5 py-2.5 text-[12px] font-semibold leading-7 mb-4 border ${
              span > 0 ? 'bg-brand-50 border-brand-100 text-brand-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
              {span > 0 && total > 0
                ? <>ينزل <b>{fmt(each)}</b> في دفتر كل {unit} من <b>{span}</b>
                    {rest ? <> (وفاضل {fmt(rest)} على أوّلها)</> : null}
                    <br /><span className="font-normal">وما يُعلن لولي الأمر إلا <b>{fmt(total)}</b> و<b>{span}</b> {unit === 'يوم' ? 'أيام' : 'جمع'}.</span></>
                : <>اكتب المبلغ والمدّة، وأقسمها لك على الدفاتر.</>}
            </div>
            {span > 0 && left === 0 && (
              <div className="rounded-xl px-3.5 py-2.5 text-[12px] font-semibold mb-4 border bg-amber-50 border-amber-200 text-amber-800">
                ما بقي {unit}ٌ مفتوحة — الباقة ما تنعرض حتى تفتح واحدة.
              </div>
            )}
            {form.id && (
              <div className="text-[11px] text-slate-400 leading-6 mb-4">
                التعديل يمسّ من يسجّل بعده. من سجّل ودفع يبقى مبلغه كما هو.
              </div>
            )}
            {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
            <div className="flex gap-2 mt-2">
              <button className={btnPrimary + ' flex-1'} onClick={savePackage}>{form.id ? 'حفظ' : 'إضافة'}</button>
              <button className={btnGhost} onClick={closeModal}>إلغاء</button>
            </div>
          </Modal>
        );
      })()}

      {/* من دفع في هذا الحساب — جوابُ «الفلوس هذي من وين؟» */}
      {modal === 'cashAccount' && (() => {
        const acc = data.faidAccounts.find((a) => a.id === form.accountId);
        if (!acc) return null;
        const me = cashList.find((a) => a.id === acc.id) || { balance: 0, held: 0 };
        const payers = cashPayers(data, acc.id);
        return (
          <Modal title={acc.name} onClose={closeModal} wide>
            <div className="bg-brand-700 rounded-2xl p-4 text-white mb-4">
              <div className="text-[11px] text-brand-200">معه الآن</div>
              <div className="text-2xl font-extrabold tabular-nums mt-0.5">{fmt(me.balance)} <span className="text-sm font-bold">ر.س</span></div>
              {me.held > 0 && <div className="text-[11px] text-brand-200 mt-1.5">منها {fmt(me.held)} محفوظة لأيامٍ ما صارت.</div>}
            </div>
            <div className="text-sm font-semibold text-slate-700 mb-2">من دفع فيه</div>
            {!payers.length ? (
              <div className={emptyCls}>ما دفع فيه أحد بعد.</div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[45vh] overflow-y-auto">
                {payers.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-800 truncate">
                        {r.name}
                        {r.prepaid && <span className="mr-2 align-middle"><Badge tone="blue">مقدّمًا</Badge></span>}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {[r.program, r.week, r.packageName].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-slate-800 tabular-nums shrink-0">{fmt(r.amount)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="text-[11px] text-slate-400 mt-3 leading-6">
              والمصروف من هذا الحساب ونصيب المدارس وفيض تشوفها في دفاتر البرامج — وهي مطروحةٌ من رصيده فوق.
            </div>
          </Modal>
        );
      })()}

      {/* التسليم: نقلُ نقدٍ بين حسابين، لا إيراد ولا مصروف */}
      {modal === 'handover' && (() => {
        const opts = data.faidAccounts;
        const from = cashList.find((a) => a.id === form.fromId);
        return (
          <Modal title="تسليم مبلغ" onClose={closeModal}>
            <Field label="من" hint={from ? `معه ${fmt(from.balance)} ر.س` : ''}>
              <select className={inputCls} value={form.fromId || ''}
                onChange={(e) => setForm({ ...form, fromId: e.target.value, error: '' })}>
                <option value="">اختر الحساب</option>
                {opts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="إلى">
              <select className={inputCls} value={form.toId || ''}
                onChange={(e) => setForm({ ...form, toId: e.target.value, error: '' })}>
                <option value="">اختر الحساب</option>
                {opts.filter((a) => a.id !== form.fromId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="المبلغ (ر.س)">
              <div className="flex gap-2">
                <input type="number" className={inputCls} value={form.amount ?? ''}
                  onChange={(e) => setForm({ ...form, amount: e.target.value, error: '' })} placeholder="3000" />
                {from && from.balance > 0 && (
                  <button type="button" className={btnGhostBox + ' shrink-0'}
                    onClick={() => setForm({ ...form, amount: from.balance, error: '' })}>كل ما معه</button>
                )}
              </div>
            </Field>
            <Field label="ملاحظة — اختياري">
              <input className={inputCls} value={form.note || ''}
                onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="تسليم آخر الأسبوع" />
            </Field>
            <div className="text-[11px] text-slate-400 leading-6 mb-3">
              ينقل النقد ولا يغيّر إيرادًا ولا محفوظًا — فلوسٌ من جيبٍ إلى جيب.
            </div>
            {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
            <div className="flex gap-2 mt-2">
              <button className={btnPrimary + ' flex-1'} onClick={saveHandover}>سلّم</button>
              <button className={btnGhost} onClick={closeModal}>إلغاء</button>
            </div>
          </Modal>
        );
      })()}

      {modal === 'addSignupField' && (
        <Modal title="سؤال جديد" onClose={closeModal}>
          <div className="text-sm text-slate-500 mb-4">
            {form.scope === 'program'
              ? 'يظهر في رابط هذا البرنامج فقط.'
              : 'يظهر في كل روابط التسجيل.'}
          </div>
          <Field label="نص السؤال">
            <input className={inputCls} value={form.label || ''} onChange={(e) => setForm({ ...form, label: e.target.value, error: '' })} placeholder="مثال: هل يحتاج نقل؟" />
          </Field>
          <Field label="النوع">
            <select className={inputCls} value={form.type || 'text'} onChange={(e) => setForm({ ...form, type: e.target.value, error: '' })}>
              <option value="text">نص</option>
              <option value="number">رقم</option>
              <option value="choice">اختيار من قائمة</option>
            </select>
          </Field>
          {form.type === 'choice' && (
            <Field label="الخيارات" hint="افصل بينها بفاصلة. مثال: نعم، لا">
              <input className={inputCls} value={form.options || ''} onChange={(e) => setForm({ ...form, options: e.target.value, error: '' })} placeholder="نعم، لا" />
            </Field>
          )}
          <label className="flex items-center gap-2 mb-4 text-sm text-slate-700">
            <input type="checkbox" checked={!!form.required} onChange={(e) => setForm({ ...form, required: e.target.checked })} />
            مطلوب — ما يقدر يرسل بدونه
          </label>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-2">
            <button className={btnPrimary + ' flex-1'} onClick={saveSignupField}>إضافة</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'newPerson' && (() => {
        const known = isValidPhone(form.gPhone || '')
          ? data.guardians.find((g) => normalizePhone(g.phone) === normalizePhone(form.gPhone)) : null;
        return (
          <Modal title="مشترك جديد" onClose={closeModal}>
            <Field label="اسم الطالب الثلاثي" hint="منه نعرف اسم ولي الأمر، فما نحتاج نسأل عنه.">
              <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder="محمد سعد القاسم" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="العمر"><input type="number" className={inputCls} value={form.age || ''} onChange={(e) => setForm({ ...form, age: e.target.value })} placeholder="10" /></Field>
              <Field label="الصف"><input className={inputCls} value={form.grade || ''} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder="رابع ابتدائي" /></Field>
            </div>
            <Field label="المدرسة"><input className={inputCls} value={form.school || ''} onChange={(e) => setForm({ ...form, school: e.target.value })} placeholder="الرواد" /></Field>
            <Field label="ملاحظات صحية" hint="حساسية، ربو، دواء... يشوفها المشرف قبل النشاط.">
              <input className={inputCls} value={form.health || ''} onChange={(e) => setForm({ ...form, health: e.target.value })} />
            </Field>

            <div className="border-t border-slate-100 pt-4 mt-1">
              <Field label="جوال ولي الأمر" hint="هذا اللي يمنع التكرار — لو مسجّل من قبل ينضاف تحته مباشرة.">
                <input className={inputCls} dir="ltr" inputMode="tel" value={form.gPhone || ''}
                  onChange={(e) => setForm({ ...form, gPhone: e.target.value, error: '' })} placeholder="0551234567" />
              </Field>
              {known ? (
                <div className="-mt-2 mb-4 bg-brand-50 rounded-xl px-3 py-2 text-xs text-brand-900">
                  مسجّل عندك: <b>{known.name || 'بلا اسم'}</b> — بينضاف تحته بدل ما نكرّره.
                </div>
              ) : (
                <Field label="اسم ولي الأمر (اختياري)"
                  hint={guardianNameFrom(form.name) ? `لو تركته، بنسمّيه «${guardianNameFrom(form.name)}» من اسم الطالب.` : undefined}>
                  <input className={inputCls} value={form.gName || ''} onChange={(e) => setForm({ ...form, gName: e.target.value })}
                    placeholder={guardianNameFrom(form.name) || 'سعد القاسم'} />
                </Field>
              )}
            </div>

            {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
            <div className="flex gap-2 mt-2">
              <button className={btnPrimary + ' flex-1'} onClick={savePerson}>إضافة</button>
              <button className={btnGhost} onClick={closeModal}>إلغاء</button>
            </div>
          </Modal>
        );
      })()}

      {modal === 'editGuardian' && (
        <Modal title={form.id ? 'تعديل ولي أمر' : 'ولي أمر جديد'} onClose={closeModal}>
          <Field label="الاسم">
            <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder="مثال: محمد العتيبي" />
          </Field>
          <Field label="رقم الجوال" hint="هذا اللي يمنع التكرار — لو سجّل مرة ثانية نعرف إنه هو نفسه.">
            <input className={inputCls} dir="ltr" inputMode="tel" value={form.phone || ''}
              onChange={(e) => setForm({ ...form, phone: e.target.value, error: '' })} placeholder="0551234567" />
          </Field>
          <Field label="ملاحظات (اختياري)">
            <input className={inputCls} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={saveGuardian}>{form.id ? 'حفظ' : 'إضافة'}</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'editStudent' && (
        <Modal title={form.id ? 'تعديل طالب' : 'طالب جديد'} onClose={closeModal}>
          <Field label="اسم الطالب">
            <input className={inputCls} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value, error: '' })} placeholder="مثال: سعد" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="العمر"><input type="number" className={inputCls} value={form.age || ''} onChange={(e) => setForm({ ...form, age: e.target.value })} placeholder="10" /></Field>
            <Field label="الصف"><input className={inputCls} value={form.grade || ''} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder="رابع ابتدائي" /></Field>
          </div>
          <Field label="المدرسة"><input className={inputCls} value={form.school || ''} onChange={(e) => setForm({ ...form, school: e.target.value })} placeholder="الرواد" /></Field>
          <Field label="ملاحظات صحية" hint="حساسية، ربو، دواء... يشوفها المشرف قبل النشاط.">
            <input className={inputCls} value={form.health || ''} onChange={(e) => setForm({ ...form, health: e.target.value })} />
          </Field>
          {form.error && <div className="text-red-500 text-xs mb-3">{form.error}</div>}
          <div className="flex gap-2 mt-5">
            <button className={btnPrimary + ' flex-1'} onClick={saveStudent}>{form.id ? 'حفظ' : 'إضافة'}</button>
            <button className={btnGhost} onClick={closeModal}>إلغاء</button>
          </div>
        </Modal>
      )}

      {modal === 'duplicates' && (
        <Modal title="تكرار محتمل" onClose={closeModal} wide>
          <div className="text-sm text-slate-500 mb-4">
            التطبيق ما يدمج من نفسه — هذولا اشتباهات، وأنت اللي تقرّر.
            الدمج يوحّدهم في سجل واحد، والتسجيلات والمبالغ تنتقل معه — ما يضيع شي.
          </div>
          {duplicates.length === 0 ? (
            <div className={emptyCls}>ما فيه تكرار.</div>
          ) : (
            <div className="space-y-3">
              {duplicates.map((d, i) => {
                const { a, b, reason } = d;
                const isStudent = d.kind === 'student';
                const merge = isStudent ? doMergeStudents : doMerge;
                const label = (x) => x.name || (isStudent ? 'بلا اسم' : 'بلا اسم');
                return (
                  <div key={i} className="border border-slate-200 rounded-2xl p-4">
                    <Badge tone="amber">{reason}</Badge>
                    {isStudent && (
                      <div className="text-xs text-slate-500 mt-2">ولي الأمر: {d.guardian?.name || 'بلا اسم'}</div>
                    )}
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      {[a, b].map((x) => (
                        <div key={x.id} className="bg-slate-50 rounded-xl p-3">
                          <div className="font-semibold text-sm text-slate-800 truncate">{label(x)}</div>
                          {isStudent ? (
                            <>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {[x.age && `${x.age} سنة`, x.grade, x.school].filter(Boolean).join(' · ') || 'بلا تفاصيل'}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1">{say(historyOf(x.id).length, 'signup')}</div>
                            </>
                          ) : (
                            <>
                              <div className="text-[11px] text-slate-400" dir="ltr">{formatPhone(x.phone)}</div>
                              <div className="text-[11px] text-slate-500 mt-1">
                                {studentsOf(data.students, x.id).map((k) => k.name).join(' · ') || 'بلا أبناء'}
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 mt-3">
                      {[[a, b], [b, a]].map(([keep, drop]) => (
                        <button key={keep.id} className={btnPrimary + ' flex-1 text-xs'}
                          onClick={() => askConfirm(
                            isStudent
                              ? `نخلّيهم واحدًا باسم «${label(keep)}»؟ تسجيلات «${label(drop)}» تنتقل له.`
                              : `ندمجهم ونخلّي «${label(keep)}»؟`,
                            () => merge(keep.id, drop.id), 'نعم، ادمج')}>
                          خلّه «{label(keep)}»
                        </button>
                      ))}
                    </div>
                    <button type="button" data-testid="dup-keep-both" className={btnGhost + ' w-full text-xs mt-2'}
                      onClick={() => keepBoth(d)}>
                      أبقِ كل واحد — هما شخصان مختلفان
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {(data.dupIgnored || []).length > 0 && (
            <button type="button" data-testid="dup-restore" className="w-full text-xs text-slate-400 mt-3 py-2"
              onClick={() => askConfirm('نعيد عرض كل ما أبقيتَ كل واحدٍ فيه؟', () => save({ ...data, dupIgnored: [] }), 'نعم، أعدها')}>
              ما أبقيتَ فيه كل واحد: {(data.dupIgnored || []).length} — أعد عرضها
            </button>
          )}
          <button className={btnGhost + ' w-full mt-4'} onClick={closeModal}>إغلاق</button>
        </Modal>
      )}

      {modal === 'account' && currentUser && (
        <Modal title="الحساب" onClose={closeModal}>
          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-full bg-brand-700 flex items-center justify-center overflow-hidden shrink-0">
              <FaydhLogo size={34} variant="mark" />
            </div>
            <div>
              <div className="font-bold text-slate-800">{currentUser.name}</div>
              <div className="text-xs text-slate-400">{currentUser.username} · {currentUser.role}</div>
            </div>
          </div>
          <div className="text-xs text-slate-500 mb-2 font-semibold">الأقسام المتاحة لك</div>
          <div className="flex flex-wrap gap-1.5 mb-5">
            {isAdmin ? <Badge tone="brand">كل الصلاحيات</Badge>
              : (currentUser.permissions || []).map((p) => <Badge key={p} tone="slate">{p}</Badge>)}
          </div>
          <button className={btnDanger + ' w-full'} onClick={() => { closeModal(); doLogout(); }}><LogOut size={16} /> تسجيل خروج</button>
          {/*
            الخروج فوق يمحو جلسة هذا الجهاز وحده. وجوالٌ ضاع أو جهازٌ تُرك
            مفتوحًا في مكانٍ يبقى داخلًا إلى الأبد — فهذا لذاك.
          */}
          {cloudOn && (
            <button className={btnGhost + ' w-full mt-2 border border-slate-200'}
              onClick={() => askConfirm(
                'نُخرج أجهزتك كلها؟ أي جهازٍ داخلٍ بحسابك — هذا وغيره — بيحتاج يدخل من جديد.',
                () => { closeModal(); revokeSessions(); },
                'نعم، أخرجها',
              )}>
              <LogOut size={15} /> أخرج أجهزتي كلها
            </button>
          )}
          <button className={btnGhost + ' w-full mt-2 border border-slate-200'} onClick={hardReload}>
            <RotateCcw size={15} /> تحديث التطبيق لآخر نسخة
          </button>
          <div className="text-center text-[11px] text-slate-400 mt-3">نسخة التطبيق: {APP_VERSION}</div>
        </Modal>
      )}

      {confirm && (
        <Modal title={confirm.onYes ? 'تأكيد' : 'ما ينفع'} onClose={() => setConfirm(null)}>
          <div className="text-sm text-slate-600 mb-4">{confirm.text}</div>
          {/* الحذف ما له رجعة، فالتأكيد يذكر ما يميّز هذا السجل عن اللي جنبه */}
          {confirm.detail?.warn && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-3">
              <div className="text-sm font-bold text-red-700">⚠️ {confirm.detail.warn}</div>
              {confirm.detail.warnNote && <div className="text-xs text-red-500 mt-1 leading-relaxed">{confirm.detail.warnNote}</div>}
            </div>
          )}
          {confirm.detail?.lines?.length > 0 && (
            <div className="bg-slate-50 rounded-xl px-4 py-3 mb-4 space-y-1">
              {confirm.detail.lines.map((l, i) => <div key={i} className="text-xs text-slate-600">{l}</div>)}
            </div>
          )}
          {confirm.onYes ? (
            <div className="flex gap-2">
              <button className={(confirm.yes === 'نعم، احذف' ? btnDanger : btnPrimary) + ' flex-1'}
                onClick={() => { confirm.onYes(); setConfirm(null); }}>{confirm.yes || 'نعم، احذف'}</button>
              <button className={btnGhost} onClick={() => setConfirm(null)}>إلغاء</button>
            </div>
          ) : (
            <button className={btnPrimary + ' w-full'} onClick={() => setConfirm(null)}>تمام</button>
          )}
        </Modal>
      )}
    </div>
  );
}

/* ------------------------------ مكوّنات فرعية ------------------------------ */

function LedgerItemModal({ title, accounts, form, setForm, accountLabel, notePlaceholder, hint, onSubmit, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <Field label={accountLabel}>
        <select className={inputCls} value={form.accountId || ''} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>
          <option value="">اختر الحساب</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      <Field label="المبلغ (ر.س)"><input type="number" className={inputCls} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
      <Field label="البيان (اختياري)" hint={hint}>
        <input className={inputCls} value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={notePlaceholder} />
      </Field>
      <div className="flex gap-2 mt-5"><button className={btnPrimary + ' flex-1'} onClick={onSubmit}>إضافة</button><button className={btnGhost} onClick={onClose}>إلغاء</button></div>
    </Modal>
  );
}

/** الشاشة المالية الموحّدة لأي دفتر (أسبوع منفصل أو برنامج مجمّع). */
function LedgerFinance({ ledger, accounts, locked, canTransfer, onAdd, onRemove, onDistributeRest, onTransfer, onUndoTransfer }) {
  return (
    <div className="space-y-4">
      {locked && (
        <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 text-sm text-amber-800 flex items-center gap-2">
          <Lock size={15} /> مغلق — افتحه من الأعلى عشان تعدّل البنود المالية.
        </div>
      )}
      {isQuick(ledger) && (
        <div className="bg-brand-50 border border-brand-100 rounded-xl px-4 py-3 text-sm text-brand-900">
          الإيراد الأساسي ({fmt(ledger.quickRevenue)} ر.س من {say(ledger.quickCount, 'student')}) مسجّل من تبويب «نظرة عامة».
          اللي تضيفه هنا مصروفات وتحصيل إضافي وتوزيع.
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="الإيراد" value={fmt(L.revenue(ledger)) + ' ر.س'} icon={TrendingUp} tone="green" />
        <StatCard label="المصروفات" value={fmt(L.expenses(ledger)) + ' ر.س'} icon={TrendingDown} tone="red" />
        <StatCard label="الصافي" value={fmt(L.net(ledger)) + ' ر.س'} icon={Wallet} tone={L.net(ledger) >= 0 ? 'brand' : 'red'} />
      </div>

      <ItemList title="تحصيل إضافي" subtitle="مبالغ غير مرتبطة بمشارك معيّن" items={ledger.collections} accounts={accounts}
        onAdd={() => onAdd('collections')} onRemove={(id) => onRemove('collections', id)} tone="green" locked={locked}
        emptyText="مثال: حصلت 500 كاش من البرنامج. لا يوجد تحصيل إضافي." />

      <ItemList title="مصروفات البرنامج" subtitle="تُخصم من الإيراد قبل التوزيع" items={ledger.expenseItems} accounts={accounts}
        onAdd={() => onAdd('expenseItems')} onRemove={(id) => onRemove('expenseItems', id)} tone="red" locked={locked}
        emptyText="مثال: 50 ميداليات من الراجحي. لا توجد مصروفات." />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ItemList title="نصيب مدارس الرواد" items={ledger.schoolPayouts} accounts={accounts}
          onAdd={() => onAdd('schoolPayouts')} onRemove={(id) => onRemove('schoolPayouts', id)} tone="red" locked={locked}
          emptyText="لم يُسجَّل نصيب المدرسة بعد." />
        <ItemList title="نصيب فريق فيض" items={ledger.faidPayouts} accounts={accounts}
          onAdd={() => onAdd('faidPayouts')} onRemove={(id) => onRemove('faidPayouts', id)} tone="green" locked={locked || !!ledger.faidTransfer}
          emptyText="لم يُسجَّل نصيب فيض بعد." />
      </div>

      <DistributionPanel
        ledger={ledger}
        locked={locked || !!ledger.faidTransfer}
        canTransfer={canTransfer}
        onDistributeRest={onDistributeRest}
        onTransfer={onTransfer}
        onUndoTransfer={onUndoTransfer}
      />
    </div>
  );
}

function ParticipantsTable({ participants, accounts, showAttendance, statusOf, onSetAttendance, onEdit, onRemove, locked, weeks, showMoney = true, onConfirmWaiting, onReceipt, recBusy, onSlip, slipFor }) {
  if (!participants.length) {
    return <div className={emptyCls}>ما فيه نتائج.</div>;
  }
  return (
    <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto">
      <table className="w-full text-sm min-w-[560px]">
        <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
          <th className="text-right px-4 py-3 font-medium">الاسم</th>
          {weeks && <th className="text-right px-4 py-3 font-medium">الأيام المسجّلة</th>}
          {showMoney && <th className="text-right px-4 py-3 font-medium">المبلغ</th>}
          {showMoney && <th className="text-right px-4 py-3 font-medium">التصنيف</th>}
          {showAttendance && <th className="text-right px-4 py-3 font-medium">الحضور</th>}
          <th className="text-right px-4 py-3 font-medium"></th>
        </tr></thead>
        <tbody>
          {participants.map((p) => (
            <tr key={p.id} className={`border-t border-slate-50 ${p._waiting ? 'bg-amber-50/60' : ''}`}>
              <td className="px-4 py-3 font-semibold text-slate-800">
                {p.name}
                {/*
                  ورقةُ تحويله بجنب اسمه: عمود الأزرار في يسار الجدول، وفي
                  الجوّال يُسحب إليه سحبًا — والورقة تُطلب فجأةً، فمكانُها
                  حيث تقع العين.
                */}
                {onSlip && slipFor && slipFor(p) && (
                  <button type="button" onClick={() => onSlip(p)} title="ورقة التحويل"
                    className="mr-1.5 align-middle text-slate-300 hover:text-brand-600">
                    <Paperclip size={13} />
                  </button>
                )}
                {/* سجّل نفسه من الرابط ولسه ما تأكّد وصول مبلغه */}
                {p.pending && (
                  <span className="mr-2 align-middle">
                    {/* دفع المدة كلها مقدّمًا، فما ينتظر منك تأكيدًا — ينتظر جمعته */}
                    <Badge tone={p.prepaid ? 'blue' : 'amber'}>{p.prepaid ? 'مدفوع مقدّمًا' : 'ينتظر تأكيدك'}</Badge>
                  </span>
                )}
              </td>
              {weeks && (() => {
                const mine = enrolledDays(p, weeks);
                const all = mine.length === weeks.length;
                return (
                  <td className="px-4 py-3">
                    <Badge tone={all ? 'brand' : 'amber'}>{all ? `كل الأيام (${weeks.length})` : `${mine.length} من ${weeks.length}`}</Badge>
                    {!all && <div className="text-[11px] text-slate-400 mt-1">{mine.map((w) => w.name).join('، ') || 'ما فيه أيام'}</div>}
                  </td>
                );
              })()}
              {showMoney && (
                <td className="px-4 py-3 text-slate-600">
                  {p.accountId === 'unpaid' ? '-' : fmt(p.amount) + ' ر.س'}
                  {/* رقمُ اليوم حصّةٌ من باقة، فيُقال من أين جاء */}
                  {p.packageName && <div className="text-[11px] text-slate-400 mt-0.5 truncate">{p.packageName}</div>}
                </td>
              )}
              {showMoney && (
                <td className="px-4 py-3">
                  {p.accountId === 'unpaid'
                    ? <Badge tone="amber">ما دفع</Badge>
                    : <span className="text-slate-600">{accounts.find((a) => a.id === p.accountId)?.name || '-'}</span>}
                </td>
              )}
              {showAttendance && (
                <td className="px-4 py-3">
                  {/*
                    المنتظر ما يُحضَّر: ما تأكّد وصول مبلغه، ولو حضّرناه دخل
                    الإيراد على وعدٍ لا على وصول. فمكان الزرّين هنا «وصل».
                  */}
                  {p._waiting ? (
                    onConfirmWaiting && !locked ? (
                      <button onClick={() => onConfirmWaiting(p)}
                        className="bg-green-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg whitespace-nowrap flex items-center gap-1">
                        <Check size={13} /> وصل
                      </button>
                    ) : <span className="text-xs text-slate-400">ينتظر التأكيد</span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      {['حاضر', 'غائب'].map((st) => {
                        const on = statusOf(p) === st;
                        return (
                          <button key={st} onClick={() => onSetAttendance(p, on ? 'معلق' : st)} disabled={locked}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-lg border whitespace-nowrap disabled:opacity-40 ${
                              on ? (st === 'حاضر' ? 'bg-green-600 text-white border-green-600' : 'bg-red-500 text-white border-red-500')
                                 : 'border-slate-200 text-slate-500'}`}>{st}</button>
                        );
                      })}
                    </div>
                  )}
                </td>
              )}
              <td className="px-4 py-3 text-left whitespace-nowrap">
                {/* الإيصال لمن تأكّد وصول مبلغه وحده — وقبله ما استلمنا شيئًا نشهد به */}
                {onReceipt && !p._waiting && !p.pending && p.accountId !== 'unpaid' && Number(p.amount) > 0 && (
                  <button onClick={() => onReceipt(p)} disabled={locked || recBusy === p.id} title="أرسل الإيصال"
                    className="text-slate-300 hover:text-brand-600 ml-2 disabled:opacity-30"><FileText size={14} /></button>
                )}
                {onEdit && <button onClick={() => onEdit(p)} disabled={locked} className="text-slate-300 hover:text-brand-600 disabled:opacity-30"><Pencil size={14} /></button>}
                {onRemove && <button onClick={() => onRemove(p)} disabled={locked} className="text-slate-300 hover:text-red-500 mr-2 disabled:opacity-30"><Trash2 size={14} /></button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** جدول حضور يوم واحد في البرنامج المجمّع. */
function AttendanceTable({ participants, statusOf, onSet, locked, subscriptionOf, totalDays, onEdit, onConfirmWaiting, onSlip, slipFor }) {
  if (!participants.length) return <div className={emptyCls}>ما فيه نتائج.</div>;
  return (
    <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden divide-y divide-slate-50">
      {participants.map((p) => {
        /*
         * المنتظر يطلع في البحث لأنه مسجّل، لكن ما نعطيه «حاضر/غائب»:
         * ما تأكّد وصول مبلغه بعد، ولو حضّرناه دخل الإيراد على وعدٍ لا على وصول.
         */
        if (p._waiting) {
          return (
            <div key={p.id} className="flex items-center justify-between px-4 py-3 gap-3 bg-amber-50/60">
              <span className="min-w-0">
                <span className="font-semibold text-slate-800 text-sm truncate block">{p.name}</span>
                <span className="text-[11px] text-amber-700 font-semibold">مسجّل — ينتظر تأكيد وصول مبلغه</span>
              </span>
              {onConfirmWaiting && !locked && (
                <button onClick={() => onConfirmWaiting(p)}
                  className="bg-green-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg shrink-0 flex items-center gap-1">
                  <Check size={13} /> وصل
                </button>
              )}
            </div>
          );
        }
        const st = statusOf(p);
        const subDays = subscriptionOf?.(p);
        return (
          <div key={p.id} className="flex items-center justify-between px-4 py-3 gap-3">
            <span className="min-w-0">
              <span className="font-semibold text-slate-800 text-sm truncate block">{p.name}</span>
              {subDays != null && (
                <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  {subDays === 1 ? 'مشترك يوم واحد' : subDays === totalDays ? `مشترك كل الأيام (${subDays})` : `مشترك ${subDays} من ${say(totalDays, 'day')}`}
                  {onEdit && !locked && (
                    <button onClick={() => onEdit(p)} className="text-slate-300 hover:text-brand-600"><Pencil size={11} /></button>
                  )}
                  {/* وورقةُ تحويله معها — تبقى مفتوحةً بعد التأكيد لا قبله وحده */}
                  {onSlip && slipFor && slipFor(p) && (
                    <button type="button" onClick={() => onSlip(p)} title="ورقة التحويل"
                      className="text-slate-300 hover:text-brand-600"><Paperclip size={11} /></button>
                  )}
                </span>
              )}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {['حاضر', 'غائب'].map((s) => (
                <button key={s} onClick={() => onSet(p, st === s ? 'معلق' : s)} disabled={locked}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-lg border disabled:opacity-40 ${
                    st === s
                      ? (s === 'حاضر' ? 'bg-green-600 text-white border-green-600' : 'bg-red-500 text-white border-red-500')
                      : 'border-slate-200 text-slate-500'
                  }`}>{s}</button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** زر صغير جنب «الكل حاضر» ينزّلك لقائمة الانتظار بدل ما تدوّر عليها. */
function WaitingChip({ count }) {
  if (!count) return null;
  return (
    <button
      onClick={() => document.getElementById('waiting-list')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
      className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2.5 rounded-lg shrink-0 flex items-center gap-1">
      <Clock size={14} /> الانتظار {count}
    </button>
  );
}

/**
 * قائمة الانتظار داخل شاشة الحضور نفسها: اللي سجّل من الرابط يقف هنا تحت
 * قائمة الحضور، وتأكيد وصول مبلغه ينقله فوق فورًا — بلا ما تطلع من الشاشة
 * ولا تنشغل عن التحضير.
 */
function WaitingList({ items, accounts, canMoney, canConfirm = canMoney, locked, onConfirm, onConfirmAttend, onConfirmAll, onReceipt, onDrop, arrearsOf, arrearsText, hidden = 0 }) {
  // ما فيه منتظر أصلًا: نختفي. حجبهم البحثُ: نبقى ونقول ذلك — وإلا ظنّ إنه ما فيه أحد
  if (!items.length && !hidden) return null;
  const accountName = (id) => accounts.find((a) => a.id === id)?.name || 'بلا حساب';
  /**
   * المدفوع مقدّمًا ما ينتظر منك قرارًا — ينتظر إدخالك حصّته في إيراد يومه.
   * ولو أقفلتَ اليوم وأنت ناسٍ، طلع إيراده أقلّ مما هو، وطلع توزيعه غلطًا.
   */
  const pre = items.filter((x) => x.prepaid);
  const preSum = pre.reduce((s, x) => s + Number(x.amount || 0), 0);
  return (
    <div id="waiting-list" className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="font-bold text-slate-800 flex items-center gap-1.5">
          <Clock size={16} className="text-amber-600" /> الانتظار
          <span className="text-xs font-semibold text-amber-800 bg-amber-100 rounded-full px-2 py-0.5">
            {items.length}{hidden ? ` من ${items.length + hidden}` : ''}
          </span>
        </div>
        {canMoney && items.length > 1 && (
          <button onClick={onConfirmAll} disabled={locked}
            className="bg-white border border-amber-300 text-amber-800 text-xs font-semibold px-3 py-2 rounded-lg shrink-0 disabled:opacity-40">
            {hidden ? `تأكيد الظاهرين (${items.length})` : 'تأكيد الكل'}
          </button>
        )}
      </div>
      {!items.length && (
        <div className="text-xs text-slate-500 py-2">ما فيه منتظر بهذا الاسم — امسح البحث تشوف {hidden}.</div>
      )}
      {items.length > 0 && (
        <div className="text-xs text-slate-500 mb-3 leading-relaxed">
          {canMoney
            ? 'الإيصال قدامك. «وصل» ينقله لقائمة الحضور فوق، و«ما وصل» يحذف تسجيله — ويقعد شهرًا في صندوق المحذوفات لو غلطت.'
            : canConfirm
            ? 'سجّلوا من الرابط. اضغط «وصل» لمن تأكّدت من وصول مبلغه، وينتقل لقائمة الحضور فوق.'
            : 'سجّلوا من الرابط، وينتظرون تأكيد المسؤول عشان يدخلون قائمة الحضور.'}
        </div>
      )}
      {canMoney && pre.length > 0 && (
        <div className="bg-white border border-blue-200 rounded-xl px-3.5 py-2.5 mb-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="text-[12px] text-blue-900 leading-6">
            <b>{pre.length}</b> مدفوعين مقدّمًا ما أدخلتهم — نصيبهم من هذا اليوم <b>{fmt(preSum)} ر.س</b>.
          </div>
          <button onClick={onConfirmAll} disabled={locked}
            className="bg-blue-600 text-white text-xs font-bold px-3 py-2 rounded-lg shrink-0 disabled:opacity-40">
            أدخلهم
          </button>
        </div>
      )}
      <div className="space-y-2.5">
        {items.map((p) => {
          const late = arrearsOf ? arrearsOf(p) : [];
          const old = p.submittedAt && Date.now() - p.submittedAt > 14 * 24 * 3600 * 1000;
          return (
            <div key={p.id}
              className={`rounded-xl border p-3 ${late.length ? 'border-red-200 bg-red-50' : old ? 'border-orange-200 bg-orange-50' : 'border-amber-100 bg-white'}`}>
              <div className="flex gap-3">
                {/*
                  الإيصال ظاهر لا مخبّى خلف زر: القرار يُؤخذ عليه. ومن
                  عنده صلاحية التأكيد وحدها يراه هو الآخر — بلا الورقة ما
                  يؤكّد شيئًا، يُصدّق بلا دليل.
                */}
                {(canMoney || canConfirm) && (
                  <button type="button" onClick={() => p.receipt && onReceipt?.(p)}
                    className="w-14 h-[4.5rem] rounded-lg overflow-hidden shrink-0 border border-slate-200 bg-white flex items-center justify-center">
                    {!p.receipt ? (
                      <span className="text-[9.5px] text-slate-400 leading-tight text-center px-1">بلا<br />إيصال</span>
                    ) : p.receipt.type === 'application/pdf' ? (
                      <FileText size={20} className="text-slate-400" />
                    ) : (
                      <img src={slipSrc(p.receipt)} alt="الإيصال" className="w-full h-full object-cover" />
                    )}
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-slate-800 truncate">
                    {p.name}
                    {/* دفع المدة كلها، فما ينتظر منك قرارًا — ينتظر إدخال حصّة يومه */}
                    {p.prepaid && <span className="mr-2 align-middle"><Badge tone="blue">مدفوع مقدّمًا</Badge></span>}
                  </div>
                  {late.length > 0 && (
                    <div className="text-[11px] text-red-600 font-bold mt-0.5">
                      ⚠️ عليه {arrearsText(late)} من {late.map((r) => r.label).join(' · ')}
                    </div>
                  )}
                  {canMoney && (
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {p.accountId === 'unpaid' ? 'ما دفع' : `${fmt(p.amount)} ر.س · ${accountName(p.accountId)}`}
                    </div>
                  )}
                  <div className={`text-[11px] mt-0.5 ${old ? 'text-orange-600 font-bold' : 'text-slate-400'}`}>
                    سجّل {agoText(p.submittedAt) || '— بلا تاريخ'}
                  </div>
                  {/*
                    «وصل» وحده يفتح لصلاحية التأكيد — أما «ما وصل» فحذفٌ
                    لتسجيل غيره، ويبقى للمالي كما كان.
                  */}
                  {(canMoney || canConfirm) && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <button onClick={() => onConfirm(p)} disabled={locked}
                        className="flex-1 bg-green-600 text-white text-xs font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-1 disabled:opacity-40">
                        <Check size={14} /> وصل
                      </button>
                      {/* من حضر وقت ما تؤكّد مبلغه — ضغطةٌ تغنيك عن تحضيره بعدها من قائمةٍ ثانية */}
                      {onConfirmAttend && (
                        <button onClick={() => onConfirmAttend(p)} disabled={locked}
                          className="flex-1 bg-green-50 border border-green-200 text-green-700 text-xs font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-1 disabled:opacity-40">
                          <Check size={14} /> وصل وحضر
                        </button>
                      )}
                      {canMoney && (
                        <button onClick={() => onDrop?.(p)} disabled={locked}
                          className="flex-1 bg-white border border-red-200 text-red-600 text-xs font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-1 disabled:opacity-40">
                          <X size={14} /> ما وصل
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** ملخص برنامج منفصل: كل يوم بسطر + إجماليات. */
function ProgramTotals({ program }) {
  const t = program.weeks.reduce((a, w) => ({
    revenue: a.revenue + L.revenue(w), expenses: a.expenses + L.expenses(w),
    net: a.net + L.net(w), school: a.school + L.school(w), faid: a.faid + L.faid(w),
  }), { revenue: 0, expenses: 0, net: 0, school: 0, faid: 0 });
  const rest = t.net - t.school - t.faid;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="إجمالي الإيراد" value={fmt(t.revenue) + ' ر.س'} icon={TrendingUp} tone="green" />
        <StatCard label="إجمالي المصروفات" value={fmt(t.expenses) + ' ر.س'} icon={TrendingDown} tone="red" />
        <StatCard label="الصافي" value={fmt(t.net) + ' ر.س'} icon={Wallet} tone="brand" />
        <StatCard label="نصيب المدرسة" value={fmt(t.school) + ' ر.س'} icon={Layers} tone="blue" />
        <StatCard label="نصيب فيض" value={fmt(t.faid) + ' ر.س'} icon={ShieldCheck} tone="brand" />
        <StatCard label="غير موزّع" value={fmt(rest) + ' ر.س'} icon={AlertTriangle} tone={rest === 0 ? 'green' : 'amber'} />
      </div>
      <div className="text-xs text-slate-400 px-1">
        التوزيع في البرنامج المنفصل يتم داخل كل يوم على حدة. افتح اليوم من تبويب «الأيام» لتسجيل النصيب أو ترحيله لفيض.
      </div>
    </div>
  );
}

/**
 * ما نُفِّذ من النادي في هذا البرنامج.
 *
 * البنك يقول «عندنا هذي المسابقة»، وهذا يقول «سوّيناها هنا» — والفرق بينهما
 * هو ما يبحث عنه من يفتح التقرير بعد سنة. والمعدوم لا يُعرض: قسمٌ أصفاره
 * أربعة يزحم الورقة ولا يقول شيئًا.
 */
/**
 * النادي في التقرير: البرنامج كلّه، أو يومٌ منه لو مُرّر `week`.
 *
 * وفي اليوم لا يُكتب اسمه في كل سطر — الشاشة كلها عنه.
 */
/**
 * ما نُفِّذ من النادي، صفًّا صفًّا.
 *
 * تُبنى هنا لا في الرسم، لأن تقرير المشاركة يحتاجها كما تحتاجها الشاشة —
 * وكان يكتبها صاحبُ التطبيق بيده تحت الرسالة، فتجي مرةً «أقيمت مسابقة»
 * ومرةً «بطولتين»، وتُنسى مرة.
 */
function clubRows(data, program, runs, week) {
  const weekOf = (id) => (week ? '' : (program.weeks || []).find((w) => w.id === id)?.name || '');
  const compName = (id) => (data.competitions || []).find((x) => x.id === id)?.name || 'مسابقة محذوفة';
  // ومن أقامها يُكتب معها: هذا أصلُ السؤال — من عمل ماذا في أي يوم
  const by = (r) => { const n = supervisorNames(r, data.users); return n.length ? ` · ${n.join(' و')}` : ''; };
  return [
    ...runs.competitions.map((r) => ({ id: r.id, name: compName(r.compId), kind: 'مسابقة' + by(r), week: weekOf(r.weekId) })),
    ...runs.tournaments.map((t) => {
      const ch = champion(t);
      return {
        id: t.id, name: t.name, week: weekOf(t.weekId),
        kind: (t.type === CUP ? 'كأس' : 'دوري') + (ch ? ` · ${ch.name}` : '') + by(t),
      };
    }),
    ...runs.questions.map((q) => ({
      id: q.id, name: q.text, kind: `سؤال · ${say(questionTally(q).total, 'answer')} `.trim(), week: weekOf(q.weekId),
    })),
  ];
}

function ClubReport({ data, program, week }) {
  const runs = week ? weekRuns(data, program.id, week.id) : programRuns(data, program.id);
  const c = clubCounts(runs);
  if (!c.competitions && !c.leagues && !c.cups && !c.questions) return null;
  const rows = clubRows(data, program, runs, week);
  const tiles = [
    ['المسابقات', c.competitions], ['الدوريات', c.leagues],
    ['الكؤوس', c.cups], ['أسئلة اليوم', c.questions],
  ].filter(([, v]) => v > 0);
  return (
    <div className={cardCls + ' mb-4'}>
      <div className="text-sm font-semibold text-slate-700 mb-3">{week ? 'النادي في هذا اليوم' : 'النادي في هذا البرنامج'}</div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
        {tiles.map(([lb, v]) => (
          <div key={lb} className="bg-slate-50 rounded-xl p-3 text-center">
            <div className="text-xl font-extrabold text-slate-800 tabular-nums">{v}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">{lb}</div>
          </div>
        ))}
      </div>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-50 last:border-0">
            <span className="text-sm text-slate-700 truncate">{r.name}</span>
            <span className="text-[11px] text-slate-400 shrink-0">{[r.kind, r.week].filter(Boolean).join(' · ')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * «كم معك؟» — نقدُ كل حساب في سطر.
 *
 * يتصل بك أبو فارس آخر الأسبوع يسأل كم معه، فتفتحها وتقول. والمحفوظ يُذكر
 * تحت المجموع لا في السطر: هو مالٌ في يدك، لكنه ليس إيرادك — فما يُوزَّع.
 */
function CashScreen({ rows, totals, handovers, settle, onSettle, onOpen, onHandover, onUndo }) {
  return (
    <div className="space-y-3">
      <div className="bg-brand-700 rounded-2xl p-4 text-white flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] text-brand-200">مجموع ما عند الفريق</div>
          <div className="text-2xl font-extrabold tabular-nums mt-0.5">{fmt(totals.balance)} <span className="text-sm font-bold">ر.س</span></div>
        </div>
        {totals.held > 0 && (
          <div className="text-left">
            <div className="text-[11px] text-brand-200">منها محفوظ لأيامٍ ما صارت</div>
            <div className="text-lg font-extrabold tabular-nums">{fmt(totals.held)}</div>
          </div>
        )}
      </div>

      {settle?.items?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">
          <div className="font-bold">بقايا اشتراكات في برامج انتهت: {fmt(settle.total)} ر.س</div>
          <div className="text-xs mt-1 leading-6">
            {settle.items.length} مشتركًا دفعوا باقاتٍ لأيامٍ ما نزل لها صف، وأسابيع برامجهم كلها مقفلة فلن يجيء بعدها يوم.
            إنزالها يجعلها إيرادًا لبرامجها ويصفّر «المحفوظ»، ولا يغيّر رصيد أي حساب.
          </div>
          <ul className="mt-2 text-xs space-y-0.5" data-testid="settle-by-program">
            {Object.entries(settle.items.reduce((m, i) => ({ ...m, [i.programName]: (m[i.programName] || 0) + i.amount }), {})).map(([name, sum]) => (
              <li key={name} className="flex justify-between gap-2"><span>{name}</span><span className="tabular-nums font-bold">{fmt(sum)} ر.س</span></li>
            ))}
          </ul>
          {settle.pendingLeft > 0 && (
            <div className="text-xs mt-2 text-amber-800">ويبقى {fmt(settle.pendingLeft)} ر.س عند صفوفٍ «مدفوع مقدّمًا» لم يُسجَّل حضورها أو غيابها، فسجّلها أولًا.</div>
          )}
          <button onClick={() => onSettle(settle)} className="mt-3 text-xs font-bold bg-amber-600 text-white px-3 py-2.5 rounded-lg">أنزلها إيرادًا</button>
        </div>
      )}

      {rows.map((a) => (
        <button key={a.id} onClick={() => onOpen(a.id)}
          className="w-full text-right bg-white rounded-2xl border border-slate-100 px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-bold text-slate-800">{a.name}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              دخله {fmt(a.inflow)} · خرج منه {fmt(a.outflow)}
              {a.held > 0 && ` · محفوظ ${fmt(a.held)}`}
            </div>
          </div>
          <div className={`text-xl font-extrabold tabular-nums shrink-0 ${a.balance ? 'text-slate-800' : 'text-slate-300'}`}>{fmt(a.balance)}</div>
        </button>
      ))}

      <button className={btnPrimary + ' w-full'} onClick={onHandover}>
        <Send size={16} /> سلّم مبلغًا لحسابٍ ثاني
      </button>

      {handovers.length > 0 && (
        <div className={cardCls}>
          <div className="text-sm font-semibold text-slate-700 mb-2">التسليمات</div>
          <div className="divide-y divide-slate-100">
            {handovers.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm text-slate-700 truncate">{h.fromName} ← {h.toName}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {agoText(h.at)}{h.by ? ` · ${h.by}` : ''}{h.note ? ` · ${h.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-extrabold text-slate-800 tabular-nums">{fmt(h.amount)}</span>
                  {onUndo && (
                    <button onClick={() => onUndo(h)} className="text-slate-300 hover:text-red-500"><X size={15} /></button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="text-[11px] text-slate-400 leading-6 px-1">
        هذا نقدٌ لا ربح: كم في يد كل حساب الآن. وما كسبه الفريق تشوفه في «العمليات» وتقارير البرامج.
      </div>
    </div>
  );
}

function SeparateReport({ program, accounts, canMoney }) {
  const rows = program.weeks;
  const t = rows.reduce((a, w) => ({
    p: a.p + headcount(w),
    present: a.present + (isQuick(w) ? 0 : w.participants.filter((x) => x.attendance === 'حاضر').length),
    revenue: a.revenue + L.revenue(w), expenses: a.expenses + L.expenses(w),
    net: a.net + L.net(w), school: a.school + L.school(w), faid: a.faid + L.faid(w),
  }), { p: 0, present: 0, revenue: 0, expenses: 0, net: 0, school: 0, faid: 0 });

  if (!rows.length) return <div className={emptyCls}>ما فيه أيام مسجّلة بعد.</div>;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
            <th className="text-right px-4 py-3 font-medium">اليوم</th>
            <th className="text-right px-4 py-3 font-medium">الحضور</th>
            {canMoney && <>
              <th className="text-right px-4 py-3 font-medium">الإيراد</th>
              <th className="text-right px-4 py-3 font-medium">المصروفات</th>
              <th className="text-right px-4 py-3 font-medium">الصافي</th>
              <th className="text-right px-4 py-3 font-medium">المدرسة</th>
              <th className="text-right px-4 py-3 font-medium">فيض</th>
              <th className="text-right px-4 py-3 font-medium">الترحيل</th>
            </>}
          </tr></thead>
          <tbody>
            {rows.map((w) => (
              <tr key={w.id} className="border-t border-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-800">{w.name}</td>
                <td className="px-4 py-3 text-slate-600">
                  {isQuick(w) ? say(headcount(w), 'student') : `${w.participants.filter((x) => x.attendance === 'حاضر').length} / ${w.participants.length}`}
                </td>
                {canMoney && <>
                  <td className="px-4 py-3 text-green-600">{fmt(L.revenue(w))}</td>
                  <td className="px-4 py-3 text-red-500">{fmt(L.expenses(w))}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{fmt(L.net(w))}</td>
                  <td className="px-4 py-3 text-slate-600">{fmt(L.school(w))}</td>
                  <td className="px-4 py-3 text-slate-600">{fmt(L.faid(w))}</td>
                  <td className="px-4 py-3">{w.faidTransfer ? <Badge tone="green">مُرحّل</Badge> : <Badge tone="slate">لا</Badge>}</td>
                </>}
              </tr>
            ))}
            <tr className="border-t-2 border-slate-100 bg-slate-50/60 font-bold text-slate-800">
              <td className="px-4 py-3">الإجمالي</td>
              <td className="px-4 py-3">{t.present} / {t.p}</td>
              {canMoney && <>
                <td className="px-4 py-3 text-green-700">{fmt(t.revenue)}</td>
                <td className="px-4 py-3 text-red-600">{fmt(t.expenses)}</td>
                <td className="px-4 py-3">{fmt(t.net)}</td>
                <td className="px-4 py-3">{fmt(t.school)}</td>
                <td className="px-4 py-3">{fmt(t.faid)}</td>
                <td className="px-4 py-3"></td>
              </>}
            </tr>
          </tbody>
        </table>
      </div>
      {canMoney && rows.some((w) => !isQuick(w) && w.participants.length) && (
        <div className={cardCls}>
          <div className="text-sm font-semibold text-slate-700 mb-4">توزيع المشاركين حسب طريقة الدفع (الأيام المسجّلة بالأسماء)</div>
          <PaymentPie participants={rows.filter((w) => !isQuick(w)).flatMap((w) => w.participants)} accounts={accounts} />
        </div>
      )}
    </div>
  );
}

/** تقرير البرنامج المجمّع: مصفوفة مشترك × يوم + الملخص المالي. */
function GroupedReport({ program, accounts, canMoney }) {
  const parts = program.participants || [];
  const days = program.weeks;
  if (!parts.length) return <div className={emptyCls}>ما فيه مشتركون بعد.</div>;
  const st = (pid, wid) => program.attendance?.[wid]?.[pid] || 'معلق';

  return (
    <div className="space-y-4">
      {canMoney && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="عدد المشتركين" value={parts.length} icon={UsersIcon} tone="blue" />
          <StatCard label="الصافي" value={fmt(L.net(program)) + ' ر.س'} icon={Wallet} tone="brand" />
          <StatCard label="نصيب فيض" value={fmt(L.faid(program)) + ' ر.س'} icon={ShieldCheck} tone="green" />
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
            <th className="text-right px-4 py-3 font-medium sticky right-0 bg-slate-50">المشترك</th>
            {days.map((d) => <th key={d.id} className="px-3 py-3 font-medium text-center whitespace-nowrap">{d.name}</th>)}
            <th className="px-3 py-3 font-medium text-center">الحضور</th>
          </tr></thead>
          <tbody>
            {parts.map((p) => {
              const mine = enrolledDays(p, days);
              const present = mine.filter((d) => st(p.id, d.id) === 'حاضر').length;
              return (
                <tr key={p.id} className="border-t border-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-800 sticky right-0 bg-white whitespace-nowrap">{p.name}</td>
                  {days.map((d) => {
                    // اليوم اللي ما سجّل فيه يظهر فاضي، مو «معلق» — فرق مهم في التقرير
                    if (!isEnrolled(p, d.id)) {
                      return <td key={d.id} className="px-3 py-2.5 text-center text-slate-200 text-xs">·</td>;
                    }
                    const s = st(p.id, d.id);
                    return (
                      <td key={d.id} className="px-3 py-2.5 text-center">
                        <span className={`inline-flex w-6 h-6 rounded-full items-center justify-center text-xs font-bold ${
                          s === 'حاضر' ? 'bg-green-100 text-green-700' : s === 'غائب' ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-400'
                        }`}>{s === 'حاضر' ? '✓' : s === 'غائب' ? '✕' : '–'}</span>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2.5 text-center font-bold text-slate-700">{present}/{mine.length}</td>
                </tr>
              );
            })}
            <tr className="border-t-2 border-slate-100 bg-slate-50/60 font-bold text-slate-800">
              <td className="px-4 py-3 sticky right-0 bg-slate-50">المسجّلون</td>
              {days.map((d) => (
                <td key={d.id} className="px-3 py-3 text-center">{enrolledIn(parts, d.id).length}</td>
              ))}
              <td className="px-3 py-3"></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="text-xs text-slate-400 px-1">
        ✓ حاضر · ✕ غائب · – ما سُجّل حضوره · نقطة رمادية = مو مسجّل في هذا اليوم
      </div>

      {canMoney && (
        <div className={cardCls}>
          <div className="text-sm font-semibold text-slate-700 mb-4">توزيع المشتركين حسب طريقة الدفع</div>
          <PaymentPie participants={parts} accounts={accounts} />
        </div>
      )}
    </div>
  );
}

/** تقرير الترم: كل برامج الترم بسطر واحد + الإجمالي. */
function TermReport({ programs, year, term, balance, onOpenProgram, onCompare }) {
  const rows = programs.map((p) => ({ p, ...programTotals(p) }));
  const t = rows.reduce((a, r) => ({
    revenue: a.revenue + r.revenue, expenses: a.expenses + r.expenses, net: a.net + r.net,
    school: a.school + r.school, faid: a.faid + r.faid, transferred: a.transferred + r.transferred,
  }), { revenue: 0, expenses: 0, net: 0, school: 0, faid: 0, transferred: 0 });
  const pending = t.faid - t.transferred;

  return (
    <div>
      <h2 className="text-xl font-extrabold text-slate-800 mb-1">التقارير</h2>
      <div className="text-sm text-slate-400 mb-4">الترم {term} {year} هـ</div>

      {/* التقرير فوق للموسم الواقف فيه، وهذا الزر للنظرة الأوسع عبر المواسم */}
      <button className={cardCls + ' w-full flex items-center gap-3 text-right mb-4'} onClick={onCompare}>
        <span className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><TrendingUp size={18} /></span>
        <span className="min-w-0">
          <span className="block font-bold text-slate-800 text-sm">مقارنة المواسم</span>
          <span className="block text-xs text-slate-400">كل موسم بسطر، وتقدر تتابع برنامجًا واحدًا عبر المواسم</span>
        </span>
        <ChevronLeft size={18} className="text-slate-300 mr-auto shrink-0" />
      </button>

      {!programs.length ? (
        <div className={emptyCls}>ما فيه برامج في هذا الترم بعد.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <MiniStat label="إجمالي إيراد البرامج" value={fmt(t.revenue)} icon={TrendingUp} tone="green" />
            <MiniStat label="إجمالي المصروفات" value={fmt(t.expenses)} icon={TrendingDown} tone="red" />
            <MiniStat label="نصيب مدارس الرواد" value={fmt(t.school)} icon={Layers} />
            <MiniStat label="نصيب فيض" value={fmt(t.faid)} icon={ShieldCheck} />
          </div>

          {pending !== 0 && (
            <div className="bg-amber-50 border border-amber-100 rounded-2xl px-4 py-3 text-sm text-amber-800 mb-4 flex items-start gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>فيه <b>{fmt(pending)} ر.س</b> نصيب فيض مسجّل بس ما تم ترحيله للرصيد. افتح البرنامج ورحّله من لوحة التوزيع.</span>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto mb-4">
            <table className="w-full text-sm min-w-[560px]">
              <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
                <th className="text-right px-4 py-3 font-medium">البرنامج</th>
                <th className="text-right px-4 py-3 font-medium">الإيراد</th>
                <th className="text-right px-4 py-3 font-medium">المصروفات</th>
                <th className="text-right px-4 py-3 font-medium">الصافي</th>
                <th className="text-right px-4 py-3 font-medium">المدرسة</th>
                <th className="text-right px-4 py-3 font-medium">فيض</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.p.id} className="border-t border-slate-50 cursor-pointer hover:bg-slate-50/50" onClick={() => onOpenProgram(r.p)}>
                    <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">{r.p.name}</td>
                    <td className="px-4 py-3 text-green-600">{fmt(r.revenue)}</td>
                    <td className="px-4 py-3 text-red-500">{fmt(r.expenses)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{fmt(r.net)}</td>
                    <td className="px-4 py-3 text-slate-600">{fmt(r.school)}</td>
                    <td className="px-4 py-3 text-slate-600">{fmt(r.faid)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-slate-100 bg-slate-50/60 font-bold text-slate-800">
                  <td className="px-4 py-3">الإجمالي</td>
                  <td className="px-4 py-3 text-green-700">{fmt(t.revenue)}</td>
                  <td className="px-4 py-3 text-red-600">{fmt(t.expenses)}</td>
                  <td className="px-4 py-3">{fmt(t.net)}</td>
                  <td className="px-4 py-3">{fmt(t.school)}</td>
                  <td className="px-4 py-3">{fmt(t.faid)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className={cardCls}>
        <div className="text-sm font-semibold text-slate-700 mb-1">رصيد فيض الحالي</div>
        <div className={`text-2xl font-extrabold ${balance >= 0 ? 'text-slate-800' : 'text-red-600'}`}>{fmt(balance)} ر.س</div>
        <div className="text-xs text-slate-400 mt-1">شامل العمليات اليدوية والمُرحّل من البرامج.</div>
      </div>
    </div>
  );
}

/** سهم الفرق عن الموسم الأقدم اللي تحته مباشرة. */
function Delta({ now, before }) {
  if (before == null) return null;
  const c = changePct(now, before);
  if (c == null) return now > 0 ? <span className="block text-[10px] text-slate-400">جديد</span> : null;
  if (c === 0) return <span className="block text-[10px] text-slate-400">مثل قبله</span>;
  const up = c > 0;
  return (
    <span className={`block text-[10px] font-semibold ${up ? 'text-green-600' : 'text-red-500'}`}>
      {up ? '▲' : '▼'} {Math.abs(c)}%
    </span>
  );
}

/**
 * مقارنة المواسم: صف لكل موسم من الأحدث للأقدم، وسهم يقول وش صار عن اللي قبله.
 * وفلتر بالاسم عشان يتابع برنامجًا واحدًا — «جمعة الرواد» في مواسمه الثلاثة —
 * بدل ما يفتح كل موسم على حدة ويجمع الأرقام برأسه.
 */
function SeasonsReport({ programs, terms, onBack, onOpenSeason, onOpenProgram }) {
  const [chosen, setChosen] = useState([]);   // معرّفات البرامج المختارة
  const [open, setOpen] = useState(false);    // القائمة مفتوحة أو مقفولة
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState('');

  const all = programRows(programs, terms);
  const byProgram = chosen.length > 0;
  const rows = byProgram ? all.filter((r) => chosen.includes(r.id)) : seasonRows(programs, terms);
  const title = byProgram ? 'تقرير البرامج المختارة' : 'مقارنة المواسم';
  const shown = q.trim() ? all.filter((r) => r.label.includes(q.trim())) : all;

  const toggle = (id) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const t = rows.reduce((a, r) => ({
    revenue: a.revenue + r.revenue, expenses: a.expenses + r.expenses,
    faid: a.faid + r.faid, people: a.people + r.people,
    slots: a.slots + r.slots, present: a.present + r.present,
    programs: a.programs + (r.programs || 1),
  }), { revenue: 0, expenses: 0, faid: 0, people: 0, slots: 0, present: 0, programs: 0 });

  const share = async () => {
    const text = seasonsReportText(rows, title);
    try {
      if (navigator.share) { await shareText({ title, text }); return; }
      await navigator.clipboard.writeText(text);
      setCopied('اننسخ التقرير، الصقه وين ما تبي');
    } catch {
      setCopied('ما قدر ينسخ. حدّد النص ونسخه يدويًا.');
    }
    setTimeout(() => setCopied(''), 3000);
  };

  const cell = 'px-4 py-3';
  return (
    <div>
      <Breadcrumb items={[{ label: 'التقارير', onClick: onBack }, { label: 'مقارنة المواسم' }]} />
      <h2 className="text-xl font-extrabold text-slate-800 mt-1 mb-1">مقارنة المواسم</h2>
      <div className="text-sm text-slate-400 mb-4">
        {byProgram
          ? `${rows.length} برنامج مختار — كل واحد بأرقامه`
          : `كل المواسم المسجّلة عندك — ${countSeasons(rows.length)}`}
      </div>

      {/*
        قائمة منسدلة لا شريط أزرار: مع كثرة البرامج يطول الشريط ويضيع فيه اللي
        تدوّره. وهي بالبرنامج نفسه لا بالاسم، فاختلاف تسمية الموسمين ما يفرّقهما.
      */}
      {all.length > 0 && (
        <div className="mb-4">
          <button type="button" onClick={() => setOpen(!open)}
            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-2 text-sm">
            <span className={chosen.length ? 'text-slate-800 font-semibold' : 'text-slate-400'}>
              {chosen.length ? `${chosen.length} برنامج مختار` : 'اختر برامج للمقارنة (أو خلّها فاضية للمواسم)'}
            </span>
            <ChevronLeft size={16} className={`text-slate-400 shrink-0 transition-transform ${open ? 'rotate-90' : '-rotate-90'}`} />
          </button>

          {open && (
            <div className="mt-2 bg-white border border-slate-200 rounded-xl p-2">
              {all.length > 6 && (
                <input className={inputCls + ' mb-2'} value={q} onChange={(e) => setQ(e.target.value)}
                  placeholder="ابحث باسم البرنامج أو الموسم" />
              )}
              <div className="max-h-64 overflow-y-auto space-y-1">
                {shown.length === 0 && <div className="text-xs text-slate-400 p-2">ما فيه برنامج بهذا الاسم.</div>}
                {shown.map((r) => (
                  <label key={r.id} className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-slate-50 cursor-pointer">
                    <input type="checkbox" checked={chosen.includes(r.id)} onChange={() => toggle(r.id)} />
                    <span className="min-w-0">
                      <span className="block text-sm text-slate-800 truncate">{r.name}</span>
                      <span className="block text-[11px] text-slate-400">{r.season}</span>
                    </span>
                  </label>
                ))}
              </div>
              {chosen.length > 0 && (
                <button className="text-xs text-slate-500 mt-2 px-2"
                  onClick={() => { setChosen([]); setOpen(false); }}>شِل الاختيار كله</button>
              )}
            </div>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <div className={emptyCls}>ما فيه برامج مسجّلة بعد.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <MiniStat label="إجمالي الإيراد" value={fmt(t.revenue)} icon={TrendingUp} tone="green" />
            <MiniStat label="إجمالي المصروفات" value={fmt(t.expenses)} icon={TrendingDown} tone="red" />
            <MiniStat label="نصيب فيض" value={fmt(t.faid)} icon={ShieldCheck} />
            <MiniStat label={byProgram ? 'مجموع المسجّلين' : 'مجموع المشتركين'} value={fmt(t.people)} icon={UsersIcon} />
          </div>

          {!byProgram && rows.length === 1 && (
            <div className="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs text-slate-500 mb-4">
              موسم واحد ما ينقارن. لما يصير عندك موسمان بتبين الأسهم جنب كل رقم.
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-100 overflow-x-auto mb-3">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-slate-50 text-slate-500 text-xs"><tr>
                <th className={cell + ' text-right font-medium'}>{byProgram ? 'البرنامج' : 'الموسم'}</th>
                {byProgram
                  ? <th className={cell + ' text-right font-medium'}>الموسم</th>
                  : <th className={cell + ' text-right font-medium'}>البرامج</th>}
                <th className={cell + ' text-right font-medium'}>{byProgram ? 'المسجّلون' : 'المشتركون'}</th>
                <th className={cell + ' text-right font-medium'}>الإيراد</th>
                <th className={cell + ' text-right font-medium'}>المصروفات</th>
                <th className={cell + ' text-right font-medium'}>فيض</th>
                <th className={cell + ' text-right font-medium'}>الحضور</th>
              </tr></thead>
              <tbody>
                {rows.map((r, i) => {
                  // الفرق يُقارن بالسطر اللي تحته، وهو الأقدم — وفي صفوف البرامج
                  // ما يُقارن إلا ببرنامج يحمل نفس الاسم، وإلا صار مقارنة بين شيئين
                  const prev = byProgram
                    ? rows.slice(i + 1).find((x) => normalizeName(x.name) === normalizeName(r.name)) || null
                    : rows[i + 1] || null;
                  const att = pct(r.present, r.slots);
                  return (
                    <tr key={r.id || r.key} className="border-t border-slate-50 cursor-pointer hover:bg-slate-50/50"
                      onClick={() => (byProgram ? onOpenProgram(r) : onOpenSeason(r.key))}>
                      <td className={cell + ' font-semibold text-slate-800 whitespace-nowrap'}>{byProgram ? r.name : r.label}</td>
                      {byProgram
                        ? <td className={cell + ' text-slate-500 whitespace-nowrap text-xs'}>{r.season}</td>
                        : <td className={cell + ' text-slate-600'}>{r.programs}</td>}
                      <td className={cell + ' text-slate-800'}>
                        {fmt(r.people)}<Delta now={r.people} before={prev?.people} />
                      </td>
                      <td className={cell + ' text-green-600'}>
                        {fmt(r.revenue)}<Delta now={r.revenue} before={prev?.revenue} />
                      </td>
                      <td className={cell + ' text-red-500'}>{fmt(r.expenses)}</td>
                      <td className={cell + ' text-slate-600'}>
                        {fmt(r.faid)}<Delta now={r.faid} before={prev?.faid} />
                      </td>
                      <td className={cell + ' text-slate-600'}>{att == null ? '—' : `${att}%`}</td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-slate-100 bg-slate-50/60 font-bold text-slate-800">
                  <td className={cell}>الإجمالي</td>
                  <td className={cell}>{byProgram ? '' : t.programs}</td>
                  <td className={cell}>{fmt(t.people)}</td>
                  <td className={cell + ' text-green-700'}>{fmt(t.revenue)}</td>
                  <td className={cell + ' text-red-600'}>{fmt(t.expenses)}</td>
                  <td className={cell}>{fmt(t.faid)}</td>
                  <td className={cell}>{pct(t.present, t.slots) == null ? '—' : `${pct(t.present, t.slots)}%`}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="text-xs text-slate-400 mb-4 px-1 leading-relaxed">
            {byProgram
              ? 'المسجّلون في كل برنامج على حدة — واللي سجّل في برنامجين ينحسب في الاثنين. اضغط أي سطر عشان تفتح البرنامج.'
              : 'المشتركون أشخاص بلا تكرار: الواحد يُحسب مرة وحدة في الموسم مهما كثرت أيامه وبرامجه. اضغط أي موسم عشان تفتحه.'}
            {' '}نسبة الحضور من الأيام المحضّرة بالأسماء فقط.
          </div>

          <button className={btnPrimary + ' w-full'} onClick={share}><Send size={16} /> مشاركة المقارنة</button>
          {copied && <div className="text-xs text-center text-slate-500 mt-2">{copied}</div>}
        </>
      )}
    </div>
  );
}

/**
 * الترم كما يُقرأ: «1448-الأول» ← «الترم الأول 1448 هـ».
 *
 * والمفتاح يحمل الاسم مجرّدًا («الأول») كما يكتبه صاحبُ التطبيق، فنلبسه كلمةَ
 * «الترم» إلا أن يكون كتبها بنفسه — فلا تتكرّر.
 */
const termText = (key) => {
  const s = String(key || '').trim();
  const i = s.indexOf('-');
  if (i < 0) return s;
  const name = s.slice(i + 1).trim();
  if (!name) return '';
  return `${name.startsWith('الترم') ? name : `الترم ${name}`} ${s.slice(0, i)} هـ`;
};

/** نص التقرير للمشاركة عبر واتساب أو أي تطبيق. */
function weekReportText(week, programName, canMoney, { term = '', club = [], summary = [] } = {}) {
  const rows = week.participants || [];
  return weekReport({
    week: week.name,
    program: programName,
    term,
    date: week.date,
    students: headcount(week),
    ...(isQuick(week) ? {} : {
      present: rows.filter((p) => p.attendance === 'حاضر').length,
      enrolled: rows.length,
    }),
    money: canMoney ? {
      revenue: L.revenue(week), expenses: L.expenses(week), net: L.net(week),
      school: L.school(week), faid: L.faid(week),
    } : null,
    club, summary,
  });
}

function WeekReport({ week, accounts, canMoney, programName, term, club, extra = null }) {
  const [shared, setShared] = useState('');
  const [busy, setBusy] = useState(false);
  /**
   * «بلا أسماء».
   *
   * الورقةُ والنصُّ يخرجان من التطبيق، ويخرجان من الصلاحيات معهما: ما إن
   * يُلصق النصُّ في قروبٍ حتى يقرأه من لا يملك شيئًا. فالافتراضُ كاملٌ كما
   * طلب صاحبُ التطبيق — يُرسلها لرئيس المجلس — ومفتاحٌ واحد يشيل أسماء
   * الأولاد إن أرسلها لغيره.
   */
  const [bare, setBare] = useState(false);
  const names = !bare;
  const qs = (extra?.qiyami || []).map((q) => ({ title: q.title, by: names ? q.by : '' }));
  const notes = names ? (extra?.notes || []) : [];
  const summary = extra?.summary ? extra.summary(names) : [];
  /**
   * ورقةٌ تُرسَل لمن يُرفع إليه.
   *
   * الرسالة في القروب تكفي المتابع، ولا تكفي رئيس المجلس — فهذي ورقةٌ واحدة
   * بترويسةٍ وشعار، تُفتح في كل جهازٍ وتُطبع كما تُرى.
   */
  const sheet = async () => {
    if (busy) return;
    setBusy(true);
    setShared('');
    try {
      const rows = week.participants || [];
      const blob = await reportSheet({
        week: week.name, program: programName, term, date: week.date,
        students: headcount(week),
        ...(isQuick(week) ? {} : {
          present: rows.filter((p) => p.attendance === 'حاضر').length,
          enrolled: rows.length,
        }),
        money: canMoney ? {
          revenue: L.revenue(week), expenses: L.expenses(week), net: L.net(week),
          school: L.school(week), faid: L.faid(week),
        } : null,
        club,
        qiyami: qs, notes, reports: extra?.reports || '', reportTable: names ? (extra?.reportTable || null) : null,
        wudu: extra?.wudu ? `أتقن ${say(extra.wudu.week, 'student')} هذا الأسبوع` : '',
      }, { logo: LOGO_MARK_WHITE, team: TEAM_NAME, stamp: hijri(Date.now()) });
      const how = await shareFile(blob, sheetFileName(week.date), `تقرير ${week.name}`);
      setShared(how === 'downloaded' ? 'نزلت الورقة' : '');
    } catch {
      setShared('ما قدرنا نجهّز الورقة. جرّب مرة ثانية.');
    } finally {
      setBusy(false);
      setTimeout(() => setShared(''), 4000);
    }
  };
  const share = async () => {
    const text = weekReportText(week, programName, canMoney, { term, club, summary });
    try {
      if (navigator.share) { await shareText({ title: `تقرير ${week.name}`, text }); return; }
      await navigator.clipboard.writeText(text);
      setShared('اننسخ التقرير، الصقه وين ما تبي');
    } catch {
      setShared('ما قدر ينسخ. حدّد النص ونسخه يدويًا.');
    }
    setTimeout(() => setShared(''), 3000);
  };

  return (
    <div className="space-y-3">
      <InfoRow icon={UsersIcon} label="الطلاب المسجلون" value={say(headcount(week), 'student')} />
      {!isQuick(week) && (
        <InfoRow icon={Check} label="الحاضرون" value={`${(week.participants || []).filter((p) => p.attendance === 'حاضر').length} من ${(week.participants || []).length}`} />
      )}
      {canMoney && <>
        <InfoRow icon={TrendingUp} label="إجمالي الإيراد" value={`${fmt(L.revenue(week))} ر.س`} />
        <InfoRow icon={TrendingDown} label="المصروفات" value={`${fmt(L.expenses(week))} ر.س`} />
        <InfoRow icon={Wallet} label="الصافي" value={`${fmt(L.net(week))} ر.س`} />
        <InfoRow icon={Layers} label="نصيب مدارس الرواد" value={`${fmt(L.school(week))} ر.س`} />
        <InfoRow icon={ShieldCheck} label="نصيب فريق فيض" value={`${fmt(L.faid(week))} ر.س`} />
      </>}
      <InfoRow icon={Calendar} label="التاريخ" value={week.date || 'ما تحدد'} />

      {canMoney && !isQuick(week) && (week.participants || []).length > 0 && (
        <div className={cardCls}>
          <div className="text-sm font-semibold text-slate-700 mb-4">توزيع التحصيل حسب طريقة الدفع</div>
          <PaymentPie participants={week.participants} accounts={accounts} />
        </div>
      )}

      {(extra?.notes?.length > 0 || qs.length > 0) && (
        <button type="button" onClick={() => setBare(!bare)}
          className={`w-full rounded-xl border px-4 py-2.5 text-xs font-bold ${bare ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>
          {bare ? 'بلا أسماء ✓ — يطلع العدد وحده' : 'بلا أسماء — لو أرسلتَه لغير رئيس المجلس'}
        </button>
      )}
      <button className={btnPrimary + ' w-full'} onClick={share}><Send size={16} /> مشاركة التقرير</button>
      {/* ورقةٌ رسمية تُرسَل لمن فوقك — غير الرسالة التي تُلصق في القروب */}
      <button className={btnGhostBox + ' w-full'} onClick={sheet} disabled={busy}>
        <FileText size={16} /> {busy ? 'نجهّز الورقة…' : 'ورقة التقرير PDF'}
      </button>
      {shared && <div className="text-xs text-center text-slate-500">{shared}</div>}
    </div>
  );
}

/**
 * ملخّص البرنامج كله — لا يومٍ بعينه.
 *
 * صاحب التطبيق كان يفتح كل جمعة على حدة ليجمع بنفسه كم أقيم وكم بقي، وهذي
 * ورقةٌ واحدة تكفي: إيراده ومصروفه وصافيه، وعدد المسجّلين والحاضرين، وما
 * أقام النادي، وملاحظات القادة إن وُجدت — تُطوى كل خانةٍ لا قيمة لها، فلا
 * تطول الورقة بصفوفٍ فارغة.
 */
function ProgramSummaryReport({ program, totals, clubLines, notes, highlights, leaderNotes, leaderNotesHidden, canMoney }) {
  const [shared, setShared] = useState('');
  const [busy, setBusy] = useState(false);
  /**
   * «بلا نصوص الملاحظات» — نصوص الملاحظات البارزة أخطر من مجرّد اسم: فيها
   * ما كُتب بالضبط. فمن يرسل الورقة لغير رئيس المجلس يقدر يطويها، ويبقى
   * العدد وحده كما في ملاحظات اليوم.
   */
  const [bare, setBare] = useState(false);
  const high = bare ? [] : (highlights || []).map(noteHighlightLine);
  const leaderNotesForSheet = bare ? [] : leaderNotes;
  const term = termText(program.termKey);
  const money = canMoney ? {
    revenue: totals.revenue, expenses: totals.expenses, net: totals.net,
    school: totals.school, faid: totals.faid,
  } : null;

  const sheet = async () => {
    if (busy) return;
    setBusy(true);
    setShared('');
    try {
      const blob = await reportSheet({
        week: 'البرنامج', program: program.name, term, date: hijri(Date.now()),
        students: totals.people, present: totals.present, enrolled: totals.slots,
        money, club: clubLines, notes, noteHighlights: high, leaderNotes: leaderNotesForSheet, leaderNotesHidden: bare ? 0 : leaderNotesHidden,
      }, { logo: LOGO_MARK_WHITE, team: TEAM_NAME, stamp: hijri(Date.now()) });
      const how = await shareFile(blob, sheetFileName(hijri(Date.now())), `ملخص ${program.name}`);
      setShared(how === 'downloaded' ? 'نزلت الورقة' : '');
    } catch {
      setShared('ما قدرنا نجهّز الورقة. جرّب مرة ثانية.');
    } finally {
      setBusy(false);
      setTimeout(() => setShared(''), 4000);
    }
  };

  const share = async () => {
    const text = weekReport({
      week: 'البرنامج', program: program.name, term,
      students: totals.people, present: totals.present, enrolled: totals.slots,
      money, club: clubLines,
      summary: notes.length ? [`فيه ملاحظات سلوكية على ${say(notes.length, 'student')}`] : [],
    });
    try {
      if (navigator.share) { await shareText({ title: `ملخص ${program.name}`, text }); return; }
      await navigator.clipboard.writeText(text);
      setShared('اننسخ الملخص، الصقه وين ما تبي');
    } catch {
      setShared('ما قدر ينسخ. حدّد النص ونسخه يدويًا.');
    }
    setTimeout(() => setShared(''), 3000);
  };

  return (
    <div className={cardCls + ' mb-4'}>
      <div className="text-sm font-semibold text-slate-700 mb-3">ملخّص البرنامج</div>
      {((highlights || []).length > 0 || (leaderNotes || []).length > 0) && (
        <button type="button" onClick={() => setBare(!bare)}
          className={`w-full rounded-xl border px-4 py-2.5 text-xs font-bold mb-2 ${bare ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200'}`}>
          {bare ? 'بلا نصوص الملاحظات ✓ — يطلع العدد وحده' : 'بلا نصوص الملاحظات — لو أرسلتَه لغير رئيس المجلس'}
        </button>
      )}
      <div className="space-y-2">
        <button className={btnPrimary + ' w-full'} onClick={share}><Send size={16} /> مشاركة الملخّص</button>
        <button className={btnGhostBox + ' w-full'} onClick={sheet} disabled={busy}>
          <FileText size={16} /> {busy ? 'نجهّز الورقة…' : 'ورقة الملخّص PDF'}
        </button>
      </div>
      {shared && <div className="text-xs text-center text-slate-500 mt-2">{shared}</div>}
    </div>
  );
}
