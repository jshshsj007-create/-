/**
 * التسميع اليومي: مقارنة ما قاله الطالب بنصّ المصحف.
 *
 * المقارنة هنا بالكود لا بنموذج ذكاء: نصّ المصحف معروف بحروفه، وما نحتاجه أن نعرف أيّ كلمةٍ مما سمعناه
 * تطابق الكلمةَ المتوقَّعة. ولو تُرك هذا لنموذجٍ لأكمل الآية من ذاكرته فقال «صحيح» لما لم يُقَل.
 *
 * وما يصل من التعرّف على الكلام نصٌّ بإملاءٍ عاديّ لا برسم المصحف، وقد يلصق كلمتين أو يفصل كلمة، ويخلط
 * بين حروفٍ متقاربة المخرج (س/ص، ت/ط…). فتُوحَّد الصور أولًا، ثم يُحاذى الكلام كلمةً كلمة بمسافة تحرير
 * تُخفّف على المتقارب من الحروف، ويُقبل من الكلمة بقدر ما يضمن مستوى الصرامة المختار.
 *
 * وحدودُه صريحة: يكشف الكلمة الناقصة والمبدَّلة والآية المقفوزَ عنها، ولا يكشف التجويد (المدود والغنة والمخارج)
 * لأن النص الواصل منه لا يحمله. فنتيجتُه «ما سُمع يطابق ما كُتب»، لا حكمٌ على الأداء.
 */

const MARKS = /[ؐ-ًؚ-ٰٟـۖ-ۭ]/g;

