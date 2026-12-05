/**
 * «التسميع اليومي»: الطالب يختار ما يسمّع، ويقرأ بصوته، والوكيل يسمع ويقول «أعد» إذا أخطأ.
 *
 * مستقلٌّ عن جلسات خيركم وعن يوم الهمة: له سجلّه الخاص. ويُربط بحساب الطالب، فلا يرى غيرُه نتيجته.
 *
 * والتعرّف على الكلام من المتصفح، والمقارنة بنصّ المصحف بالكود (src/tasmee.js) لا بنموذج. وحدوده معلنةٌ
 * للطالب في الشاشة نفسها: يكشف الكلمة الناقصة والمبدَّلة، ولا يحكم على التجويد.
 *
 * ولا يُحفظ صوتٌ ولا نصٌّ مسموع، ولا يغادر الصوتُ المتصفحَ إلا إلى خدمة التعرّف التي يستعملها جهازه هو.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, Check, RotateCcw, Volume2, Eye, ChevronLeft } from 'lucide-react';
import { SURAHS } from './khayr.js';
import { wordsOf, advance, locateStart, looksLikeNoise, trimLead, norm, setVocab } from './tasmee.js';
import { say as adad } from './adad.js';
import { createSegmenter, resample, openMic, wavBase64 } from './mic.js';

const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const WORD = ['كلمة', 'كلمتين', 'كلمات', 'كلمة'];
const LEVEL_LABEL = { normal: 'عادي', strict: 'صارم' };

const dayText = (ts) => {
  try { return new Date(ts).toLocaleDateString('ar-SA-u-nu-latn', { day: 'numeric', month: 'short' }); } catch { return ''; }
};

/**
 * أمرٌ بالصوت: «أظهر الآية» / «أظهر الكلمة». النص لا يظهر من نفسه، والطالب يطلبه بزرّ أو بقوله. تُقصّ الكلمات الأمرُ من النص قبل
 * الحكم (وإلا عُدّت خطأً في قراءته)، ويُرجَع عدد مرّات قوله ليُنفَّذ مرةً لا في كل نبضةٍ تتراكم فيها النصوص.
 */
const stripCmd = (text) => {
  const ws = String(text || '').trim().split(/\s+/).filter(Boolean);
  const out = []; let count = 0, kind = null;
  for (let i = 0; i < ws.length; i++) {
    const a = norm(ws[i]);
    // «قلتها صحيحة» (أو «قلته صحيح» / «قلتها صح»): الطالب متأكد أن «أعد» ظلمته
    if (a === 'قلتها' || a === 'قلته') {
      let j = i;
      const b = norm(ws[i + 1] || '');
      if (b === 'صحيحه' || b === 'صحيح' || b === 'صح') j = i + 1;
      count++; kind = 'ok'; i = j; continue;
    }
    if (a === 'اظهر' || a === 'اظهري') {
      let j = i + 1;
      if (norm(ws[j] || '') === 'لي') j++;
      const b = norm(ws[j] || '');
      if (b === 'الايه' || b === 'الكلمه') { count++; kind = b === 'الكلمه' ? 'word' : 'ayah'; i = j; continue; }
    }
    out.push(ws[i]);
  }
  return { text: out.join(' '), count, kind };
};

