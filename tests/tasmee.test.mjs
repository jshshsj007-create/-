/**
 * التسميع اليومي: المقارنة بنصّ المصحف الحقيقي (public/quran.json).
 * المقارنة هي التي تقول «أعد»، فخطؤها يظلم طالبًا أو يُمرّر خطأً — يُقفل بأخطاءٍ حقيقية لا مفتعلة.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { norm, sim, wordsOf, judge, advance, locateStart, looksLikeNoise, trimLead, setVocab, LEVELS } from '../src/tasmee.js';

const quran = JSON.parse(fs.readFileSync(new URL('../public/quran.json', import.meta.url), 'utf8'));
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ✓ ' + name); };

const words = (s, a, b) => wordsOf(quran, s, a, b);
const said = (s, a, b) => words(s, a, b).map((x) => x.w).join(' ');   // ما يسمعه التعرّف لو قرأ صحيحًا
const stat = (r) => r.status.join(',');

test('النصّ سليم: ١١٤ سورة و٦٢٣٦ آية، وأعداد آياتٍ معروفة', () => {
  assert.equal(quran.s.length, 114);
  assert.equal(quran.s.reduce((a, x) => a + x.length, 0), 6236);
  assert.deepEqual([1, 2, 112, 114].map((n) => quran.s[n - 1].length), [7, 286, 4, 6]);
  assert.ok(!quran.s[1][0].startsWith(quran.bsm), 'البسملة ليست من أول آية البقرة');
  assert.ok(quran.s[0][0].startsWith('بِسْمِ'), 'وهي آية الفاتحة الأولى');
});

test('توحيد الإملاء: بلا تشكيل ولا علامات، وصورٌ واحدة للهمزة والتاء المربوطة والياء', () => {
  assert.equal(norm('ٱلرَّحْمَٰنِ'), 'الرحمن');
  assert.equal(norm('أَحَدٌ ۚ'), 'احد');
  assert.equal(norm('رَحْمَةً'), 'رحمه');
  assert.equal(norm('عَلَىٰ'), 'علي');
  assert.equal(norm('مُؤْمِنِين'), 'مومنين');
});

test('الإخلاص مقروءةً صحيحة: كل كلمةٍ ok والمدى مكتمل', () => {
  const E = words(112, 1, 4);
  const r = judge(E, said(112, 1, 4), { final: true });
  assert.equal(r.done, true);
  assert.equal(r.firstBad, -1);
  assert.equal(r.ok, E.length);
});

test('الفاتحة كاملةً، والبقرة آيتان: صحيحة', () => {
  for (const [s, a, b] of [[1, 1, 7], [2, 255, 255], [36, 1, 12]]) {
    const E = words(s, a, b);
    assert.equal(judge(E, said(s, a, b), { final: true }).done, true, `${s}:${a}-${b}`);
  }
});

test('إملاءُ التعرّف يختلف عن المصحف: همزةٌ وتاءٌ مربوطة وألفٌ مقصورة — تُقبل', () => {
  const E = words(112, 1, 4);
  const heard = 'قل هو الله أحد الله الصمد لم يلد ولم يولد ولم يكن له كفوا أحد';
  assert.equal(judge(E, heard, { final: true }).done, true);
  const E2 = words(1, 1, 7);
  assert.equal(judge(E2, 'بسم الله الرحمان الرحيم الحمد لله رب العالمين الرحمن الرحيم مالك يوم الدين اياك نعبد واياك نستعين اهدنا الصراط المستقيم صراط الذين انعمت عليهم غير المغضوب عليهم ولا الضالين', { final: true }).done, true);
});

test('كلمتان مُلصقتان أو كلمةٌ مفصولة في نصّ التعرّف: تُقبل', () => {
  const E = words(112, 1, 4);
  assert.equal(judge(E, 'قل هوالله احد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد', { final: true }).done, true, 'لصق');
  assert.equal(judge(E, 'قل هو الله احد الله ال صمد لم يلد ولم يولد ولم يكن له كفوا احد', { final: true }).done, true, 'فصل');
});

test('كلمةٌ ناقصة: تُعلَّم missing بعينها ولا يُحكم على غيرها', () => {
  const E = words(112, 1, 4);
  const heard = said(112, 1, 4).replace(' الصمد', '');
  const r = judge(E, heard, { final: true });
  assert.equal(r.done, false);
  assert.equal(E[r.firstBad].w, 'الصمد');
  assert.equal(r.status[r.firstBad], 'missing');
  assert.equal(r.ok, E.length - 1);
});

test('كلمةٌ مبدَّلة: «يلد» مكان «يولد» تُعلَّم wrong', () => {
  const E = words(112, 3, 3);
  const r = judge(E, 'لم يلد ولم يلد', { final: true });
  assert.equal(E[r.firstBad].w, 'يولد');
  assert.equal(r.status[r.firstBad], 'wrong');
});

test('آيةٌ مقفوزٌ عنها: كلماتها كلها ناقصة، وما قبلها وبعدها صحيح', () => {
  const E = words(112, 1, 4);
  const heard = `${said(112, 1, 1)} ${said(112, 3, 4)}`;
  const r = judge(E, heard, { final: true });
  const skipped = E.map((x, i) => (x.ayah === 2 ? r.status[i] : null)).filter(Boolean);
  assert.ok(skipped.every((s) => s === 'missing'), stat(r));
  assert.ok(E.every((x, i) => x.ayah === 2 || r.status[i] === 'ok'));
});

test('لم يُكمل بعد: ما لم يصل إليه الكلام pending لا missing، فلا يُقال «أعد» لمن لم ينتهِ', () => {
  const E = words(112, 1, 4);
  const r = judge(E, said(112, 1, 2), { final: false });
  assert.equal(r.firstBad, -1);
  assert.equal(r.done, false);
  assert.ok(r.status.slice(-6).every((s) => s === 'pending'), stat(r));
  // فإن انتهى الكلام صار ما بقي ناقصًا
  assert.ok(judge(E, said(112, 1, 2), { final: true }).status.slice(-6).every((s) => s === 'missing'));
});

test('تردّدٌ وتكرار وكلماتٌ زائدة: لا تضرّ ما دام الصحيح كله حاضرًا', () => {
  const E = words(112, 1, 4);
  const heard = 'اه قل قل هو الله احد الله الله الصمد ثم لم يلد ولم يولد ولم يكن له كفوا احد';
  assert.equal(judge(E, heard, { final: true }).done, true);
});

test('حرفان متقاربان («الصمد» تُسمع «السمد»): يُقبل في العادي ويُرفض في الصارم', () => {
  const E = words(112, 2, 2);
  assert.equal(judge(E, 'الله السمد', { level: 'normal', final: true }).done, true);
  assert.equal(judge(E, 'الله السمد', { level: 'strict', final: true }).done, false);
});

test('وكلمةٌ بحرفين مختلفين (غير متقاربين) لا تُقبل في العادي', () => {
  const E = words(112, 1, 1);
  const r = judge(E, 'قل هو الله احمق', { final: true });
  assert.equal(r.status[3], 'wrong');
});

test('الكلمات القصيرة لا تُسامَح: «لم» تُسمع «لن» خطأ', () => {
  const E = words(112, 3, 3);
  const r = judge(E, 'لن يلد ولم يولد', { final: true });
  assert.equal(E[r.firstBad].w, 'لم');
});

test('سورةٌ أخرى كلها: لا تمرّ مهما قُرّبت الصرامة', () => {
  const E = words(112, 1, 4);
  for (const level of Object.keys(LEVELS)) {
    const r = judge(E, said(114, 1, 6), { level, final: true });
    assert.equal(r.done, false, level);
    assert.ok(r.ok < E.length / 3, `${level}: ${r.ok}`);
  }
});

test('فواتح السور: «الم» تُقبل مكتوبةً وتُقبل منطوقةً «الف لام ميم»', () => {
  const E = words(2, 1, 2);
  assert.equal(judge(E, `الم ${said(2, 2, 2)}`, { final: true }).done, true);
  assert.equal(judge(E, `الف لام ميم ${said(2, 2, 2)}`, { final: true }).done, true);
});

test('مدًى طويل (آية الكرسي وسورة يس كلها): صحيحة بلا خطأ كاذب، وكلمةٌ واحدة ناقصة تُكتشف', () => {
  const E = words(36, 1, 83);
  const full = said(36, 1, 83);
  assert.equal(judge(E, full, { final: true }).done, true);
  const parts = full.split(' ');
  const cut = [...parts.slice(0, 40), ...parts.slice(41)].join(' ');
  const r = judge(E, cut, { final: true });
  assert.equal(r.status.filter((s) => s !== 'ok').length, 1);
  assert.equal(r.firstBad, 40);
});

test('التشابه: كلماتٌ متطابقة 1، ومختلفة قريبةٌ من 0', () => {
  assert.equal(sim('الله', 'الله'), 1);
  assert.ok(sim('الله', 'قمر') < 0.3);
  assert.ok(sim('الصمد', 'السمد') > 0.85);
});

/* ---- الجلسة: «أعد» لا تُقال قبل أوانها، والمؤشّر لا يرجع ---- */

