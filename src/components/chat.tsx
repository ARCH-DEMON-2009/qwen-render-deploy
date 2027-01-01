"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Loader2, Send, Image as ImageIcon, Sparkles } from "lucide-react"

type Message = { role: "user" | "assistant"; content: string }

function prettyModel(id: string) {
  if (!id) return "Kira"
  return id
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

export function Chat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [models, setModels] = useState<string[]>([])
  const [model, setModel] = useState("")
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const [imagePrompt, setImagePrompt] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [imageLoading, setImageLoading] = useState(false)
  const [imageError, setImageError] = useState("")

  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d: { models?: string[] }) => {
        if (d.models && d.models.length > 0) {
          setModels(d.models)
          setModel(d.models[0])
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, loading])

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl)
    }
  }, [imageUrl])

  const sendMessage = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!input.trim() || loading) return

      const userMessage = input.trim()
      const nextMessages: Message[] = [
        ...messages,
        { role: "user", content: userMessage },
      ]
      setInput("")
      setError("")
      setMessages(nextMessages)
      setLoading(true)

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            messages: nextMessages,
            temperature: 0.7,
            max_tokens: 512,
          }),
        })

        if (!res.ok) throw new Error("Model request failed")

        const data = await res.json()
        const reply =
          data.choices?.[0]?.message?.content || "No response from model."

        setMessages((prev) => [...prev, { role: "assistant", content: reply }])
      } catch {
        setError("Failed to get response. Is the model server awake?")
      } finally {
        setLoading(false)
      }
    },
    [input, loading, messages, model]
  )

  const generateImage = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!imagePrompt.trim() || imageLoading) return

      setImageLoading(true)
      setImageError("")
      try {
        const res = await fetch("/api/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: imagePrompt.trim(), width: 512, height: 512 }),
        })

        if (!res.ok) throw new Error("Image request failed")

        const blob = await res.blob()
        const nextUrl = URL.createObjectURL(blob)
        setImageUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return nextUrl
        })
      } catch {
        setImageError("Image generation failed. Please try again.")
      } finally {
        setImageLoading(false)
      }
    },
    [imagePrompt, imageLoading]
  )

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" />
          Kira
        </CardTitle>
        <CardDescription>
          Developed by Coffin · OpenAI-compatible API on Render
        </CardDescription>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col">
        <Tabs defaultValue="chat" className="flex min-h-0 flex-1 flex-col">
          <TabsList>
            <TabsTrigger value="chat">Chat</TabsTrigger>
            <TabsTrigger value="image">Image</TabsTrigger>
          </TabsList>

          <TabsContent value="chat" className="flex min-h-0 flex-1 flex-col gap-3">
            {models.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Model</span>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
                >
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {prettyModel(m)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <ScrollArea className="h-[340px] rounded-md border">
              <div className="flex flex-col gap-3 p-4">
                {messages.length === 0 && (
                  <div className="py-16 text-center text-sm text-muted-foreground">
                    Start a conversation with Kira...
                  </div>
                )}
                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-4 py-2 ${
                        m.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="rounded-lg bg-muted px-4 py-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
              <ScrollBar />
            </ScrollArea>

            <form onSubmit={sendMessage} className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                disabled={loading}
                className="flex-1"
              />
              <Button type="submit" disabled={loading || !input.trim()}>
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
            {error && <p className="text-xs text-destructive">{error}</p>}
          </TabsContent>

          <TabsContent value="image" className="flex flex-col gap-3">
            <form onSubmit={generateImage} className="flex flex-col gap-2">
              <Textarea
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="Describe the image you want Kira to create..."
                disabled={imageLoading}
                className="min-h-20"
              />
              <Button
                type="submit"
                disabled={imageLoading || !imagePrompt.trim()}
                className="self-end"
              >
                {imageLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating...
                  </>
                ) : (
                  <>
                    <ImageIcon className="h-4 w-4" /> Generate
                  </>
                )}
              </Button>
            </form>

            <div className="flex min-h-[260px] items-center justify-center rounded-md border bg-muted/30">
              {imageLoading ? (
                <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  Creating your image...
                </div>
              ) : imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt={imagePrompt}
                  className="max-h-[360px] w-auto rounded-md"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                  <ImageIcon className="h-8 w-8" />
                  Your generated image will appear here.
                </div>
              )}
            </div>
            {imageError && <p className="text-xs text-destructive">{imageError}</p>}
          </TabsContent>
        </Tabs>
      </CardContent>

      <CardFooter>
        <p className="text-xs text-muted-foreground">
          Kira · Developed by Coffin
        </p>
      </CardFooter>
    </Card>
  )
}
