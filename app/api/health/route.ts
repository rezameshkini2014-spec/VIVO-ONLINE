import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const configured = Boolean(
    process.env.HF_SPACE_URL &&
    process.env.HF_TOKEN &&
    process.env.YES_IMAGE_INTERNAL_TOKEN
  );

  return NextResponse.json({
    ok: true,
    service: "yes-image-engine",
    api: "ready",
    imageModel: process.env.YES_IMAGE_MODEL_ID ?? "segmind/tiny-sd",
    imageSize: "512x512",
    inferenceProvider: "huggingface-spaces-zerogpu",
    integrationConfigured: configured,
    generationEnabled: configured,
    hosting: "vercel",
    note: configured
      ? "Private Gradio inference Space is configured."
      : "Private Space URL, Hugging Face token, and internal API token are required.",
  });
}
