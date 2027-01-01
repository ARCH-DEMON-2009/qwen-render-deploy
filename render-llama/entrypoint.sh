#!/bin/bash
set -e

mkdir -p "$(dirname "$MODEL_PATH")"

if [ ! -f "$MODEL_PATH" ]; then
  echo "Downloading GGUF model from $MODEL_URL ..."
  curl -L --fail --retry 5 --retry-delay 10 --connect-timeout 30 -o "$MODEL_PATH.part" "$MODEL_URL"
  mv "$MODEL_PATH.part" "$MODEL_PATH"
  echo "Model downloaded."
else
  echo "Model already present at $MODEL_PATH"
fi

MODEL_SIZE=$(du -h "$MODEL_PATH" | cut -f1)
echo "Model size: $MODEL_SIZE"
echo "Starting llama.cpp server on 0.0.0.0:${PORT} (ctx=${CTX_SIZE}, threads=${N_THREADS}, gpu_layers=${N_GPU_LAYERS})"

exec /app/llama-server \
  --model "$MODEL_PATH" \
  --alias "$MODEL_ALIAS" \
  --host 0.0.0.0 \
  --port "${PORT}" \
  --ctx-size "${CTX_SIZE}" \
  --n-gpu-layers "${N_GPU_LAYERS}" \
  --threads "${N_THREADS}" \
  --spec-type none
