FROM node:22-bookworm-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    KOKORO_ENABLED=1 \
    KOKORO_PYTHON=/opt/kokoro/bin/python \
    MMS_ENABLED=1 \
    MMS_PYTHON=/opt/mms/bin/python \
    RHUBARB_PATH=/usr/local/bin/rhubarb

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        curl \
        espeak-ng \
        libgomp1 \
        libsndfile1 \
        python3 \
        python3-venv \
        unzip \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements-kokoro.txt ./requirements-kokoro.txt
RUN python3 -m venv /opt/kokoro \
    && /opt/kokoro/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/kokoro/bin/pip install --no-cache-dir \
        --index-url https://download.pytorch.org/whl/cpu torch==2.15.0+cpu \
    && /opt/kokoro/bin/pip install --no-cache-dir -r requirements-kokoro.txt

COPY requirements-mms.txt ./requirements-mms.txt
RUN python3 -m venv /opt/mms \
    && /opt/mms/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/mms/bin/pip install --no-cache-dir \
        --index-url https://download.pytorch.org/whl/cpu torch==2.15.0+cpu \
    && /opt/mms/bin/pip install --no-cache-dir -r requirements-mms.txt

RUN curl --fail --location --retry 3 \
        https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Linux.zip \
        --output /tmp/rhubarb.zip \
    && unzip -q /tmp/rhubarb.zip -d /opt/rhubarb \
    && find /opt/rhubarb -type f -name rhubarb -exec install -m 0755 {} /usr/local/bin/rhubarb \; \
    && rhubarb --version \
    && rm -rf /tmp/rhubarb.zip /opt/rhubarb

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

EXPOSE 10000
CMD ["npm", "start"]
