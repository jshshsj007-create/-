/**
 * التعرّف على صوت التسميع بـ Gemini: يُرسل المقطع إلى Google ويرجع النصّ.
 *
 * لماذا Gemini؟ جُرّب على تسجيلٍ حقيقيٍّ بنقصٍ وتبديلٍ متعمّدين فكتب ما قيل حرفيًّا ولم يكمّل الآية، وهذا ما تفشل فيه
 * تعرّفات الجوال العامّة. (وجُرّب نموذجٌ قرآنيٌّ على الجوال ثم على خادم، فلم يصلح: ثقيلٌ ثم مدفوع.)
 *
 * المفتاح GEMINI_API_KEY في إعدادات Netlify يضعه صاحب التطبيق بنفسه: لا في الشيفرة ولا في المحادثة، ولا يخرج من هذا
 * الملفّ ولا يُطبع ولو في رسالة خطأ. وبلا مفتاحٍ يرجع `asrConfig` فارغًا فيبقى التسميع على تعرّف الجوال.
 *
 * ولا نرسل نصّ الآية المتوقَّعة: يميل النموذج حينها إلى تكميل ما قيل بما أُعطيناه فيخفي الخطأ الذي نبحث عنه.
 * وتنبيه: الخطة المجانية من Gemini قد تستعمل المحتوى لتحسين منتجات Google، والطلاب صغار، فيُعلَن ذلك للطالب في الشاشة.
 */

/** حدّ المقطع: ١٢ ثانية كحدٍّ أقصى من الواجهة (~٥١٢ ك.ب بـ base64) وهامشٌ فوقها. */
export const ASR_MAX_B64 = 1_000_000;

/**
 * قيمٌ تُلصق من المتصفح كثيرًا ما يلحقها فراغٌ أو سطرٌ جديد، فتُقصّ. وما فيه حرفٌ غير ASCII (كلمةٌ كُتبت بالعربية مثلًا)
 * لا يصلح ترويسةً HTTP: يُعدّ غير مضبوط فيرجع التسميع إلى «سريع» ولا يفشل كل مقطعٍ بخطأٍ غامض.
 */
const clean = (v) => {
  const t = String(v ?? '').trim();
  return /^[\x21-\x7e]+$/.test(t) ? t : '';
};

export const asrConfig = (env = process.env) => {
  const key = clean(env.GEMINI_API_KEY);
  // اسم النموذج قابلٌ للتغيير (ASR_MODEL) إن غُيّر أو أُوقف، دون نشرٍ جديد
  return key ? { provider: 'gemini', key, model: clean(env.ASR_MODEL) || 'gemini-4-hydrogen' } : null;
};

/** مقطعٌ صوتيٌّ سليم الرأس؟ (WAV بـ16 بت، أحاديّ، ١٦ ألفًا): ما عداه لا نرسله لخدمةٍ مدفوعة. */
export const validWav = (bytes) => {
  if (!bytes || bytes.length < 44 + 3200 || bytes.length > 44 + 32000 * 40) return false;
  const t = (o, s) => String.fromCharCode(...bytes.slice(o, o + s.length)) === s;
  return t(0, 'RIFF') && t(8, 'WAVE') && bytes[22] === 1 && bytes[24] === 0x80 && bytes[25] === 0x3e && bytes[34] === 16;
};

/**
 * تعليمات نموذج Gemini: الوظيفة نسخٌ لا فهم. لو ترك لنفسه لأكمل الآية المشهورة وأخفى الخطأ الذي نبحث عنه،
 * فنمنعه صراحةً، ولا نعطيه نصّ الآية المتوقَّع أبدًا.
 */
