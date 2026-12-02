"use client";

import { useEffect, useState } from "react";

type Health = {
  integrationConfigured: boolean;
  generationEnabled: boolean;
  note: string;
};

export default function HomePage() {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("natural");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("در حال بررسی اتصال...");
  const [health, setHealth] = useState<Health | null>(null);
  const [imageUrl, setImageUrl] = useState("");

  useEffect(() => {
    fetch("/api/health", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: Health) => {
        setHealth(data);
        setStatus(data.integrationConfigured ? "اتصال پیکربندی شده" : "در انتظار اتصال موتور GPU");
      })
      .catch(() => setStatus("وضعیت اتصال قابل دریافت نیست"));
  }, []);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  async function submitPrompt() {
    setStatus("");
    if (!health?.generationEnabled) {
      setStatus("موتور GPU هنوز به این پروژه متصل نشده است.");
      return;
    }
    if (prompt.trim().length < 3) {
      setStatus("لطفاً توضیح تصویر را کامل‌تر بنویس.");
      return;
    }
    setBusy(true);
    setImageUrl("");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), style, width: 512, height: 512 }),
      });
      if (!response.ok) {
        const data = await response.json() as { message?: string };
        setStatus(data.message ?? "درخواست تولید تصویر ناموفق بود.");
        return;
      }
      const blob = await response.blob();
      setImageUrl(URL.createObjectURL(blob));
      setStatus("تصویر با موفقیت تولید شد.");
    } catch {
      setStatus("ارتباط با موتور برقرار نشد. دوباره تلاش کن.");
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
            <p>موتور مستقل تولید تصویر YES</p>
          </div>
        </div>
        <span className="status">{health?.generationEnabled ? "موتور متصل" : "در انتظار اتصال"}</span>
      </header>
      <section className="hero">
        <div className="eyebrow">YES CREATIVE SYSTEM</div>
        <h2>ایده‌ات را به تصویر تبدیل کن</h2>
        <p>نسخهٔ پایه برای تولید یک تصویر ۵۱۲×۵۱۲ در هر درخواست طراحی شده است.</p>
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
              maxLength={1200}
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
          <button className="primary" onClick={submitPrompt} disabled={busy || !health?.generationEnabled}>
            {busy ? "در حال تولید تصویر..." : "تولید تصویر"}
          </button>
          <p className="notice">مدل پایهٔ پیشنهادی: segmind/tiny-sd · وضوح: ۵۱۲×۵۱۲ · یک تصویر در هر درخواست.</p>
          {status && <div className={status.includes("موفقیت") ? "result success" : "result error"} role="status">{status}</div>}
        </div>
        <div className="card">
          <h3>پیش‌نمایش خروجی</h3>
          <div className="preview">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="تصویر تولیدشده توسط YES Image Engine" style={{ width: "100%", height: "auto", borderRadius: 12 }} />
            ) : (
              <div>
                <div className="preview-icon">✧</div>
                <h4>هنوز تصویری تولید نشده</h4>
                <p>{health?.note ?? "وضعیت موتور در حال بررسی است."}</p>
              </div>
            )}
          </div>
        </div>
      </section>
      <footer className="footer">YES Image Engine · Vercel + Hugging Face ZeroGPU</footer>
    </main>
  );
}
