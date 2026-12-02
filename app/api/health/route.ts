import { NextResponse } from "next/server";

export const runtime = "nodejs";

function isValidSpaceUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".hf.space") &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      (url.pathname === "/" || url.pathname === "")
    );
  } catch {
    return false;
  }
}

export async function GET() {
  const spaceConfigured = isValidSpaceUrl(process.env.HF_SPACE_URL);
  const tokenConfigured = Boolean(process.env.HF_TOKEN?.trim());
  const integrationConfigured = spaceConfigured && tokenConfigured;

  return NextResponse.json(
    {
      ok: true,
      service: "yes-image-engine",
      api: "ready",
      imageModel: process.env.YES_IMAGE_MODEL_ID ?? "segmind/tiny-sd",
      imageSize: "512x512",
      inferenceProvider: "huggingface-spaces-zerogpu",
      integrationConfigured,
      generationEnabled: integrationConfigured,
      configuration: {
        spaceUrlConfigured: spaceConfigured,
        accessTokenConfigured: tokenConfigured,
      },
      note: integrationConfigured
        ? "Credentials are configured; live GPU availability is checked when a generation request is submitted."
        : "A valid private Space URL and a read token are required.",
    },
    { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
  );
}
