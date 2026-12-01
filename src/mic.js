/**
 * التقاط صوت الطالب وتقطيعه إلى مقاطع كلام، لإرسالها لخدمة التعرّف على الخادم (netlify/lib/asr.mjs).
 *
 * لماذا خدمةٌ على الإنترنت؟ جُرّب نموذجٌ قرآنيٌّ على الجوال نفسه فكان دقيقًا في الفحص، لكنه ثقيلٌ على جوالات كثيرة:
 * يتأخّر التحليل فيتراكم الكلام وتتوالى الأخطاء. فالتحليل يُنقل إلى الخادم ليكون الردّ في ثانيةٍ أو اثنتين أيًّا كان الجوال.
 * وهذا الملفّ للمتصفح فقط، ودوالّه الخالصة (resample وcreateSegmenter وwavBase64) تُختبر في Node.
 *
 * لا يُحفظ صوتٌ ولا نصٌّ في التطبيق: يُرسل المقطع ويُرمى.
 */

/** يحوّل الصوت إلى ١٦ ألفًا (ما يقبله النموذج) بتوسيطٍ خطّي، مع متوسّطٍ بسيط يخفّف التشويه عند خفض التردّد. */
export const resample = (x, from, to = 16000) => {
  if (from === to) return x;
  const ratio = from / to;
  const n = Math.floor(x.length / ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = i * ratio, b = (i + 1) * ratio;
    let s = 0, c = 0;
    for (let j = Math.floor(a); j < Math.min(x.length, Math.ceil(b)); j++) { s += x[j]; c++; }
    out[i] = c ? s / c : 0;
  }
  return out;
};

/**
 * يقطّع الصوت المتّصل إلى مقاطع كلام بين وقفاتها: لا نرسل صمتًا، ولا ننتظر نهايةَ التلاوة كلها.
 * عتبة الصوت تتكيّف مع ضجيج الغرفة (متوسّط ما قبل الكلام) لا رقمٌ ثابت: جوالٌ في مجلسٍ مزدحم غير جوالٍ في غرفة.
 *
 * وحدّ المقطع أخطر ما فيه: كلمةٌ تُقطع في أولها أو آخرها يسمعها النموذج ناقصةً فيُقال «أعد» لمن قرأها صحيحة (وقع: «لينذر» بعد
 * «قيّمًا» سُمعت «نذر»). فلذلك:
 *  - أول المقطع يبدأ بنحو ثلث ثانيةٍ من آخر ما قبله: بداية الكلمة اللينة («لي…») تقع تحت عتبة الصوت فتُحسب صمتًا من المقطع
 *    السابق، فلا تضيع منه ولا من الذي بعده.
 *  - وإن بلغ المقطع أقصاه قبل وقفة (قراءةٌ متّصلة) قطعناه عند أخفت لحظةٍ في آخر ثانيةٍ ونصف لا عند الحدّ الأصمّ.
 */
