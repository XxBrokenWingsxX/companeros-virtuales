# Linux con lo que piden `cv pruebas / armar / capturas` cuando la PC es Windows (lo usa cv-docker.sh).
FROM node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends \
    xvfb xauth libgbm1 libasound2 libgtk-3-0 libnss3 libxss1 libxtst6 libatk-bridge2.0-0 libdrm2 \
    osslsigncode git ca-certificates fonts-dejavu-core fonts-noto-color-emoji \
 && rm -rf /var/lib/apt/lists/*
