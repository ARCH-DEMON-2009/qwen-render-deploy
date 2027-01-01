# Kira — Uncensored AI Chat & Image API on Render (Free)

**Kira** is an OpenAI-compatible AI stack deployed on Render's free tier. Developed by **Coffin**.

| Capability | Model | Endpoint |
|------------|-------|----------|
| Chat | Qwen 2.5 0.5B Instruct (uncensored, served as **kira/kirav1-uncensored**) | `https://api.kira-devs.xyz/v1` |
| Image generation | Free hosted provider (Pollinations) | `POST https://qwen-chat-app-s625.onrender.com/api/image` |
| Web UI | Chat + Image | `https://qwen-chat-app-s625.onrender.com` |

The model runs on **llama.cpp server** (CPU-only) as an image-backed Render service on the **free plan** (Oregon). Images are built by `.github/workflows/build-images.yml` and pulled from GHCR:

- `ghcr.io/arch-demon-2009/qwen-model-api:latest` (generic — serves any GGUF via env vars)
- `ghcr.io/arch-demon-2009/qwen-chat-app:latest`

## Model

| ID | Base model | Notes |
|----|------------|-------|
| `kira/kirav1-uncensored` | Qwen2.5-0.5B-Instruct-uncensored (Q4_K_M) | General chat, uncensored instruct fine-tune |

The served model is **kira/kirav1-uncensored** only. The chat app injects this system prompt when a request has no `system` message:

> You are Kira, a helpful AI assistant developed by Coffin.

## Using Kira in your other projects

### OpenAI SDK (Python)

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://api.kira-devs.xyz/v1",
    api_key="not-needed",
)

resp = client.chat.completions.create(
    model="kira/kirav1-uncensored",
    messages=[
        {"role": "system", "content": "You are Kira, a helpful assistant developed by Coffin."},
        {"role": "user", "content": "Write a Python function to reverse a string."},
    ],
    temperature=0.7,
    max_tokens=256,
)
print(resp.choices[0].message.content)
```

### OpenAI SDK (JavaScript / TypeScript)

```ts
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://api.kira-devs.xyz/v1",
  apiKey: "not-needed",
});

const resp = await client.chat.completions.create({
  model: "kira/kirav1-uncensored",
  messages: [{ role: "user", content: "Hello Kira!" }],
});
console.log(resp.choices[0]?.message?.content);
```

### cURL

```bash
curl -X POST https://api.kira-devs.xyz/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "kira/kirav1-uncensored",
    "messages": [{"role": "user", "content": "Say hello."}],
    "max_tokens": 64
  }'
```

CORS is enabled (llama.cpp defaults to `*`), so browser-based projects can call the endpoint directly.

### Image generation

```bash
curl -X POST https://qwen-chat-app-s625.onrender.com/api/image \
  -H "Content-Type: application/json" \
  -d '{"prompt":"a neon cyberpunk city at night","width":512,"height":512}' \
  --output kira.png
```

Or in the browser:

```ts
const res = await fetch("https://qwen-chat-app-s625.onrender.com/api/image", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ prompt: "a cozy cabin in the snow", width: 512, height: 512 }),
});
const blob = await res.blob();
const url = URL.createObjectURL(blob); // show in an <img>
```

## Service configuration

The model service is a single generic image configured entirely by env vars:

| Key | Value |
|-----|-------|
| `MODEL_URL` | `https://huggingface.co/Mikael6767/Qwen2.5-0.5B-Instruct-uncensored-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-uncensored.Q4_K_M.gguf` |
| `MODEL_PATH` | `/app/models/Qwen2.5-0.5B-Instruct-uncensored.Q4_K_M.gguf` |
| `MODEL_ALIAS` | `kira/kirav1-uncensored` |
| `CTX_SIZE` | `2048` |
| `N_GPU_LAYERS` | `0` |
| `N_THREADS` | `2` |

## App environment variables

| Key | Value |
|-----|-------|
| `MODEL_API_BASE_URL` | `https://api.kira-devs.xyz` |
| `MODEL_NAME` | `kira/kirav1-uncensored` |

`MODEL_API_BASE_URL` may include or omit `/v1`; the proxy normalizes it. `GET /api/chat` lists the available model(s) and `POST /api/chat` forwards to the model service.

## Custom domain

`api.kira-devs.xyz` is attached to the model service. To point it at Render, add this DNS record at your domain's DNS provider:

| Type | Name | Value |
|------|------|-------|
| CNAME | `api` | `kira-uncensored.onrender.com` |

Then verify in the Render dashboard (service → Settings → Custom Domains → **Verify**). Render issues the TLS certificate automatically.

## Free-tier limitations (important)

- **512 MB RAM**: Q4_K_M 0.5B (~468 MB) fits comfortably; larger models will OOM.
- **Spins down** after ~15 min idle; first request is slow (cold start + model load).
- **CPU-only** (`N_GPU_LAYERS=0`). Expect a few tokens/sec.
- **Image generation is not self-hosted**: Stable Diffusion needs a GPU / >2 GB RAM, which the free tier can't provide. The app proxies image generation to the free Pollinations API.

## Redeploying

1. Push to `main` of the deploy repo → GitHub Actions rebuilds images.
2. Trigger a deploy on the Render service:
   - API: `POST https://api.render.com/v1/services/{serviceId}/deploys`
   - or dashboard: **Manual Deploy → Deploy latest reference**.