import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "yes-image-engine",
    api: "ready",
    imageModel: "not-configured",
    generationEnabled: false,
    hosting: "vercel",
    note: "The application API is online; no image inference model is connected.",
  });
}
