import { NextResponse } from "next/server";

export const runtime = "nodejs";

type GenerateRequest = {
  prompt?: unknown;
  style?: unknown;
  width?: unknown;
  height?: unknown;
};

const allowedStyles = new Set(["natural", "illustration", "digital-art", "photographic"]);

export async function POST(request: Request) {
  let body: GenerateRequest;

  try {
    body = (await request.json()) as GenerateRequest;
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON", message: "درخواست ارسالی معتبر نیست." },
      { status: 400 },
    );
  }

  if (typeof body.prompt !== "string" || body.prompt.trim().length < 3 || body.prompt.length > 2000) {
    return NextResponse.json(
      { error: "INVALID_PROMPT", message: "توضیح تصویر باید بین ۳ تا ۲۰۰۰ نویسه باشد." },
      { status: 400 },
    );
  }

  const width = body.width ?? 512;
  const height = body.height ?? 512;
  if (width !== 512 || height !== 512) {
    return NextResponse.json(
      { error: "UNSUPPORTED_SIZE", message: "نسخهٔ اولیه فقط برای وضوح ۵۱۲×۵۱۲ طراحی شده است." },
      { status: 400 },
    );
  }

  const style = typeof body.style === "string" && allowedStyles.has(body.style)
    ? body.style
    : "natural";

  return NextResponse.json(
    {
      error: "IMAGE_MODEL_NOT_CONFIGURED",
      message: "هستهٔ YES Image Engine درخواست را دریافت کرد، اما هنوز مدل تولید تصویر به آن متصل نشده است.",
      accepted: true,
      requested: { style, width, height },
      generationEnabled: false,
    },
    { status: 503 },
  );
}
