import { NextResponse } from "next/server"

type EndpointMap = Record<string, string>

const DEFAULT_MODEL = process.env.MODEL_NAME || "kira"

const DEFAULT_PERSONA =
  process.env.MODEL_SYSTEM_PROMPT ||
  "You are Kira, a helpful AI assistant developed by Coffin. When asked who you are or who made you, always answer that you are Kira, developed by Coffin."

function normalizeBase(base: string): string {
  const trimmed = (base || "").replace(/\/+$/, "")
  if (!trimmed) return ""
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`
}

function getEndpoints(): EndpointMap {
  const raw = process.env.MODEL_ENDPOINTS
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as EndpointMap
      const out: EndpointMap = {}
      for (const [key, value] of Object.entries(parsed)) {
        const normalized = normalizeBase(String(value))
        if (normalized) out[key] = normalized
      }
      if (Object.keys(out).length > 0) return out
    } catch {
      // fall through to single endpoint
    }
  }

  const single = normalizeBase(process.env.MODEL_API_BASE_URL || "")
  return single ? { [DEFAULT_MODEL]: single } : {}
}

export async function GET() {
  return NextResponse.json({ models: Object.keys(getEndpoints()) })
}

export async function POST(req: Request) {
  const endpoints = getEndpoints()
  const fallbackName = endpoints[DEFAULT_MODEL] ? DEFAULT_MODEL : Object.keys(endpoints)[0]

  if (!fallbackName) {
    return NextResponse.json(
      { error: "No model endpoints configured" },
      { status: 500 }
    )
  }

  try {
    const body = await req.json()
    const requestedModel: string = body.model || fallbackName
    const base = endpoints[requestedModel] || endpoints[fallbackName]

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
