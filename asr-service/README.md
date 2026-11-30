---
title: Faid Tasmee ASR
emoji: 🎙️
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
license: apache-2.0
---

خادمٌ صغير يحوّل صوت التسميع إلى نصٍّ بنموذج قرآني (Tarteel whisper-base-ar-quran، رخصة Apache-2.0، بنسخة CTranslate2 من hkhan0327).
يُستدعى من خادم التطبيق وحده (netlify/lib/asr.mjs) بترويسة `x-asr-token`، ولا يُحفظ فيه صوتٌ ولا نصّ.

## النشر على Hugging Face Spaces

> تنبيه (شوهد في الواجهة): مساحات Docker وGradio صارت **تتطلب اشتراك PRO المدفوع**؛ المجاني منها «Static» فقط ولا يشغّل خادمًا. فهذا المسار ليس مجانيًا. ويصلح لأي استضافةٍ تشغّل صور Docker.

1. حسابٌ على huggingface.co (واشتراك PRO)، ثم Space جديد: SDK = Docker (Blank)، العتاد = CPU basic (مجاني).
2. ارفع الملفات الأربعة من هذا المجلد: `README.md` و`Dockerfile` و`app.py` و`requirements.txt`.
3. من Settings ← Variables and secrets أضف **Secret** باسم `ASR_TOKEN` وقيمته كلمةٌ طويلةٌ عشوائية من اختيارك.
4. بعد أن تصير الحالة Running افتح `https://<الحساب>-<الاسم>.hf.space/` فيظهر `{"ok":true}`.
5. في Netlify (Environment variables) أضف `ASR_URL` = ذلك العنوان، و`ASR_TOKEN` = نفس الكلمة. لا تُكتب الكلمة هنا ولا في المحادثة.

النائم (في الخطط التي تنام) ينام بعد ٤٨ ساعةً بلا استعمال، ويوقظه التطبيق عند فتح شاشة التسميع، فيتأخّر أول مقطعٍ بعد النوم دقيقةً تقريبًا.
