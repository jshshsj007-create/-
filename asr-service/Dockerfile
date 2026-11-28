FROM python:3.11-slim

RUN useradd -m -u 1000 user
USER user
ENV PATH=/home/user/.local/bin:$PATH
WORKDIR /home/user/app

COPY --chown=user requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# النموذج يُنزَّل وقت البناء على نسخةٍ مثبّتة (revision): لا يتغيّر تحت أقدامنا، ولا يتأخر أول طلب بتنزيله
RUN python -c "from huggingface_hub import snapshot_download; snapshot_download('hkhan0327/faster-whisper-base-ar-quran', revision='b704f0275faa945b52c01180a1f579d2cee119fd', local_dir='/home/user/model')"

COPY --chown=user app.py .
EXPOSE 7860
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