/** يوحّد الإملاء للمقارنة: بلا تشكيل ولا علامات وقف، وصورٌ واحدة للألف والياء والتاء المربوطة والهمزة. */
export const norm = (s) => String(s ?? '')
  .replace(/[﻿​-‏]/g, '')
  .replace(MARKS, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/[ىیۍ]/g, 'ي')
  .replace(/ک/g, 'ك')
  // الهمزة بعد الألف تُكتب على ياء أو على السطر («يتسائلون»، «يتساءلون»)، والتعرّف يكتب أيّهما: صورةٌ واحدة
  .replace(/ائ/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي')
  .replace(/ء/g, '')
  // ما بقي من غير الحروف (علامات الترقيم، الأرقام، الرموز) يصير فاصلًا
  .replace(/[^ء-ؿف-ي\s]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

/**
 * حروفٌ يخلط بينها التعرّف على الكلام أكثر من غيرها: تُحسب الاستبدالات بينها نصفَ خطأ.
 * (ثقيلةٌ على الأذن لا على المصحف: «الصمد» تُسمع «السمد» ولم يُخطئ الطالب في الأغلب.)
 */
const CONFUSABLE = (() => {
  const groups = ['سصث', 'تط', 'دض', 'ذزظ', 'قك', 'حهخ', 'عا', 'غخ', 'لر'];   // لر: يسمعها النموذج متبادلةً مع القراءة السريعة («يلد» تُسمع «يرد»)
  const m = new Set();
  for (const g of groups) for (const a of g) for (const b of g) if (a !== b) m.add(a + b);
  return m;
})();

/**
 * حروف المدّ (ا و ي): يختلف إثباتها وحذفها بين رسم المصحف والإملاء الحديث والتعرّف («الشفع» تُكتب «الشافعي»). وفي
 * مستوى «قراءة سريعة» وحده تُحسب زيادتها ونقصها بنصف خطأ (`weak`)؛ وفي غيره خطأٌ كامل: «يلد» مكان «يولد» خطأٌ حقيقي
 * لا يجوز أن يمرّ (قفلُه اختبار).
 */
const WEAK = new Set(['ا', 'و', 'ي']);

/** مسافة التحرير بين كلمتين، ونصف الخطأ للمتقارب. */
const editDist = (a, b, weak = 1, alef = weak) => {
  const ic = (c) => (c === 'ا' ? alef : WEAK.has(c) ? weak : 1);
  const n = a.length, m = b.length;
  if (!n) return [...b].reduce((s, c) => s + ic(c), 0);
  if (!m) return [...a].reduce((s, c) => s + ic(c), 0);
  let prev = [0];
  for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + ic(b[j - 1]);
  for (let i = 1; i <= n; i++) {
    const cur = [prev[0] + ic(a[i - 1])];
    for (let j = 1; j <= m; j++) {
      const sub = a[i - 1] === b[j - 1] ? 0 : (CONFUSABLE.has(a[i - 1] + b[j - 1]) ? 0.4 : 1);
      cur[j] = Math.min(prev[j - 1] + sub, prev[j] + ic(a[i - 1]), cur[j - 1] + ic(b[j - 1]));
    }
    prev = cur;
  }
  return prev[m];
};

/** تشابه كلمتين من صفرٍ إلى واحد. */
export const sim = (a, b, weak = 1, alef = weak) => {
  if (a === b) return 1;
  const L = Math.max(a.length, b.length);
  return L ? Math.max(0, 1 - editDist(a, b, weak, alef) / L) : 1;
};

/**
 * فواتح السور: تُكتب «الم» وتُنطق «ألف لام ميم»، والتعرّف يعطي الاثنين. فنقبل أيَّهما.
 */
const LETTER_NAME = { ا: 'الف', ل: 'لام', م: 'ميم', ص: 'صاد', ر: 'را', ك: 'كاف', ه: 'ها', ي: 'يا', ع: 'عين', ط: 'طا', س: 'سين', ح: 'حا', ق: 'قاف', ن: 'نون' };
const MUQATTAAT = new Set(['الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن']);
const spelled = (w) => [...w].map((c) => LETTER_NAME[c] || c).join('');

const NAMES = new Set(Object.values(LETTER_NAME));
// يرجع الكلمات بعد اللصق، وعدد المسموع الخام الذي تمثّله كل كلمة (لنعرف أين وصلنا في النص الخام)
const glueCounts = (H) => {
  const out = [];
  for (const w of H) {
    if (NAMES.has(w) && out.length && out[out.length - 1].names) { out[out.length - 1].w += w; out[out.length - 1].n += 1; }
    else out.push({ w, names: NAMES.has(w), n: 1 });
  }
  // الوحيد يبقى كلمةً بذاتها («عين»، «ها»)؛ والمتتالي من أسماء الحروف يصير كلمةً واحدة
  return { words: out.map((x) => x.w), counts: out.map((x) => x.n) };
};
const glueLetterNames = (H) => glueCounts(H).words;

const simTo = (e, h, w = 1, alef = w) => {
  const s = sim(e, h, w, alef);
  return MUQATTAAT.has(e) ? Math.max(s, sim(spelled(e), h, w, alef)) : s;
};

/**
 * مفردات القرآن (كل كلمةٍ فيه بعد التوحيد). كلمةٌ مسموعة ليست منها (يأبَش، سِعفوا) هلوسةُ تعرّفٍ لا كلمةٌ قالها الطالب:
 * الطالب يقول كلماتٍ حقيقية (يبدّل كلمةً بأخرى من القرآن)، أما التعرّف فيخترع أشكالًا لا وجود لها. فتُمرَّر شكًّا في «عادي».
 * (تُضبط من التطبيق بعد تحميل المصحف؛ بلا ضبطٍ يُعمل بما قبل.)
 */
let VOCAB = null;
export const setVocab = (v) => { VOCAB = v; };

/** مستويات الصرامة: أدنى تشابهٍ تُقبل به الكلمة. «عادي» يسامح حرفًا متقاربًا (س/ص…) ولا يسامح حرفًا مختلفًا في كلمةٍ دون سبعة أحرف. */
export const LEVELS = { strict: 1, normal: 0.88, fast: 0.85, lenient: 0.65 };

/**
 * كلمات مدًى من المصحف: سورة ومن آية إلى آية (من ١).
 * `quran` هو محتوى quran.json: `{ s: [[آية، آية…]، …] }`.
 */
export const wordsOf = (quran, surah, from, to) => {
  const ayat = quran?.s?.[surah - 1];
  if (!ayat) return [];
  const a = Math.max(1, Math.floor(Number(from) || 1));
  const b = Math.min(ayat.length, Math.floor(Number(to) || a));
  const out = [];
  for (let n = a; n <= b; n++) {
    String(ayat[n - 1]).split(/\s+/).forEach((raw) => {
      const w = norm(raw);
      if (w) out.push({ w, raw, ayah: n });
    });
  }
  return out;
};

/** كم كلمةً أمام المؤشّر تُقارَن: يكفي ما يقوله بين نبضتي تعرّفٍ بأمانٍ كبير. */
const WINDOW = 80;

const SUB_MAX = 1.2;   // استبدالٌ بكلمةٍ بعيدة: أغلى من الحذف، وأرخص من حذفٍ مع زيادة
const DEL = 1;         // كلمةٌ متوقَّعة لم تُسمع
const INS = 0.6;       // كلمةٌ زائدة سُمعت (تردّد، تكرار، ضجيج) — أخفّ من الحذف لأنها كثيرًا ما تكون ضجيجًا
const MERGE = 0.1;     // ثمن لصق كلمتين أو فصل كلمة

const subCost = (s, max = SUB_MAX) => (s < 0.5 ? max : (1 - s) * 2);

/**
 * يحاذي المتوقَّع بما سُمع كلمةً كلمة، ويقول لكل متوقَّعة: ok (طابقت) أو wrong (استُبدلت بغيرها)
 * أو missing (لم تُسمع وقد جاءت بعدها كلمات) أو pending (لم يصل إليها الكلام بعد).
 *
 * `final`: انتهى الكلام، فما بقي بلا سماعٍ يُعدّ ناقصًا لا منتظَرًا.
 */
export const judge = (expected, heardText, { level = 'normal', final = false, solid = false } = {}) => {
  const theta = LEVELS[level] ?? LEVELS.normal;
  // `solid`: السماع من نموذجٍ يكتب ما سمع حرفيًا، فالكلمة الزائدة المسموعة ليست ضجيجًا في الغالب. نرفع كلفة الزيادة
  // ونخفض كلفة الاستبدال لتُحاذى الكلمة الأخيرة المخالفة بما يقابلها فتُحسب خطأً، لا أن تُعدّ ضجيجًا في الذيل المجّاني
  const INS_ = solid ? 1 : INS, SUBMAX = solid ? 0.95 : SUB_MAX;
  // الألف المضاعفة في أول الكلمة («أأنذرتهم»، «أالله») تُوحَّد على الجهتين: يكتبها النموذج القرآني مفردةً أو مضاعفة
  const lead = (w) => (w.length > 3 ? w.replace(/^اا/, 'ا') : w);
  const E = expected.map((x) => lead(typeof x === 'string' ? x : x.w));
  let H = norm(heardText).split(' ').filter(Boolean).map(lead);
  // «الف لام ميم» تُسمع ثلاث كلمات وهي كلمةٌ واحدة في المصحف: تُلصق إن كان في المدى فاتحةُ سورة
  let HC = null;
  if (E.some((w) => MUQATTAAT.has(w))) { const g = glueCounts(H); H = g.words; HC = g.counts; }
  // تعرّف الجوال يكتب المدّ ألفًا في آخر الكلمة («عمّ» تُسمع «عمّا»): يُقبل منه. أما النموذج القرآني (solid) فيكتب
  // برسم المصحف، فالألف الزائدة عنده قراءةٌ مختلفة لا إملاء
  const weak = level === 'fast' ? 0.45 : 1;
  // «للمتقين» تُسمع «المتقين»: لامُ الجرّ تندغم في لام التعريف فلا يكتبها السامع (للناس/الناس، للذين/الذين). إملاءٌ لا خطأ.
  const lamlam = (e, h) => e.length > 3 && e.startsWith('لل') && h.startsWith('ال') && e.slice(2) === h.slice(2);
  // المصحف يكتب بعض الكلمات بلا حرف علّتها الأخير (المهتدِ، الداعِ، المنادِ، التلاقِ، وادِ، نبغِ) والتعرّف يكتبها بإملاء اليوم
  // (المهتدي، الداعي): إضافةُ ياءٍ أو واوٍ أو ألفٍ في آخر الكلمة إملاءٌ لا خطأ. ومثلها «لم يكُ / لم تكُ / ولم أكُ» تُكتب «يكن/تكن/أكن»،
  // و«لم تَرَ / يَرَ» تُكتب «ترى/يرى». (الطالب نادرًا ما يزيد حرف علّةٍ في الآخر؛ وهذا أكثر ما يقع من التعرّف.)
  const weakEnd = (e, h) => e.length >= 3 && h.length === e.length + 1 && h.startsWith(e) && 'ياو'.includes(h[h.length - 1]) && !'ياو'.includes(e[e.length - 1]);
  const kanaJuss = (e, h) => (['يك', 'تك', 'اك', 'نك'].includes(e) && h === e + 'ن') || (['تر', 'ير', 'نر', 'ار'].includes(e) && h.length === 3 && h.startsWith(e) && 'يا'.includes(h[2]));
  // إملاءاتٌ معروفةٌ بأعيانها يكتبها التعرّف على غير رسم المصحف. (لا تساهلَ عامًّا في الألف: قال/قل، كتاب/كتب كلماتٌ مختلفة.)
  const SPELL = { الرحمن: ['الرحمان'], السماوات: ['السموات'], اولئك: ['اولائك'], مائه: ['مئه'], سليمان: ['سليمن'], اسماعيل: ['اسمعيل'] };
  const sm = (e, h) => (lamlam(e, h) || weakEnd(e, h) || kanaJuss(e, h) || (SPELL[e] && SPELL[e].includes(h)) ? 1 : !solid && h.length === e.length + 1 && h.endsWith('ا') && h.startsWith(e) ? 1 : simTo(e, h, weak));
  const n = E.length, m = H.length;
  const status = new Array(n).fill('pending');
  const hend = new Array(n).fill(0);     // كم كلمةً خامًا من المسموع استُهلكت حتى هذه المتوقَّعة (لنقصّ المقروء من النص ونُبقي المؤشّر قريبًا)
  const rawThrough = (jj) => (HC ? HC.slice(0, jj).reduce((a, b) => a + b, 0) : jj);
  const hw = new Array(n).fill('');       // الكلمة المسموعة المحاذية لكل متوقَّعة (لنفرّق التباس السماع من خطأ القراءة بطول الكلمة)
  const simv = new Array(n).fill(null);   // أفضل تشابهٍ حاذى الكلمة: يفرّق خطأً ظاهرًا من التباسِ سماع
  if (!n) return { status, simv, hend, ok: 0, firstBad: -1, done: true, reached: -1 };

  // كلمةٌ تتكرّر في المصحف متتاليةً (خلق خلق) يدمجها السامع في واحدة: حذفُ إحداهما رخيص، وإلا لُصقت مع ما بعدها فبدت كلتاهما خطأً
  const delc = E.map((w, k) => ((k > 0 && E[k - 1] === w) || (k + 1 < E.length && E[k + 1] === w) ? 0.15 : DEL));
  // dp[i][j]: أدنى كلفةٍ لمحاذاة أول i متوقَّعة بأول j مسموعة
  const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const back = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  for (let i = 1; i <= n; i++) { dp[i][0] = dp[i - 1][0] + delc[i - 1]; back[i][0] = 2; }
  for (let j = 1; j <= m; j++) { dp[0][j] = dp[0][j - 1] + INS_; back[0][j] = 3; }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      let best = dp[i - 1][j - 1] + subCost(sm(E[i - 1], H[j - 1]), SUBMAX), mv = 1;
      if (dp[i - 1][j] + delc[i - 1] < best) { best = dp[i - 1][j] + delc[i - 1]; mv = 2; }
      if (dp[i][j - 1] + INS_ < best) { best = dp[i][j - 1] + INS_; mv = 3; }
      if (j >= 2) {                       // السامع لصق كلمتين
        const c = dp[i - 1][j - 2] + subCost(sm(E[i - 1], H[j - 2] + H[j - 1]), SUBMAX) + MERGE;
        if (c < best) { best = c; mv = 4; }
      }
      if (i >= 2) {                       // السامع فصل كلمةً إلى اثنتين (نطقَها أو كتبها هو مفصولة)
        const c = dp[i - 2][j - 1] + subCost(Math.min(sm(E[i - 2] + E[i - 1], H[j - 1]), 1), SUBMAX) + MERGE;
        if (c < best) { best = c; mv = 5; }
      }
      dp[i][j] = best; back[i][j] = mv;
    }
  }

  /**
   * أين تنتهي المحاذاة؟ ما لم يصل إليه الكلام بعد لا يُحسب عليه حذف: وإلا فضّل المحاذي لصقَ كلمتين متوقَّعتين
   * بما سُمع على أن يترك الذيل، فيرى خطأً حيث لم يُخطئ أحد. أما إذا انتهى الكلام فالحذف في الذيل ثمنه كامل.
   */
  let end = n;
  if (!final) {
    let min = Infinity;
    for (let k = 0; k <= n; k++) if (dp[k][m] < min - 1e-9) { min = dp[k][m]; end = k; }
    // عند التعادل نأخذ الأطول: ما وُجد له مقابل فهو مقابله
    for (let k = end + 1; k <= n; k++) if (dp[k][m] <= min + 1e-9) end = k;
  }
  let i = end, j = m, reached = -1;
  const matched = new Array(n).fill(false);
  while (i > 0 || j > 0) {
    const mv = back[i][j];
    if (mv === 1) {
      const s = sm(E[i - 1], H[j - 1]);
      status[i - 1] = s >= theta ? 'ok' : 'wrong'; simv[i - 1] = s;
      hend[i - 1] = rawThrough(j); hw[i - 1] = H[j - 1]; matched[i - 1] = true; i--; j--;
    } else if (mv === 2) { status[i - 1] = 'missing'; simv[i - 1] = 0; hend[i - 1] = rawThrough(j); i--; }
    else if (mv === 3) { j--; }
    else if (mv === 4) {
      const s = sm(E[i - 1], H[j - 2] + H[j - 1]);
      status[i - 1] = s >= theta ? 'ok' : 'wrong'; simv[i - 1] = s; hend[i - 1] = rawThrough(j); hw[i - 1] = H[j - 2] + H[j - 1]; matched[i - 1] = true; i--; j -= 2;
    } else {
      const s = Math.min(sm(E[i - 2] + E[i - 1], H[j - 1]), 1);
      status[i - 1] = status[i - 2] = s >= theta ? 'ok' : 'wrong'; simv[i - 1] = simv[i - 2] = s; hend[i - 1] = hend[i - 2] = rawThrough(j); matched[i - 1] = matched[i - 2] = true; i -= 2; j--;
    }
  }
  for (let k = n - 1; k >= 0; k--) if (matched[k]) { reached = k; break; }
  // ما بعد آخر كلمةٍ بلغها الكلام: منتظَر، إلا إن انتهى الكلام فهو ناقص
  for (let k = reached + 1; k < n; k++) status[k] = final ? 'missing' : 'pending';

  const ok = status.filter((s) => s === 'ok').length;
  const firstBad = status.findIndex((s) => s === 'wrong' || s === 'missing');
  return { status, simv, hend, hw, ok, firstBad, done: ok === n, reached };
};

