import { NextResponse } from "next/server"

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : ""

    if (!prompt) {
      return NextResponse.json({ error: "prompt is required" }, { status:400 })
    }

    const width = Math.min(Math.max(Number(body.width) || 512, 128), 1024)
    const height = Math.min(Math.max(Number(body.height) || 512, 128), 1024)
    const seed = Math.floor(Math.random() * 1_000_000_000)

    const url =
      `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
      `?width=${width}&height=${height}&nologo=true&seed=${seed}`

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 100_000)

    let upstream: Response
    try {
      upstream = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "kira-app/1.0 (image client)" },
      })
    } finally {
      clearTimeout(timer)
    }

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Image provider returned ${upstream.status}` },
        { status: 502 }
      )
    }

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