export const createSegmenter = ({ rate, onSegment, onLevel, silenceMs = 600, minSpeechMs = 350, maxMs = 8000, preRollMs = 350, softAfterMs = 5000, softSilenceMs = 300 }) => {
  let floor = 0.0015, speaking = false, silence = 0, speech = 0, total = 0;
  let chunks = [], pre = [];          // عناصرها { b: كتلة الصوت، r: شدّتها }
  const ms = (n) => (n / rate) * 1000;
  const lenOf = (list) => list.reduce((t, x) => t + x.b.length, 0);
  const reset = () => { speaking = false; silence = 0; speech = 0; total = 0; chunks = []; };
  const concat = (parts) => { const n = parts.reduce((t, p) => t + p.b.length, 0); const o = new Float32Array(n); let k = 0; for (const p of parts) { o.set(p.b, k); k += p.b.length; } return o; };
  /** آخر `preRollMs` من القائمة. */
  const tail = (list) => { const out = []; let n = 0; for (let i = list.length - 1; i >= 0 && ms(n) < preRollMs; i--) { out.unshift(list[i]); n += list[i].b.length; } return out; };
  const emit = (reason) => {
    const ok = speech >= minSpeechMs;
    const audio = concat(chunks);
    const seed = tail(chunks);
    reset();
    pre = seed;
    if (ok) onSegment(audio, reason);
  };
  /** بلغ الحدّ الأقصى دون وقفة: نقطع عند أخفت كتلةٍ في آخر ثانيةٍ ونصف، ويبقى ما بعدها بدايةً للمقطع التالي. */
  const emitAtQuiet = () => {
    let from = chunks.length, n = 0;
    while (from > 0 && ms(n) < 1500) { from--; n += chunks[from].b.length; }
    let best = from;
    for (let i = from; i < chunks.length; i++) if (chunks[i].r <= chunks[best].r) best = i;
    const head = chunks.slice(0, best + 1), rest = chunks.slice(best + 1);
    const audio = concat(head);
    onSegment(audio, 'soft');
    chunks = [...tail(head), ...rest];
    total = lenOf(chunks); silence = 0; speech = Math.min(ms(lenOf(rest)), 1000);
  };
  return {
    feed(block) {
      let s = 0; for (let i = 0; i < block.length; i++) s += block[i] * block[i];
      const rms = Math.sqrt(s / block.length);
      // العتبة الدنيا منخفضة (٠٫٠٠٦): من يقرأ بصوتٍ هادئٍ على جوالٍ بميكروفونٍ ضعيف لا يضيع أول كلامه
      const loud = rms > Math.max(0.006, floor * 3.5);
      onLevel?.(rms, loud);
      const item = { b: new Float32Array(block), r: rms };
      if (!speaking) {
        // أرضيةُ الضجيج تتعلّم من الصمت وحده: كانت تتعلّم من أول نبضة كلامٍ أيضًا، فمع قراءةٍ متّصلة (وقفاتها أقصر من أن
        // تُنزل الأرضية) ارتفعت مع كل مقطعٍ حتى صار صوتُ الطالب نفسُه «صمتًا» فيقف التسميع بعد دقيقةٍ ولا يسمع شيئًا.
        // وسقفٌ لها: لا يُحسب الضجيج أعلى من كلام.
        if (!loud) floor = Math.min(0.012, floor * 0.95 + rms * 0.05);
        if (!loud) { pre.push(item); while (ms(lenOf(pre)) > preRollMs && pre.length > 1) pre.shift(); return; }
        speaking = true; chunks = [...pre]; total = lenOf(chunks); pre = [];
      }
      chunks.push(item); total += block.length;
      if (loud) { silence = 0; speech += ms(block.length); } else silence += ms(block.length);
      // بعد خمس ثوانٍ من الكلام المتّصل نقطع عند أول وقفةٍ قصيرة (بين كلمتين) لا ننتظر وقفةَ آخر الآية: فيبدأ التحليل
      // والطالب ما زال يقرأ، وتصل النتيجة أبكر.
      // `reason`: «silence» انتهى كلامه فآخر كلمةٍ كاملة، و«soft» قطعناه نحن وقد يكون آخر كلمةٍ ناقصًا فلا يُحكم عليها وحدها
      if (silence >= silenceMs) emit('silence');
      else if (ms(total) >= maxMs) emitAtQuiet();
      else if (ms(total) >= softAfterMs && silence >= softSilenceMs) emit('soft');
    },
    /** ينهي المقطع الجاري (انتهى الطالب) أو يرمي ما سُمع (صمتَ الوكيل ينطق «أعد»). */
    flush(keep = true) { if (speaking && keep) emit('silence'); else reset(); pre = []; },
  };
};

/** مقطعٌ صوتيٌّ (١٦ ألفًا، عائم) إلى WAV بـ16 بت مشفّرًا base64: ما تقبله خدمة التعرّف، وحجمه ٣٢ ك.ب للثانية. */
export const wavBase64 = (x) => {
  const n = x.length, buf = new Uint8Array(44 + n * 2), v = new DataView(buf.buffer);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) buf[o + i] = t.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), true);
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return typeof btoa === 'function' ? btoa(bin) : Buffer.from(buf).toString('base64');
};

/** يفتح الميكروفون ويمرّر الكتل الصوتية. يُستدعى بعد أن هُيّئ AudioContext من نقرة الطالب. */
export const openMic = async (ctx, onBlock) => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const src = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain(); mute.gain.value = 0;
  node.onaudioprocess = (ev) => onBlock(ev.inputBuffer.getChannelData(0));
  src.connect(node); node.connect(mute); mute.connect(ctx.destination);
  const close = () => {
    try { node.disconnect(); src.disconnect(); mute.disconnect(); } catch { /* */ }
    stream.getTracks().forEach((t) => t.stop());
  };
  // الجوال قد يقطع الميكروفون وحده (مكالمة، نطق، قفل): نُظهر حيَّته ليعيد المتصفّحُ فتحه
  close.live = () => stream.getTracks().length > 0 && stream.getTracks().every((t) => t.readyState === 'live');
  return close;
};
