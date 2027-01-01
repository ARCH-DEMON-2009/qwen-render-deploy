# Kira — AI Chat, Code & Image API on Render (Free)

**Kira** is an OpenAI-compatible AI stack deployed on Render's free tier. Developed by **Coffin**.

| Capability | Model | Endpoint |
|------------|-------|----------|
| Chat | Qwen 2.5 0.5B Instruct (served as **kira**) | `https://qwen-model-api.onrender.com/v1` |
| Code | Qwen 2.5 Coder 0.5B Instruct (served as **kira-coder**) | `https://kira-coder.onrender.com/v1` |
| Image generation | Free hosted provider (Pollinations) | `POST https://qwen-chat-app-s625.onrender.com/api/image` |
| Web UI | Chat + Image | `https://qwen-chat-app-s625.onrender.com` |

All LLM services run **llama.cpp server** (CPU) as image-backed Render services on the **free plan** (Oregon). Images are built by `.github/workflows/build-images.yml` and pulled from GHCR:

- `ghcr.io/arch-demon-2009/qwen-model-api:latest` (generic — serves any GGUF via env vars)
- `ghcr.io/arch-demon-2009/qwen-chat-app:latest`

## Model IDs

| ID | Description |
|----|-------------|
| `kira` | General chat (Qwen 2.5 0.5B Instruct) |
| `kira-coder` | Code-focused (Qwen 2.5 Coder 0.5B Instruct) |

## Using Kira in your other projects

### OpenAI SDK (Python)

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://qwen-model-api.onrender.com/v1",  # or https://kira-coder.onrender.com/v1
    api_key="not-needed",
)

resp = client.chat.completions.create(
    model="kira",  # or "kira-coder"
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
  baseURL: "https://qwen-model-api.onrender.com/v1",
  apiKey: "not-needed",
});

const resp = await client.chat.completions.create({
  model: "kira",
  messages: [{ role: "user", content: "Hello Kira!" }],
});
console.log(resp.choices[0]?.message?.content);
```

### cURL

```bash
curl -X POST https://qwen-model-api.onrender.com/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "kira",
    "messages": [{"role": "user", "content": "Say hello."}],
    "max_tokens": 64
  }'
```

CORS is enabled (`--cors-origins *` default), so browser-based projects can call the endpoint directly.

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

If your frontend is on another origin, call the image route from your own backend/proxy, or proxy through your app (the chat app exposes `/api/image`).

## Multi-model setup

Both LLM services use the **same generic image**. A service's model is chosen entirely by env vars:

| Key | Example |
|-----|---------|
| `MODEL_URL` | `https://huggingface.co/bartowski/Qwen2.5-Coder-0.5B-Instruct-GGUF/resolve/main/Qwen2.5-Coder-0.5B-Instruct-Q4_0.gguf` |
| `MODEL_PATH` | `/app/models/Qwen2.5-Coder-0.5B-Instruct-Q4_0.gguf` |
| `MODEL_ALIAS` | `kira-coder` |
| `CTX_SIZE` | `2048` |
| `N_GPU_LAYERS` | `0` |
| `N_THREADS` | `2` |

### Add another model (Render API)

Create a new web service from the same image with different `MODEL_URL` / `MODEL_PATH` / `MODEL_ALIAS`:

```bash
curl -X POST https://api.render.com/v1/services \
  -H "Authorization: Bearer $RENDER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "web_service",
    "name": "kira-mini",
    "ownerId": "<YOUR_OWNER_ID>",
    "image": { "imagePath": "ghcr.io/arch-demon-2009/qwen-model-api:latest", "ownerId": "<YOUR_OWNER_ID>" },
    "serviceDetails": { "runtime": "image", "plan": "free", "region": "oregon", "healthCheckPath": "/v1/models" },
    "envVars": [
      { "key": "MODEL_URL", "value": "https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_0.gguf" },
      { "key": "MODEL_PATH", "value": "/app/models/SmolLM2-360M-Instruct-Q4_0.gguf" },
      { "key": "MODEL_ALIAS", "value": "kira-mini" }
    ]
  }'
```

Then add it to the app's `MODEL_ENDPOINTS` (JSON map of model id → base URL) so the UI/proxy can route to it.

## App environment variables

| Key | Value |
|-----|-------|
| `MODEL_API_BASE_URL` | `https://qwen-model-api.onrender.com` |
| `MODEL_NAME` | `kira` |
| `MODEL_ENDPOINTS` | `{"kira":"https://qwen-model-api.onrender.com","kira-coder":"https://kira-coder.onrender.com"}` |

`MODEL_API_BASE_URL` may include or omit `/v1`; the proxy normalizes it. If `MODEL_ENDPOINTS` is set, the UI lists every model and routes requests by the `model` field.

## Free-tier limitations (important)

- **512 MB RAM per service**: each service runs exactly one small model. Q4_0 models (~220–340 MB) fit; larger models will OOM. That's why each model gets its own service.
- **Spins down** after ~15 min idle; first request is slow (cold start + model download).
- **CPU-only** (`N_GPU_LAYERS=0`). Expect a few tokens/sec.
- **Image generation is not self-hosted**: Stable Diffusion needs a GPU / >2 GB RAM, which the free tier can't provide. The app proxies image generation to the free Pollinations API. To run SD locally you'd need a paid GPU host.

## Redeploying

1. Push to `main` of the deploy repo → GitHub Actions rebuilds images.
2. Trigger a deploy on the Render service:
   - API: `POST https://api.render.com/v1/services/{serviceId}/deploys`
   - or dashboard: **Manual Deploy → Deploy latest reference**.
