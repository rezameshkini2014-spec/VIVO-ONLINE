---
title: YES Image Engine
emoji: 🎨
colorFrom: indigo
colorTo: purple
sdk: gradio
app_file: app.py
python_version: "3.10.13"
pinned: false
short_description: Lightweight YES text-to-image engine
---

# YES Image Engine

موتور مستقل تولید تصویر برای YES GPT.

## نقش پلتفرم‌ها

- GitHub: کد منبع، نسخه‌بندی و مستندات
- Vercel: رابط وب و API هماهنگ‌کننده
- Hugging Face Spaces ZeroGPU: اجرای آزمایشی مدل تصویری از طریق Gradio

## وضعیت

- رابط فارسی راست‌چین: پیاده‌سازی شده.
- API سلامت و اعتبارسنجی: پیاده‌سازی شده.
- آداپتور اتصال Gradio: پیاده‌سازی اولیه.
- برنامهٔ Gradio برای ZeroGPU: آمادهٔ اجرا.
- مدل آزمایشی: `segmind/tiny-sd`، خروجی ۵۱۲×۵۱۲.
- ایجاد Space در حساب Hugging Face: انجام نشده؛ نیازمند دسترسی صاحب حساب.
- متغیرهای محرمانهٔ Vercel: هنوز تنظیم نشده‌اند.
- تولید تصویر واقعی: تا زمان اتصال Space و تنظیم متغیرها غیرفعال است.
- انتشار Production: انجام نشده.

## محدودیت‌ها

ZeroGPU برای حساب رایگان در حال حاضر ۵ دقیقه زمان GPU روزانه دارد و صف انتظار نیز ممکن است. تولید نامحدود رایگان تضمین نمی‌شود.

مدل `segmind/tiny-sd` دارای مجوز CreativeML OpenRAIL-M است. پیش از ارائهٔ عمومی یا تجاری، متن کامل مجوز و محدودیت‌های استفاده باید بررسی شود.

## راه‌اندازی Space

این مخزن شامل فایل `app.py` و `requirements.txt` است. هنگام ایجاد Space باید SDK روی Gradio و سخت‌افزار روی ZeroGPU تنظیم شود. مقدار سخت‌افزار از تنظیمات خود Space تعیین می‌شود؛ صرف نوشتن آن در README تضمین‌کنندهٔ انتخاب GPU نیست.

Space باید خصوصی بماند تا اجرای مدل از مسیر Vercel و با توکن سمت سرور انجام شود.

## متغیرهای Vercel

این متغیرها فقط در Environment Variables پروژهٔ Vercel ثبت شوند:

- `HF_SPACE_URL`: نشانی خصوصی Space، مانند `https://<space-name>.hf.space`
- `HF_TOKEN`: توکن دارای مجوز خواندن Space خصوصی

هرگز این مقادیر را در GitHub، کد سمت مرورگر یا پیام عمومی قرار نده.

## توسعهٔ وب

```bash
npm install
npm run typecheck
npm run build
```

Vercel مسئول رابط، اعتبارسنجی و هماهنگی درخواست است؛ اجرای مدل GPU در Space انجام می‌شود.
