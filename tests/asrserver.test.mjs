/** التعرّف على الصوت في الخادم: من يستعمله، وما يُرسل للخدمة الخارجية، وأن المفتاح لا يخرج. */
import handler from './build/state.bundle.mjs';
const call = async (body) => {
  const r = await handler(new Request('http://x.test/.netlify/functions/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  return { status: r.status, body: await r.json() };
};
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log('  ✓ ' + name); } else { bad++; console.log('  ✗ ' + name, extra); } };
const KEY = 'sk-test-SECRET-123';

const wav = (secs = 1) => {
  const n = 16000 * secs, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b.toString('base64');
};

const admin = { id: 'a', name: 'المدير', username: 'admin', password: 'pw-admin', role: 'مدير', permissions: [] };
let r = await call({ op: 'init', user: admin, data: {
  currentYear: '1448', currentTerm: 'الأول', years: ['1448'], terms: ['الأول'], faidAccounts: [], programs: [], students: [], guardians: [], trips: [],
  khayr: { students: [{ id: 'k9', name: 'فهد', userId: 'u9', wird: { review: 20, tathbit: 0, hifz: 2 } }], sessions: [] },
} });
const adminTok = r.body.token;
r = await call({ op: 'pull', token: adminTok, sinceRev: 0 });
const d = r.body.data; const rev = r.body.rev;
d.users = [...d.users,
  { id: 'u9', name: 'فهد', username: 'fahd', password: 'pw9', role: 'مسجل حضور', permissions: [], status: 'نشط' },
  { id: 'u3', name: 'نورة', username: 'noura', password: 'pw3', role: 'مسجل حضور', permissions: [], status: 'نشط' }];
await call({ op: 'push', token: adminTok, baseRev: rev, data: d });
const login = async (u, p) => (await call({ op: 'login', username: u, password: p })).body.token;
const fahd = await login('fahd', 'pw9'), noura = await login('noura', 'pw3');

// بلا مفتاح
delete process.env.GROQ_API_KEY; delete process.env.OPENAI_API_KEY;
r = await call({ op: 'asr_info', token: fahd });
check('بلا مفتاح: الخدمة معطّلة فيبقى التسميع على الجوال', r.status === 200 && r.body.enabled === false);
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('بلا مفتاح: asr ترجع ٥٠٣', r.status === 503);

// مع مفتاح، والخدمة الخارجية مزيّفة
process.env.GROQ_API_KEY = KEY;
const sent = [];
let mode = 'ok';
globalThis.fetch = async (url, init) => {
  sent.push({ url: String(url), auth: init.headers?.authorization, hdr: init.headers || {}, method: init.method || 'GET', form: init.body });
  if (mode === 'fail') return new Response(JSON.stringify({ error: { message: `bad key ${KEY}` } }), { status: 401 });
  return new Response(JSON.stringify({ text: 'قل هو الله أحد' }), { status: 200 });
};
r = await call({ op: 'asr_info', token: fahd });
check('مع مفتاح: مفعّلة', r.body.enabled === true);
r = await call({ op: 'asr_info', token: noura });
check('من لا شأن له بالتسميع: ممنوع', r.status === 403);
r = await call({ op: 'asr', token: noura, audio: wav() });
check('وكذلك asr ممنوعة عليه ولا تُستدعى الخدمة', r.status === 403 && sent.length === 0);
r = await call({ op: 'asr', audio: wav() });
check('بلا توكن: ٤٠١', r.status === 401);

r = await call({ op: 'asr', token: fahd, audio: wav() });
check('طالبٌ مربوط: يرجع النص', r.status === 200 && r.body.text === 'قل هو الله أحد', JSON.stringify(r.body));
const s = sent[0];
check('يُرسل إلى Groq بالمفتاح في الترويسة فقط', s.url.includes('api.groq.com') && s.auth === `Bearer ${KEY}`);
check('بالعربية، بلا prompt (لا نوجّه النموذج بنصٍّ يكمّل به)', s.form.get('language') === 'ar' && !s.form.has('prompt') && s.form.get('model') === 'whisper-large-v3' && s.form.get('temperature') === '0');
check('وفيه ملفٌّ صوتي', s.form.get('file') instanceof Blob);
check('الرد لا يحمل المفتاح', !JSON.stringify(r.body).includes(KEY));

const n0 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: Buffer.from('ليس صوتًا ' + 'x'.repeat(40000)).toString('base64') });
check('ما ليس WAV سليمًا يُرفض قبل الدفع', r.status === 400 && sent.length === n0);
r = await call({ op: 'asr', token: fahd, audio: wav(0.05) });
check('مقطعٌ أقصر من ٠٫١ث يُرفض', r.status === 400 && sent.length === n0);
r = await call({ op: 'asr', token: fahd, audio: 'A'.repeat(1_100_000) });
check('أكبر من الحدّ يُرفض', r.status === 400 && sent.length === n0);

mode = 'fail';
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('فشل الخدمة: ٥٠٢، ولا يخرج المفتاح ولا رسالتها', r.status === 502 && !JSON.stringify(r.body).includes(KEY) && !JSON.stringify(r.body).includes('bad key'), JSON.stringify(r.body));
mode = 'ok';

// OpenAI حين لا يوجد Groq
delete process.env.GROQ_API_KEY; process.env.OPENAI_API_KEY = 'sk-openai-xyz';
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('OpenAI بديلًا إن لم يوجد مفتاح Groq', r.status === 200 && sent.at(-1).url.includes('api.openai.com') && sent.at(-1).form.get('model') === 'whisper-1');
delete process.env.OPENAI_API_KEY; process.env.GROQ_API_KEY = KEY;