test('الجلسة: الصحيح يتقدّم بالمؤشّر، وخطأٌ لم يتجاوزه الكلام لا يُعلَن بعد', () => {
  const E = words(112, 1, 4);
  const a = advance(E, 0, 'قل هو الله احد', { final: false });
  assert.equal(a.bad, -1);
  assert.equal(a.cursor, 4);
  // أخطأ في الكلمة التالية ولم يُكمل: لا نحكم بعد
  const b = advance(E, 4, 'الله الصمت', { final: false });
  assert.equal(b.bad, -1, 'كلمةٌ واحدة بعد الخطأ غير كافية');
});

test('الجلسة: يُعلَن «أعد» إذا تجاوز الكلامُ الخطأ بكلمتين، أو انتهى', () => {
  const E = words(112, 1, 4);
  // «الصمد» مبدّلة بكلمةٍ بعيدة ثم تلتها «لم يلد»
  const c = advance(E, 4, 'الله قمر لم يلد ولم يولد', { final: false });
  assert.equal(c.cursor, 5);
  assert.equal(c.bad, 5);
  assert.equal(E[c.bad].w, 'الصمد');
  // وانتهى الكلام عند الخطأ
  const d = advance(E, 4, 'الله قمر', { final: true });
  assert.equal(d.bad, 5);
});

