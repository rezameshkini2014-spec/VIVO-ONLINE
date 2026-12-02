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

type SseResult = { event: string | null; payload: unknown };

const allowedStyles = new Set(["natural", "illustration", "digital-art", "photographic"]);
const allowedImageTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_PROMPT_LENGTH = 1200;
const MAX_REQUEST_BYTES = 16_384;
const MAX_IMAGE_BYTES = 4_000_000;

function jsonError(error: string, message: string, status: number) {
  return NextResponse.json(
    { error, message },
    {
      status,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    },
  );
}

function getSpaceBaseUrl(): URL | null {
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

function extractSseResult(sse: string): SseResult | null {
  const blocks = sse.split(/\r?\n\r?\n/).reverse();
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    const eventLine = lines.find((line) => line.startsWith("event:"));
    const dataLines = lines.filter((line) => line.startsWith("data:"));
    if (!dataLines.length) continue;
    const event = eventLine?.slice(6).trim() ?? null;
    const raw = dataLines.map((line) => line.slice(5).trim()).join("\n");
    if (!raw || raw === "[DONE]") continue;
    try {
      return { event, payload: JSON.parse(raw) as unknown };
    } catch {
      return { event, payload: raw };
    }
  }
  return null;
}

function firstImageValue(payload: unknown): unknown {
  let data = payload;
  if (data && typeof data === "object" && !Array.isArray(data) && "data" in data) {
    data = (data as { data?: unknown }).data;
  }
  if (!Array.isArray(data) || data.length === 0) return null;
  const first: unknown = data[0];
  if (typeof first === "string") return first;
  if (first && typeof first === "object") {
    if ("url" in first) return (first as { url?: unknown }).url;
    if ("path" in first) return (first as { path?: unknown }).path;
  }
  return null;
}

function safeImageUrl(value: unknown, base: URL): URL | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value, base);
    // Gradio's file output should remain on the configured Space origin.
    if (
      url.protocol !== "https:" ||
      url.origin !== base.origin ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) return null;
    return url;
  } catch {
    return null;
  }
}

async function readLimitedBody(response: Response, maxBytes: number): Promise<Uint8Array | null> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

export async function POST(request: Request) {
  const spaceBase = getSpaceBaseUrl();
  const hfToken = process.env.HF_TOKEN;
  if (!spaceBase || !hfToken) {
    return jsonError("ENGINE_NOT_CONFIGURED", "اتصال امن به موتور GPU هنوز پیکربندی نشده است.", 503);
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_REQUEST_BYTES) {
    return jsonError("REQUEST_TOO_LARGE", "حجم درخواست بیش از حد مجاز است.", 413);
  }

  let body: GenerateRequest;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BYTES) {
      return jsonError("REQUEST_TOO_LARGE", "حجم درخواست بیش از حد مجاز است.", 413);
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError("INVALID_JSON", "ساختار درخواست معتبر نیست.", 400);
    }
    body = parsed as GenerateRequest;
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
  const seed = Number.isInteger(body.seed) && Number(body.seed) >= 0 && Number(body.seed) <= 2_147_483_647
    ? Number(body.seed)
    : -1;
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
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    });
    if (!startResponse.ok) {
      const status = startResponse.status === 429 || startResponse.status === 503 ? 503 : 502;
      return jsonError("INFERENCE_START_FAILED", "فضای پردازش تصویر درخواست را نپذیرفت یا صف آن در دسترس نیست.", status);
    }

    const startData = (await startResponse.json()) as { event_id?: unknown };
    if (typeof startData.event_id !== "string" || !startData.event_id || startData.event_id.length > 200) {
      return jsonError("INVALID_INFERENCE_RESPONSE", "پاسخ موتور پردازش معتبر نبود.", 502);
    }

    const resultResponse = await fetch(
      new URL(`/gradio_api/call/generate/${encodeURIComponent(startData.event_id)}`, spaceBase),
      {
        headers: { Authorization: `Bearer ${hfToken}`, Accept: "text/event-stream" },
        signal: AbortSignal.timeout(180_000),
        cache: "no-store",
      },
    );
    if (!resultResponse.ok) {
      return jsonError("INFERENCE_RESULT_FAILED", "دریافت نتیجه از موتور تصویر ناموفق بود.", 502);
    }

    const sse = extractSseResult(await resultResponse.text());
    if (!sse || sse.event === "error") {
      return jsonError("INFERENCE_FAILED", "موتور نتوانست تصویر را تولید کند؛ کمی بعد دوباره تلاش کن.", 502);
    }

    const imageUrl = safeImageUrl(firstImageValue(sse.payload), spaceBase);
    if (!imageUrl) {
      return jsonError("IMAGE_NOT_FOUND", "نشانی تصویر معتبر در پاسخ موتور پیدا نشد.", 502);
    }

    const imageResponse = await fetch(imageUrl, {
      headers: { Authorization: `Bearer ${hfToken}` },
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
    if (!imageResponse.ok) {
      return jsonError("IMAGE_FETCH_FAILED", "دریافت فایل تصویر از Space ناموفق بود.", 502);
    }

    const contentType = imageResponse.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!allowedImageTypes.has(contentType)) {
      return jsonError("INVALID_IMAGE_TYPE", "فایل دریافتی از نوع تصویر پشتیبانی‌شده نیست.", 502);
    }
    const declaredImageLength = Number(imageResponse.headers.get("content-length") ?? 0);
    if (declaredImageLength > MAX_IMAGE_BYTES) {
      return jsonError("IMAGE_TOO_LARGE", "حجم تصویر تولیدشده از حد مجاز بیشتر است.", 502);
    }
    const imageBytes = await readLimitedBody(imageResponse, MAX_IMAGE_BYTES);
    if (!imageBytes?.byteLength) {
      return jsonError("IMAGE_TOO_LARGE", "تصویر خالی است یا حجم آن از حد مجاز بیشتر شده است.", 502);
    }

    const extension = contentType === "image/jpeg" ? "jpg" : contentType === "image/webp" ? "webp" : "png";
    const responseBuffer = new ArrayBuffer(imageBytes.byteLength);
    new Uint8Array(responseBuffer).set(imageBytes);
    return new Response(responseBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(imageBytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="yes-image.${extension}"`,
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
