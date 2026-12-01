/** التعرّف على صوت التسميع بـ Gemini في الخادم: من يستعمله، وما يُرسَل، وأن المفتاح لا يخرج. */
import handler from './build/state.bundle.mjs';
const call = async (body) => {
  const r = await handler(new Request('http://x.test/.netlify/functions/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  return { status: r.status, body: await r.json() };
};
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log('  ✓ ' + name); } else { bad++; console.log('  ✗ ' + name, extra); } };
const KEY = 'gem-key-SECRET-123';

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
delete process.env.GEMINI_API_KEY;
r = await call({ op: 'asr_info', token: fahd });
check('بلا مفتاح: الخدمة معطّلة فيبقى التسميع على الجوال', r.status === 200 && r.body.enabled === false);
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('بلا مفتاح: asr ترجع ٥٠٣', r.status === 503);

// مع مفتاحٍ ملصوقٍ بفراغ وسطر، وGemini مزيّف
process.env.GEMINI_API_KEY = ` ${KEY} \n`;
const sent = [];
let mode = 'ok';
const interBody = { id: 'i1', status: 'completed', steps: [{ type: 'thought', content: [{ type: 'text', text: 'تفكير لا يُؤخذ' }] }, { type: 'model_output', content: [{ type: 'text', text: '```\nذلك الكتاب لا ريب فيه\n```' }] }] };
const candBody = { candidates: [{ content: { parts: [{ text: 'ذلك الكتاب لا ريب فيه' }] } }] };
globalThis.fetch = async (url, init) => {
  sent.push({ url: String(url), hdr: init.headers || {}, method: init.method || 'GET', body: init.body });
  const inter = String(url).endsWith('/interactions');
  if (mode === 'fail') return new Response(`{"error":{"message":"${KEY} quota"}}`, { status: 500 });
  if (mode === 'limit') return new Response('{}', { status: 429 });
  if (mode === 'busy') return inter && JSON.parse(init.body).model === 'gemini-4-hydrogen' ? new Response('{"error":{"message":"high demand","code":"service_unavailable"}}', { status: 503 }) : new Response(JSON.stringify(interBody), { status: 200 });
  if (mode === 'rev') return inter && !(init.headers || {})['api-revision'] ? new Response('{"error":{"code":"invalid_request"}}', { status: 400 }) : new Response(JSON.stringify(interBody), { status: 200 });
  if (mode === 'old') return inter ? new Response('{}', { status: 400 }) : new Response(JSON.stringify(candBody), { status: 200 });
  return inter ? new Response(JSON.stringify(interBody), { status: 200 }) : new Response(JSON.stringify(candBody), { status: 200 });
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
check('طالبٌ مربوط: يرجع النص بلا سياج markdown', r.status === 200 && r.body.text === 'ذلك الكتاب لا ريب فيه', JSON.stringify(r.body));
const s = sent[0]; const b = JSON.parse(s.body);
check('يُنادى Interactions بالمفتاح (مقصوصًا) في ترويسةٍ لا في العنوان، وبلا ترويسة إصدار أولًا', s.url === 'https://generativelanguage.googleapis.com/v1beta/interactions' && !s.url.includes('gem-key') && s.hdr['x-goog-api-key'] === KEY && !s.hdr['api-revision']);
check('النموذج gemini-4-hydrogen بلا بادئة، والتفكير low (minimal مرفوض في Gemini 4)، ولا temperature', b.model === 'gemini-4-hydrogen' && b.generation_config.thinking_level === 'low' && b.generation_config.max_output_tokens >= 1000 && !('temperature' in b) && !('temperature' in b.generation_config));
check('الصوت جزءٌ type=audio بـbase64 وmime_type، ومعه نصّ الطلب', b.input.some((x) => x.type === 'audio' && x.mime_type === 'audio/wav' && x.data.length > 1000) && b.input.some((x) => x.type === 'text'));
check('التعليمات تمنع التكميل ولا تحمل نصّ آيةٍ', /لا تكمل آيةً/.test(b.system_instruction) && !/الكتاب لا ريب/.test(JSON.stringify(b)));
check('الرد لا يحمل المفتاح', !JSON.stringify(r.body).includes('gem-key'));

const n0 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: Buffer.from('ليس صوتًا ' + 'x'.repeat(40000)).toString('base64') });
check('ما ليس WAV سليمًا يُرفض قبل الإرسال', r.status === 400 && sent.length === n0);
r = await call({ op: 'asr', token: fahd, audio: wav(0.05) });
check('مقطعٌ أقصر من ٠٫١ث يُرفض', r.status === 400 && sent.length === n0);
r = await call({ op: 'asr', token: fahd, audio: 'A'.repeat(1_100_000) });
check('أكبر من الحدّ يُرفض', r.status === 400 && sent.length === n0);