test('الجلسة: بعد «أعد» يعيد من الكلمة الخاطئة فقط، ويكتمل المدى', () => {
  const E = words(112, 1, 4);
  let cur = 0;
  let r = advance(E, cur, 'قل هو الله احد الله قمر لم يلد ولم يولد', { final: false });
  assert.equal(r.bad, 5);
  cur = r.cursor;                                   // 5: عند «الصمد»
  r = advance(E, cur, 'الصمد لم يلد ولم يولد ولم يكن له كفوا احد', { final: true });
  assert.equal(r.done, true);
  assert.equal(r.cursor, E.length);
});

test('الجلسة: مدًى مكتمل لا يُفتح من جديد', () => {
  const E = words(112, 1, 1);
  assert.equal(advance(E, E.length, 'اي شيء', { final: true }).done, true);
});

test('مدًى أطول من النافذة (سورة الشعراء كلها): يُنجَز على دفعات بالمؤشّر بلا خطأ كاذب', () => {
  const E = words(26, 1, 227);
  assert.ok(E.length > 500);
  const all = E.map((x) => x.w);
  let cursor = 0, guard = 0;
  while (cursor < E.length && guard++ < 50) {
    const heard = all.slice(cursor, cursor + 30).join(' ');
    const r = advance(E, cursor, heard, { final: false });
    assert.equal(r.bad, -1);
    assert.ok(r.cursor >= cursor + 25, `تقدّم المؤشّر: ${cursor} → ${r.cursor}`);
    cursor = r.cursor;
  }
  assert.equal(cursor, E.length);
});

test('قال «صمد» بدل «الله الصمد»: يُقال «أعد» من «الله» دون انتظار كلماتٍ بعدها', () => {
  const E = words(112, 1, 4);
  const r = advance(E, 0, 'قل هو الله احد صمد', { level: 'normal', final: false });
  assert.equal(r.cursor, 4);
  assert.equal(r.bad, 4, 'عند «الله» الثانية');
});

test('انتقل إلى آيةٍ أخرى: «أعد» من حيث توقّف لا انتظارٌ صامت', () => {
  const E = words(112, 1, 4);
  const r = advance(E, 0, 'قل هو الله احد لم يلد ولم يولد', { level: 'normal', final: false });
  assert.equal(r.bad, 4);
  // وقفزٌ بعيدٌ في سورةٍ طويلة: بعد الآية الأولى إلى آيةٍ بعيدة
  const B = words(2, 1, 40);
  const far = said(2, 30, 30);
  const r2 = advance(B, 0, far, { level: 'normal', final: false });
  assert.equal(r2.bad, 0);
});