// الخادم الخاص بنموذج القرآن: له الأولوية على الخدمات العامّة
process.env.ASR_URL = 'https://x-faid.hf.space/'; process.env.ASR_TOKEN = 'svc-secret-9'; process.env.GROQ_API_KEY = KEY;
const n1 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: wav() });
const sv = sent[n1];
check('ASR_URL له الأولوية على Groq، ويُنادى /transcribe', r.status === 200 && sv && sv.url === 'https://x-faid.hf.space/transcribe', JSON.stringify(sent.slice(n1).map((x) => x.url)));
check('بالسرّ في ترويسةٍ مخصّصة وجسمٍ خام (لا مفتاح Groq)', sv.hdr['x-asr-token'] === 'svc-secret-9' && !JSON.stringify(sv.hdr).includes(KEY) && Buffer.isBuffer(Buffer.from(sv.form)) && sv.hdr['content-type'] === 'audio/wav');
r = await call({ op: 'asr_info', token: fahd });
await new Promise((res) => setTimeout(res, 20));
check('asr_info يوقظ الخادم النائم بنداءٍ على الجذر', sent.some((x) => x.url === 'https://x-faid.hf.space/' && x.method === 'GET'));
mode = 'fail';
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('فشل الخادم الخاص: ٥٠٢ ولا يخرج السرّ', r.status === 502 && !JSON.stringify(r.body).includes('svc-secret-9'));
mode = 'ok';
delete process.env.ASR_URL; delete process.env.ASR_TOKEN;

// قيمٌ ملصوقةٌ بفراغ أو بالعربية
process.env.ASR_URL = '  https://y-faid.hf.space/transcribe \n'; process.env.ASR_TOKEN = ' tok-abc \n'; delete process.env.GROQ_API_KEY;
const n2 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('فراغٌ وسطرٌ جديد حول القيم يُقصّان، والعنوان بـ/transcribe لا يتكرّر', r.status === 200 && sent[n2].url === 'https://y-faid.hf.space/transcribe' && sent[n2].hdr['x-asr-token'] === 'tok-abc', JSON.stringify(sent[n2]?.url));
process.env.ASR_TOKEN = 'كلمة-عربية';
r = await call({ op: 'asr_info', token: fahd });
check('سرٌّ بالعربية لا يصلح ترويسةً: غير مفعّل فيبقى «سريع»', r.body.enabled === false);
process.env.ASR_TOKEN = 'tok-abc'; process.env.ASR_URL = 'faid.hf.space';
r = await call({ op: 'asr_info', token: fahd });
check('عنوانٌ بلا https: غير مفعّل', r.body.enabled === false);
delete process.env.ASR_URL; delete process.env.ASR_TOKEN; process.env.GROQ_API_KEY = KEY;

// Gemini: يُنادى بالمفتاح في ترويسةٍ لا في العنوان، ويُرسل الصوت base64، والتعليمات تمنع التكميل، ولا يُرسل نصّ الآية
delete process.env.GROQ_API_KEY; process.env.GEMINI_API_KEY = ' gem-key-777 \n';
const gemBody = { candidates: [{ content: { parts: [{ text: '```\nذلك الكتاب لا ريب فيه\n```' }] } }] };
const realFetch2 = globalThis.fetch;
globalThis.fetch = async (url, init) => { sent.push({ url: String(url), hdr: init.headers || {}, method: init.method || 'GET', form: init.body }); return mode === 'fail' ? new Response('{"error":{"message":"gem-key-777 quota"}}', { status: 500 }) : mode === 'limit' ? new Response('{}', { status: 429 }) : new Response(JSON.stringify(gemBody), { status: 200 }); };
const n3 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: wav() });
const gm = sent[n3] || {}; const gb = JSON.parse(gm.form || '{}');
check('Gemini: يرجع النص بلا سياج markdown', r.status === 200 && r.body.text === 'ذلك الكتاب لا ريب فيه', JSON.stringify(r.body));
check('Gemini: المفتاح في ترويسة x-goog-api-key لا في العنوان', gm.url?.includes('generativelanguage.googleapis.com') && gm.url.includes('gemini-flash-latest:generateContent') && !gm.url.includes('gem-key') && gm.hdr['x-goog-api-key'] === 'gem-key-777');
check('Gemini: الصوت WAV بـbase64، والحرارة صفر', gb.contents?.[0]?.parts?.[0]?.inline_data?.mime_type === 'audio/wav' && gb.contents[0].parts[0].inline_data.data.length > 1000 && gb.generationConfig.temperature === 0);
check('Gemini: التعليمات تمنع التكميل ولا تحمل نصّ آيةٍ', /لا تكمل آيةً/.test(gb.systemInstruction.parts[0].text) && !/الكتاب لا ريب/.test(JSON.stringify(gb)));
mode = 'limit';
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('حصّة Gemini المجانية: ٤٢٩ يفهمها التطبيق (أبطئ)', r.status === 429);
mode = 'fail';
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('فشل Gemini: ٥٠٢ ولا يخرج المفتاح ولا رسالته', r.status === 502 && !JSON.stringify(r.body).includes('gem-key') && !JSON.stringify(r.body).includes('quota'));
mode = 'ok';
globalThis.fetch = realFetch2; delete process.env.GEMINI_API_KEY; process.env.GROQ_API_KEY = KEY;

// حدّ الاستعمال
let last = 0;
for (let i = 0; i < 60 && last !== 429; i++) last = (await call({ op: 'asr', token: fahd, audio: wav() })).status;
check('الإفراط يُوقَف بـ٤٢٩', last === 429);

console.log(`\n${bad ? '❌' : '✅'} ${ok} اختبارًا للتعرّف على الصوت في الخادم${bad ? ` (${bad} فشلت)` : ''}\n`);
if (bad) process.exit(1);
