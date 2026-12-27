FROM node:22-bookworm-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    KOKORO_ENABLED=1 \
    KOKORO_PYTHON=/opt/kokoro/bin/python \
    MMS_ENABLED=1 \
    MMS_PYTHON=/opt/mms/bin/python \
    ARGOS_PYTHON=/opt/argos/bin/python \
    ARGOS_PACKAGES_DIR=/opt/argos/packages \
    ARGOS_MODEL_PROVIDER=OPENNMT \
    ARGOS_DEVICE_TYPE=cpu \
    ARGOS_CHUNK_TYPE=MINISBD \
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
        --index-url https://download.pytorch.org/whl/cpu torch \
    && /opt/kokoro/bin/pip install --no-cache-dir -r requirements-kokoro.txt

COPY requirements-mms.txt ./requirements-mms.txt
RUN python3 -m venv /opt/mms \
    && /opt/mms/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/mms/bin/pip install --no-cache-dir \
        --index-url https://download.pytorch.org/whl/cpu torch \
    && /opt/mms/bin/pip install --no-cache-dir -r requirements-mms.txt

RUN python3 -m venv /opt/argos \
    && /opt/argos/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/argos/bin/pip install --no-cache-dir argostranslate==1.11.0 \
    && mkdir -p /opt/argos/packages \
    && curl --fail --location --retry 3 \
        https://argos-net.com/v1/translate-en_tl-1_9.argosmodel \
        --output /tmp/translate-en-tl.argosmodel \
    && ARGOS_PACKAGES_DIR=/opt/argos/packages ARGOS_MODEL_PROVIDER=OPENNMT ARGOS_CHUNK_TYPE=MINISBD /opt/argos/bin/python -c "from argostranslate import package, translate, settings; package.install_from_path('/tmp/translate-en-tl.argosmodel'); packages=package.get_installed_packages(); pairs=[(p.from_code,p.to_code,p.type) for p in packages]; source=translate.get_language_from_code('en'); target=translate.get_language_from_code('tl'); route=source.get_translation(target) if source and target else None; print('Argos provider:', settings.model_provider, 'chunk_type:', settings.chunk_type, 'installed packages:', pairs, 'route loaded:', route is not None); assert route is not None, 'English-to-Tagalog Argos route was not loaded'; result=route.translate('Hello world.'); print('Argos translation smoke check:', result); assert result.strip(), 'Argos returned an empty translation'" \
    && rm -f /tmp/translate-en-tl.argosmodel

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
