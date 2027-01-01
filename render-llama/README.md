# Qwen 2.5 0.5B — OpenAI-Compatible API on Render (Free)

Runs **Qwen 2.5 0.5B (GGUF, Q4_K_M)** via **llama.cpp server** on Render's free tier, exposing an OpenAI-compatible `/v1/chat/completions` endpoint.

## What's included

```
render-llama/
  Dockerfile        # multi-stage: builds llama-server with -j1 (safe for 512 MB)
  entrypoint.sh     # downloads GGUF model, starts llama-server on $PORT
  .dockerignore
  .gitignore
docker-compose.yml  # local testing
render.yaml         # Render blueprint (free web service)
README.md           # this file
```

## Why this works on Render free tier

- **Multi-stage Docker build**: compiles `llama-server` with `-j1` (single job) to stay under 512 MB RAM during build, then copies only the binary into a slim runtime image.
- **CPU-only**: no CUDA needed; Render free tier has no GPU.
- **Model downloaded at startup**: Qwen2.5-0.5B Q4_K_M (~440 MB) is fetched from Hugging Face on first launch and cached in `/app/models`.
- **OpenAI-compatible**: `llama-server` natively serves `/v1/chat/completions`, `/v1/models`, `/v1/completions`.

## Deploy to Render

### 1. Push to GitHub

```bash
git add render-llama/ docker-compose.yml render.yaml README.md
git commit -m "Add Qwen 2.5 0.5B llama.cpp Render deployment"
git push origin main
```

### 2. Create the Render service

1. Log in to [render.com](https://render.com).
2. **New → Web Service** → connect your GitHub repo.
3. Select the repo and branch.
4. Runtime: **Docker**.
5. Dockerfile path: `render-llama/Dockerfile`.
6. Docker context: `render-llama`.
7. Plan: **Free**.
8. Region: pick one close to you (e.g. Oregon).
9. Environment variables (Render supplies `PORT` automatically, but it's set in `render.yaml` too):

   | Key | Value |
   |-----|-------|
   | `MODEL_URL` | `https://huggingface.co/bartowski/Qwen2.5-0.5B-GGUF/resolve/main/Qwen2.5-0.5B-Q4_K_M.gguf` |
   | `PORT` | `10000` |
   | `CTX_SIZE` | `2048` |
   | `N_GPU_LAYERS` | `0` |
   | `N_THREADS` | `2` |

10. Click **Create Web Service**.

Render builds the image (~3–6 min on free tier), downloads the model on first start (~440 MB), and launches `llama-server`.

### 3. Your API Base URL

Once deployed, your base URL is:

```
https://<your-service-name>.onrender.com/v1
```

Use this as `baseURL` / `apiBaseUrl` in any OpenAI-compatible client.

## Test the API

### cURL (chat)

```bash
curl -X POST https://<your-service>.onrender.com/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "qwen2.5-0.5b",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "Say hello in one sentence."}
    ],
    "temperature": 0.7,
    "max_tokens": 100
  }'
```

### cURL (list models)

```bash
curl https://<your-service>.onrender.com/v1/models
```

### Python (openai >= 1.0)

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://<your-service>.onrender.com/v1",
    api_key="not-needed",  # llama.cpp server does not require a key
)

completion = client.chat.completions.create(
    model="qwen2.5-0.5b",
    messages=[
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": "Explain Render in one sentence."},
    ],
    temperature=0.7,
    max_tokens=100,
)
print(completion.choices[0].message.content)
```

### JavaScript / TypeScript (openai)

```typescript
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://<your-service>.onrender.com/v1",
  apiKey: "not-needed",
});

const completion = await client.chat.completions.create({
  model: "qwen2.5-0.5b",
  messages: [
    { role: "system", content: "You are a helpful assistant." },
    { role: "user", content: "Hi!" },
  ],
});

console.log(completion.choices[0]?.message?.content);
```

## Local testing with Docker

```bash
docker compose up --build
# API at http://localhost:10000/v1/chat/completions
```

## Free-tier limitations (important)

| Limitation | Detail |
|------------|--------|
| **Spins down** | Service sleeps after ~15 min of inactivity. First request after sleep is slow (cold start: ~30–90 s to load model). |
| **512 MB RAM** | Qwen2.5-0.5B Q4_K_M (~440 MB) fits, but leaves little headroom. If you get OOM, switch to a smaller quantization (e.g. `Q4_0`, ~350 MB) by changing `MODEL_URL`. |
| **CPU-only** | `N_GPU_LAYERS=0`; inference is on CPU. |
| **No auth** | The server does not validate API keys; pass any string as `api_key` in clients. |
| **Build time** | Compiling llama-server on free tier takes several minutes. |

## Swap to a smaller model (if OOM)

Change `MODEL_URL` in `render.yaml` / `docker-compose.yml` to a smaller quantization:

- Q4_0 (~350 MB): `https://huggingface.co/bartowski/Qwen2.5-0.5B-GGUF/resolve/main/Qwen2.5-0.5B-Q4_0.gguf`
- Q2_K (~260 MB): `https://huggingface.co/bartowski/Qwen2.5-0.5B-GGUF/resolve/main/Qwen2.5-0.5B-Q2_K.gguf`
