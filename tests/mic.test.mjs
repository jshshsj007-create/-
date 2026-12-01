/**
 * التقاط الصوت: الدوال الخالصة (التقطيع وتغيير التردّد وترميز WAV).
 * التقطيع يقرّر متى نرسل للنموذج: قطعٌ مبكّر يشطر الكلمة، ومتأخّرٌ يؤخّر «أعد» ثوانيَ.
 */
import assert from 'node:assert/strict';
import { resample, createSegmenter, wavBase64 } from '../src/mic.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ✓ ' + name); };

const RATE = 16000, BLOCK = 4096;
const tone = (sec, amp = 0.2) => Array.from({ length: Math.ceil((sec * RATE) / BLOCK) }, (_, b) => Float32Array.from({ length: BLOCK }, (_, i) => amp * Math.sin((2 * Math.PI * 300 * (b * BLOCK + i)) / RATE)));
const quiet = (sec) => Array.from({ length: Math.ceil((sec * RATE) / BLOCK) }, () => new Float32Array(BLOCK).fill(0.001));
const run = (parts, opts = {}) => {
  const got = [];
  const seg = createSegmenter({ rate: RATE, onSegment: (a) => got.push(a.length / RATE), ...opts });
  parts.flat().forEach((b) => seg.feed(b));
  return { got, seg };
};

test('قراءةٌ متّصلةٌ طويلة بوقفاتٍ قصيرة: لا تعلو أرضيةُ الضجيج فيُحسب الكلامُ صمتًا (وقع: التسميع يقف بعد دقيقة)', () => {
  const parts = [];
  for (let i = 0; i < 40; i++) parts.push(tone(5.5, 0.05), quiet(0.35));   // أربعون مقطعًا، وقفةٌ قصيرةٌ بعد كل منها
  parts.push(quiet(1.5));
  const { got } = run(parts);
  const total = got.reduce((a, b) => a + b, 0);
  assert.ok(got.length >= 38, `قُطعت ${got.length} مقطعًا فقط`);
  assert.ok(total > 40 * 5.2, `ضاع كلامٌ: المجموع ${total.toFixed(0)} ث من ${40 * 5.5}`);
});

test('تغيير التردّد: ٤٨ ألفًا إلى ١٦ ألفًا يحفظ الطول والقيمة الثابتة', () => {
  const x = new Float32Array(48000).fill(0.5);
  const y = resample(x, 48000, 16000);
  assert.equal(y.length, 16000);
  assert.ok(Math.abs(y[100] - 0.5) < 1e-6);
  assert.equal(resample(x, 16000, 16000), x);
  assert.equal(resample(new Float32Array(44100), 44100, 16000).length, 16000);
});

test('كلامٌ بين صمتين: مقطعٌ واحد يشمل الكلام وقليلًا قبله', () => {
  const { got } = run([quiet(1), tone(2), quiet(1.5)]);
  assert.equal(got.length, 1);
  assert.ok(got[0] > 2 && got[0] < 3.6, `طول المقطع ${got[0]}`);
});

test('وقفةٌ قصيرة (أقل من ٠٫٩ث) داخل الكلام لا تقطعه', () => {
  const { got } = run([quiet(0.5), tone(1), quiet(0.5), tone(1), quiet(1.5)]);
  assert.equal(got.length, 1);
});

test('وقفةٌ طويلة تفصل مقطعين', () => {
  const { got } = run([quiet(0.5), tone(1), quiet(1.5), tone(1), quiet(1.5)]);
  assert.equal(got.length, 2);
});

test('نقرةٌ أو سعلةٌ قصيرة (أقل من ٠٫٢٢ث) لا تُرسل للنموذج، وكلمةٌ قصيرة يعيدها الطالب بعد «أعد» تُرسل', () => {
  const blip = (sec) => [Float32Array.from({ length: Math.round(sec * RATE) }, (_, i) => 0.2 * Math.sin(i / 3))];
  assert.equal(run([quiet(0.5), blip(0.1), quiet(1.5)]).got.length, 0);
  assert.equal(run([quiet(0.5), blip(0.3), quiet(1.5)]).got.length, 1);   // كانت «قل» بنحو ٠٫٣ث تُرمى بصمت
});

test('صمتٌ تام لا يُنتج شيئًا', () => {
  assert.equal(run([quiet(5)]).got.length, 0);
});

