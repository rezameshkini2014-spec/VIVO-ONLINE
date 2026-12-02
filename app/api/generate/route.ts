import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 240;

type GenerateRequest = {
  prompt?: unknown;
  style?: unknown;
  width?: unknown;
  height?: unknown;
  seed?: unknown;
};

const allowedStyles = new Set(["natural", "illustration", "digital-art", "photographic"]);
const allowedImageTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_PROMPT_LENGTH = 1200;
const MAX_IMAGE_BYTES = 4_000_000;

function jsonError(error: string, message: string, status: number) {
  return NextResponse.json({ error, message }, { status });
}

function getSpaceBaseUrl() {
  const raw = process.env.HF_SPACE_URL;
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      !url.hostname.endsWith(".hf.space") ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.pathname !== "/" && url.pathname !== "")
    ) return null;
    return url;
  } catch {
    return null;
  }
}

function extractSsePayload(sse: string): unknown {
  const blocks = sse.split(/\r?\n\r?\n/).reverse();
  for (const block of blocks) {
    const line = block.split(/\r?\n/).find((item) => item.startsWith("data:"));
    if (!line) continue;
    const raw = line.slice(5).trim();
    if (!raw || raw === "[DONE]") continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object" && "data" in parsed) {
        const data = (parsed as { data?: unknown }).data;
        if (Array.isArray(data)) return data;
      }
    } catch {
      continue;
    }
  }
  return null;
}

function safeImageUrl(value: unknown, base: URL): URL | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value, base);
    const allowedHost =
      url.hostname === base.hostname ||
      url.hostname.endsWith(".hf.space") ||
      url.hostname.endsWith(".huggingface.co");
    if (url.protocol !== "https:" || !allowedHost || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const spaceBase = getSpaceBaseUrl();
  const hfToken = process.env.HF_TOKEN;
  if (!spaceBase || !hfToken) {
    return jsonError("ENGINE_NOT_CONFIGURED", "اتصال امن به موتور GPU هنوز پیکربندی نشده است.", 503);
  }

  let body: GenerateRequest;
  try {
    body = (await request.json()) as GenerateRequest;
  } catch {
    return jsonError("INVALID_JSON", "درخواست ارسالی معتبر نیست.", 400);
  }

  if (typeof body.prompt !== "string") {
    return jsonError("INVALID_PROMPT", "توضیح تصویر معتبر نیست.", 400);
  }
  const prompt = body.prompt.trim();
  if (prompt.length < 3 || prompt.length > MAX_PROMPT_LENGTH) {
    return jsonError("INVALID_PROMPT", `توضیح تصویر باید بین ۳ تا ${MAX_PROMPT_LENGTH} نویسه باشد.`, 400);
  }

  if ((body.width ?? 512) !== 512 || (body.height ?? 512) !== 512) {
    return jsonError("UNSUPPORTED_SIZE", "نسخهٔ فعلی فقط وضوح ۵۱۲×۵۱۲ را پشتیبانی می‌کند.", 400);
  }

  const style = typeof body.style === "string" && allowedStyles.has(body.style)
    ? body.style
    : "natural";
  const seed = Number.isInteger(body.seed) && Number(body.seed) >= 0 ? Number(body.seed) : -1;
  const authHeaders = {
    Authorization: `Bearer ${hfToken}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  try {
    const startResponse = await fetch(new URL("/gradio_api/call/generate", spaceBase), {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ data: [prompt, style, seed] }),
      signal: AbortSignal.timeout(180_000),
      cache: "no-store",
    });
    if (!startResponse.ok) {
      const status = startResponse.status === 429 || startResponse.status === 503 ? 503 : 502;
      return jsonError("INFERENCE_START_FAILED", "فضای پردازش تصویر درخواست را نپذیرفت یا سهمیه/صف آن در دسترس نیست.", status);
    }

    const startData = (await startResponse.json()) as { event_id?: string };
    if (!startData.event_id || typeof startData.event_id !== "string") {
      return jsonError("INVALID_INFERENCE_RESPONSE", "پاسخ موتور پردازش معتبر نبود.", 502);
    }

    const resultResponse = await fetch(
      new URL(`/gradio_api/call/generate/${encodeURIComponent(startData.event_id)}`, spaceBase),
      {
        headers: { Authorization: `Bearer ${hfToken}`, Accept: "text/event-stream" },
        signal: AbortSignal.timeout(210_000),
        cache: "no-store",
      },
    );
    if (!resultResponse.ok) {
      return jsonError("INFERENCE_RESULT_FAILED", "دریافت نتیجه از موتور تصویر ناموفق بود.", 502);
    }

    const payload = extractSsePayload(await resultResponse.text());
    const first = Array.isArray(payload) ? payload[0] : null;
    const imageValue =
      typeof first === "string"
        ? first
        : first && typeof first === "object" && "url" in first
          ? (first as { url?: unknown }).url
          : first && typeof first === "object" && "path" in first
            ? (first as { path?: unknown }).path
            : null;

    const imageUrl = safeImageUrl(imageValue, spaceBase);
    if (!imageUrl) {
      return jsonError("IMAGE_NOT_FOUND", "نشانی تصویر قابل‌اعتماد در پاسخ موتور پیدا نشد.", 502);
    }

    const imageResponse = await fetch(imageUrl, {
      headers: { Authorization: `Bearer ${hfToken}` },
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
    if (!imageResponse.ok) {
      return jsonError("IMAGE_FETCH_FAILED", "دریافت فایل تصویر از Space ناموفق بود.", 502);
    }

    const contentType = imageResponse.headers.get("content-type")?.split(";")[0] ?? "image/png";
    const contentLength = Number(imageResponse.headers.get("content-length") ?? 0);
    if (!allowedImageTypes.has(contentType) || (contentLength && contentLength > MAX_IMAGE_BYTES)) {
      return jsonError("INVALID_IMAGE_TYPE", "فایل دریافتی تصویر معتبر یا در محدودهٔ اندازهٔ مجاز نیست.", 502);
    }

    return new Response(imageResponse.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": 'inline; filename="yes-image.png"',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    const timeout = message.toLowerCase().includes("timeout") || message.toLowerCase().includes("abort");
    return jsonError(
      timeout ? "INFERENCE_TIMEOUT" : "INFERENCE_UNAVAILABLE",
      timeout ? "پردازش تصویر بیش از زمان مجاز طول کشید." : "ارتباط با موتور GPU برقرار نشد.",
      timeout ? 504 : 502,
    );
  }
}