test('القراءة السليمة لا تُعدّ قفزًا: مقاطع متعدّدة بلا «أعد» كاذب', () => {
  for (const [s, a, b] of [[112, 1, 4], [1, 1, 7], [55, 13, 13], [2, 255, 255], [78, 1, 20]]) {
    const E = words(s, a, b);
    const w = E.map((x) => x.w);
    for (let n = 1; n < w.length; n++) {
      const r = advance(E, 0, w.slice(0, n).join(' '), { level: 'normal', final: false });
      assert.equal(r.bad, -1, `${s}:${a}-${b} عند ${n} كلمة`);
    }
  }
});

test('مقطعٌ منتهٍ (solid): كلمةٌ خاطئة في آخره تُعلَن فورًا، وما سُمع صحيحًا لا يُعلَن', () => {
  const E = words(112, 1, 4);
  // آخر ما سُمع كلمةٌ خاطئة: بلا solid يُنتظر، ومعه يُحكم
  assert.equal(advance(E, 0, 'قل هو الله احد الله القمر', { level: 'normal', final: false }).bad, -1);
  assert.equal(advance(E, 0, 'قل هو الله احد الله القمر', { level: 'normal', final: false, solid: true }).bad, 5);
  // وقراءةٌ سليمةٌ ناقصةٌ من آخرها: لا خطأ
  assert.equal(advance(E, 0, 'قل هو الله احد الله', { level: 'normal', final: false, solid: true }).bad, -1);
});

test('همزة الاستفهام اللاصقة («أالله») تُقبل وقد يكتبها النموذج القرآني', () => {
  const E = words(112, 2, 2);
  assert.equal(advance(E, 0, 'أالله الصمد', { level: 'normal', final: true }).done, true);
});

test('«عمّ يتساءلون» بإملاءات التعرّف المختلفة تُقبل (همزةٌ على ياء أو على السطر، وألف المدّ)', () => {
  const E = words(78, 1, 1);
  for (const h of ['عم يتساءلون', 'عم يتسائلون', 'عم يتسألون', 'عما يتساءلون', 'عمّ يتسالون']) {
    for (const level of ['normal', 'strict']) assert.equal(advance(E, 0, h, { level, final: true }).done, true, `${h} (${level})`);
  }
  // والنموذج القرآني يكتب برسم المصحف: «عما» عنده قراءةٌ أخرى
  assert.equal(advance(E, 0, 'عما يتساءلون', { level: 'normal', final: false, solid: true }).bad, 0);
});

test('بعد قطعٍ منّا: كلماتٌ أسقطها النموذج من آخر المقطع السابق لا يُقال فيها «أعد» (وبعد سكوتٍ منه يُقال)', () => {
  const E = words(112, 1, 4);
  const a = advance(E, 0, 'الله أحد الله الصمد', { level: 'normal', final: false, solid: true, clipped: true });
  assert.equal(a.bad, -1);
  assert.deepEqual(a.doubts, [0, 1]);          // «قل هو» تُراجَع مع الشيخ ولا يُقال فيها أعد
  assert.ok(a.cursor >= 4);
  assert.equal(advance(E, 0, 'الله أحد الله الصمد', { level: 'normal', final: false, solid: true, clipped: false }).bad, 0);
});

test('بعد قطعٍ منّا: ذيلٌ من كلمةٍ أو كلمتين يُلتبس سماعُه لا يُقال فيه «أعد»', () => {
  const E = words(112, 1, 4);
  assert.equal(advance(E, 2, 'الذي', { level: 'normal', final: false, solid: true, clipped: true }).bad, -1);
  assert.equal(advance(E, 2, 'كتاب', { level: 'normal', final: false, solid: true, clipped: true }).bad, 2);   // ما لا يشبهها: خطأ
});