/** بلا «ال» التعريف: «صمد» تُسمع لـ«الصمد» ولا تعني الحذف عند من يقارن الجذر. */
const dal = (w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w);

/**
 * هل قفز الطالب؟ المحاذاة لا تراه: ما سُمع ولا مقابل له عند المؤشّر تعدّه ضجيجًا (زيادةٌ بكلفة أخفّ من حذف
 * ما قُفز عنه)، فيبقى المؤشّر «ينتظر» ولا يُقال شيء. فنبحث صراحةً عمّا سُمع في موضعٍ لاحقٍ من المتوقَّع:
 * ثلاث كلماتٍ متتاليةٌ أمامه (انتقل إلى آيةٍ أخرى)، أو كلمةٌ واحدة قريبةٌ منه (تجاوز كلمةً أو كلمتين).
 * لا يُستدعى إلا حين لم يثبت شيءٌ عند المؤشّر أصلًا، فلا يمسّ القراءةَ السليمة.
 */
const jumped = (expected, next, heardText, level, consumed, room) => {
  const t = Math.max(LEVELS[level] ?? LEVELS.normal, 0.85);
  const near = (a, b) => sim(dal(a), dal(b)) >= t;
  // ما استُهلك من المسموع في المطابقات السابقة لا يُنظر فيه: وإلا عُدّ تكرارُ لازمةٍ في السورة (كالشعراء) قفزًا
  const all = norm(heardText).split(' ').filter(Boolean);
  // سمع أكثر مما تتسع له النافذة: المحاذاة مقصوصة فلا يُحكم بها على قفز (الكلام الزائد استمرارٌ لا قفز)
  if (all.length > room - 3) return false;
  const H = all.slice(consumed);
  if (!H.length) return false;
  const E = expected.map((x) => (typeof x === 'string' ? x : x.w));
  const last = H[H.length - 1];
  // كلمةٌ واحدة: قريبةٌ من إحدى الكلمات الثلاث التالية، وليست تكرارًا لما قيل قبل المؤشّر ولا لما عنده
  if (dal(last).length >= 3 && !near(last, E[next]) && !(next > 0 && near(last, E[next - 1]))) {
    for (let p = next + 1; p <= Math.min(E.length - 1, next + 3); p++) if (near(last, E[p])) return true;
  }
  // ثلاث متتاليات في أي موضعٍ لاحق (الترشيح بالتطابق التام للكلمة الأولى يُبقي الكلفة صغيرة في المدى الطويل)
  const set = new Set(H.map(dal));
  for (let p = next + 1; p + 2 < E.length; p++) {
    if (!set.has(dal(E[p]))) continue;
    for (let j = 0; j + 2 < H.length; j++) {
      if (near(H[j], E[p]) && near(H[j + 1], E[p + 1]) && near(H[j + 2], E[p + 2])) return true;
    }
  }
  return false;
};

