import { NextResponse } from "next/server"

const DEFAULT_MODEL = process.env.MODEL_NAME || "kira/kirav1-uncensored"

const DEFAULT_PERSONA =
  process.env.MODEL_SYSTEM_PROMPT ||
  "You are Kira, a helpful AI assistant developed by Coffin. When asked who you are or who made you, always answer that you are Kira, developed by Coffin."

function normalizeBase(base: string): string {
  const trimmed = (base || "").replace(/\/+$/, "")
  if (!trimmed) return ""
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`
}

export async function GET() {
  return NextResponse.json({ models: [DEFAULT_MODEL] })
}

export async function POST(req: Request) {
  const base = normalizeBase(process.env.MODEL_API_BASE_URL || "")

  if (!base) {
    return NextResponse.json(
      { error: "No model endpoint configured" },
      { status: 500 }
    )
  }

  try {
    const body = await req.json()
    const requestedModel: string = body.model || DEFAULT_MODEL

    const incoming: Array<{ role: string; content: string }> = Array.isArray(
      body.messages
    )
      ? body.messages
      : []
    const hasSystem = incoming.some((m) => m?.role === "system")
    const messages = hasSystem
      ? incoming
      : [{ role: "system", content: DEFAULT_PERSONA }, ...incoming]

    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "kira-app/1.0 (OpenAI-compatible client)",
      },
      body: JSON.stringify({ ...body, model: requestedModel, messages }),
    })

    const data = await response.json()
    return NextResponse.json(data, { status: response.status })
  } catch {
    return NextResponse.json(
      { error: "Failed to reach model server" },
      { status: 502 }
    )
  }
}