test('المرساة: تُعرف كم كلمةً مسموعةً استُهلكت (لتُقصّ ويتقدّم المؤشّر في القراءة الطويلة)، حتى مع فاتحة السورة', () => {
  const E = words(2, 1, 12);
  const heard = ['الف', 'لام', 'ميم', ...E.slice(1, 40).map((x) => x.w)].join(' ');
  const a = advance(E, 0, heard, { level: 'normal', final: false });
  assert.ok(a.cursor >= 39, `المؤشّر ${a.cursor}`);
  assert.equal(a.hend[0], 3);                    // «الم» = ثلاث كلماتٍ مسموعة
  assert.equal(a.hend[a.cursor - 1], 42);        // آخر كلمةٍ مطابقة = ٤٢ كلمةً خامًا (٣ + ٣٩)
  assert.equal(a.shift, 0);
});

test('بعد إعادة تشغيل تعرّف الجوال قد يضيع ما قيل أثناءها (حتى اثنتي عشرة كلمة): يُمرَّر موضعَ شكٍّ لا «أعد»', () => {
  const E = words(2, 1, 12);
  const heard = E.slice(10, 30).map((x) => x.w).join(' ');
  const a = advance(E, 2, heard, { level: 'normal', final: false, clipped: true, maxGap: 12 });
  assert.equal(a.bad, -1);
  assert.equal(a.doubts.length, 8);
  assert.ok(a.cursor >= 28);
  assert.ok(advance(E, 2, heard, { level: 'normal', final: false, clipped: true }).bad >= 0);   // الحدّ الافتراضي أربع
});

test('كلامٌ خاطئ يتبعه صحيحٌ ليس «بدايةً ضاعت»: يُقال «أعد» (وقع: يُكمَل للطالب جملةٌ لم يقلها)', () => {
  const E = words(2, 1, 12);
  const w = E.map((x) => x.w);
  for (const o of [{ clipped: true, maxGap: 12 }, { clipped: true }]) {
    const wrong2 = advance(E, 0, ['كتاب', 'ربنا', ...w.slice(3, 20)].join(' '), { level: 'normal', final: false, ...o });
    assert.equal(wrong2.bad, 0, 'خطآن في أول الكلام ثم صحيح');
    const wrong4 = advance(E, 0, ['وقال', 'الذين', 'كفروا', 'لهم', ...w.slice(6, 22)].join(' '), { level: 'normal', final: false, ...o });
    assert.equal(wrong4.bad, 0, 'أربع كلماتٍ خاطئة ثم صحيح');
  }
  const lost = advance(E, 0, w.slice(8, 24).join(' '), { level: 'normal', final: false, clipped: true, maxGap: 12 });
  assert.equal(lost.bad, -1, 'ضاع أول الكلام نظيفًا (يبدأ بكلمةٍ صحيحة): يُمرَّر');
});

test('كلمةٌ قصيرة مبدَّلة بما لا يشبهها أبدًا (في ← بالله) خطأٌ يُعلَن، لا التباسُ سماع', () => {
  const E = words(112, 1, 4);
  const heard = 'قل هو الله أحد الله الصمد لم يلد ولم يولد ولم يكن بالله كفوا أحد';   // «له» ← «بالله»... لا: «له» ثلاثة أحرف قصيرة
  const a = advance(E, 0, 'قل هو الله أحد الله الصمد لم يلد ولم يولد ولم يكن كتاب كفوا أحد', { level: 'normal', final: false });
  assert.equal(E[a.bad].w, 'له');
});

test('«عادي»: حرفٌ واحدٌ مغيَّرٌ في كلمةٍ طويلةٍ (٧ أحرفٍ فأكثر) خطأٌ يُعلَن، والإملاءُ الشائع (الرحمان، للمتقين←المتقين) يُقبل', () => {
  const E = words(2, 1, 12);
  const w = E.map((x) => x.w);
  const i = w.findIndex((x) => x.length >= 7);
  const bad = w.slice(0, 12); bad[i] = bad[i].slice(0, 2) + 'ز' + bad[i].slice(3);
  assert.ok(advance(E, 0, bad.join(' '), { level: 'normal', final: true }).bad >= 0, `تغيير حرفٍ في «${w[i]}»`);
  assert.equal(judge(words(1, 1, 7), 'بسم الله الرحمان الرحيم الحمد لله رب العالمين الرحمان الرحيم مالك يوم الدين', { final: false }).status.slice(0, 3).join(), 'ok,ok,ok');
  assert.equal(judge(words(2, 1, 2), 'الم ذلك الكتاب لا ريب فيه هدى المتقين', { final: true }).status[7], 'ok');   // «للمتقين» تُسمع «المتقين»
});

