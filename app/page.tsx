"use client";

import { useEffect, useState } from "react";

type Health = {
  integrationConfigured: boolean;
  generationEnabled: boolean;
  note: string;
  configuration?: { spaceUrlConfigured: boolean; accessTokenConfigured: boolean };
};

const styles = [
  { value: "natural", label: "طبیعی" },
  { value: "illustration", label: "تصویرسازی" },
  { value: "digital-art", label: "هنر دیجیتال" },
  { value: "photographic", label: "واقع‌گرایانه" },
];

export default function HomePage() {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("natural");
  const [seed, setSeed] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("در حال بررسی تنظیمات اتصال...");
  const [health, setHealth] = useState<Health | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [generatedAt, setGeneratedAt] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("health");
        return response.json() as Promise<Health>;
      })
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setStatus(data.generationEnabled
          ? "تنظیمات اتصال ثبت شده‌اند؛ دسترس‌پذیری GPU هنگام درخواست بررسی می‌شود."
          : "برای فعال‌شدن تولید تصویر، اتصال امن موتور GPU باید تکمیل شود.");
      })
      .catch(() => {
        if (active) setStatus("وضعیت سرویس قابل دریافت نیست.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  async function submitPrompt() {
    if (busy) return;
    if (!health?.generationEnabled) {
      setStatus("اتصال موتور GPU هنوز پیکربندی نشده است.");
      return;
    }
    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 3) {
      setStatus("توضیح تصویر باید حداقل ۳ نویسه داشته باشد.");
      return;
    }
    const numericSeed = seed.trim() === "" ? -1 : Number(seed);
    if (numericSeed !== -1 && (!Number.isSafeInteger(numericSeed) || numericSeed < 0 || numericSeed > 2147483647)) {
      setStatus("Seed باید یک عدد صحیح بین ۰ تا ۲٬۱۴۷٬۴۸۳٬۶۴۷ باشد.");
      return;
    }

    setBusy(true);
    setStatus("درخواست به صف موتور تصویر ارسال شد...");
    setImageUrl("");
    setGeneratedAt("");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: cleanPrompt,
          style,
          seed: numericSeed,
          width: 512,
          height: 512,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({})) as { message?: string };
        setStatus(data.message ?? "تولید تصویر ناموفق بود. دوباره تلاش کن.");
        return;
      }
      const blob = await response.blob();
      if (!blob.type.startsWith("image/") || blob.size === 0) {
        setStatus("پاسخ موتور، فایل تصویر معتبر نبود.");
        return;
      }
      setImageUrl(URL.createObjectURL(blob));
      setGeneratedAt(new Date().toLocaleString("fa-IR"));
      setStatus("تصویر با موفقیت تولید شد.");
    } catch {
      setStatus("ارتباط با موتور برقرار نشد. وضعیت صف یا اتصال را بررسی کن.");
    } finally {
      setBusy(false);
    }
  }

  function downloadImage() {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = "yes-image.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">YES</div>
          <div>
            <h1>YES Image Engine</h1>
            <p>موتور تولید تصویر خانوادهٔ YES</p>
          </div>
        </div>
        <span className={health?.generationEnabled ? "status configured" : "status"}>
          {health?.generationEnabled ? "تنظیمات ثبت‌شده" : "اتصال تکمیل نشده"}
        </span>
      </header>

      <section className="hero">
        <div className="eyebrow">YES CREATIVE SYSTEM</div>
        <h2>ایده‌ات را به تصویر تبدیل کن</h2>
        <p>توضیح تصویر را بنویس، سبک دلخواهت را انتخاب کن و خروجی را دریافت کن.</p>
      </section>

      <section className="workspace">
        <div className="card">
          <div className="section-heading">
            <div>
              <span className="section-kicker">IMAGE GENERATOR</span>
              <h3>ساخت تصویر جدید</h3>
            </div>
            <span className="size-chip">۵۱۲ × ۵۱۲</span>
          </div>

          <div className="field">
            <div className="label-line">
              <label className="field-label" htmlFor="prompt">توضیح تصویر</label>
              <span className="counter">{prompt.length.toLocaleString("fa-IR")} / ۱۲۰۰</span>
            </div>
            <textarea
              id="prompt"
              dir="auto"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value.slice(0, 1200))}
              placeholder="مثلاً: یک کتابخانهٔ مدرن و آرام، نور گرم عصرگاهی، جزئیات دقیق و ترکیب‌بندی متعادل..."
              maxLength={1200}
              aria-describedby="prompt-help"
            />
            <p id="prompt-help" className="field-help">سوژه، محیط، نورپردازی و حال‌وهوای تصویر را با جزئیات توصیف کن.</p>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="style">سبک تصویر</label>
            <select id="style" value={style} onChange={(event) => setStyle(event.target.value)}>
              {styles.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>

          <details className="advanced">
            <summary>تنظیمات پیشرفته</summary>
            <div className="field seed-field">
              <label className="field-label" htmlFor="seed">Seed ثابت (اختیاری)</label>
              <input
                id="seed"
                type="number"
                min="0"
                max="2147483647"
                step="1"
                value={seed}
                onChange={(event) => setSeed(event.target.value)}
                placeholder="خالی = انتخاب تصادفی"
              />
              <p className="field-help">برای آزمایش تکرارپذیری، یک عدد ثابت وارد کن. با تغییر Seed، خروجی می‌تواند متفاوت شود.</p>
            </div>
          </details>

          <button className="primary" onClick={submitPrompt} disabled={busy || !health?.generationEnabled}>
            {busy ? <><span className="spinner" aria-hidden="true" /> در حال پردازش...</> : "تولید تصویر"}
          </button>

          <div className="status-message" role="status" aria-live="polite">{status}</div>
          <p className="notice">مدل پایه: segmind/tiny-sd · یک تصویر در هر درخواست · وضوح ثابت ۵۱۲×۵۱۲</p>
        </div>

        <div className="card output-card">
          <div className="section-heading">
            <div>
              <span className="section-kicker">YOUR RESULT</span>
              <h3>پیش‌نمایش خروجی</h3>
            </div>
            {imageUrl && <span className="result-dot">آماده</span>}
          </div>
          <div className={imageUrl ? "preview has-image" : "preview"}>
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="تصویر تولیدشده توسط YES Image Engine" />
            ) : (
              <div className="empty-state">
                <div className="preview-icon" aria-hidden="true">✧</div>
                <h4>تصویرت اینجا نمایش داده می‌شود</h4>
                <p>{health?.note ?? "وضعیت موتور در حال بررسی است."}</p>
              </div>
            )}
          </div>
          {imageUrl && (
            <div className="result-actions">
              <button className="secondary" onClick={downloadImage}>دریافت تصویر</button>
              <span className="generated-at">{generatedAt}</span>
            </div>
          )}
        </div>
      </section>

      <section className="info-strip">
        <div><strong>حریم خصوصی</strong><span>کلید دسترسی فقط سمت سرور نگهداری می‌شود.</span></div>
        <div><strong>پردازش ابری</strong><span>مدل روی زیرساخت GPU اجرا می‌شود.</span></div>
        <div><strong>نسخهٔ پایه</strong><span>خروجی آزمایشی با وضوح ثابت ۵۱۲×۵۱۲.</span></div>
      </section>

      <footer className="footer">YES Image Engine <span>·</span> Vercel + Hugging Face ZeroGPU</footer>
    </main>
  );
}