/**
 * خطوة جلسة: من أين نكمل، وأين الخطأ إن وُجد.
 *
 * يُمسَك المؤشّر عند أول كلمةٍ لم تُثبَّت. وما ثبت (متتاليةٌ من المطابقات من المؤشّر) يتقدّم به المؤشّر ولا يرجع،
 * فلا يعيد الطالب ما أصاب. وخطأٌ لا يُعلَن «أعد» إلا إذا كان الكلام قد تجاوزه: انتهى (`final`) أو تلته كلمتان
 * مطابقتان على الأقل، لأن نصًّا لم يكتمل بعدُ يتبدّل مع كل كلمة ولا يُحكم على نصفه.
 *
 * يرجع: `cursor` الجديد، و`bad` فهرس الكلمة التي يُطلب منه أن يعيد منها (أو -1)، و`done` اكتمل المدى.
 */
export const advance = (expected, cursor, heardText, opts = {}) => {
  // نافذةٌ أمام المؤشّر لا المدى كله: المقارنة تتضاعف كلفتها بطول المتوقَّع، والكلام لا يسبق المؤشّر إلا بقدره
  const rest = expected.slice(cursor, cursor + WINDOW);
  if (!rest.length) return { cursor, bad: -1, done: true, status: [] };
  /**
   * مقطعٌ جاء بعد قطعٍ منّا: النموذج كثيرًا ما يُسقط آخرَ كلماتِ المقطع السابق أو أولَ هذا، فيبدو الكلام وكأنه بدأ بعد
   * كلماتٍ لم تُقرأ. نمرّر منها حتى أربعًا إن كان الكلام يتطابق بعدها صراحةً (كلمتان متتاليتان فأكثر وست أحرفٍ فأكثر)،
   * ونعدّها مواضعَ شكٍّ تُراجَع لا خطأً يُقال فيه «أعد» لمن قرأها. (بعد سكوتٍ من الطالب لا يُفعل: وقفتُه تدلّ أنه تركها.)
   */
  if ((opts.clipped || opts.edgeGap) && rest.length > 2) {
    const r0 = judge(rest, heardText, opts);
    if (r0.status[0] !== 'ok') {
      // `maxGap`: تعرّف الجوال يعيد التشغيل ويضيع ما قيل أثناءه (قد يبلغ عدّة كلمات)؛ ومن الخمسة فصاعدًا نشترط ثلاث مطابقاتٍ لا اثنتين
      const gmax = opts.clipped ? (opts.maxGap || 4) : opts.edgeGap;   // بعد سكوتٍ من الطالب: كلمتان فقط (آخر كلمةٍ أسقطها النموذج من المقطع السابق)
      for (let g = 1; g <= gmax && g < rest.length - 2; g++) {
        const rg = judge(rest.slice(g), heardText, opts);
        const nH = norm(heardText).split(' ').filter(Boolean).length;
        // وذيلٌ من كلمةٍ واحدةٍ طويلةٍ تطابق موضعًا قريبًا يكفي كذلك
        // وشرط: يبدأ المسموع بنفس الكلمة المتوقَّعة بلا كلماتٍ زائدةٍ قبلها (hend[0] ≤ 1). فكلامٌ خاطئٌ يتبعه صحيحٌ ليس «بدايةً ضاعت»،
        // وإلا قفز فوق الخطأ وأُكمل للطالب جملةٌ لم يقلها (وقع).
        if (rg.status[0] === 'ok' && (rg.hend[0] || 0) <= 1 && ((rg.status[1] === 'ok' && rest[g].w.length + rest[g + 1].w.length >= 6 && (g <= 4 || rg.status[2] === 'ok')) || (nH === 1 && g <= 4 && rest[g].w.length >= 5))) {
          const inner = advance(expected, cursor + g, heardText, { ...opts, clipped: false });
          const skipped = Array.from({ length: g }, (_, i) => cursor + i);
          return { ...inner, shift: g, doubts: [...skipped, ...(inner.doubts || [])] };
        }
      }
    }
  }
  const r = judge(rest, heardText, opts);
  /**
   * «أعد» لا تُقال إلا عن يقين: الطالب يسمّع كل يومٍ، و«أعد» كاذبةٌ واحدةٌ تضيّع الثقة وتُملّه فيترك. فما كان خطأً ظاهرًا
   * (كلمةٌ طويلةٌ ناقصة، أو كلمةٌ طويلةٌ مبدَّلة بما لا يشبهها، أو آيةٌ مقفوزٌ عنها) يُعلَن؛ وما كان التباسَ سماعٍ يُمرَّر
   * ويُعدّ «موضعَ شكّ» لا خطأ: كلمةٌ ما حاذاها شيءٌ يشبهها لكنها قصيرة (ثلاثة أحرف فأقل: «هدى»، «عشر» تُلتصق وتُسقط)،
   * أو سُمعت قريبةً (تشابه ٠٫٥ فأكثر: «الشافعي» للـ«الشفع»). وهذا يُفوّت قليلًا من التبديلات القريبة، ويبقى مستوى
   * «صارم» لمن أراد كل شيء. وكل ما مُرّر يُرجَع في `doubts` ليُراجع مع الشيخ.
   */
  const tiered = opts.level !== 'strict';
  // مقطعٌ بعد قطعٍ منّا من كلمةٍ أو كلمتين (ذيلٌ) لا يُحاط بشيء: يكفي أن تُشبه الكلمةُ ما سُمع (التباسُ سماعٍ لا خطأ)
  const fragment = !!opts.clipped && norm(heardText).split(' ').filter(Boolean).length <= 2;
  const letters = (i) => rest[i].w.length;   // بـ«ال» التعريف: «الصمد» طويلة، و«هدى» و«عشر» قصيرتان
  const weak = (i) => {
    const st = r.status[i];
    // أول كلمةٍ في مقطعٍ جاء بعد قطعٍ منّا (لا بعد سكوت الطالب) قد تكون قُصّ أولُها: لا تُحكم وحدها (`clipped`)
    if (opts.clipped && i === 0 && (st === 'missing' || st === 'wrong') && !(fragment && st === 'wrong' && (r.simv[i] ?? 0) < 0.5)) return true;
    // كلمةٌ طويلةٌ مبدَّلة بما يشبهها (يعلمون ← تعلمون) كانت تُمرَّر شكًّا، فتمرّ جملٌ خاطئةٌ كاملةٌ ويكمل الطالب (شكواه).
    // الآن لا يُمرَّر إلا القصيرُ (ثلاثةُ أحرفٍ فأقل: «في»، «من»، «هدى») فهو الذي يلتبس سماعُه حقًّا؛ والطويل المخالف يُقال فيه «أعد».
    // وما سُمع مختلفًا في الطول بحرفين فأكثر («الشافعي» للـ«الشفع») فهو في الغالب سماعٌ ملتبس لا قراءةٌ خاطئة: يُمرَّر.
    // أما بدلُ حرفٍ في كلمةٍ بالطول نفسه (يعلمون/تعلمون) فهو ما يخطئ فيه الطالب فعلًا: «أعد».
    // قصيرةٌ سُمعت كلمةً قرآنيةً أخرى بالطول نفسه (لم/لن، من/عن، ما/لا) فهذا ما يخطئ فيه الطالب فعلًا: «أعد».
    // أما إن سُمع شكلٌ لا وجود له أو بطولٍ مختلف فهو التباسُ سماع: يُمرَّر.
    // إلا حرفَ العلّة الأخير: المصحف يكتب المجزوم والموقوف بلا علّته (لم تَرَ، يومَ يَأتِ، إذا يَسرِ، لم يَكُ) والتعرّف يكتبه بإملاء
    // اليوم (ترى، يأتي، يسري)، وكلاهما قد يكون كلمةً قرآنيةً أخرى (ترى الجبال): إملاءٌ لا خطأ.
    const weakEnd = (a, b) => b.length === a.length + 1 && b.startsWith(a) && 'ياو'.includes(b[b.length - 1]);
    const realWord = !!VOCAB && !!r.hw[i] && VOCAB.has(r.hw[i]) && Math.abs(r.hw[i].length - letters(i)) <= 1
      && !weakEnd(rest[i].w, r.hw[i]) && !weakEnd(r.hw[i], rest[i].w);
    if (st === 'wrong') return (letters(i) <= 3 && !fragment && (r.simv[i] ?? 0) >= 0.3 && !(opts.shortReal && realWord)) || ((r.simv[i] ?? 0) >= 0.5 && Math.abs((r.hw[i] || '').length - rest[i].w.length) >= 2);
    // كلمةٌ تتكرّر في المصحف متتاليةً (خلق خلق، ... بين آيتين) يدمجها السامع في واحدة: ما سُمع صحيحٌ كله
    if (st === 'missing' && ((i > 0 && rest[i].w === rest[i - 1].w && r.status[i - 1] === 'ok') || (i + 1 < rest.length && rest[i].w === rest[i + 1].w && r.status[i + 1] === 'ok'))) return true;
    if (st === 'missing') return letters(i) <= 3;
    return false;
  };
  // لا يُمرَّر موضع شكٍّ إلا وهو بين كلماتٍ صحيحة (قبله وبعده): يدلّ أن الطالب يقرأ هنا. فإن لم يُحاطَ بها كان ضجيجًا
  // أو قفزًا إلى موضعٍ آخر، وتُحكم الكلمة كما كانت. (وأول المقطع يكفيه ما بعده إن كان المؤشّر قد تقدّم.)
  const doubts = [];
  // ما سُمع شكلٌ لا وجود له في القرآن ويشبه المتوقَّع (تاوي ← تأويل): هلوسة تعرّفٍ لا كلمةٌ قالها الطالب، فتُمرَّر ولو لم يحطها صحيح
  // وبطولٍ مختلف: الهلوسة تزيد حرفًا أو تنقص، أما بدلُ حرفٍ بحرفٍ في الطول نفسه (الصمد ← الصمت) فنطقٌ خاطئٌ يُعلَن.
  const garble = (i) => r.status[i] === 'wrong' && !!VOCAB && !!r.hw[i] && !VOCAB.has(r.hw[i]) && (r.simv[i] ?? 0) >= 0.6 && r.hw[i].length !== rest[i].w.length;
  const around = (i) => fragment || (r.status[i + 1] === 'ok' && (i === 0 ? cursor > 0 : r.status[i - 1] === 'ok'));
  let k = 0, lastSoft = -99;
  while (k < r.status.length && (r.status[k] === 'ok' || (tiered && ((weak(k) && around(k)) || garble(k))))) {
    if (r.status[k] !== 'ok') {
      /**
       * كلمةٌ واحدة مبدَّلة بما يشبهها (يعلمون ← تعلمون) غالبًا التباسُ سماعٍ فتُمرَّر شكًّا. أما كلمتان من هذا النوع
       * في أربع كلماتٍ فجملةٌ قُرئت خطأً (والتعرّف قلّما يخطئ مرّتين متقاربتين): لا تُمرَّر الثانية فيُقال «أعد».
       * (القصيرة ثلاثة أحرفٍ فأقل لا تُعدّ: تلتبس بكثرة.)
       */
      const soft = r.status[k] === 'wrong' && letters(k) > 3;
      if (soft && k - lastSoft <= 4 && !fragment) break;
      if (soft) lastSoft = k;
      doubts.push(cursor + k); r.status[k] = 'ok';   // يُعدّ مقروءًا لتصحّ «around» لما بعده
    }
    k++;
  }
  const next = cursor + k;
  if (next >= expected.length) return { cursor: next, bad: -1, done: true, status: r.status, doubts, hend: r.hend, shift: 0 };
  if (k >= r.status.length) return { cursor: next, bad: -1, done: false, status: r.status, doubts, hend: r.hend, shift: 0 };
  const st = r.status[k];
  let bad = -1;
  if (st === 'wrong' || st === 'missing') {
    const after = r.status.slice(k + 1).filter((s) => s === 'ok').length;
    // `solid`: مقطعٌ انتهى بصمتٍ من نموذجٍ يكتب ما سمع (لا نصٌّ مؤقّتٌ يتبدّل): كلمةٌ خاطئة أو ناقصة يُحكم بها
    // دون انتظار كلمتين بعدها. أما النصّ المؤقّت من تعرّف الجوال فلا بدّ فيه من الاحتياط.
    if (opts.final || opts.solid || after >= 2) bad = next;
  }
  // لم يثبت شيءٌ عند المؤشّر (ينتظر، أو حاذى الضجيجَ بكلماتٍ بعيدة): قد يكون قفز
  if (bad < 0 && st !== 'ok' && jumped(expected, next, heardText, opts.level, k, rest.length)) bad = next;
  return { cursor: next, bad, done: false, status: r.status, doubts, hend: r.hend, shift: 0 };
};