test('مفردات القرآن: كلمةٌ قصيرة بُدّلت بقرآنيةٍ أخرى (لم/لن) خطأ يُعلَن، وهلوسةُ تعرّفٍ لا وجود لها (تاوي) تُمرَّر شكًّا', () => {
  const V = new Set();
  for (let i = 1; i <= quran.s.length; i++) words(i, 1, quran.s[i - 1].length).forEach((w) => V.add(w.w));
  setVocab(V);
  try {
    const E = words(112, 1, 4);
    const o = { level: 'normal', final: true, shortReal: true };
    assert.equal(advance(E, 0, 'قل هو الله أحد الله الصمد لن يلد ولم يولد ولم يكن له كفوا أحد', o).bad, 6, '«لم» ← «لن»');
    assert.equal(advance(E, 0, 'قل هو الله أحد الله الصمد لم يلد ولم يولد ولم يكن له كفوا أحد', o).bad, -1);
    // هلوسةٌ: «تاوي» ليست كلمةً في القرآن وتشبه «تأويل»
    const F = words(12, 6, 6);
    const text = F.map((x) => (x.w === 'تاويل' ? 'تاوي' : x.w)).join(' ');
    assert.equal(advance(F, 0, text, { level: 'normal', final: true }).bad, -1);
    assert.equal(advance(F, 0, text, { level: 'strict', final: true }).bad >= 0, true);
  } finally { setVocab(null); }
});

test('«ألم تَرَ»: المصحف يكتب المجزوم بلا حرف علّته والتعرّف يكتبه (ترى/تري) — إملاءٌ لا خطأ، حتى مع قاعدة الكلمة القصيرة (وقع في الفجر)', () => {
  const V = new Set();
  for (let i = 1; i <= quran.s.length; i++) words(i, 1, quran.s[i - 1].length).forEach((w) => V.add(w.w));
  setVocab(V);
  try {
    const E = words(89, 1, 10);
    const w = E.map((x) => x.w);
    const i = w.indexOf('تر');
    for (const h of ['تر', 'ترى', 'تري', 'ترا']) {
      const t = [...w.slice(i - 6, i), h, ...w.slice(i + 1, i + 4)].join(' ');
      assert.equal(advance(E, i - 6, t, { level: 'normal', final: false, solid: true, shortReal: true }).bad, -1, `سمع «${h}»`);
    }
  } finally { setVocab(null); }
});

test('«عادي»: كلماتٌ يكتبها المصحف بلا حرف علّتها يكتبها التعرّف بإملاء اليوم (المهتدي، الداعي، يكن، ترى) تُقبل، والألف المحذوف في كلمةٍ أخرى (قال/قل) خطأ', () => {
  const E = words(2, 186, 186);
  const w = E.map((x) => x.w);
  const i = w.indexOf('الداع');
  assert.ok(i >= 0);
  const heard = w.slice(); heard[i] = 'الداعي';
  assert.equal(advance(E, 0, heard.join(' '), { level: 'normal', final: true, solid: true }).bad, -1, 'الداع ← الداعي');
  const K = words(8, 53, 53); const kw = K.map((x) => x.w); const j = kw.indexOf('يك');
  kw[j] = 'يكن';
  assert.equal(advance(K, 0, kw.join(' '), { level: 'normal', final: true, solid: true }).bad, -1, 'لم يكُ ← يكن');
  const Q = words(2, 30, 30); const qw = Q.map((x) => x.w); const k = qw.indexOf('قال');
  assert.ok(k >= 0);
  qw[k] = 'قل';
  const V = new Set();
  for (let n = 1; n <= quran.s.length; n++) words(n, 1, quran.s[n - 1].length).forEach((x) => V.add(x.w));
  setVocab(V);
  try { assert.ok(advance(Q, 0, qw.join(' '), { level: 'normal', final: true, solid: true, shortReal: true }).bad >= 0, 'قال ← قل خطأ'); } finally { setVocab(null); }
});

