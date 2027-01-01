FROM ubuntu:22.04 AS builder

RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    curl \
    ca-certificates \
    git \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /tmp/llama.cpp

RUN git clone --depth 1 https://github.com/ggml-org/llama.cpp.git /tmp/llama.cpp \
    && cmake -B build \
        -DLLAMA_BUILD_SERVER=ON \
        -DBUILD_SHARED_LIBS=OFF \
        -DGGML_NATIVE=OFF \
        -DGGML_AVX=ON \
        -DGGML_AVX2=ON \
        -DGGML_FMA=ON \
        -DGGML_F16C=ON \
        -DGGML_AVX512=OFF \
        -DGGML_CUDA=OFF \
        -DLLAMA_BUILD_UI=OFF \
        -DLLAMA_USE_PREBUILT_UI=OFF \
    && cmake --build build --config Release --target llama-server -j"$(nproc)" \
    && cp build/bin/llama-server /llama-server

FROM ubuntu:22.04

RUN apt-get update && apt-get install -y \
    ca-certificates \
    curl \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /llama-server /app/llama-server

ENV MODEL_URL="https://huggingface.co/Mikael6767/Qwen2.5-0.5B-Instruct-uncensored-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-uncensored.Q4_K_M.gguf"
ENV MODEL_PATH="/app/models/Qwen2.5-0.5B-Instruct-uncensored.Q4_K_M.gguf"
ENV MODEL_ALIAS="kira/kirav1-uncensored"
ENV PORT="10000"
ENV CTX_SIZE="2048"
ENV N_GPU_LAYERS="0"
ENV N_THREADS="2"

COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

EXPOSE ${PORT}

HEALTHCHECK --interval=30s --timeout=10s --start-period=120s --retries=5 \
    CMD curl -sf http://localhost:${PORT}/v1/models || exit 1

ENTRYPOINT ["/app/entrypoint.sh"]
