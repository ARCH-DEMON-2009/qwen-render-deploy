# Qwen 2.5 0.5B OpenAI-Compatible API on Render

Runs **Qwen 2.5 0.5B (GGUF)** via **llama.cpp server** on Render's free tier, exposing an OpenAI-compatible `/v1/chat/completions` endpoint.

## Project structure

```
render-llama/
  Dockerfile          # builds llama.cpp server (CPU only)
  entrypoint.sh       # downloads GGUF model + starts llama-server
  .gitignore
docker-compose.yml    # local testing
render.yaml           # Render blueprint
```

## How it works

- `llama-server` from llama.cpp natively exposes an **OpenAI-compatible API** at `/v1/chat/completions`.
- Render provides `$PORT`; the container binds to `0.0.0.0:$PORT`.
- The GGUF model (~440 MB Q4_K_M) is downloaded from Hugging Face at container startup and cached in `/app/models`.
- Free tier: 512 MB RAM, spins down after ~15 min of inactivity, cold-start takes ~30–60 s (model download + load).

## Deployment steps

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
6. Plan: **Free**.
7. Region: pick one close to you (e.g. Oregon).
8. Add these environment variables (Render supplies `PORT` automatically):

   | Key | Value |
   |-----|-------|
   | `MODEL_URL` | `https://huggingface.co/bartowski/Qwen2.5-0.5B-GGUF/resolve/main/Qwen2.5-0.5B-Q4_K_M.gguf` |
   | `CTX_SIZE` | `2048` |
   | `N_GPU_LAYERS` | `0` |
   | `N_THREADS` | `4` |

9. Click **Create Web Service**.

Render builds the image, downloads the model on first start, and launches `llama-server`.

### 3. Your API Base URL

Once deployed, your base URL is:

```
https://<your-service-name>.onrender.com/v1
```

Example chat endpoint:

```
POST https://<your-service-name>.onrender.com/v1/chat/completions
```

Use this as `baseURL` / `apiBaseUrl` in any OpenAI-compatible client.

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

## Notes / limitations

- **Free tier spins down** after inactivity; the first request after sleep is slow (cold start). For always-on, upgrade to a paid Render plan.
- **512 MB RAM**: Qwen2.5-0.5B Q4_K_M (~440 MB) fits, but leave headroom. Use a smaller quantization (`Q4_0`, ~350 MB) if you hit OOM by changing `MODEL_URL`.
- No GPU on Render free tier (`N_GPU_LAYERS=0`); runs on CPU.
- The server does not authenticate requests; `api_key` can be any string in clients.