test('«عادي» على حدود المقاطع: آخر كلمةٍ أسقطها النموذج من المقطع السابق (كلمتان) لا «أعد»، وثلاثٌ خطأ؛ وكلمةٌ مكرّرةٌ في المصحف دمجها السامع؛ وهلوسة حروفٍ مفردة ليست كلامًا', () => {
  const E = words(2, 1, 12);
  const w = E.map((x) => x.w);
  const heard = (from, n) => w.slice(from, from + n).join(' ');
  const o = { level: 'normal', final: false, solid: true, edgeGap: 2 };
  assert.equal(advance(E, 5, heard(7, 8), o).bad, -1, 'كلمتان ضاعتا من آخر المقطع السابق');
  assert.ok(advance(E, 5, heard(9, 8), o).bad >= 0, 'ثلاث كلماتٍ ضاعت: يُقال «أعد»');
  assert.ok(advance(E, 5, heard(7, 8), { ...o, edgeGap: 0 }).bad >= 0, 'بلا السماح: «أعد»');
  const F = words(96, 1, 2);   // الذي خلق / خلق الإنسان
  const fw = F.map((x) => x.w);
  const merged = fw.filter((x, i) => !(x === 'خلق' && fw[i - 1] === 'خلق'));
  assert.equal(advance(F, 0, merged.join(' '), { level: 'normal', final: true, solid: true }).bad, -1, 'خلق خلق ← خلق');
  assert.equal(looksLikeNoise(E, 0, 'ن ن ن ن ن ن'), true);
  assert.equal(looksLikeNoise(E, 0, 'الم ذلك الكتاب'), false);
});

test('البداية من منتصف السورة: يُعرف الموضع من أول كلماتٍ ثلاث', () => {
  const E = words(78, 1, 40);
  const at = (a) => E.findIndex((x) => x.ayah === a);
  for (const a of [1, 6, 17, 31, 40]) {
    const r = locateStart(E, said(78, a, Math.min(40, a + 1)));
    assert.equal(r.start, at(a), `آية ${a}`);
  }
  // يبدأ من منتصف آية، وبتردّدٍ في أولها
  const w = said(78, 17, 17).split(' ');
  assert.equal(locateStart(E, w.slice(2).join(' ')).start, at(17) + 2);
  assert.equal(locateStart(E, 'اه ' + w.join(' ')).start, at(17));
  // أقل من ثلاث كلمات: لا يُحسم
  assert.equal(locateStart(E, w.slice(0, 2).join(' ')), null);
  // وتعوّذه قبل القراءة لا يضلّله
  assert.equal(locateStart(E, 'اعوذ بالله من الشيطان الرجيم ' + said(78, 6, 7)).start, at(6));
});

test('لازمةٌ مكرّرة (الرحمن) لا يُحسم بها الموضع من ثلاث كلمات', () => {
  const E = words(55, 1, 78);
  assert.equal(locateStart(E, 'فباي الاء ربكما').ambiguous, true);
});

test('ضجيجٌ أو كلامٌ غريب قصير لا يُحسب خطأً، وكلمةٌ قريبةٌ من المتوقَّع تُحسب', () => {
  const E = words(112, 1, 4);
  assert.equal(looksLikeNoise(E, 4, 'شكرا'), true);
  assert.equal(looksLikeNoise(E, 4, 'شكرا للمشاهده'), true);
  assert.equal(looksLikeNoise(E, 4, ''), true);
  assert.equal(looksLikeNoise(E, 4, 'الصمت'), false, 'قريبةٌ من «الصمد» تُحكم');
  assert.equal(looksLikeNoise(E, 4, 'القمر'), true, 'بعيدةٌ جدًّا: لا نفرّق بينها وبين الضجيج، ويكشفها المقطع التالي (قفزٌ فوقها)');
  assert.equal(looksLikeNoise(E, 4, 'صمد'), false);
  assert.equal(looksLikeNoise(E, 4, 'الله احد لم يلد'), false, 'أكثر من كلمتين: قراءةٌ لا ضجيج');
});

