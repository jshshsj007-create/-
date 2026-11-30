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
  return key ? { provider: 'gemini', key, model: clean(env.ASR_MODEL) || 'gemini-flash-latest' } : null;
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
  'أخرج الكلمات فقط، بلا شرحٍ ولا علامات ترقيم ولا أرقام آيات.',
].join(' ');

export const transcribe = async (cfg, wavBytes, fetchFn = fetch) => {
  // تسع ثوانٍ لا أكثر: مهلة دالة Netlify عشر، فما تأخّر يفشل بنظافةٍ فيُعاد المقطع، لا بقطعٍ غامض
  const res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': cfg.key, 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: GEMINI_RULES }] },
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'audio/wav', data: Buffer.from(wavBytes).toString('base64') } }, { text: 'اكتب ما قاله القارئ في هذا المقطع حرفيًّا.' }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 400 },
    }),
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) { const e = new Error(`asr_${res.status}`); e.status = res.status; throw e; }
  const j = await res.json();
  const text = (j?.candidates?.[0]?.content?.parts || []).map((x) => x?.text || '').join(' ');
  // يلفّ النموذج جوابه أحيانًا بسياجٍ markdown: ما يهمّنا الكلمات وحدها
  return text.replace(/```[a-z]*/gi, ' ').replace(/\s+/g, ' ').trim();
};

/** حدّ استعمالٍ لكل مستخدم: خمسون مقطعًا في الخمس دقائق (جلسةٌ كاملة بضعة عشر). في ذاكرة النسخة فيكفي ردعًا لا حسابًا. */
const hits = new Map();
export const asrThrottled = (uid, now = Date.now()) => {
  const win = (hits.get(uid) || []).filter((t) => now - t < 300000);
  if (win.length >= 50) { hits.set(uid, win); return true; }
  win.push(now); hits.set(uid, win);
  return false;
};
