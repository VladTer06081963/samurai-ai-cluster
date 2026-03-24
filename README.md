# Samurai AI Cluster - Setup Guide

## Структура проекта

```
samurai/
├── wg0.conf                 # WireGuard конфиг для OVHcloud
├── docker-compose.yml       # Docker стек на VPS
├── gateway/                 # Node.js API Gateway
│   ├── package.json
│   └── src/index.js
├── clients/                 # Клиентские WG конфиги
│   ├── ovhcloud.conf
│   ├── mac_studio.conf
│   └── macbook.conf
├── hostinger/               # Traefik конфиг для Hostinger
│   ├── traefik.yml
│   └── config/dynamic.yml
└── macbook/                 # Docker compose для MacBook
    └── docker-compose.yml
```

## IP-адресация

| IP | Узел | Сервисы |
|----|------|---------|
| 10.6.0.1 | ASUS Router | WireGuard Server |
| 10.6.0.2 | Mac Studio M1 | Whisper CoreML, Ollama |
| 10.6.0.3 | MacBook Pro | Open-WebUI, FFmpeg |
| 10.6.0.4 | OVHcloud VPS | Gateway, Piper, Qdrant, faster-whisper |

## WireGuard Ключи

### OVHcloud (Hub)
```
Private: qFjwCMRDZy7AxuNQDT7S6aZJ6wRy9u5TThUsdVSyJlk=
Public:  N+kS7Bt4aWVePkp2HakEONA/+ZGdprYBPD9fdD6i/w0=
```

### Mac Studio
```
Private: WVVSrDExYWLXEKUCAnQNLkUCiRayg4afKCyyi7S1eGU=
Public:  WVVSrDExYWLXEKUCAnQNLkUCiRayg4afKCyyi7S1eGU=
```

### MacBook
```
Private: RfDANbUM4aPEfQdEtPBQWPyn2V9A1ndgCgIuBduVOn4=
Public:  RfDANbUM4aPEfQdEtPBQWPyn2V9A1ndgCgIuBduVOn4=
```

## Установка

### 1. OVHcloud VPS

```bash
# Установить WireGuard
sudo apt update && sudo apt install -y wireguard

# Скопировать конфиг
sudo cp wg0.conf /etc/wireguard/
sudo wg-quick up wg0

# Скачать Piper модель
mkdir -p models
wget -O models/ru_RU-dmitri-medium.onnx https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/dmitri/medium/ru_RU_dmitri_medium.onnx

# Запустить Docker стек
docker compose up -d
```

### 2. Mac Studio

```bash
# Установить WireGuard (через Homebrew)
brew install wireguard-tools

# Скопировать конфиг
sudo cp clients/mac_studio.conf /etc/wireguard/

# Настроить Ollama
ollama serve
ollama pull llama3:8b

# Настроить Whisper
pip install faster-whisper
# или использовать whisper-coreml для M1
```

### 3. MacBook

```bash
# Установить Docker
brew install --cask docker

# Запустить Open-WebUI
cd macbook && docker compose up -d
```

### 4. Hostinger (Traefik)

```bash
# На Hostinger VPS
docker run -d \
  --name traefik \
  -p 80:80 \
  -p 443:443 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v $(pwd)/traefik.yml:/traefik.yml \
  -v $(pwd)/config:/config \
  -v $(pwd)/certs:/certs \
  traefik:v3.0
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/transcribe` | POST | Транскрибация аудио |
| `/api/speak` | POST | Синтез речи |
| `/api/chat` | POST | Чат с LLM |
| `/api/rag/query` | POST | RAG поиск |
| `/health` | GET | Статус кластера |

## Домены

- `api.openaiua.fr` → OVHcloud Gateway
- `app.openaiua.fr` → MacBook Open-WebUI

## Ограничения памяти

- **Mac Studio M1 32GB**: Llama-3-8B максимум (70B не влезет)
- **Backup ASR**: 5-10 минут вместо 1 секунды (уведомление в боте)
- **MacBook**: Не надёжен для production RAG (спит, перезагружается)
