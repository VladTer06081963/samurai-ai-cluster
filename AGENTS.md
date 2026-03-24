# Samurai AI Cluster - Рекомендации для агентов

## Структура проекта

```
samurai/
├── wg0.conf                    # WireGuard Hub конфиг (/etc/wireguard/wg0.conf)
├── docker-compose.yml          # Docker стек на VPS
├── gateway/                    # Node.js API Gateway
│   ├── Dockerfile
│   ├── package.json
│   └── src/index.js
├── models/                     # Модели (Piper TTS)
│   └── ru_RU-dmitri-medium.onnx
├── clients/                   # Клиентские WG конфиги
│   ├── mac_studio.conf
│   └── macbook.conf
├── hostinger/                 # Traefik конфиг
│   ├── traefik.yml
│   └── config/dynamic.yml
└── macbook/                   # Open-WebUI compose
    └── docker-compose.yml
```

## IP-адресация WireGuard

| IP | Узел | Сервисы |
|----|------|---------|
| 10.6.0.1 | ASUS Router | WireGuard Server (домашняя сеть) |
| 10.6.0.2 | Mac Studio M1 | Whisper CoreML, Ollama (11434) |
| 10.6.0.3 | MacBook Pro | Open-WebUI (8080), FFmpeg |
| 10.6.0.4 | OVHcloud VPS | Gateway (3660), Piper (5000), Qdrant (6333), Whisper (8001) |

## Команды

```bash
# Установка зависимостей
cd gateway && npm install

# Запуск (порт 3660)
npm start

# Запуск с hot-reload
npm run dev

# Docker стек
docker compose up -d
docker compose logs -f

# Конкретный сервис
docker compose restart gateway
docker logs -f samurai-gateway
docker logs -f samurai-piper

# WireGuard
sudo wg show

# Health check
curl http://localhost:3660/health
```

## Стиль кода

- **Модули**: ES Modules (`import`/`export`), `"type": "module"` в package.json
- **Форматирование**: 2 пробела отступ, одинарные кавычки
- **Обработка ошибок**: `try/catch` для async операций, `console.error` для логов
- **HTTP**: Express.js, порт 3000 внутри контейнера, 3660 снаружи
- **Конфиг**: Переменные окружения с значениями по умолчанию
- **Docker**: Имена контейнеров с префиксом `samurai-`, всегда `restart: unless-stopped`

## Архитектура

```
OVHcloud (Hub) ← WireGuard → ASUS Router → Mac Studio/MacBook
     ↓                              ↓
 Gateway (3660)              Ollama (11434)
 Piper (5000)                Whisper (8000)
 Qdrant (6333)
 faster-whisper (8001)       ← Backup ASR
```

## Failover логика

```
1. Запрос → Mac Studio (10.6.0.2:8000)
   ↓ таймаут 3 сек
2. → OVHcloud backup (faster-whisper)
   ⚠️ Предупреждение: "Используется резервный ASR, ожидание 5-10 мин"
```

## API Endpoints

| Endpoint | Method | Описание |
|----------|--------|---------|
| `/api/transcribe` | POST | Транскрибация аудио |
| `/api/speak` | POST | Синтез речи (TTS) |
| `/api/chat` | POST | Чат с LLM |
| `/api/rag/query` | POST | RAG поиск |
| `/health` | GET | Статус кластера |

## Технические ограничения

- **Mac Studio M1 32GB**: Llama-3-8B максимум (70B не влезет)
- **Backup ASR**: 5-10 минут вместо 1 секунды на M1 (уведомление в боте)
- **MacBook**: Не надёжен для production RAG (спит, перезагружается)

## Домены

- `api.openaiua.fr` → OVHcloud Gateway
- `app.openaiua.fr` → MacBook Open-WebUI
