# Проект "Самурай" — Домашний ИИ-Кластер

## Архитектура

```
                         INTERNET
                            │
          ┌─────────────────┴─────────────────┐
          │                                   │
   ┌──────▼──────┐                    ┌───────▼──────┐
   │  Hostinger   │                    │   OVHcloud    │
   │ 72.61.139.180│                    │162.19.248.57 │
   │   Traefik    │                    │ WireGuard Hub │
   │   SSL        │                    │  10.6.0.4    │
   │ openaiua.fr │                    │              │
   └─────────────┘                    └───────┬──────┘
                                                │
                                     WireGuard (10.6.0.0/24)
                                     Port: 51820
                                                │
          ┌─────────────────────────────────────┼─────────────────┐
          │                                     │                 │
  ┌───────▼───────┐                    ┌───────▼───────┐   ┌───────▼───────┐
  │ ASUS Router   │                    │ Mac Studio M1  │   │ MacBook Pro   │
  │ 46.98.9.198   │                    │   10.6.0.2    │   │   10.6.0.3    │
  │   WG Client   │                    │  Whisper ML   │   │  Open-WebUI   │
  │   10.6.0.1    │                    │    Ollama     │   │    FFmpeg     │
  └───────────────┘                    └───────────────┘   └───────────────┘
          │
   192.168.50.0/24
```

## IP-адресация WireGuard

| IP | Узел | Роль | Сервисы |
|----|------|------|---------|
| 10.6.0.1 | ASUS Router | WG Client | WireGuard Endpoint для домашней сети |
| 10.6.0.2 | Mac Studio M1 | WG Client | Whisper CoreML, Ollama (11434) |
| 10.6.0.3 | MacBook Pro | WG Client | Open-WebUI (8080), FFmpeg |
| 10.6.0.4 | OVHcloud VPS | **WireGuard Hub** | Gateway (3000), Piper (5000), Qdrant (6333), Whisper Backup (8001) |

---

## Распределение ролей

### OVHcloud VPS — "Дирижёр"
- WireGuard Hub (порт 51820)
- Node.js Gateway API (порт 3000)
- Piper TTS — `ru_RU-dmitri-medium` (порт 5000)
- Qdrant — Vector DB для RAG (порты 6333/6334)
- Backup ASR — faster-whisper large-v3 int8 (порт 8001)

### Mac Studio M1 — "Мускулы"
- Whisper CoreML — основной ASR (60 мин за 1 сек)
- Ollama — LLM server (порт 11434)
- Модели: Llama-3-8B (32GB RAM max)

### MacBook Pro Intel — "Интерфейс"
- Open-WebUI — веб-интерфейс для LLM (порт 8080)
- FFmpeg Worker — конвертация аудио (VideoToolbox)
- ⚠️ Не надёжен для RAG (спит, перезагружается)

