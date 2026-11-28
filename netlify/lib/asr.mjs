/**
 * التعرّف على صوت التسميع: يُرسل المقطع إلى خدمةٍ خارجية ويرجع النصّ.
 *
 * المفتاح في إعدادات Netlify (GROQ_API_KEY أو OPENAI_API_KEY) يضعه صاحب التطبيق بنفسه: لا في الشيفرة ولا في
 * المحادثة، ولا يخرج من هذا الملفّ، ولا يُطبع ولو في رسالة خطأ. وبلا مفتاحٍ يرجع `asrConfig` فارغًا فيبقى
 * التسميع على تعرّف الجوال.
 *
 * ولا نرسل «prompt» بنصّ الآية: يميل النموذج حينها إلى تكميل ما قيل بما أُعطيناه فيخفي الخطأ الذي نبحث عنه.
 */

/** حدّ المقطع: ١٢ ثانية كحدٍّ أقصى من الواجهة (~٥١٢ ك.ب بـ base64) وهامشٌ فوقها. */
export const ASR_MAX_B64 = 1_000_000;

export const asrConfig = (env = process.env) => {
  if (env.GROQ_API_KEY) {
    return { provider: 'groq', url: 'https://api.groq.com/openai/v1/audio/transcriptions', key: env.GROQ_API_KEY, model: env.ASR_MODEL || 'whisper-large-v3' };
  }
  if (env.OPENAI_API_KEY) {
    return { provider: 'openai', url: 'https://api.openai.com/v1/audio/transcriptions', key: env.OPENAI_API_KEY, model: env.ASR_MODEL || 'whisper-1' };
  }
  return null;
};

/** مقطعٌ صوتيٌّ سليم الرأس؟ (WAV بـ16 بت، أحاديّ، ١٦ ألفًا): ما عداه لا نرسله لخدمةٍ مدفوعة. */
export const validWav = (bytes) => {
  if (!bytes || bytes.length < 44 + 3200 || bytes.length > 44 + 32000 * 40) return false;
  const t = (o, s) => String.fromCharCode(...bytes.slice(o, o + s.length)) === s;
  return t(0, 'RIFF') && t(8, 'WAVE') && bytes[22] === 1 && bytes[24] === 0x80 && bytes[25] === 0x3e && bytes[34] === 16;
};

export const transcribe = async (cfg, wavBytes, fetchFn = fetch) => {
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
