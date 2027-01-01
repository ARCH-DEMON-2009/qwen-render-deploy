import { NextResponse } from "next/server"

const RAW_BASE_URL = (process.env.MODEL_API_BASE_URL || "").replace(/\/+$/, "")
const MODEL_BASE_URL = RAW_BASE_URL
const CHAT_ENDPOINT = RAW_BASE_URL.endsWith("/v1")
  ? `${RAW_BASE_URL}/chat/completions`
  : `${RAW_BASE_URL}/v1/chat/completions`
const MODEL_NAME = process.env.MODEL_NAME || "qwen2.5-0.5b"

export async function POST(req: Request) {
  if (!MODEL_BASE_URL) {
    return NextResponse.json(
      { error: "MODEL_API_BASE_URL is not configured" },
      { status: 500 }
    )
  }

  try {
    const body = await req.json()

    const response = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        ...body,
      }),
    })

    const data = await response.json()
    return NextResponse.json(data, { status: response.status })
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to reach model server" },
      { status: 502 }
    )
  }
}