/**
 * أين بدأ الطالب؟ لمن لا يريد تحديد الآية: يقرأ من أي موضعٍ في السورة ونعرف مكانه من أول كلماته.
 * نبحث عن ثلاث كلماتٍ متتاليةٍ مما سمعناه في المتوقَّع (قريبةً لا مطابقةً حرفية، ولا «ال» التعريف)، ونعود إلى الوراء
 * ما دامت الكلمات التي قبلها تطابق ما قبل الموضع (لئلا يُحسب أول ما قاله زائدًا). وعبارةٌ تتكرّر في السورة
 * (كلازمة الرحمن) لا يُحسم بها موضعٌ من ثلاث كلمات: فنرجع `ambiguous` ليُنتظر كلامٌ أكثر.
 * يرجع `{ start, ambiguous }` أو `null` إن لم يُعثر على موضع.
 */
export const locateStart = (expected, heardText, minRun = 3) => {
  const E = expected.map((x) => (typeof x === 'string' ? x : x.w));
  const H = norm(heardText).split(' ').filter(Boolean);
  if (H.length < minRun) return null;
  const near = (a, b) => sim(dal(a), dal(b)) >= 0.85;
  const set = new Set(H.map(dal));
  const found = [];
  for (let j = 0; j + minRun <= H.length && !found.length; j++) {
    for (let p = 0; p + minRun <= E.length; p++) {
      if (!set.has(dal(E[p]))) continue;
      let ok = true;
      for (let k = 0; k < minRun && ok; k++) ok = near(H[j + k], E[p + k]);
      if (!ok) continue;
      let m = 0;
      while (m < j && p - 1 - m >= 0 && near(H[j - 1 - m], E[p - 1 - m])) m++;
      let st = p - m, from = j - m;
      // فاتحةُ السورة (الم، يس…) تُنطق «ألف لام ميم»: لا تطابق أول كلمةٍ مكتوبة، فنعدّها بدايةً إن سبقت ما وجدناه
      // وإلا بدأ المؤشّر بعدها وعُدّت أحرفُ الهجاء زيادةً فقيل «أعد» لمن بدأ البقرة كما يبدؤها الناس
      if (st > 0 && st === p - m && MUQATTAAT.has(E[st - 1])) {
        const lead = glueLetterNames(H.slice(0, j - m));
        if (lead.some((w) => simTo(E[st - 1], w) >= 0.85)) {
          st -= 1;
          while (from > 0 && NAMES.has(H[from - 1])) from -= 1;   // أسماء الحروف المفصولة من القراءة نفسها لا من التمهيد
        }
      }
      found.push({ start: st, from });
    }
  }
  if (!found.length) {
    // لم تتتابع ثلاثُ كلماتٍ (زادت كلمةٌ أو سقطت أو غيّر السماعُ واحدة): كلمتان متتاليتان طويلتان لا تتكرّران إلا في موضعٍ واحدٍ
    // من المدى تكفيان. («والفجر وليال» مرّةً واحدة في الفجر، ولو سمعها الجهاز بينهما «10» و«والشافعي».)
    const pairs = [];
    for (let j = 0; j + 2 <= H.length; j++) {
      for (let p = 0; p + 2 <= E.length; p++) {
        if (near(H[j], E[p]) && near(H[j + 1], E[p + 1]) && dal(E[p]).length + dal(E[p + 1]).length >= 8) pairs.push({ p, j });
      }
    }
    const spots = [...new Set(pairs.map((x) => x.p))];
    if (spots.length !== 1) return null;
    return { start: spots[0], from: pairs[0].j, ambiguous: false };
  }
  return { start: found[0].start, from: found[0].from, ambiguous: found.length > 1 };
};