const GEMINI_RULES = [
  'أنت أداة نسخٍ حرفيّ لتلاوة القرآن، لا مصحِّح ولا مفسِّر.',
  'اكتب بالحروف العربية، بلا تشكيل، الكلمات التي قالها القارئ فعلًا بالترتيب الذي قالها.',
  'لا تكمل آيةً لم تُقَل، ولا تضف كلمةً سقطت، ولا تصحّح كلمةً أخطأ فيها القارئ، ولا تعدّل ترتيب الآيات.',
  'إذا لم تسمع كلامًا واضحًا فاكتب لا شيء (نصًّا فارغًا).',
  'اكتب الأعداد بالحروف كما تُنطق (عشر، ثلاثة) لا بالأرقام.',
  'أخرج الكلمات فقط: بلا مقدّمةٍ ولا خاتمةٍ ولا ملاحظاتٍ ولا شرحٍ ولا علامات ترقيم ولا أرقام آيات، ولا تذكر أنك نسخت حرفيًا.',
].join(' ');

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * نصُّ ما كتبه النموذج: من خطواتٍ (Interactions) أو مرشّحين (generateContent).
 * ويُنظَّف مما ليس تلاوة: السياج، وكل ما بين قوسين («ملاحظة: …»)، والمقدّمة قبل النقطتين («فيما يلي ما قاله القارئ:»).
 * جُرّب Gemini على تلاوةٍ بأخطاءٍ متعمّدة فنسخها حرفيًّا بأخطائها (هذا المطلوب)، لكنه غلّفها بمقدّمةٍ وملاحظةٍ ختامية؛
 * ولو دخلت هذه في المقارنة لعُدّت كلماتٍ زائدة فقيل «أعد» لقراءةٍ سليمة. والقرآن لا نقطتين فيه ولا أقواس.
 */