test('كلامٌ متّصل طويل يُقطع عند وقفةٍ قصيرة بعد ٤ ثوانٍ فيبدأ التحليل والطالب يقرأ', () => {
  const { got } = run([quiet(0.5), tone(5.5), quiet(0.4), tone(3), quiet(1.5)]);
  assert.equal(got.length, 2, JSON.stringify(got));
  assert.ok(got[0] < 7, `${got[0]}`);
});

test('هادئ الصوت (سعة ٠٫٠١) يُسمع ولا يضيع', () => {
  const { got } = run([quiet(0.5), tone(2, 0.01), quiet(1.5)]);
  assert.equal(got.length, 1);
});

test('القطع عند وقفةٍ قصيرة يُعلَّم soft، وعند السكوت silence', () => {
  const reasons = [];
  const seg = createSegmenter({ rate: RATE, onSegment: (a, why) => reasons.push(why) });
  [quiet(0.5), tone(5.5), quiet(0.4), tone(2), quiet(1.5)].flat().forEach((b) => seg.feed(b));
  assert.deepEqual(reasons, ['soft', 'silence']);
});

test('وقفةٌ قصيرة قبل ٤ ثوانٍ لا تقطع', () => {
  assert.equal(run([quiet(0.5), tone(1.5), quiet(0.3), tone(1.5), quiet(1.5)]).got.length, 1);
});

test('كلامٌ متّصل أطول من الحدّ يُقطع قسرًا فلا يتأخّر «أعد» إلى ما لا نهاية', () => {
  const { got } = run([tone(25)], { maxMs: 10000 });
  assert.ok(got.length >= 2, `${got.length}`);
  assert.ok(got.every((s) => s <= 11), JSON.stringify(got));
});

test('بداية الكلمة اللينة بعد وقفة القطع لا تضيع: يبدأ المقطع التالي بنحو ثلث ثانيةٍ مما قبله (وقع: «لينذر» سُمعت «نذر»)', () => {
  const quietOnset = Array.from({ length: 1 }, () => new Float32Array(BLOCK).fill(0.003));   // دون العتبة: تُحسب صمتًا
  const { got } = run([quiet(0.3), tone(5.5), quiet(0.45), quietOnset, tone(2), quiet(1.5)]);
  assert.equal(got.length, 2, JSON.stringify(got));
  assert.ok(got[1] >= 2 + 0.3, `طول المقطع الثاني ${got[1]} يشمل تمهيده`);
});

test('قراءةٌ متّصلةٌ بلغت الحدّ الأقصى: تُقطع عند أخفت لحظةٍ لا عند الحدّ الأصمّ (لا كلمةٌ مبتورة)', () => {
  const dip = Array.from({ length: 1 }, () => Float32Array.from({ length: BLOCK }, (_, i) => 0.02 * Math.sin(i / 3)));   // أخفت لكنه كلام
  const { got } = run([tone(10.8), dip, tone(4), quiet(1.5)], { maxMs: 12000 });
  assert.ok(got.length >= 2, JSON.stringify(got));
  assert.ok(got[0] > 10.9 && got[0] < 11.6, `قُطع عند الخفوت (≈١١٫٣) لا عند الحدّ (١٢): ${got[0]}`);
});

test('رمي ما قيل أثناء نطق «أعد» (flush(false)) لا يُنتج مقطعًا', () => {
  const got = [];
  const seg = createSegmenter({ rate: RATE, onSegment: (a) => got.push(a) });
  tone(1).forEach((b) => seg.feed(b));
  seg.flush(false);
  quiet(2).forEach((b) => seg.feed(b));
  assert.equal(got.length, 0);
});

test('WAV: رأسٌ سليم وطولٌ صحيح وقيمٌ بـ16 بت', () => {
  const x = Float32Array.from({ length: 1600 }, (_, i) => Math.sin(i / 10) * 0.5);
  const b = Buffer.from(wavBase64(x), 'base64');
  assert.equal(b.length, 44 + 3200);
  assert.equal(b.toString('latin1', 0, 4), 'RIFF');
  assert.equal(b.toString('latin1', 8, 12), 'WAVE');
  assert.equal(b.readUInt32LE(24), 16000);
  assert.equal(b.readUInt16LE(22), 1);
  assert.equal(b.readUInt32LE(40), 3200);
  const mid = b.readInt16LE(44 + 2 * 157);
  assert.ok(Math.abs(mid / 32767 - Math.sin(157 / 10) * 0.5) < 1e-3);
  // وصمتٌ طويل لا يكسر الترميز (حدّ المقاطع الكبيرة)
  assert.ok(wavBase64(new Float32Array(16000 * 12)).length > 500000);
});

console.log(`\n✅ ${passed} اختبارًا لالتقاط الصوت\n`);