mode = 'old';
const n9 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('رُفضت Interactions في كل النماذج (٤٠٠): يرجع آخرًا إلى generateContent بالنموذج الأول', r.status === 200 && r.body.text === 'ذلك الكتاب لا ريب فيه' && sent.length === n9 + 5 && sent[n9 + 4].url.includes('/models/gemini-4-hydrogen:generateContent'), JSON.stringify(sent.slice(n9).map((x) => x.url)));
mode = 'busy';
const n13 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('ازدحم النموذج (٥٠٣): يجرَّب الاحتياطي ويرجع النص', r.status === 200 && r.body.text === 'ذلك الكتاب لا ريب فيه' && sent.length === n13 + 2 && JSON.parse(sent[n13 + 1].body).model === 'gemini-3.8-flash', JSON.stringify(sent.slice(n13).map((x) => JSON.parse(x.body).model)));
mode = 'rev';
const n12 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('رُفضت بلا ترويسة الإصدار (٤٠٠): تُعاد بها قبل القديمة', r.status === 200 && sent.length === n12 + 2 && sent[n12 + 1].hdr['api-revision'] === '2026-05-20', JSON.stringify(sent.slice(n12).map((x) => x.hdr['api-revision'] || '-')));
mode = 'limit';
const n10 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('حصّة Gemini المجانية في كل النماذج: ٤٢٩ يفهمها التطبيق (أبطئ)', r.status === 429 || (r.status === 502 && r.body.status === 429), JSON.stringify(r.body));
mode = 'fail';
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('فشل Gemini: ٥٠٢ مع رمز الخدمة وسطرٍ من رسالتها، والمفتاح محجوب', r.status === 502 && r.body.status === 500 && /4-hydrogen:500/.test(r.body.detail) && /G:500/.test(r.body.detail) && /quota/.test(r.body.detail) && !JSON.stringify(r.body).includes('gem-key') && /\[مفتاح\]/.test(r.body.detail), JSON.stringify(r.body));
mode = 'ok';

// مفتاحٌ لا يصلح ترويسةً (عربي) أو اسم نموذجٍ مخصّص
process.env.GEMINI_API_KEY = 'مفتاح-عربي';
r = await call({ op: 'asr_info', token: fahd });
check('مفتاحٌ بالعربية لا يصلح ترويسةً: غير مفعّل فيبقى «سريع»', r.body.enabled === false);
process.env.GEMINI_API_KEY = KEY; process.env.ASR_MODEL = 'gemini-custom-9';
const n1 = sent.length;
r = await call({ op: 'asr', token: fahd, audio: wav() });
check('ASR_MODEL يغيّر النموذج دون نشر', r.status === 200 && JSON.parse(sent[n1].body).model === 'gemini-custom-9');
delete process.env.ASR_MODEL;

// حدّ الاستعمال
let last = 0;
for (let i = 0; i < 700 && last !== 429; i++) last = (await call({ op: 'asr', token: fahd, audio: wav() })).status;
check('الإفراط يُوقَف بـ٤٢٩', last === 429);

console.log(`\n${bad ? '❌' : '✅'} ${ok} اختبارًا للتعرّف على الصوت في الخادم${bad ? ` (${bad} فشلت)` : ''}\n`);
if (bad) process.exit(1);
