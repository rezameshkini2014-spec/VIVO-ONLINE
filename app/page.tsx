"use client";

import { useState } from "react";

type ApiResponse = { error?: string; message?: string };

export default function HomePage() {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("natural");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submitPrompt() {
    setMessage("");
    if (prompt.trim().length < 3) {
      setMessage("لطفاً توضیح تصویر را کامل‌تر بنویس.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), style, width: 512, height: 512 }),
      });
      const data = (await response.json()) as ApiResponse;
      setMessage(data.message ?? "مدل تولید تصویر هنوز متصل نشده است.");
    } catch {
      setMessage("ارتباط با موتور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="logo">YES</div>
          <div>
            <h1>YES Image Engine</h1>
            <p>موتور تصویر اختصاصی YES</p>
          </div>
        </div>
        <span className="status">در حال توسعه · تولید غیرفعال</span>
      </header>

      <section className="hero">
        <div className="eyebrow">YES CREATIVE SYSTEM</div>
        <h2>ایده‌ات را به تصویر تبدیل کن</h2>
        <p>محیط اولیهٔ موتور تصویر YES. رابط و API آماده‌سازی شده‌اند؛ اتصال مدل هنوز انجام نشده است.</p>
      </section>

      <section className="workspace">
        <div className="card">
          <h3>ساخت تصویر جدید</h3>
          <div className="field">
            <label className="field-label" htmlFor="prompt">توضیح تصویر</label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="مثلاً: یک منظرهٔ آرام کوهستانی هنگام طلوع آفتاب..."
              maxLength={2000}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="style">سبک تصویر</label>
            <select id="style" value={style} onChange={(event) => setStyle(event.target.value)}>
              <option value="natural">طبیعی</option>
              <option value="illustration">تصویرسازی</option>
              <option value="digital-art">هنر دیجیتال</option>
              <option value="photographic">واقع‌گرایانه</option>
            </select>
          </div>
          <button className="primary" onClick={submitPrompt} disabled={busy}>
            {busy ? "در حال بررسی درخواست..." : "ارسال درخواست آزمایشی"}
          </button>
          <p className="notice">وضوح هدف نسخهٔ اولیه: ۵۱۲×۵۱۲ · هر درخواست: یک تصویر. تا زمان اتصال مدل، تصویری ساخته نمی‌شود.</p>
          {message && <div className="result error" role="status">{message}</div>}
        </div>

        <div className="card">
          <h3>پیش‌نمایش خروجی</h3>
          <div className="preview">
            <div>
              <div className="preview-icon">✧</div>
              <h4>هنوز تصویری تولید نشده</h4>
              <p>پس از اتصال و آزمایش مدل واقعی، خروجی تصویر در این قسمت نمایش داده می‌شود.</p>
            </div>
          </div>
        </div>
      </section>
      <footer className="footer">YES Image Engine · نسخهٔ پایه · فقط GitHub و Vercel</footer>
    </main>
  );
}
