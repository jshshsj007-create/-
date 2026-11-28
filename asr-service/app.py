"""
خادم التعرّف على صوت التسميع.

لماذا هنا لا على الجوال؟ جُرّب النموذج على جوال صاحب التطبيق فكان بطيئًا فتراكمت الأخطاء. وعلى هذا الخادم يأخذ المقطع
نحو نصف ثانية. ولا يُرسل للنموذج نصُّ الآية (لا prompt) لئلا يكمّل به ما قاله الطالب فيخفي الخطأ الذي نبحث عنه.

يُقبل المقطع WAV بـ16 بت أحاديًّا ١٦ ألفًا فقط، وبترويسة سرّية يعرفها خادم التطبيق وحده. وبلا سرٍّ مضبوط يرفض كل شيء.
"""
import hmac
import io
import os
import threading
import wave

import numpy as np
from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from faster_whisper import WhisperModel

MODEL_DIR = os.environ.get("MODEL_DIR", "/home/user/model")
TOKEN = os.environ.get("ASR_TOKEN", "")
MAX_SECONDS = 40
MIN_SECONDS = 0.1

app = FastAPI()
model = WhisperModel(MODEL_DIR, device="cpu", compute_type="int8", cpu_threads=2)
# مقطعان في وقتٍ واحد على الأكثر: الباقي ينتظر دوره بدل أن يبطئ الجميع
gate = threading.Semaphore(2)


@app.get("/")
def health():
    return {"ok": True}


def pcm(body: bytes) -> np.ndarray:
    try:
        with wave.open(io.BytesIO(body)) as w:
            if w.getnchannels() != 1 or w.getsampwidth() != 2 or w.getframerate() != 16000:
                raise ValueError("format")
            n = w.getnframes()
            if n < 16000 * MIN_SECONDS or n > 16000 * MAX_SECONDS:
                raise ValueError("length")
            return np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768
    except (wave.Error, EOFError, ValueError):
        raise HTTPException(status_code=400, detail="bad_audio")


def run(audio: np.ndarray) -> str:
    with gate:
        segs, _ = model.transcribe(
            audio, language="ar", beam_size=1, temperature=0,
            condition_on_previous_text=False, without_timestamps=True,
        )
        return " ".join(s.text for s in segs).strip()


@app.post("/transcribe")
async def transcribe(req: Request):
    sent = req.headers.get("x-asr-token", "")
    if not TOKEN or not hmac.compare_digest(sent.encode(), TOKEN.encode()):
        raise HTTPException(status_code=401, detail="unauthorized")
    body = await req.body()
    if len(body) > 44 + 32000 * MAX_SECONDS:
        raise HTTPException(status_code=400, detail="bad_audio")
    return {"text": await run_in_threadpool(run, pcm(body))}