export const textOf = (j) => {
  const steps = (j?.steps || []).filter((x) => x?.type === 'model_output').flatMap((x) => x.content || []);
  const parts = steps.length ? steps : (j?.candidates?.[0]?.content?.parts || []);
  let t = parts.map((x) => (typeof x === 'string' ? x : x?.text || '')).join(' ') || String(j?.output_text || '');
  t = t.replace(/```[a-z]*/gi, ' ').replace(/[(（][^)）]*[)）]/g, ' ');
  if (t.includes(':')) t = t.slice(t.indexOf(':') + 1);
  return t.replace(/[.,،؛;!?؟]/g, ' ').replace(/\s+/g, ' ').trim();
};

/** خطأ الخدمة: رمزها وسطرٌ من رسالتها للتشخيص، بعد حجب المفتاح وقصّها. فلا يُعمى عن سبب الفشل ولا يخرج السرّ. */
const failure = async (res, key, trail = '') => {
  if (!res) { const e0 = new Error('asr_0'); e0.status = 0; e0.detail = trail; return e0; }
  const e = new Error(`asr_${res?.status ?? 0}`);
  e.status = res?.status ?? 0;
  let d = '';
  try { d = String(await res.text()); } catch { /* بلا جسم */ }
  e.detail = `${trail} ${d}`.split(key).join('[مفتاح]').replace(/AIza[\w-]+/g, '[مفتاح]').replace(/\s+/g, ' ').trim().slice(0, 240);
  return e;
};

/** نماذج احتياطية تُجرَّب إن ازدحم الأول أو حُدّت حصّته (ASR_FALLBACKS لتغييرها دون نشر): 503 «gemini-4-hydrogen مزدحم» حصلت فعلًا. */
const fallbacks = (env = process.env) => String(env.ASR_FALLBACKS ?? 'gemini-3.8-flash,gemini-4-carbon').split(',').map((x) => x.trim()).filter((x) => /^[\w.-]+$/.test(x));

/**
 * يُنادى Gemini بواجهة Interactions (الموصى بها لنماذج Gemini 4 بحسب وثائق Google). فإن ازدحم النموذج (٥٠٣) أو فشل (٥٠٠) أو
 * حُدّت حصّته (٤٢٩) أو لم يوجد لهذا المفتاح (٤٠٤) أو رُفض الطلب (٤٠٠) جُرِّب التالي من النماذج الاحتياطية، وفي آخر المطاف
 * generateContent بالنموذج الأول. أما المفتاح (٤٠١/٤٠٣) فلا يصلحه نموذجٌ آخر. وكلّها في ميزانيةٍ واحدة تحت مهلة دالة Netlify
 * (عشر ثوانٍ). و`trail` يجمع رمز كل محاولة ليُعرف في «تجربة» أين انكسر الطلب.
 *
 * وما رُفض فعلًا (وثائق Gemini 4): `thinking_level: minimal` (المدعوم low وmedium وhigh وxhigh) فيُرسل low؛ ومعاملات
 * temperature وtop_p وtop_k أُزيلت فلا تُرسل. وتكفي ميزانيةُ رموزٍ واسعة لأن التفكير يُحسب منها فلا يُقطع النسخ.
 */
export const transcribe = async (cfg, wavBytes, fetchFn = fetch, env = process.env) => {
  const t0 = Date.now(), budget = 9000;
  const left = (cap) => Math.max(1200, Math.min(cap, budget - (Date.now() - t0)));
  const audio = Buffer.from(wavBytes).toString('base64');
  const headers = { 'x-goog-api-key': cfg.key, 'content-type': 'application/json' };
  const ask = 'اكتب ما قاله القارئ في هذا المقطع حرفيًّا.';
  const bare = cfg.model.replace(/^models\//, '');
  const trail = [];

  const interactions = (model, extra, cap) => fetchFn(`${BASE}/interactions`, {
    method: 'POST',
    headers: { ...headers, ...extra },
    body: JSON.stringify({
      model,
      system_instruction: GEMINI_RULES,
      input: [{ type: 'text', text: ask }, { type: 'audio', data: audio, mime_type: 'audio/wav' }],
      generation_config: { max_output_tokens: 2000, thinking_level: 'low' },
    }),
    signal: AbortSignal.timeout(left(cap)),
  }).catch(() => null);

  let last = null;
  const models = [bare, ...fallbacks(env).filter((m) => m !== bare)];
  for (const [i, model] of models.entries()) {
    const short = model.replace(/^gemini-/, '');
    let res = await interactions(model, {}, i === 0 ? 5000 : 3500);
    trail.push(`${short}:${res ? res.status : 't/o'}`);
    // الأول وحده: ٤٠٠ قد يكون لغياب ترويسة الإصدار الموثّقة في أمثلة الصوت، فتُجرَّب
    if (i === 0 && res?.status === 400) {
      res = await interactions(model, { 'api-revision': '2026-05-20' }, 3000);
      trail.push(`${short}+rev:${res ? res.status : 't/o'}`);
    }
    if (res?.ok) return textOf(await res.json());
    last = res;
    if (res && [401, 403].includes(res.status)) throw await failure(res, cfg.key, trail.join(' '));   // المفتاح: لا ينفع غيرُه
    if (Date.now() - t0 > budget - 1500) break;
  }

  const res = await fetchFn(`${BASE}/models/${encodeURIComponent(bare)}:generateContent`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: GEMINI_RULES }] },
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'audio/wav', data: audio } }, { text: ask }] }],
      generationConfig: { maxOutputTokens: 2000 },
    }),
    signal: AbortSignal.timeout(left(3000)),
  }).catch(() => null);
  trail.push(`G:${res ? res.status : 't/o'}`);
  if (res?.ok) return textOf(await res.json());
  throw await failure(res || last, cfg.key, trail.join(' '));
};

/** حدّ استعمالٍ لكل مستخدم: مئةٌ وخمسون مقطعًا في الخمس دقائق. القراءةُ الطويلة المتواصلة تُنتج مقطعًا كل ٥–٨ ثوانٍ (٦٠ فأكثر)، والحدُّ القديم (٥٠) كان يرمي مقاطعها بصمتٍ فيقف التسميع. في ذاكرة النسخة فيكفي ردعًا لا حسابًا. */
const hits = new Map();
export const asrThrottled = (uid, now = Date.now()) => {
  const win = (hits.get(uid) || []).filter((t) => now - t < 300000);
  if (win.length >= 150) { hits.set(uid, win); return true; }
  win.push(now); hits.set(uid, win);
  return false;
};
