import { NextResponse } from "next/server"

const IMAGE_BASE = "https://image.pollinations.ai"
const MAX_ATTEMPTS = 3
const TIMEOUT_MS = 35_000

async function fetchImage(
  prompt: string,
  width: number,
  height: number
): Promise<Response> {
  let lastError: Error | null = null

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const seed = Math.floor(Math.random() * 1_000_000_000)
    const url =
      `${IMAGE_BASE}/prompt/${encodeURIComponent(prompt)}` +
      `?width=${width}&height=${height}&nologo=true&seed=${seed}`

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "kira-app/1.0 (image client)" },
      })

      if (res.ok) return res
      lastError = new Error(`provider returned ${res.status}`)
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
    } finally {
      clearTimeout(timer)
    }

    if (attempt < MAX_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
    }
  }

  throw lastError ?? new Error("image generation failed")
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : ""

    if (!prompt) {
      return NextResponse.json({ error: "prompt is required" }, { status: 400 })
    }

    const width = Math.min(Math.max(Number(body.width) || 512, 128), 1024)
    const height = Math.min(Math.max(Number(body.height) || 512, 128), 1024)

    const upstream = await fetchImage(prompt, width, height)
    const buffer = await upstream.arrayBuffer()

    return new Response(buffer, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "image/jpeg",
        "Cache-Control": "no-store",
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json(
      { error: `Image generation failed: ${message}` },
      { status: 502 }
    )
  }
}

export const maxDuration = 120