### Hostinger VPS — "Фасад"
- Traefik — reverse proxy
- SSL сертификаты (Let's Encrypt)
- Домены: `api.openaiua.fr`, `app.openaiua.fr`

---

## WireGuard Конфигурация

### OVHcloud VPS (WireGuard Hub)

**Файл:** `/etc/wireguard/wg0.conf`

```ini
[Interface]
PrivateKey = <ваш_private_key>
Address = 10.6.0.4/24
ListenPort = 51820

# Mac Studio M1
[Peer]
PublicKey = WVVSrDExYWLXEKUCAnQNLkUCiRayg4afKCyyi7S1eGU=
AllowedIPs = 10.6.0.2/32

# MacBook Pro
[Peer]
PublicKey = RfDANbUM4aPEfQdEtPBQWPyn2V9A1ndgCgIuBduVOn4=
AllowedIPs = 10.6.0.3/32

# ASUS Router (домашняя сеть)
[Peer]
PublicKey = DxEzKijkrLVsk3tUtNqwIT4IDXAKKslXx4M/ALYNcjA=
AllowedIPs = 10.6.0.1/32, 192.168.50.0/24
Endpoint = wladter.asuscomm.com:51820
PersistentKeepalive = 25
```

### Mac Studio M1

**Файл:** `/etc/wireguard/wg0.conf`

```ini
[Interface]
PrivateKey = WVVSrDExYWLXEKUCAnQNLkUCiRayg4afKCyyi7S1eGU=
Address = 10.6.0.2/24
DNS = 10.6.0.1

[Peer]
PublicKey = <ovhcloud_public_key>
Endpoint = 162.19.248.57:51820
AllowedIPs = 10.6.0.0/24
PersistentKeepalive = 25
```

### MacBook Pro

**Файл:** `/etc/wireguard/wg0.conf`

```ini
[Interface]
PrivateKey = RfDANbUM4aPEfQdEtPBQWPyn2V9A1ndgCgIuBduVOn4=
Address = 10.6.0.3/24
DNS = 10.6.0.1

[Peer]
PublicKey = <ovhcloud_public_key>
Endpoint = 162.19.248.57:51820
AllowedIPs = 10.6.0.0/24
PersistentKeepalive = 25
```

---

## API Endpoints

| Endpoint | Method | Description | Example |
|----------|--------|-------------|---------|
| `/api/transcribe` | POST | Транскрибация аудио | `{ audio_url: "..." }` |
| `/api/speak` | POST | Синтез речи (TTS) | `{ text: "привет" }` |
| `/api/chat` | POST | Чат с LLM | `{ message: "как дела?" }` |
| `/api/rag/query` | POST | RAG поиск | `{ query: "...", limit: 5 }` |
| `/health` | GET | Статус кластера | — |

### Порт Gateway
**Внимание:** Gateway работает на порту **3660** (не 3000)

### Health Response

```json
{
  "status": "healthy|degraded",
  "services": {
    "asr": true,
    "tts": true,
    "llm": true
  },
  "asrBackup": false
}
```

---

## Docker Compose (OVHcloud)

**Файл:** `docker-compose.yml`

```yaml
services:
  gateway:
    build:
      context: ./gateway
      dockerfile: Dockerfile
    container_name: samurai-gateway
    restart: unless-stopped
    ports:
      - "3660:3000"
    environment:
      - NODE_ENV=production
      - TTS_URL=http://piper:5000
      - ASR_PRIMARY=http://10.6.0.2:8000
      - ASR_BACKUP=http://faster-whisper:8001
      - OLLAMA_URL=http://10.6.0.2:11434
      - QDRANT_URL=http://qdrant:6333
      - WHISPER_MODEL=large-v3
    mem_limit: 1g
    cpus: 1
    networks:
      - samurai-net

  piper:
    image: buyfakett/piper-http
    container_name: samurai-piper
    restart: unless-stopped
    ports:
      - "5000:5000"
    volumes:
      - ./models:/models
    command: python -m piper.http_server -m /models/ru_RU-dmitri-medium.onnx
    mem_limit: 4g
    cpus: 4
    networks:
      - samurai-net

  faster-whisper:
    image: linuxserver/faster-whisper:latest
    container_name: samurai-whisper
    restart: unless-stopped
    ports:
      - "8001:8001"
    volumes:
      - ./models:/models
      - ./audio:/audio
    environment:
      - MODEL_SIZE=large-v3
      - QUANTIZE=int8
    mem_limit: 8g
    cpus: 2
    networks:
      - samurai-net

  qdrant:
    image: qdrant/qdrant:latest
    container_name: samurai-qdrant
    restart: unless-stopped
    ports:
      - "6333:6333"
      - "6334:6334"
    volumes:
      - ./qdrant_storage:/qdrant/storage
    mem_limit: 4g
    cpus: 1
    networks:
      - samurai-net

networks:
  samurai-net:
    driver: bridge
```

### Gateway Dockerfile

**Файл:** `gateway/Dockerfile`

```dockerfile
FROM node:20-slim

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY src ./src

EXPOSE 3000

CMD ["node", "src/index.js"]
```

---

## Установка и запуск

### 1. OVHcloud VPS (уже сделано)

```bash
# WireGuard уже установлен и настроен
sudo wg show

# Структура проекта
mkdir -p samurai/{gateway,models,piper,whisper,qdrant_storage,audio}
cd samurai

# Скачать Piper модель
wget -O models/ru_RU-dmitri-medium.onnx \
  https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/dmitri/medium/ru_RU_dmitri_medium.onnx

# Установить npm зависимости
cd gateway && npm install && cd ..

# Запустить Docker
docker compose up -d

# Проверить статуc
curl http://localhost:3660/health
```

### 2. Mac Studio M1

```bash
# Установить WireGuard (Homebrew)
brew install wireguard-tools

# Создать конфиг
sudo nano /etc/wireguard/wg0.conf
# (вставить содержимое из раздела WireGuard выше)

# Поднять интерфейс
sudo wg-quick up wg0

# Проверить связь
ping 10.6.0.4

# Ollama — проверить модели
ollama list
# Если пусто:
ollama pull llama3:8b

# Ollama должен слушать на 0.0.0.0:11434
# Редактировать /etc/ollama/config.json или
OLLAMA_HOST=0.0.0.0 ollama serve
```

### 3. MacBook Pro

```bash
# Установить Docker
brew install --cask docker

# Создать docker-compose.yml
mkdir -p samurai-macbook && cd samurai-macbook
# (вставить содержимое из clients/macbook/docker-compose.yml)

# Запустить
docker compose up -d

# WireGuard — аналогично Mac Studio
```

### 4. Hostinger VPS (Traefik)

```bash
# Создать директории
mkdir -p traefik/{config,certs}

# Создать traefik.yml (основной конфиг)
cat > traefik.yml << 'EOF'
global:
  checkNewVersion: true
  sendAnonymousUsage: false

entryPoints:
  web:
    address: ":80"
    http:
      redirections:
        entryPoint:
          to: websecure
          scheme: https
  websecure:
    address: ":443"

certificatesResolvers:
  letsencrypt:
    acme:
      email: admin@openaiua.fr
      storage: /certs/acme.json
      httpChallenge:
        entryPoint: web

providers:
  docker:
    endpoint: "unix:///var/run/docker.sock"
    exposedByDefault: false
  file:
    directory: /config
    watch: true
EOF

# Создать dynamic.yml (роуты)
cat > config/dynamic.yml << 'EOF'
http:
  routers:
    samurai-api:
      rule: "Host(`api.openaiua.fr`)"
      service: samurai-gateway
      entryPoints:
        - websecure
      tls:
        certResolver: letsencrypt

    samurai-webui:
      rule: "Host(`app.openaiua.fr`)"
      service: samurai-webui
      entryPoints:
        - websecure
      tls:
        certResolver: letsencrypt

  services:
    samurai-gateway:
      loadBalancer:
        servers:
          - url: "http://162.19.248.57:3660"

    samurai-webui:
      loadBalancer:
        servers:
          - url: "http://10.6.0.3:8080"
EOF

# Запустить Traefik
docker run -d \
  --name traefik \
  -p 80:80 \
  -p 443:443 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v $(pwd)/traefik.yml:/traefik.yml \
  -v $(pwd)/config:/config \
  -v $(pwd)/certs:/certs \
  --restart unless-stopped \
  traefik:v3.0
```

---

## Технические ограничения

| Компонент | Ограничение | Решение |
|-----------|-------------|---------|
| Mac Studio M1 (32GB) | Llama-3-70B не влезет | Только Llama-3-8B |
| Backup ASR (VPS) | 5-10 мин vs 1 сек на M1 | Уведомление в боте |
| MacBook | Не надёжен (спит) | RAG на Qdrant/VPS |
| ASUS Router | Единая точка отказа | WireGuard Hub на OVHcloud |

---

## Команды мониторинга

```bash
# WireGuard статус
sudo wg show

# Docker контейнеры
docker ps
docker compose logs -f

# Health check
curl http://localhost:3000/health

# Логи конкретного сервиса
docker logs -f samurai-gateway
docker logs -f samurai-piper
docker logs -f samurai-whisper
docker logs -f samurai-qdrant
```

---

## Структура файлов

```
samurai/
├── wg0.conf                 # WireGuard конфиг для OVHcloud
├── docker-compose.yml        # Docker стек на VPS
├── README.md                # Этот документ
├── gateway/                  # Node.js API Gateway
│   ├── package.json
│   └── src/
│       └── index.js
├── models/                  # Модели (Piper, Whisper)
│   └── ru_RU-dmitri-medium.onnx
├── clients/                 # Клиентские WG конфиги
│   ├── mac_studio.conf
│   └── macbook.conf
├── hostinger/               # Traefik конфиг
│   ├── traefik.yml
│   └── config/
│       └── dynamic.yml
├── macbook/                # Open-WebUI compose
│   └── docker-compose.yml
└── qdrant_storage/        # Qdrant data (создаётся автоматически)
```

---

## Технологический стек

| Сервис | Образ | Порты | RAM |
|--------|-------|-------|-----|
| Gateway | node:20-slim | 3000 | 1 GB |
| Piper TTS | ghcr.io/rhasspy/piper-http | 5000 | 4 GB |
| Whisper Backup | ghcr.io/guark/ffmpeg-whisper | 8001 | 8 GB |
| Qdrant | qdrant/qdrant | 6333/6334 | 4 GB |
| **Итого** | | | **17 GB** |

---

## Failover логика

```
1. Запрос → Mac Studio (10.6.0.2:8000)
   ↓ таймаут 3 сек
2. → MacBook (10.6.0.3:8000)
   ↓ недоступен
3. → OVHcloud backup (faster-whisper)
   ⚠️ Предупреждение: "Используется резервный ASR, ожидание 5-10 мин"
```

---

*Обновлено: 2026-03-24*
