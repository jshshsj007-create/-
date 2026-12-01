/** تنظيف ما يرجعه Gemini: التلاوة وحدها، بلا مقدّمةٍ ولا ملاحظة ولا سياج. */
import assert from 'node:assert/strict';
import { textOf } from '../netlify/lib/asr.mjs';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ✓ ' + name); };
const wrap = (text) => ({ steps: [{ type: 'model_output', content: [{ type: 'text', text }] }] });

test('الجواب الحقيقي من Gemini (تلاوةٌ بأخطاء متعمّدة): تُحذف المقدّمة والملاحظة وتبقى التلاوة بأخطائها', () => {
  const raw = `فيما يلي ما قاله القارئ حرفيًا كلمةً بكلمة كما ورد في المقطع الصوتي:

ألف لام ميم ذلك الكتاب لا ريب فيه هدى للمتقين الذين يؤمنون بالغيب ويقيمون الصلاة
ومما رزقناهم يؤمنون أولئك على هدى من ربهم وأولئك هم الظالمون

(ملاحظة: تم نقل الكلمات حرفيًا كما نطقها القارئ في التسجيل كما طلبت، بما في ذلك
الكلمات التي أخطأ فيها مقارنةً بنص المصحف).`;
  assert.equal(textOf(wrap(raw)), 'ألف لام ميم ذلك الكتاب لا ريب فيه هدى للمتقين الذين يؤمنون بالغيب ويقيمون الصلاة ومما رزقناهم يؤمنون أولئك على هدى من ربهم وأولئك هم الظالمون');
});

test('خطواتُ التفكير لا تُؤخذ، وتُؤخذ خطوة model_output وحدها', () => {
  const j = { steps: [{ type: 'thought', content: [{ type: 'text', text: 'أفكّر' }] }, { type: 'model_output', content: [{ type: 'text', text: 'قل هو الله أحد' }] }] };
  assert.equal(textOf(j), 'قل هو الله أحد');
});

test('سياجُ markdown وأسطرٌ متعدّدة تُجمع في سطر', () => {
  assert.equal(textOf(wrap('```\nقل هو\nالله أحد\n```')), 'قل هو الله أحد');
});

test('شكل generateContent القديم يُقرأ كذلك، والفارغ يرجع فارغًا', () => {
  assert.equal(textOf({ candidates: [{ content: { parts: [{ text: 'الله الصمد' }] } }] }), 'الله الصمد');
  assert.equal(textOf({}), '');
  assert.equal(textOf(wrap('')), '');
});

console.log(`\n✅ ${passed} اختبارًا لتنظيف جواب Gemini\n`);