/**
 * مقطعٌ قصيرٌ لا يشبه شيئًا مما أمام المؤشّر (سعلةٌ، كلامُ من حوله، هلوسةُ النموذج على ضجيج): ليس خطأً في القراءة.
 * فالحكم السريع (solid) يعدّ كلمةً مخالفة خطأً، فيقول «أعد» لطالبٍ ما قرأ شيئًا. نتجاهله إذا كان كلمتين فأقل
 * ولا واحدةً منهما قريبةً (٠٫٥ فأكثر) من الكلمات الخمس القادمة.
 */
export const looksLikeNoise = (expected, cursor, heardText) => {
  const H = norm(heardText).split(' ').filter(Boolean);
  // هلوسةٌ من حروفٍ مفردة («ن ن ن ن ن»): ليست كلامًا
  if (H.length >= 3 && H.filter((x) => x.length <= 1).length >= H.length * 0.7) return true;
  if (H.length > 2) return false;
  if (!H.length) return true;
  const E = expected.slice(cursor, cursor + 5).map((x) => (typeof x === 'string' ? x : x.w));
  return !H.some((h) => E.some((e) => sim(dal(h), dal(e)) >= 0.5));
};

/**
 * ما قاله الطالب قبل قراءته (تعوّذ، بسملة، تنحنح كلامًا) ليس جزءًا من المدى: «أعوذ بالله من الشيطان الرجيم» تُحاذى
 * في الحكم السريع بكلماتٍ مخالفةٍ لأول المدى فيُقال «أعد» لمن لم يخطئ. فنقصّ من أول النصّ ما سبق موضع القراءة
 * (إن وُجد موضعٌ قريب: في الكلمات الخمس الأولى)، ونُبقي الباقي كما هو.
 */
export const trimLead = (expected, cursor, heardText) => {
  const L = locateStart(expected.slice(cursor, cursor + 40), heardText);
  if (!L || L.from <= 0 || L.start > 5) return heardText;
  return norm(heardText).split(' ').filter(Boolean).slice(L.from).join(' ');
};
