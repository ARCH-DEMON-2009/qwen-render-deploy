FROM ubuntu:22.04

RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    curl \
    ca-certificates \
    git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

RUN git clone --depth 1 https://github.com/ggerganov/llama.cpp.git /tmp/llama.cpp \
    && cd /tmp/llama.cpp \
    && cmake -B build -DLLAMA_BUILD_SERVER=ON -DLLAMA_CUDA=OFF -DLLAMA_NATIVE=OFF \
    && cmake --build build --config Release --target llama-server -j"$(nproc)" \
    && cp /tmp/llama.cpp/build/bin/llama-server /app/llama-server \
    && rm -rf /tmp/llama.cpp

ENV MODEL_URL="https://huggingface.co/bartowski/Qwen2.5-0.5B-GGUF/resolve/main/Qwen2.5-0.5B-Q4_K_M.gguf"
ENV MODEL_PATH="/app/models/Qwen2.5-0.5B-Q4_K_M.gguf"
ENV PORT="10000"
ENV CTX_SIZE="2048"
ENV N_GPU_LAYERS="0"
ENV N_THREADS="4"

COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

EXPOSE ${PORT}

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:${PORT}/v1/models || exit 1

ENTRYPOINT ["/app/entrypoint.sh"]