export default function DailyTasmee({ sessions = [], onSave, onBack, quranUrl = '/quran.json', test = null, asr = null }) {
  const [quran, setQuran] = useState(test?.quran || null);
  const [loadErr, setLoadErr] = useState('');
  const [surah, setSurah] = useState(112);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(4);
  // «من أي موضع»: لا يحدّد الطالب الآية، يقرأ من حيث شاء في السورة ويعرف الوكيل مكانه من أول كلماته
  const [auto, setAuto] = useState(true);
  const [start, setStart] = useState(0);
  const [level, setLevel] = useState('normal');
  const [practice, setPractice] = useState(false);           // تجربة: النص ظاهر، وبلا حفظ
  const [speak, setSpeak] = useState(true);
  const [phase, setPhase] = useState('pick');                // pick | listen | done | stopped
  const [cursor, setCursor] = useState(0);
  const [bad, setBad] = useState(-1);
  const [heard, setHeard] = useState('');
  const [repeats, setRepeats] = useState(0);
  const [hints, setHints] = useState(0);
  const [msg, setMsg] = useState('');
  const [words, setWords] = useState([]);
  // طريقة السمع: «سريع» تعرّف الجوال المدمج، و«دقيق» نموذجٌ قرآني على الجهاز (src/accurate.js) لا يكمّل الآية من عنده
  const [engine, setEngineState] = useState(() => { try { const v = localStorage.getItem('faidTasmeeEngine'); if (v) return v; } catch { /* بلا تخزين */ } return typeof Worker !== 'undefined' && navigator.mediaDevices ? 'accurate' : 'fast'; });
  const setEngine = (v) => { setEngineState(v); try { localStorage.setItem('faidTasmeeEngine', v); } catch { /* بلا تخزين */ } };
  // هل خدمة التعرّف على الخادم مفعّلة (مفتاحها في Netlify)؟ null = لم نعرف بعد. بلا خدمةٍ يبقى «سريع» وحده
  const [asrOn, setAsrOn] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lvl, setLvl] = useState(0);                    // مؤشّر الصوت: يرى الطالب أن الجوال يسمعه فلا يظنّه ساكتًا
  const [timing, setTiming] = useState(null);            // { ms, secs } آخر تحليل
  const [slow, setSlow] = useState(false);
  const [doneWords, setDoneWords] = useState(0);
  const [micStuck, setMicStuck] = useState(false);        // الجوال أغلق الميكروفون ولم يُعده: زرٌّ بنقرةٍ (يُسمح له وحده بالتشغيل) يكمل
  const [micLive, setMicLive] = useState(false);          // هل الجهاز يستمع فعلًا الآن (لا «أسمعك» وهو معلَّق)
  const [doubtIdx, setDoubtIdx] = useState([]);          // كلماتٌ مرّت شكًّا: تُلوَّن برتقاليةً فيرى الطالب أن فيها التباسًا بدل أن تُحسب صحيحةً بصمت
  const [doubtCount, setDoubtCount] = useState(0);    // مواضع التبس سماعُها فمرّت دون «أعد»: تُراجَع مع الشيخ
  const [reveal, setReveal] = useState([]);              // فهارس الكلمات التي كشفها الطالب بنفسه
  // onSave يتغيّر مع كل رسم (يحمل بيانات التطبيق وقتها): الدوال المحفوظة بلا اعتماديات تُحفظ عبر مرجعٍ لئلا تحفظ فوق بياناتٍ أقدم
  const saveRef = useRef(onSave);
  saveRef.current = onSave;

  // أحوالٌ تتغيّر أسرع مما يُرسم: في مراجع لا في حالة
  const R = useRef({ rec: null, active: false, base: 0, cursor: 0, repeats: 0, hints: 0, words: [], startedAt: 0, level: 'normal', practice: false, speak: true, surah: 112, from: 1, to: 4, ctx: null, voice: null, log: [], seen: { idx: -1, n: 0 }, eng: null, closeMic: null, seg: null, epoch: 0, muted: false, queue: [], processing: false, lvl: 0, rt: [], doubts: new Set(), lastReason: 'silence', lastBad: -1, engine: 'fast', auto: false, located: true, start: 0 });

  useEffect(() => {
    if (quran) return undefined;
    let dead = false;
    fetch(quranUrl, { cache: 'force-cache' })
      .then((r) => { if (!r.ok) throw new Error('x'); return r.json(); })
      .then((j) => { if (!dead) setQuran(j); })
      .catch(() => { if (!dead) setLoadErr('ما قدرنا نحمّل نصّ المصحف. تأكد من الاتصال وأعد فتح الشاشة.'); });
    return () => { dead = true; };
  }, [quran, quranUrl]);

  // لا يبقى الميكروفون مفتوحًا إن خرج الطالب من الشاشة
  useEffect(() => () => {
    const r = R.current;
    r.active = false;
    try { r.rec?.abort(); } catch { /* مغلقٌ أصلًا */ }
    try { r.closeMic?.(); } catch { /* مغلق */ }
    try { r.ctx?.close?.(); } catch { /* مغلق */ }
    try { r.wake?.release?.(); } catch { /* مغلق */ }
  }, []);

  useEffect(() => {
    if (!asr) { setAsrOn(false); return undefined; }
    let dead = false;
    asr.check().then((x) => { if (!dead) setAsrOn(Boolean(x?.ok && x.body?.enabled)); });
    return () => { dead = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'listen' || R.current.engine !== 'accurate') return undefined;
    const t = setInterval(() => setLvl(R.current.lvl), 120);
    return () => clearInterval(t);
  }, [phase]);

  // «دقيق» لا يُستعمل إلا والخدمة مفعّلة؛ ومن لم يختر بعدُ يأخذ الأدقّ المتاح
  const useServer = asrOn === true && engine !== 'fast';
  // مفردات القرآن لتمييز هلوسة التعرّف (شكلٌ لا وجود له) من كلمةٍ قالها الطالب
  useEffect(() => {
    if (!quran?.s) return;
    const v = new Set();
    for (let i = 1; i <= quran.s.length; i++) wordsOf(quran, i, 1, quran.s[i - 1].length).forEach((w) => v.add(w.w));
    setVocab(v);
  }, [quran]);
  const count = quran?.s?.[surah - 1]?.length || 0;

  /** نبرةٌ قصيرة + اهتزاز: تصل حتى لو جهازه بلا صوتٍ عربي للنطق أو كتم النطق، فلا يضيع «أعد». */
  const beep = () => {
    try {
      const ctx = R.current.ctx;
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = 660; g.gain.value = 0.2;
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + 0.18);
      }
    } catch { /* بلا صوت: يكفي ما سواه */ }
    try { navigator.vibrate?.(200); } catch { /* غير مدعوم */ }
  };

  /** ينطق ثم يستأنف الاستماع. السماع أثناء النطق يخلط صوتَ الوكيل بصوت الطالب (والجوال يحجز الميكروفون عن النطق). */
  const say = (text, then) => {
    const done = (() => { let d = false; return () => { if (!d) { d = true; R.current.saying = false; then?.(); } }; })();
    if (!R.current.speak) { done(); return; }
    R.current.saying = true;
    try {
      const synth = window.speechSynthesis;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ar-SA'; u.rate = 0.9; u.volume = 1;
      const v = synth.getVoices().find((x) => /^ar/i.test(x.lang));
      if (v) u.voice = v;
      u.onend = done; u.onerror = done;
      synth.cancel();
      setTimeout(() => { try { synth.speak(u); } catch { done(); } }, 60);
      setTimeout(done, 2200);            // إن لم يُنطق شيء (لا صوت عربي) لا يبقى الميكروفون مغلقًا
    } catch { done(); }
  };

  const stopRec = () => {
    const r = R.current;
    r.active = false;
    try { r.rec?.abort(); } catch { /* مغلق */ }
    r.rec = null;
    try { r.closeMic?.(); } catch { /* مغلق */ }
    clearInterval(r.watch); clearInterval(r.watchSR);
    try { r.wake?.release?.(); } catch { /* مغلق */ }
    r.wake = null;
    r.closeMic = null; r.seg = null; r.queue = []; r.pending = []; r.muted = false;
    setBusy(false); setLvl(0);
  };

  /**
   * تلخيص ما أُنجز للحفظ والعرض. في «من أي موضع» يبدأ المدى من حيث بدأ الطالب، وينتهي عند آخر كلمةٍ أتمّها.
   * (من حدّد المدى بنفسه فمداه كما اختار.)
   */
  const summary = (end) => {
    const r = R.current;
    const a = r.words[r.start]?.ayah ?? r.from;
    const b = r.words[Math.max(r.start, end - 1)]?.ayah ?? r.to;
    return { from: a, to: b, words: end - r.start };
  };

  const finish = (ok, partial = false) => {
    const r = R.current;
    const end = ok ? r.words.length : r.cursor;
    // في «من أي موضع» لا يُعدّ «انتهيت» فشلًا: ما قرأه صحيحًا يُحفظ (ثلاث كلماتٍ فأكثر)
    const keep = ok || (partial && r.auto && r.located && end - r.start >= 3);
    stopRec();
    if (keep) {
      const sm = summary(end);
      say('أَحْسَنْتَ');
      if (!r.practice) {
        saveRef.current?.({
          id: uid(), at: Date.now(), surah: r.surah, from: sm.from, to: sm.to,
          words: sm.words, repeats: r.repeats, hints: r.hints, level: r.level,
          ms: Date.now() - r.startedAt,
        });
      }
      setFrom(sm.from); setTo(sm.to); setDoneWords(sm.words); setDoubtCount(r.doubts?.size || 0); setDoubtIdx([...(r.doubts || [])]);
      setPhase('done');
    } else setPhase('stopped');
  };

  /** أين بدأ الطالب؟ يُعاد الحكم كلما زاد الكلام حتى يثبت الموضع. `force`: مقطعٌ منتهٍ، نأخذ أول موضعٍ ولا ننتظر. */
  const tryLocate = (text, force) => {
    const r = R.current;
    if (!r.auto || r.located) return true;
    const L = locateStart(r.words, text);
    if (!L) return false;
    if (L.ambiguous && !force && text.trim().split(/\s+/).length < 8) return false;
    r.located = true; r.start = L.start; r.base = L.start; r.cursor = L.start;
    setStart(L.start); setCursor(L.start); setMsg('');
    return true;
  };

  /** مقطعٌ حلّله النموذج القرآني: نصٌّ بما سُمع حقًّا، فيُحكم به أسرع من النص المؤقّت (solid). */
  const handleAcc = (text, ms, secs, solid = true, afterCut = false) => {
    const r = R.current;
    setTiming({ ms, secs });
    // سرعة الرد: إن احتاج أكثر من مرةٍ وثلثٍ مدّةَ الكلام في مقطعين متتاليين فالاتصال بطيء
    r.rt = [...r.rt.slice(-3), ms / (secs * 1000)];
    if (r.rt.length >= 2 && r.rt.reduce((a, b) => a + b, 0) / r.rt.length > 1.3) setSlow(true);
    if (!r.active) return;
    const tc = stripCmd(text);
    if (tc.count) runCmd(tc.kind);
    text = tc.text;
    if (!text.trim()) return;
    setHeard(text.trim().split(/\s+/).slice(-24).join(' '));
    if (!tryLocate(text, true)) { setMsg('ما عرفتُ من أين بدأت. اقرأ ثلاث كلماتٍ فأكثر من السورة.'); return; }
    // سعلةٌ أو كلامُ من حوله أو هلوسةُ النموذج على ضجيج: ليست قراءةً فلا تُحسب خطأً
    if (r.located !== false && looksLikeNoise(r.words, r.cursor, text)) {
      r.unheard = (r.unheard || 0) + 1;
      if (r.unheard >= 2) setMsg('ما سمعتك بوضوح. قرّب الجوال أو أعد آخر كلمة.');
      return;
    }
    r.unheard = 0;
    // ما قيل قبل القراءة (تعوّذ، بسملة) ليس منها: يُقصّ من أول النصّ ما دام المؤشّر لم يتقدّم بعد
    if (r.cursor === r.start) text = trimLead(r.words, r.cursor, text);
    const a = advance(r.words, r.cursor, text, { level: r.level, final: false, solid, clipped: afterCut, shortReal: true, edgeGap: 2 });
    (a.doubts || []).forEach((d) => r.doubts.add(d)); if (a.doubts?.length) setDoubtIdx([...r.doubts]);
    if (r.log.length < 80) r.log.push({ t: Date.now() - r.startedAt, mode: 'acc', solid, secs: Math.round(secs * 10) / 10, ms, heard: text, base: r.cursor, cursor: a.cursor, bad: a.bad, rt: Math.round((ms / (secs * 1000)) * 100) / 100 });
    const moved = a.cursor > r.cursor;
    if (moved) { r.cursor = a.cursor; setCursor(a.cursor); setBad(-1); r.stall = 0; }
    if (a.done) { finish(true); return; }
    if (a.bad < 0) {
      r.lastBad = -1; r.softBad = -1;
      // يتكلّم ولا يتقدّم المؤشّر ولا «أعد»: يقف الطالب ويعيد بلا ردّ. بعد مقطعين كذلك نمرّر الكلمة موضعَ شكٍّ ولا نحبسه
      if (!moved) { r.stall = (r.stall || 0) + 1; if (r.stall >= 2) { r.stall = 0; passWord(r.cursor); } }
      return;
    }
    r.stall = 0;
    // مقطعٌ من كلمةٍ واحدة هو أضعفُ ما يسمعه النموذج (هلوسةٌ على نَفَسٍ أو كلمةٍ ناقصة): لا يُقال فيه «أعد» من أول مرة،
    // فإن تكرّر الخطأ نفسُه في المقطع التالي أُعلن. (طالبٌ مبتدئ يقرأ كلمةً كلمة يتأخّر تنبيهه مقطعًا واحدًا فقط.)
    const nHeard = text.trim().split(/\s+/).filter(Boolean).length;
    if (nHeard <= 1 && r.softBad !== a.bad) { r.softBad = a.bad; return; }
    r.softBad = -1;
    if (r.lastBad === a.bad) { passWord(a.bad); return; }   // أعاد الكلمة وعلقت ثانيةً: عجزُ سماعٍ لا خطأ
    r.lastBad = a.bad;
    r.repeats += 1; setRepeats(r.repeats);
    r.cursor = a.bad; setCursor(a.bad); setBad(a.bad); setReveal([]); setPeek('');
    // ما قاله الطالب بعد الخطأ قبل أن يسمع «أعد» لا يُحكم به: يعيد من الكلمة الخاطئة
    r.epoch += 1; r.queue = []; r.pending = []; r.lastReason = 'silence'; r.muted = true; r.seg?.flush(false);
    beep();
    say('أَعِدْ', () => setTimeout(() => { r.muted = false; r.seg?.flush(false); }, 200));
  };

  /**
   * الطالب لا يُحبَس: إن أعاد الكلمة نفسَها فعلقت عند الموضع نفسه ثانيةً فالعلّة في السماع لا في قراءته، فتُمرَّر
   * موضعَ شكٍّ بلا «أعد» ثانية وتُكمل معه. (وزرّ «قلتها صحيحة» يمرّرها من أول مرة.)
   */
  const passWord = (idx) => {
    const r = R.current;
    r.doubts.add(idx); setDoubtIdx([...r.doubts]);
    r.cursor = idx + 1; setCursor(r.cursor); setBad(-1); setReveal([]);
    r.lastBad = -1; r.epoch += 1; r.queue = []; r.pending = []; r.lastReason = 'silence';
    if (r.log.length < 80) r.log.push({ t: Date.now() - r.startedAt, passed: idx });
    if (r.cursor >= r.words.length) finish(true);
  };
  // قال «قلتها صحيحة» (بزرٍّ أو صوت): نُريه الكلمة التي كنا ننتظرها ليتأكد بنفسه ثم تختفي — بطلبه هو لا من نفسها
  const [claimed, setClaimed] = useState('');
  const [peek, setPeek] = useState('');                    // الكلمة التي طلب الطالب إظهارها: تُعرض داخل صندوق «أعد» نفسه بخطٍّ كبير
  const showPeek = (w) => { setPeek(w || ''); setTimeout(() => setPeek(''), 10000); };
  const showClaimed = (i) => { setClaimed(R.current.words[i]?.raw || ''); setTimeout(() => setClaimed(''), 8000); };
  const confirmBad = () => { if (R.current.cursor >= 0 && bad >= 0) { showClaimed(bad); passWord(bad); } };
  /** أمرٌ صوتيّ: «أظهر الآية/الكلمة» يكشف النص، و«قلتها صحيحة» تُمرّر الكلمة التي قيل فيها «أعد». */
  const runCmd = (kind) => {
    const r = R.current;
    if (kind === 'ok') { if (r.lastBad >= 0) { const i = r.lastBad; showClaimed(i); passWord(i); r.base = r.cursor; } return; }
    hint(kind);
  };

  /** يرسل مقطعًا ويعيد المحاولة مرةً إن ازدحمت الخدمة أو انقطع الاتصال لحظة، دون أن يعيد الطالبُ قراءته. */
  const runItem = async (item) => {
    const r = R.current;
    const x = resample(item.audio, r.ctx.sampleRate);
    const secs = x.length / 16000;
    const wav = wavBase64(x);
    let t0 = Date.now(), res = await asr.run(wav);
    if (!res.ok && res.status !== 503 && (res.status === 429 || [0, 500, 502, 504].includes(res.status))) {
      await new Promise((ok) => setTimeout(ok, res.status === 429 ? 2500 : 1500));
      t0 = Date.now(); res = await asr.run(wav);
    }
    return { item, res, secs, ms: Date.now() - t0 };
  };

  /** نتيجة مقطعٍ عاد: تُطبَّق بالترتيب الذي نُطق به لا الذي عاد به. */
  const applyOut = (slot) => {
    const r = R.current;
    if (!r.active) return;
    const out = slot.out;
    if (!out) { setMsg('تعذّر تحليل المقطع، أعد قراءته.'); return; }
    const { item, res, secs, ms } = out;
    if (res.status === 503) {
      setAsrOn(false); setMsg('خدمة «دقيق» غير مفعّلة. استعمل «سريع».'); finish(false);
    } else if (res.status === 429) {
      setMsg('أبطئ قليلًا بين المقاطع.');
    } else if (!res.ok) {
      r.fails = (r.fails || 0) + 1;
      // في «تجربة» يُكشف سبب الفشل (رمز الخدمة وسطرٌ من رسالتها) ليُصلَّح؛ وللطالب رسالةٌ بسيطة
      const why = r.practice && res.body?.status !== undefined ? ` [${res.status}/${res.body.status}${res.body.detail ? `: ${res.body.detail}` : ''}]` : '';
      if (r.log.length < 80) r.log.push({ t: Date.now() - r.startedAt, mode: 'acc', error: res.status, upstream: res.body?.status, detail: res.body?.detail || '' });
      setMsg((r.fails >= 3 ? 'الخدمة لا تستجيب. تأكد من الإنترنت أو استعمل «سريع».' : 'تعذّر تحليل المقطع، أعد قراءته.') + why);
    } else {
      r.fails = 0; setMsg('');
      const text = String(res.body?.text || '').trim();
      if (!text) {
        // سمعٌ فارغ مرتين: يعرف الطالب أن المشكلة في الصوت لا في قراءته، بدل أن يقعد يعيد وهو ساكت
        r.unheard = (r.unheard || 0) + 1;
        if (r.unheard >= 2) setMsg('ما سمعتك بوضوح. قرّب الجوال أو أعد آخر كلمة.');
      } else if (item.epoch === r.epoch) handleAcc(text, ms, secs, item.solid, item.afterCut);
    }
  };

  /**
   * ثلاثة مقاطع في الطريق معًا لا واحد: الردّ يتأخّر ثلاثًا وأربعًا فإن عولج مقطعٌ بعد مقطعٍ تراكم ما بعده وتأخّر كل
   * شيءٍ أكثر فأكثر (يتكلّم الطالب ولا يظهر شيءٌ لدقيقة). والنتائج تُطبَّق بترتيب النطق فلا يختلّ المؤشّر.
   */
  const MAX_INFLIGHT = 3;
  const drain = () => {
    const r = R.current;
    while (r.pending.length && r.pending[0].done) applyOut(r.pending.shift());
    pump();
  };
  const pump = () => {
    const r = R.current;
    if (!r.pending) r.pending = [];
    while (r.active && r.pending.length < MAX_INFLIGHT && r.queue.length) {
      const slot = { item: r.queue.shift(), done: false, out: null };
      r.pending.push(slot);
      runItem(slot.item).then((o) => { slot.out = o; }).catch(() => { slot.out = null; }).finally(() => { slot.done = true; drain(); });
    }
    setBusy(r.pending.length > 0);
  };

  /**
   * نتيجة التعرّف. `cands`: النصّ الأول ثم بدائل الجهاز للجملة الأخيرة (يسمع الجهاز أحيانًا الصحيحَ بديلًا ثانيًا).
   * يُقبل أفضلُ المرشّحين تقدّمًا: ظلمُ طالبٍ قرأ صحيحًا أسوأ من إمهال خطأٍ ثانيةً.
   * و«أعد» لا تُقال من أول نبضة: النصّ المؤقّت يتبدّل مع كل كلمة، فلا بدّ أن يثبت الخطأ في نبضتين متتاليتين
   * أو أن تُختم الجملة (isFinal).
   */
  const handle = useCallback((cands0, isFinal) => {
    let cands = cands0;
    const r = R.current;
    if (!r.active) return;
    const tc = stripCmd(cands[0]);
    if (tc.count > (r.cmdCount || 0)) { r.cmdCount = tc.count; runCmd(tc.kind); }
    cands = cands.map((c) => stripCmd(c).text);
    if (!cands[0].trim()) return;
    const text = cands[0];
    setHeard(text.trim().split(/\s+/).slice(-24).join(' '));
    if (!tryLocate(text, false)) return;
    // ما قُصَّ من أول نصّ هذه الجلسة لأنه قُرئ وثبت (انظر «المرساة» تحت): لا يُحاذى من جديد
    if (r.skipH) cands = cands.map((c) => norm(c).split(' ').filter(Boolean).slice(r.skipH).join(' '));
    // ما قيل قبل القراءة (تعوّذ، بسملة) ليس منها: يُقصّ ما دام المؤشّر لم يتقدّم بعد
    if (r.cursor === r.start) cands = cands.map((c) => trimLead(r.words, r.cursor, c));
    let best = null;
    for (const c of cands) {
      // بعد (إعادة) تشغيل التعرّف يضيع أول ما قيل قبل أن يبدأ الاستماع: كلماتٌ ناقصةٌ من أول النص لا تُحسب خطأً (clipped)
      const a = advance(r.words, r.base, c, { level: r.level, final: false, clipped: !!r.fresh && r.cursor === r.base, maxGap: 12, shortReal: true });
      const aOk = a.bad < 0, bOk = best && best.bad < 0;
      if (!best || (aOk && !bOk) || (aOk === bOk && a.cursor > best.cursor)) best = a;
    }
    const a = best;
    const before = r.cursor;
    /**
     * المرساة: المحاذاة تنظر ثمانين كلمةً أمام `base` فقط. في قراءةٍ متّصلةٍ طويلةٍ (جلسة تعرّفٍ واحدة تتراكم نصوصها)
     * كان المؤشّر يقف عند base+80 وتبطؤ كل نبضةٍ أكثر (٤٠٠ كلمة ≈ نصف ثانية على المعالج السريع): فيهنق في السور الطويلة.
     * فإذا ثبت أكثر من خمسين كلمةً نُقدّم base إلى ما قبل المؤشّر بأربع كلماتٍ ونقصّ من النص ما قُرئ قبلها.
     */
    if (a.bad < 0 && !a.shift && a.hend && a.cursor - r.base >= 50) {
      const k = a.cursor - 4, hc = a.hend[k - 1 - r.base];
      if (hc > 0) { r.skipH = (r.skipH || 0) + hc; r.base = k; }
    }
    (a.doubts || []).forEach((d) => r.doubts.add(d)); if (a.doubts?.length) setDoubtIdx([...r.doubts]);
    if (r.log.length < 80) r.log.push({ t: Date.now() - r.startedAt, fin: !!isFinal, heard: cands.length > 1 ? cands : cands[0], base: r.base, cursor: a.cursor, bad: a.bad });
    if (a.cursor > r.cursor) { r.cursor = a.cursor; setCursor(a.cursor); setBad(-1); }
    if (a.done) { finish(true); return; }
    if (a.bad < 0) {
      r.seen = { idx: -1, n: 0 }; r.lastBad = -1;
      // جملةٌ انتهت وفيها كلامٌ زائدٌ لم يُطابق شيئًا والمؤشّر ما تحرّك ولا «أعد»: يقعد الطالب يعيد بلا ردّ. مرّتان فنمرّر الكلمة
      const heardN = cands[0].trim().split(/\s+/).filter(Boolean).length;
      if (a.cursor > before) r.stallF = 0;
      else if (isFinal && heardN - (a.cursor - r.base) >= 2) { r.stallF = (r.stallF || 0) + 1; if (r.stallF >= 2) { r.stallF = 0; passWord(r.cursor); r.base = r.cursor; } }
      return;
    }
    r.stallF = 0;
    r.seen = r.seen.idx === a.bad ? { idx: a.bad, n: r.seen.n + 1 } : { idx: a.bad, n: 1 };
    if (!isFinal && r.seen.n < 2) return;
    r.seen = { idx: -1, n: 0 };
    if (r.lastBad === a.bad) { passWord(a.bad); r.base = r.cursor; return; }   // أعاد الكلمة وعلقت ثانيةً: عجزُ سماعٍ لا خطأ
    r.lastBad = a.bad;
    r.repeats += 1; setRepeats(r.repeats);
    r.base = a.bad; r.cursor = a.bad; setCursor(a.bad); setBad(a.bad); setReveal([]); setPeek('');
    // نوقف التعرّف ليُنسى ما قيل قبل الخطأ، ولئلا يسمع صوتَ الوكيل؛ ونستأنفه بعد النطق من الكلمة الخاطئة
    const old = r.rec; r.rec = null;
    try { old?.abort(); } catch { /* مغلق */ }
    beep();
    say('أَعِدْ', () => { if (R.current.active && !R.current.rec) setTimeout(() => { R.current.fresh = false; startRec(); }, 200); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRec = useCallback(() => {
    const r = R.current;
    if (!r.active) return;
    const rec = test?.makeRec ? test.makeRec() : new SR();
    rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 4;
    r.rec = rec; r.recEvent = Date.now(); r.recLive = false; r.skipH = 0; r.cmdCount = 0; r.liveAt = r.liveAt || Date.now(); setMicLive(false);
    // الآيفون يترك التعرّف أحيانًا معلَّقًا بلا صوتٍ ولا خطأ، ويبقى مكتوبًا «أسمعك»: نُظهر الحقيقة (متى بدأ الاستماع فعلًا)
    const live = () => { if (rec !== R.current.rec) return; R.current.recEvent = Date.now(); R.current.liveAt = Date.now(); R.current.recLive = true; setMicLive(true); setMicStuck(false); };
    rec.onaudiostart = live; rec.onsoundstart = live; rec.onspeechstart = live;
    rec.onresult = (ev) => {
      if (rec !== R.current.rec) return;
      live();
      if (R.current.capFails) { R.current.capFails = 0; setMsg(''); }
      R.current.heardOnce = true;
      const n = ev.results.length;
      let head = '';
      for (let i = 0; i < n - 1; i++) head += ` ${ev.results[i][0].transcript}`;
      const last = ev.results[n - 1];
      const cands = [];
      for (let k = 0; k < last.length; k++) cands.push(`${head} ${last[k].transcript}`);
      handle(cands, !!last.isFinal);
    };
    rec.onerror = (e) => {
      // لا يُخرَج الطالب من الجلسة بسبب عثرةٍ في الميكروفون: الآيفون يرفض أو يحجز الميكروفون لحظةً بعد نطق الوكيل.
      // نُنهي فقط إن رُفض الإذنُ من أول مرة (لم يُسمع منه شيءٌ بعد)؛ وغير ذلك نُعيد المحاولة ويبقى هو من يقرّر الإيقاف.
      const started = R.current.heardOnce;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        if (!started) { setMsg('ما أُذن للميكروفون. اسمح به من إعدادات المتصفح ثم أعد المحاولة.'); finish(false); }
        else { R.current.capFails = (R.current.capFails || 0) + 1; setMsg('انقطع الميكروفون لحظةً، نُعيد توصيله…'); }
      }
      else if (e.error === 'audio-capture') {
        R.current.capFails = (R.current.capFails || 0) + 1;
        if (!started && R.current.capFails >= 5) { setMsg('ما لقينا ميكروفونًا يعمل.'); finish(false); }
        else if (R.current.capFails >= 2) setMsg('انقطع الميكروفون لحظةً، نُعيد توصيله…');
      }
      else if (e.error === 'network') setMsg('انقطع الاتصال بخدمة التعرّف. تأكد من الإنترنت.');
    };
    // يتوقف التعرّف من نفسه عند الصمت أو بعد مدة: نستأنف من حيث وصل المؤشّر لا من أول الكلام
    rec.onend = () => {
      if (rec !== R.current.rec || !R.current.active) return;
      R.current.recLive = false; setMicLive(false);
      R.current.base = R.current.cursor;
      R.current.fresh = true;
      setTimeout(() => startRec(), R.current.capFails ? Math.min(700 * R.current.capFails, 3000) : 150);
    };
    try { rec.start(); } catch { setMsg('ما قدرنا نشغّل الميكروفون.'); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * منعُ قفل الشاشة أثناء التسميع: الجوال يُطفئ الشاشة بعد نحو دقيقةٍ بلا لمس فيوقف الميكروفون والصفحة (كان «يقفل بعد نصف وجه»).
   * وتُعاد المحاولة كلما عادت الصفحة ظاهرة (يُلغي المتصفحُ الطلب عند إخفائها).
   */
  const keepAwake = async () => {
    const r = R.current;
    try {
      if (!r.active || !navigator.wakeLock || document.hidden || r.wake) return;
      r.wake = await navigator.wakeLock.request('screen');
      r.wake.addEventListener?.('release', () => { if (R.current.wake === r.wake) R.current.wake = null; });
    } catch { r.wake = null; /* غير مدعوم أو رُفض: يبقى التسميع بلا منع */ }
  };
  useEffect(() => {
    const onVis = () => { if (!document.hidden && R.current.active) keepAwake(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** `over`: «السورة التالية» بنقرة (حفظهم يمتدّ عبر سور كثيرة، فلا يختار الطالب كل مرة): من أول السورة التالية كلّها. */
  const begin = (over = null) => {
    const S = over?.surah ?? surah, A = over ? false : auto;
    const F = over ? 1 : from, T = over ? (quran?.s?.[S - 1]?.length || 0) : to;
    if (over) { setSurah(S); setFrom(F); setTo(T); setAuto(false); }
    const E = A ? wordsOf(quran, S, 1, quran?.s?.[S - 1]?.length || 0) : wordsOf(quran, S, F, T);
    if (!E.length) { setMsg('اختر مدًى صحيحًا من السورة.'); return; }
    const acc = useServer;
    if (!acc && !SR && !test?.makeRec) { setMsg('هذا المتصفح لا يدعم التعرّف على الكلام. جرّب Chrome على أندرويد، أو Safari على آيفون حديث.'); return; }
    const r = R.current;
    Object.assign(r, { heardOnce: false, capFails: 0, words: E, base: 0, cursor: 0, repeats: 0, hints: 0, startedAt: Date.now(), level, practice, speak, surah: S, from: F, to: T, active: true, engine: acc ? 'accurate' : 'fast', fails: 0, doubts: new Set(), lastReason: 'silence', lastBad: -1, auto: A, located: !A, start: 0, epoch: 0, queue: [], pending: [], muted: false, log: [], seen: { idx: -1, n: 0 } });
    setWords(E); setStart(0); setDoneWords(0); setCursor(0); setBad(-1); setReveal([]); setDoubtIdx([]); setHeard(''); setRepeats(0); setHints(0); setMsg('');
    // من نقرة الطالب: وحدها تُفتح فيها الصوتيات على الجوال، فنهيّئ النبرة والنطق هنا لا عند أول «أعد»
    try {
      if (!r.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) r.ctx = new AC(); }
      r.ctx?.resume?.();
      const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u);
    } catch { /* بلا صوتيات: تبقى الإشارة المرئية */ }
    setTiming(null); setSlow(false); r.rt = [];
    if (acc) {
      if (!r.ctx) { setMsg('هذا المتصفح لا يدعم تسجيل الصوت.'); r.active = false; return; }
      setPhase('listen');
      keepAwake();
      openMic(r.ctx, (blk) => { if (!r.muted) r.seg?.feed(blk); })
        .then((close) => {
          if (!r.active) { close(); return; }
          r.closeMic = close;
          // حارسٌ: إن سكن الصوت أو قُطع الميكروفون (الجوال يفعل هذا بعد النطق والمكالمات) نُعيده بصمت، فلا ينقطع على الطالب
          r.watch = setInterval(() => {
            if (!r.active) { clearInterval(r.watch); return; }
            try { if (r.ctx && r.ctx.state !== 'running') r.ctx.resume(); } catch { /* */ }
            if (r.closeMic && r.closeMic.live && !r.closeMic.live() && !r.reopening) {
              r.reopening = true;
              try { r.closeMic(); } catch { /* */ }
              openMic(r.ctx, (blk) => { if (!r.muted) r.seg?.feed(blk); })
                .then((c2) => { if (r.active) r.closeMic = c2; else c2(); })
                .catch(() => { /* نعيد بعد ثانيتين */ })
                .finally(() => { r.reopening = false; });
            }
          }, 2000);
          r.seg = createSegmenter({ rate: r.ctx.sampleRate, onLevel: (rms) => { r.lvl = rms; }, onSegment: (audio, reason) => { r.queue.push({ audio, epoch: r.epoch, solid: reason === 'silence', afterCut: r.lastReason !== 'silence' }); r.lastReason = reason; pump(); } });
        })
        .catch(() => { setMsg('ما أُذن للميكروفون. اسمح به من إعدادات المتصفح ثم أعد المحاولة.'); finish(false); });
      return;
    }
    setPhase('listen');
    keepAwake();
    r.fresh = true;
    startRec();
    // حارسٌ للتعرّف المعلَّق: لم يبدأ الاستماع خلال ٦ث، أو سكن ٢٥ث بلا أي حدث: نُعيد تشغيله من مكان المؤشّر
    clearInterval(r.watchSR);
    r.liveAt = Date.now();
    r.watchSR = setInterval(() => {
      // الجوال (الآيفون خاصةً) يوقف التعرّف بعد نحو دقيقةٍ من القراءة، وقد يرفض إعادة تشغيله بلا نقرة من المستخدم:
      // إن بقي مغلقًا خمس ثوانٍ نُظهر زرًّا يُكمل بنقرة (وهي التي تسمح بالتشغيل)
      if (r.active && r.engine === 'fast' && !r.saying) setMicStuck(!r.recLive && Date.now() - (r.liveAt || 0) > 5000);
      if (!r.active || r.engine !== 'fast' || !r.rec || r.saying) return;
      const idle = Date.now() - (r.recEvent || 0);
      if ((!r.recLive && idle > 6000) || idle > 25000) {
        const old = r.rec; r.rec = null;
        try { old.abort(); } catch { /* مغلق */ }
        r.base = r.cursor; r.fresh = true; startRec();
      }
    }, 3000);
  };

  /** تقرير لصاحب الاختبار: ما سمعه الجهاز فعلًا وقرارُ كل خطوة. لا يُحفظ ولا يُرسل: يُنسخ ليلصقه صاحبه حيث يشاء. */
  const [copied, setCopied] = useState('');
  const copyReport = async () => {
    const r = R.current;
    const rep = { engine: r.engine, ua: navigator.userAgent, surah: r.surah, from: r.from, to: r.to, level: r.level, words: r.words.length, cursor: r.cursor, repeats: r.repeats, events: r.log };
    const text = JSON.stringify(rep);
    try { await navigator.clipboard.writeText(text); setCopied('نُسخ. الصقه في المحادثة.'); }
    catch { setCopied(text); }
  };
  /**
   * تلقين الشيخ: كلمة، أو بداية الآية، أو الآية كلها. لا يظهر شيءٌ إلا بطلب الطالب، وكل طلبٍ يُعدّ تلميحًا في سجلّه.
   * وتبدأ الآية من أولها لا من المؤشّر: من نسي كيف تبدأ يحتاج فاتحتها لا ما بعدها.
   */
  const hint = (kind = 'word') => {
    const r = R.current;
    if (r.auto && !r.located) return;       // لم نعرف بعدُ أين بدأ: لا آية نلقّنه إياها
    const cur = Math.min(r.cursor, r.words.length - 1);
    const ay = r.words[cur]?.ayah;
    const first = r.words.findIndex((x) => x.ayah === ay);
    let last = first;
    while (last + 1 < r.words.length && r.words[last + 1].ayah === ay) last++;
    let idx;
    if (kind === 'word') idx = [cur];
    else if (kind === 'start') idx = Array.from({ length: Math.min(3, last - first + 1) }, (_, k) => first + k);
    else idx = Array.from({ length: last - first + 1 }, (_, k) => first + k);
    r.hints += 1; setHints(r.hints);
    if (kind === 'word') showPeek(r.words[cur]?.raw);
    setReveal((old) => [...new Set([...old, ...idx])]);
  };
  const reset = () => { stopRec(); setPhase('pick'); setMsg(''); };

  /** كلماتُ المدى كما تُعرض: ما قرأه صحيحًا واضح، وما بعده نقاط. لا يظهر الجواب إلا إذا ضغط الطالب «تلميح»: وإلا لم يكن تسميعًا. */
  // ما قرأه الطالب صحيحًا يظهر (أخضر) كما كان؛ وما لم يقرأه بعدُ أو أخطأ فيه لا يظهر إلا بطلبه (زرٌّ أو قوله «أظهر الآية/الكلمة»)
  const shown = (i) => i < cursor || reveal.includes(i);

  const span = words.length - start;
  const pct = span > 0 ? Math.round(((cursor - start) / span) * 100) : 0;
  const waiting = auto && !R.current.located && phase === 'listen';
  const mine = [...sessions].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 15);

  return (
    <div dir="rtl" data-testid="daily-tasmee">
      <button className="text-xs text-slate-400 flex items-center gap-1 mb-2" onClick={onBack}><ChevronLeft size={14} /> الرئيسية</button>
      <h2 className="text-xl font-extrabold text-slate-800">التسميع اليومي</h2>
      <div className="text-sm text-slate-400 mt-1 mb-4">اختر ما تسمّع، واقرأه بصوتك. وإذا أخطأتَ قال لك الوكيل «أعد».</div>

      {loadErr && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm mb-3">{loadErr}</div>}
      {!quran && !loadErr && <div className="text-sm text-slate-400 py-8 text-center">جاري تحميل المصحف…</div>}

      {quran && phase === 'pick' && (
        <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-3" data-testid="daily-pick">
          <label className="block">
            <span className="text-xs text-slate-500">السورة</span>
            <select data-testid="daily-surah" className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white" value={surah}
              onChange={(e) => { const s = Number(e.target.value); setSurah(s); setFrom(1); setTo(Math.min(5, quran.s[s - 1].length)); }}>
              {SURAHS.map((n, i) => <option key={n} value={i + 1}>{i + 1}. {n}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 font-semibold"><input data-testid="daily-auto" type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> أقرأ من أي موضع في السورة</label>
          {auto
            ? <div className="text-[11px] text-slate-400 leading-5">اقرأ من أي آية تشاء، حتى من منتصف السورة، ويعرف الوكيل مكانك من أول كلماتك. وإذا انتهيتَ اضغط «انتهيت» فيُحفظ ما قرأتَه صحيحًا.</div>
            : (
              <div className="grid grid-cols-2 gap-2">
                <label className="block"><span className="text-xs text-slate-500">من آية</span>
                  <input data-testid="daily-from" type="number" min={1} max={count} inputMode="numeric" className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                    value={from} onChange={(e) => { const v = Math.max(1, Math.min(count, Number(e.target.value) || 1)); setFrom(v); if (to < v) setTo(v); }} /></label>
                <label className="block"><span className="text-xs text-slate-500">إلى آية</span>
                  <input data-testid="daily-to" type="number" min={from} max={count} inputMode="numeric" className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
                    value={to} onChange={(e) => setTo(Math.max(from, Math.min(count, Number(e.target.value) || from)))} /></label>
              </div>
            )}
          <div className="text-[11px] text-slate-400">في السورة {count} آية.</div>

          {asrOn === true && (
            <div>
              <span className="text-xs text-slate-500">طريقة السمع</span>
              <div className="flex gap-2 mt-1">
                {[['fast', 'سريع'], ['accurate', 'دقيق']].map(([k, l]) => (
                  <button key={k} type="button" data-testid={`daily-engine-${k}`} onClick={() => setEngine(k)}
                    className={`flex-1 px-3 py-2 rounded-xl text-sm font-semibold border ${(k === 'fast') === !useServer ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>{l}</button>
                ))}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 leading-5">
                {useServer
                  ? '«دقيق» يرسل صوتك إلى Google (Gemini) فيكتب ما قلتَ فعلًا، فيكشف الكلمة الناقصة والمبدَّلة والآية المتروكة. يأتي الحكم بعد أن تقف ثانيةً تقريبًا، ويحتاج إنترنت.'
                  : '«سريع» يستعمل تعرّف الجوال المدمج: فوريّ، لكنه يكمّل الآية المشهورة من عنده فقد يفوته الخطأ.'}
              </div>
            </div>
          )}

          <div>
            <span className="text-xs text-slate-500">الصرامة</span>
            <div className="flex gap-2 mt-1">
              {Object.entries(LEVEL_LABEL).map(([k, l]) => (
                <button key={k} type="button" data-testid={`daily-level-${k}`} onClick={() => setLevel(k)}
                  className={`flex-1 px-3 py-2 rounded-xl text-sm font-semibold border ${level === k ? 'bg-brand-600 text-white border-brand-600' : 'border-slate-200 text-slate-600'}`}>{l}</button>
              ))}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 leading-5">«عادي» لا يقول «أعد» إلا عن يقين: كلمةٌ ناقصةٌ أو مبدَّلةٌ بما لا يشبهها أو آيةٌ متروكة. وما التبس سماعُه (كلمةٌ قصيرةٌ التصقت بجاراتها في القراءة السريعة، أو سُمعت قريبةً) يمرّره ويحسبه «موضع شكّ» يُراجَع مع الشيخ، فلا يملّك بأخطاءٍ كاذبة. و«صارم» يُعلن كل اختلاف، وقد يقول «أعد» لقراءةٍ صحيحة إذا أخطأ السماع.</div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} /> ينطق الوكيل «أعد» بصوت</label>
          <label className="flex items-center gap-2 text-sm text-slate-600"><input data-testid="daily-practice" type="checkbox" checked={practice} onChange={(e) => setPractice(e.target.checked)} /> تجربة: بلا حفظ (لتعرف كيف يسمعك الجهاز)</label>

          {msg && <div className="text-red-600 text-sm">{msg}</div>}
          <button data-testid="daily-start" disabled={asrOn === null} onClick={() => begin()} className="w-full bg-brand-600 disabled:opacity-60 text-white font-bold rounded-xl py-3 flex items-center justify-center gap-2"><Mic size={18} /> ابدأ التسميع</button>
          <div className="text-[11px] text-slate-400 leading-5">
            يكشف الكلمة الناقصة والمبدَّلة والآية المتروكة. ولا يحكم على التجويد (المدود والغنة والمخارج)، فيبقى للشيخ. ولا يحفظ التطبيق صوتك، تُحفظ النتيجة فقط. {useServer ? 'وفي «دقيق» يُرسل مقطع الصوت عبر خادم الفريق إلى Google (Gemini) لتحويله إلى نصّ، ولا يُحفظ عندنا؛ وقد تستعمله Google بحسب خطتها المجانية. ولمن لا يريد ذلك «سريع».' : 'وفي «سريع» يحوّل متصفحُك الصوتَ إلى نصٍّ عبر خدمة التعرّف التي يستعملها جهازك.'}
          </div>
        </div>
      )}

      {quran && phase === 'listen' && (
        <div className="bg-white rounded-2xl border border-slate-100 p-4" data-testid="daily-listen">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" /> {busy ? 'أحلّل…' : (R.current.engine === 'accurate' || micLive ? 'أسمعك…' : 'جارٍ تشغيل الميكروفون… انتظر لحظة')} {SURAHS[surah - 1]}{auto ? '' : ` (${from}–${to})`}
            </div>
            <div className="text-xs text-slate-400" data-testid="daily-progress">{waiting ? 'اقرأ من أي آية' : `${cursor - start} من ${adad(span, WORD)}`}</div>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-3"><div className="h-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} /></div>
          {R.current.engine === 'accurate' && (
            <div className="mb-3" data-testid="daily-meter">
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-red-400 transition-all duration-100" style={{ width: `${Math.min(100, Math.round(lvl * 500))}%` }} /></div>
              <div className="text-[11px] text-slate-400 mt-1 flex justify-between">
                <span>{busy ? 'أحلّل ما قلت…' : 'يسمعك'}</span>
                {timing && <span data-testid="daily-timing">آخر ردّ: {(timing.ms / 1000).toFixed(1)} ث لكلامٍ {timing.secs.toFixed(1)} ث</span>}
              </div>
            </div>
          )}
          {micStuck && R.current.engine === 'fast' && (
            <button data-testid="daily-mic-restart" onClick={() => { const r = R.current; const old = r.rec; r.rec = null; try { old?.abort(); } catch { /* مغلق */ } r.base = r.cursor; r.fresh = true; r.liveAt = Date.now(); setMicStuck(false); startRec(); }} className="mb-3 w-full text-sm bg-amber-500 text-white font-bold rounded-xl py-3">توقّف الميكروفون — اضغط هنا ليكمل</button>
          )}
          {R.current.engine === 'accurate' && (
            <button data-testid="daily-send" onClick={() => R.current.seg?.flush(true)} className="mb-3 w-full text-xs border border-slate-200 text-slate-600 rounded-xl py-2">أرسل ما قلته الآن</button>
          )}
          {slow && R.current.engine === 'accurate' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3 text-xs text-amber-800 leading-5" data-testid="daily-slow">
              الرد يتأخّر. تأكد من الإنترنت، أو ارجع واختر «سريع».
            </div>
          )}

          {claimed && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-2 mb-3 text-center text-sm text-green-800" data-testid="daily-claimed">الكلمة كانت: «{claimed}»، وأكملنا معك.</div>
          )}

          {bad >= 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-3 text-center" data-testid="daily-repeat">
              <div className="text-red-700 font-extrabold text-lg flex items-center justify-center gap-2"><RotateCcw size={18} /> أعد</div>
              <div className="text-sm text-red-600 mt-1">أعد من الموضع الأحمر — أو قل «قلتها صحيحة»</div>
              {peek && <div className="text-3xl font-extrabold text-red-700 my-2" data-testid="daily-peek">{peek}</div>}
              {practice && <div className="text-[11px] text-slate-500 mt-1" data-testid="daily-expected">(تجربة) المتوقع: «{words[bad]?.raw}» — قارنها بسطر «سمعتُ» تحت</div>}
              <div className="flex gap-2 justify-center mt-2">
                <button data-testid="daily-show-word" onClick={() => hint('word')} className="text-xs border border-red-200 text-red-700 rounded-lg px-3 py-1.5">أظهر لي الكلمة</button>
                <button data-testid="daily-confirm" onClick={confirmBad} className="text-xs bg-red-600 text-white rounded-lg px-3 py-1.5">قلتها صحيحة، أكمل</button>
              </div>
            </div>
          )}

          <div className="leading-10 text-lg text-slate-800 min-h-[60px]" data-testid="daily-words">
            {waiting
              ? <span className="text-sm text-slate-400">اقرأ من أي آية في السورة، وأعرف مكانك من أول كلماتك.</span>
              : words.map((x, i) => (i < start ? null : (
                <span key={i} className={`inline-block mx-0.5 ${i < cursor ? (doubtIdx.includes(i) ? 'text-amber-600 underline decoration-dotted' : 'text-green-700') : i === bad ? 'text-red-600 font-bold' : 'text-slate-300'}`}>
                  {shown(i) ? x.raw : '••••'}
                </span>
              )))}
          </div>

          {doubtIdx.some((i) => i >= start && i < cursor) && <div className="text-[11px] text-amber-700 mt-2" data-testid="daily-doubt-legend">النقاط البرتقالية: مواضع لم أتأكد من سماعها.</div>}
          <div className="text-[11px] text-slate-400 mt-3 min-h-[16px]" data-testid="daily-heard">{heard ? `سمعتُ: ${heard}` : 'ابدأ القراءة…'}</div>
          {msg && <div className="text-red-600 text-sm mt-2">{msg}</div>}
          <div className="flex flex-wrap gap-2 mt-3">
            <button data-testid="daily-hint-word" onClick={() => hint('word')} className="flex items-center gap-1 text-xs border border-slate-200 text-slate-600 rounded-xl px-3 py-2"><Eye size={14} /> الكلمة</button>
            <button data-testid="daily-hint-start" onClick={() => hint('start')} className="text-xs border border-slate-200 text-slate-600 rounded-xl px-3 py-2">بداية الآية</button>
            <button data-testid="daily-hint-ayah" onClick={() => hint('ayah')} className="text-xs border border-slate-200 text-slate-600 rounded-xl px-3 py-2">الآية كاملة</button>
            <button data-testid="daily-stop" onClick={() => finish(false, true)} className="basis-full text-sm border border-slate-200 text-slate-700 rounded-xl py-2.5 flex items-center justify-center gap-1"><MicOff size={14} /> {auto ? 'انتهيت (أحفظ ما قرأت)' : 'انتهيت'}</button>
          </div>
          <div className="text-[11px] text-slate-400 mt-2 flex items-center gap-1"><Volume2 size={12} /> {repeats ? `أعدتَ ${adad(repeats, 'time')}` : 'بلا إعادة'}{hints ? ` · تلميحات ${hints}` : ''}</div>
        </div>
      )}

      {phase === 'done' && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-5 text-center" data-testid="daily-done">
          <div className="w-12 h-12 rounded-full bg-green-600 text-white flex items-center justify-center mx-auto mb-2"><Check size={26} /></div>
          <div className="text-green-800 font-extrabold text-lg">أحسنت! أتممتَ المدى</div>
          <div className="text-sm text-green-700 mt-1">{SURAHS[surah - 1]} ({from}–{to}) · {adad(doneWords || words.length, WORD)} · {repeats ? `أعدتَ ${adad(repeats, 'time')}` : 'بلا إعادة'}{hints ? ` · تلميحات ${hints}` : ''}</div>
          {doubtCount > 0 && <div className="text-xs text-amber-700 mt-2" data-testid="daily-doubts">مواضع لم أتأكد من سماعها: {doubtCount}. راجعها مع الشيخ.</div>}
          {practice && <div className="text-xs text-slate-500 mt-2">كانت تجربة، فلم تُحفظ.</div>}
          {practice && (
            <div className="mt-3">
              <button data-testid="daily-copy" onClick={copyReport} className="text-xs border border-slate-300 text-slate-600 rounded-lg px-3 py-1.5">نسخ تقرير التجربة</button>
              {copied && <div className="text-[11px] text-slate-500 mt-1 break-all select-all" dir="ltr">{copied}</div>}
            </div>
          )}
          <button onClick={reset} className="mt-4 bg-brand-600 text-white font-bold rounded-xl px-5 py-2.5 text-sm">تسميع جديد</button>
          {surah < 114 && <button onClick={() => begin({ surah: surah + 1 })} data-testid="daily-next-surah" className="mt-4 mr-2 bg-green-600 text-white font-bold rounded-xl px-5 py-2.5 text-sm">أكمل: سورة {SURAHS[surah]}</button>}
          <button onClick={onBack} data-testid="daily-home" className="mt-4 mr-2 border border-slate-300 text-slate-700 font-bold rounded-xl px-5 py-2.5 text-sm">الرئيسية</button>
        </div>
      )}

      {phase === 'stopped' && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-center" data-testid="daily-stopped">
          <div className="text-amber-800 font-bold">توقّف التسميع قبل أن يكتمل</div>
          <div className="text-sm text-amber-700 mt-1">{auto ? 'ما قرأتَه صحيحًا أقل من ثلاث كلمات فلم يُحفظ.' : `وصلتَ إلى ${cursor} من ${adad(words.length, WORD)}، ولا تُحفظ إلا الجلسة المكتملة.`}</div>
          {msg && <div className="text-red-600 text-sm mt-2">{msg}</div>}
          {practice && (
            <div className="mt-3">
              <button data-testid="daily-copy" onClick={copyReport} className="text-xs border border-slate-300 text-slate-600 rounded-lg px-3 py-1.5">نسخ تقرير التجربة</button>
              {copied && <div className="text-[11px] text-slate-500 mt-1 break-all select-all" dir="ltr">{copied}</div>}
            </div>
          )}
          <button onClick={reset} className="mt-4 bg-brand-600 text-white font-bold rounded-xl px-5 py-2.5 text-sm">حاول من جديد</button>
          <button onClick={onBack} data-testid="daily-home" className="mt-4 mr-2 border border-slate-300 text-slate-700 font-bold rounded-xl px-5 py-2.5 text-sm">الرئيسية</button>
        </div>
      )}

      {mine.length > 0 && (
        <div className="mt-5" data-testid="daily-history">
          <div className="text-sm font-bold text-slate-700 mb-2">سجلّي في التسميع اليومي</div>
          <div className="bg-white rounded-2xl border border-slate-100 divide-y divide-slate-50">
            {mine.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="text-slate-700">{SURAHS[s.surah - 1]} <span className="text-slate-400 text-xs">({s.from}–{s.to})</span></span>
                <span className="text-xs text-slate-400">{dayText(s.at)} · {s.repeats ? `${s.repeats} إعادة` : 'بلا إعادة'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
