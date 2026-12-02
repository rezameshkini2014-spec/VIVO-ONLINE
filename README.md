---
title: YES Image Engine
emoji: 🎨
colorFrom: indigo
colorTo: purple
sdk: gradio
app_file: hf-space/app.py
python_version: "3.10.13"
hardware: zero
pinned: false
---

# YES Image Engine

موتور مستقل تولید تصویر برای YES GPT.

- GitHub: کد منبع و نسخه‌بندی
- Vercel: رابط وب و API هماهنگ‌کننده
- Hugging Face Spaces ZeroGPU: اجرای آزمایشی مدل تصویری PyTorch از طریق Gradio

## وضعیت

- رابط فارسی و راست‌چین: پیاده‌سازی شده.
- API سلامت و اعتبارسنجی: پیاده‌سازی شده.
- آداپتور امن اتصال به Gradio Space: پیاده‌سازی اولیه.
- نمونهٔ Gradio برای ZeroGPU: آمادهٔ انتقال به Space.
- مدل آزمایشی: `segmind/tiny-sd`، خروجی ۵۱۲×۵۱۲.
- ایجاد و میزبانی Space در حساب Hugging Face: انجام نشده؛ نیازمند دسترسی صاحب حساب.
- متغیرهای محرمانهٔ Vercel: هنوز تنظیم نشده‌اند.
- تولید تصویر واقعی: تا زمان اتصال Space و تنظیم متغیرها غیرفعال است.
- انتشار Production: انجام نشده.

## محدودیت‌ها

ZeroGPU برای حساب رایگان در حال حاضر ۵ دقیقه زمان GPU روزانه دارد و صف انتظار نیز ممکن است؛ تولید نامحدود رایگان تضمین نمی‌شود.

مدل `segmind/tiny-sd` دارای مجوز CreativeML OpenRAIL-M است. پیش از ارائهٔ عمومی یا تجاری، متن کامل مجوز و محدودیت‌های استفاده باید بررسی شود.

## متغیرهای Vercel

این متغیرها فقط در تنظیمات Environment Variables پروژهٔ Vercel ثبت شوند:

- `HF_SPACE_URL`: نشانی Space خصوصی، مانند `https://<space-name>.hf.space`
- `HF_TOKEN`: توکن دارای مجوز خواندن Space خصوصی
- `YES_IMAGE_INTERNAL_TOKEN`: راز تصادفی بلند برای احراز هویت درخواست‌های سروربه‌سرور

هیچ‌کدام نباید در GitHub یا کد سمت مرورگر قرار گیرند.

## توسعه

```bash
npm install
npm run typecheck
npm run build
```

Vercel مسئول رابط، اعتبارسنجی و هماهنگی درخواست است؛ اجرای مدل GPU در Space انجام می‌شود. تعویض مدل باید بدون بازنویسی رابط ممکن باشد.
