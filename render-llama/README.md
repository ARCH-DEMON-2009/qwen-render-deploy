# Qwen 2.5 0.5B Instruct — OpenAI-Compatible API on Render (Free)

Runs **Qwen 2.5 0.5B Instruct (GGUF, Q4_0, ~337 MB)** via **llama.cpp server** on Render's free tier, exposing an OpenAI-compatible `/v1/chat/completions` endpoint.

## Live deployment

| Service | URL |
|---------|-----|
| Model API base URL | `https://qwen-model-api.onrender.com/v1` |
| Chat endpoint | `POST https://qwen-model-api.onrender.com/v1/chat/completions` |
| Models list | `GET https://qwen-model-api.onrender.com/v1/models` |
| Chat UI | `https://qwen-chat-app-s625.onrender.com` |

Both services are **image-backed** on Render (free plan, Oregon), pulling public images from GitHub Container Registry:

- Model image: `ghcr.io/arch-demon-2009/qwen-model-api:latest`
- App image: `ghcr.io/arch-demon-2009/qwen-chat-app:latest`

Images are built automatically by `.github/workflows/build-images.yml` on every push to `main`.

To redeploy after a new image is pushed, trigger a deploy on the Render service (API `POST /v1/services/{serviceId}/deploys` or dashboard "Manual Deploy → Deploy latest reference").

### App environment variables

| Key | Value |
|-----|-------|
| `MODEL_API_BASE_URL` | `https://qwen-model-api.onrender.com` |
| `MODEL_NAME` | `qwen2.5-0.5b` |

`MODEL_API_BASE_URL` may include or omit `/v1`; the proxy normalizes it.

## What's included

```
render-llama/
  Dockerfile        # multi-stage: builds llama-server with -j1 (fits 512 MB build)
  entrypoint.sh     # downloads GGUF model, starts llama-server on $PORT
  .dockerignore
docker-compose.yml  # local testing
render.yaml         # Render blueprint (free web service)
README.md           # this file
```

## Why this works on Render free tier

- **Multi-stage Docker build**: compiles `llama-server` with `-j1` (single job) to stay under 512 MB RAM during build, then copies only the binary into a slim runtime image.
- **Portable CPU flags**: `GGML_NATIVE=OFF`, AVX/AVX2/FMA/F16C on, AVX512 off — safe across Render hosts.
- **Small model**: Q4_0 quantized Qwen 2.5 0.5B (~337 MB) fits the 512 MB free instance.
- **OpenAI-compatible**: `llama-server` natively serves `/v1/chat/completions`, `/v1/models`, `/v1/completions`.

## Deploy to Render

### 1. Push to GitHub

```bash
git add render-llama/ docker-compose.yml render.yaml README.md
git commit -m "Deploy Qwen 2.5 0.5B Instruct on Render"
git push origin main
```

### 2. Create the model service

1. Log in to [render.com](https://render.com).
2. **New → Web Service** → connect your GitHub repo.
3. Runtime: **Docker**.
4. Dockerfile path: `render-llama/Dockerfile`.
5. Docker context: `render-llama`.
6. Plan: **Free**.
7. Region: e.g. Oregon.
8. Environment variables:

   | Key | Value |
   |-----|-------|
   | `MODEL_URL` | `https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-Q4_0.gguf` |
   | `MODEL_PATH` | `/app/models/Qwen2.5-0.5B-Instruct-Q4_0.gguf` |
   | `MODEL_ALIAS` | `qwen2.5-0.5b` |
   | `PORT` | `10000` |
   | `CTX_SIZE` | `2048` |
   | `N_GPU_LAYERS` | `0` |
   | `N_THREADS` | `2` |

9. Click **Create Web Service**.

### 3. Your API Base URL

```
https://<your-service-name>.onrender.com/v1
```

Example chat endpoint:

```
POST https://<your-service-name>.onrender.com/v1/chat/completions
```

## Using the API

### cURL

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

### Python (openai >= 1.0)

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://<your-service>.onrender.com/v1",
    api_key="not-needed",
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

## Free-tier limitations

| Limitation | Detail |
|------------|--------|
| **Spins down** | Service sleeps after ~15 min inactivity; first request after sleep is slow (cold start + model download). |
| **512 MB RAM** | Q4_0 (~337 MB) fits; use `Q2_K` (~323 MB) if you hit OOM. |
| **CPU-only** | `N_GPU_LAYERS=0`. |
| **No auth** | Server does not validate API keys; pass any string. |
| **Build time** | Compiling llama-server on free tier takes several minutes. |

## Smaller model (if OOM)

Change `MODEL_URL` / `MODEL_PATH`:

- Q2_K (~323 MB): `https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-Q2_K.gguf`
- Q3_K_S (~323 MB): `https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-Q3_K_S.gguf`