test('«أعد» عن يقين: كلمةٌ قصيرة التصقت بما حولها (هدى) أو سُمعت قريبةً (الشافعي للشفع) تُمرَّر موضعَ شكّ في «عادي»، وتُعلَن في «صارم»', () => {
  const E = words(2, 1, 7);
  const heard = 'ذلك الكتاب لا ريب فيه هنل المتقين الذين يؤمنون بالغيب';
  const start = 1;   // بعد «الم»
  const strict = advance(E, start, heard, { level: 'strict', final: false, solid: true });
  assert.equal(E[strict.bad].w, 'هدي', 'الصارم يقول «أعد» عند «هدى»');
  const normal = advance(E, start, heard, { level: 'normal', final: false, solid: true });
  assert.equal(normal.bad, -1);
  assert.ok(normal.cursor > start + 8, `تجاوزها وتقدّم: ${normal.cursor}`);
  assert.equal(E[normal.doubts[0]].w, 'هدي', 'وسُجّلت موضعَ شكّ لتُراجع');
  // الشافعي للشفع (من جواب Gemini الحقيقي)
  const F = words(89, 1, 5);
  const heardF = 'والفجر وليال عشر والشافعي والوتر والليل';
  assert.ok(advance(F, 0, heardF, { level: 'strict', final: false, solid: true }).bad >= 0);
  assert.equal(advance(F, 0, heardF, { level: 'normal', final: false, solid: true }).bad, -1);
});

test('«أعد» عن يقين: ما هو خطأٌ ظاهر يُعلَن في «عادي» — كلمةٌ طويلةٌ ناقصة أو مبدَّلة بما لا يشبهها، وقفزٌ، وكلمةٌ قصيرةٌ لا يحيط بها كلامٌ صحيح', () => {
  const E = words(2, 1, 7);
  // كلمةٌ طويلةٌ ناقصة: «بالغيب»
  const a = advance(E, 1, 'ذلك الكتاب لا ريب فيه هدى للمتقين الذين يؤمنون ويقيمون الصلاة', { level: 'normal', final: false, solid: true });
  assert.equal(E[a.bad].w, 'بالغيب');
  // كلمةٌ طويلةٌ مبدَّلة بما لا يشبهها: «ينفقون» مكان «يؤمنون»
  const H = words(2, 3, 3);
  const b = advance(H, 0, 'الذين يؤمنون بالغيب ويقيمون الصلاة ومما رزقناهم يؤمنون', { level: 'normal', final: false, solid: true });
  assert.equal(H[b.bad].w, 'ينفقون');
  // كلمةٌ قصيرةٌ في آخر المقطع لا يحيط بها كلامٌ بعدها: تُحكم
  const c = advance(E, 0, 'الم ذلك الكتاب لا ريب فيه هنل', { level: 'normal', final: false, solid: true });
  assert.ok(c.bad >= 0);
});

test('أول كلمةٍ في مقطعٍ جاء بعد قطعٍ منّا لا تُحكم وحدها (قُصّ أولها): «لينذر» سُمعت «نذر»', () => {
  const E = words(18, 1, 6);
  const cursor = E.findIndex((x) => x.w === 'لينذر');
  assert.ok(cursor > 0);
  // بترت الكلمةُ كلُّها (لا سُمع منها شيء): بلا تحوّط تُحسب ناقصةً فيُقال «أعد»
  const plain = advance(E, cursor, 'باسا شديدا من لدنه ويبشر المؤمنين', { level: 'normal', final: false, solid: true });
  assert.equal(E[plain.bad].w, 'لينذر');
  // وإن سُمع منها طرفها («نذر») فتُمرَّر موضعَ شكّ في «عادي» أصلًا
  assert.equal(advance(E, cursor, 'نذر باسا شديدا من لدنه ويبشر المؤمنين', { level: 'normal', final: false, solid: true }).bad, -1);
  const clipped = advance(E, cursor, 'باسا شديدا من لدنه ويبشر المؤمنين', { level: 'normal', final: false, solid: true, clipped: true });
  assert.equal(clipped.bad, -1);
  assert.ok(clipped.cursor > cursor + 4, `تقدّم: ${clipped.cursor - cursor}`);
  // وهو لا يُخفي القفز الحقيقي: كلمةٌ بعيدةٌ عن موضعه لا تُمرَّر
  const jump = advance(E, cursor, 'والذين يؤمنون بالله ورسله', { level: 'normal', final: false, solid: true, clipped: true });
  assert.ok(jump.bad >= 0 || jump.cursor === cursor);
});

test('الأداء: مقارنة نافذة كاملة بسرعة (أقل من ٣٠٠ م.ث)', () => {
  const E = words(2, 255, 286);
  const t = Date.now();
  advance(E, 0, E.slice(0, 70).map((x) => x.w).join(' '), { final: false });
  assert.ok(Date.now() - t < 300, `${Date.now() - t}ms`);
});

console.log(`\n✅ ${passed} اختبارًا للتسميع اليومي\n`);
