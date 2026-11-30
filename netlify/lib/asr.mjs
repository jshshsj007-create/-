/**
 * التعرّف على صوت التسميع: يُرسل المقطع إلى خدمةٍ خارجية ويرجع النصّ.
 *
 * الأفضل: خادمنا الصغير بنموذج القرآن (asr-service/، صورة Docker تُستضاف حيث يتيسّر: Hugging Face Spaces لا يشغّل Docker مجانًا) وعنوانه ASR_URL وسرّه ASR_TOKEN.
 * وإلا فخدمةٌ عامّة بمفتاح (GROQ_API_KEY أو OPENAI_API_KEY): أسرع إعدادًا لكنها غير مخصّصة للقرآن فقد تكمّل الآية من عندها.
 * والمفاتيح في إعدادات Netlify يضعها صاحب التطبيق بنفسه: لا في الشيفرة ولا في
 * المحادثة، ولا يخرج من هذا الملفّ، ولا يُطبع ولو في رسالة خطأ. وبلا مفتاحٍ يرجع `asrConfig` فارغًا فيبقى
 * التسميع على تعرّف الجوال.
 *
 * ولا نرسل «prompt» بنصّ الآية: يميل النموذج حينها إلى تكميل ما قيل بما أُعطيناه فيخفي الخطأ الذي نبحث عنه.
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
  const url = clean(env.ASR_URL), token = clean(env.ASR_TOKEN);
  if (/^https?:\/\//.test(url) && token) {
    const base = url.replace(/\/+$/, '').replace(/\/transcribe$/, '');
    return { provider: 'service', url: `${base}/transcribe`, base, key: token };
  }
  // Gemini: يسمع الصوت مباشرةً. اختُبر يدويًّا فكتب ما قيل حرفيًّا بنقصه ولم يكمّل الآية. اسم النموذج قابلٌ للتغيير (ASR_MODEL)
  const gemini = clean(env.GEMINI_API_KEY);
  if (gemini) return { provider: 'gemini', key: gemini, model: clean(env.ASR_MODEL) || 'gemini-flash-latest' };
  const groq = clean(env.GROQ_API_KEY);
  if (groq) return { provider: 'groq', url: 'https://api.groq.com/openai/v1/audio/transcriptions', key: groq, model: clean(env.ASR_MODEL) || 'whisper-large-v3' };
  const openai = clean(env.OPENAI_API_KEY);
  if (openai) return { provider: 'openai', url: 'https://api.openai.com/v1/audio/transcriptions', key: openai, model: clean(env.ASR_MODEL) || 'whisper-1' };
  return null;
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

/** يوقظ الخادم المجّاني إن كان نائمًا (يسهر ساعاتٍ ثم ينام): نداءٌ عند فتح الشاشة فيكون جاهزًا أول مقطع. لا ينتظر ولا يفشل. */
export const wake = (cfg, fetchFn = fetch) => {
  if (cfg?.provider !== 'service') return;
  fetchFn(`${cfg.base}/`, { signal: AbortSignal.timeout(8000) }).catch(() => {});
};

export const transcribe = async (cfg, wavBytes, fetchFn = fetch) => {
  if (cfg.provider === 'service') {
    // تسع ثوانٍ لا أكثر: مهلة دالة Netlify عشر، فالخادمُ النائم (يستيقظ في دقيقة) يفشل بنظافةٍ فيُعاد المقطع، لا بقطعٍ غامض
    // المقطع نفسه جسمًا خامًّا: بلا ترميز إضافيّ ولا ملفٍّ مؤقّت. والنموذج لا يأخذ prompt
    const res = await fetchFn(cfg.url, { method: 'POST', headers: { 'x-asr-token': cfg.key, 'content-type': 'audio/wav' }, body: wavBytes, signal: AbortSignal.timeout(9000) });
    if (!res.ok) { const e = new Error(`asr_${res.status}`); e.status = res.status; throw e; }
    return String((await res.json())?.text || '').trim();
  }
  if (cfg.provider === 'gemini') {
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
    // يلفّ النموذج جوابه أحيانًا بسياجٍ markdown أو بعلامات ترقيم: ما يهمّنا الكلمات وحدها
    return text.replace(/```[a-z]*/gi, ' ').replace(/\s+/g, ' ').trim();
  }
  const fd = new FormData();
  fd.append('file', new Blob([wavBytes], { type: 'audio/wav' }), 'a.wav');
  fd.append('model', cfg.model);
  fd.append('language', 'ar');
  fd.append('response_format', 'json');
  fd.append('temperature', '0');
  const res = await fetchFn(cfg.url, { method: 'POST', headers: { authorization: `Bearer ${cfg.key}` }, body: fd, signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    const e = new Error(`asr_${res.status}`);
    e.status = res.status;
    throw e;
  }
  const j = await res.json();
  return String(j?.text || '').trim();
};

/** حدّ استعمالٍ لكل مستخدم: خمسون مقطعًا في الخمس دقائق (جلسةٌ كاملة بضعة عشر). في ذاكرة النسخة فيكفي ردعًا لا حسابًا. */
const hits = new Map();
export const asrThrottled = (uid, now = Date.now()) => {
  const win = (hits.get(uid) || []).filter((t) => now - t < 300000);
  if (win.length >= 50) { hits.set(uid, win); return true; }
  win.push(now); hits.set(uid, win);
  return false;
};
