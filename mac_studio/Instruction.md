# Samurai AI Cluster - Инструкции для Mac Studio

> **Важно:** Этот репозиторий — конфигурационная документация. Реальные файлы (gateway, docker-compose) находятся на VPS.

---

## Текущая машина: Mac Studio M1 (10.6.0.2)

Файлы в этом репозитории — конфиги для подключения Mac Studio к кластеру.

---

## Структура проекта (на VPS)

```
samurai/                        # На VPS 162.19.248.57
├── wg0.conf                    # WireGuard Hub конфиг
├── docker-compose.yml          # Docker стек
├── gateway/                    # Node.js API Gateway
│   ├── Dockerfile
│   ├── package.json
│   └── src/index.js
├── models/                     # Piper TTS модели
│   └── ru_RU-dmitri-medium.onnx
├── clients/                    # WG конфиги клиентов
│   ├── mac_studio.conf        # ← Конфиг для ЭТОЙ машины
│   └── macbook.conf
├── hostinger/                  # Traefik конфиг
│   ├── traefik.yml
│   └── config/dynamic.yml
└── macbook/                    # Open-WebUI compose
    └── docker-compose.yml
```

---

## IP-адресация WireGuard

| IP | Узел | Сервисы |
|----|------|---------|
| 10.6.0.1 | ASUS Router | WireGuard Server (домашняя сеть) |
| **10.6.0.2** | **Mac Studio M1 (ЭТОТ)** | **Whisper CoreML (8000), Ollama (11434)** |
| 10.6.0.3 | MacBook Pro | Open-WebUI (8080), FFmpeg |
| 10.6.0.4 | OVHcloud VPS | Gateway (3660), Piper (5000), Qdrant (6333), faster-whisper (8001) |

---

## SSH доступ

```bash
# VPS (OVHcloud) — gateway, Piper, Qdrant, faster-whisper
ssh ubuntu@162.19.248.57

# MacBook Pro — Open-WebUI (через WireGuard)
ssh admin@10.6.0.3
```

---

## Локальные команды (Mac Studio)

```bash
# Ollama (LLM сервер) — проверить
curl http://localhost:11434/api/tags

# Ollama — запустить (если не запущен)
OLLAMA_HOST=0.0.0.0 ollama serve

# Ollama — скачать модель
ollama pull llama3:8b

# Whisper CoreML (ASR) — запуск сервера
whisper-coreml --model medium --port 8000 --host 0.0.0.0

# WireGuard — подключение к кластеру
sudo wg-quick up wg0

# WireGuard — отключение (если пропал интернет!)
sudo wg-quick down wg0

# WireGuard статус
sudo wg show

# Ping до VPS
ping 10.6.0.4

# Health check VPS сервисов
curl http://10.6.0.4:3660/health
```

---

## Команды для gateway (на VPS)

```bash
# Подключиться к VPS
ssh ubuntu@162.19.248.57

# На VPS:
cd ~/samurai/gateway && npm install
npm start           # продакшн (порт 3660)
npm run dev         # development (hot-reload)

# Docker стек
cd ~/samurai && docker compose up -d
docker compose logs -f
docker compose restart gateway
docker logs -f samurai-gateway

# Health check
curl http://localhost:3660/health
```

---

## WireGuard конфиг для Mac Studio

Файл `mac_studio.conf` в этом репозитории — для подключения ЭТОГО Mac Studio к кластеру.

**⚠️ ВАЖНО:** Mac Studio находится ЗА роутером ASUS. VPN-подключение может перенаправить весь трафик через VPS.

Если после `wg-quick up` пропал интернет:
```bash
sudo wg-quick down wg0
```

Конфиг:
```ini
[Interface]
PrivateKey = WVVSrDExYWLXEKUCAnQNLkUCiRayg4afKCyyi7S1eGU=
Address = 10.6.0.2/24
DNS = 8.8.8.8

[Peer]
PublicKey = N+kS7Bt4aWVePkp2HakEONA/+ZGdprYBPD9fdD6i/w0=
Endpoint = 162.19.248.57:51820
AllowedIPs = 10.6.0.0/24
PersistentKeepalive = 25
```

Установка:
```bash
sudo cp mac_studio.conf /etc/wireguard/wg0.conf
sudo wg-quick up wg0
```

---

## Стиль кода (для gateway на VPS)

### Модули
- ES Modules (`import`/`export`)
- Обязательно `.js` расширение: `import { x } from './utils.js'`
- `"type": "module"` в package.json

### Именование
| Тип | Соглашение | Пример |
|-----|------------|--------|
| Файлы | kebab-case | `auth-middleware.js` |
| Функции | camelCase | `getUserData()` |
| Константы | UPPER_SNAKE_CASE | `MAX_RETRIES` |
| Классы | PascalCase | `AudioProcessor` |

### Форматирование
- Отступы: 2 пробела
- Кавычки: одинарные `'string'`
- Без точки с запятой (ASI)

### Обработка ошибок
```javascript
try {
  const result = await callService();
} catch (error) {
  console.error('Service error:', error.message);
  throw error;
}
```

### HTTP (Express.js)
- Порт 3000 внутри контейнера, 3660 снаружи
- CORS для API маршрутов

### Docker
- Имена контейнеров с префиксом `samurai-`
- Всегда `restart: unless-stopped`

### Комментарии
**НЕ добавлять комментарии без явного запроса.**

---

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
   ⚠️ "Используется резервный ASR, ожидание 5-10 мин"
```

---

## API Endpoints (на VPS)

| Endpoint | Method | Описание |
|----------|--------|----------|
| `/api/transcribe` | POST | Транскрибация аудио |
| `/api/speak` | POST | Синтез речи (TTS) |
| `/api/chat` | POST | Чат с LLM |
| `/api/rag/query` | POST | RAG поиск |
| `/health` | GET | Статус кластера |

---

## Troubleshooting

### Пропал интернет после включения WireGuard
```bash
# Немедленно отключить VPN
sudo wg-quick down wg0

# Причина: macOS WireGuard App может перенаправлять весь трафик через VPN
# Решение: используй конфиг с AllowedIPs = 10.6.0.0/24 (только VPN сеть)
```

### Ollama не отвечает
```bash
# Проверить запущен ли процесс
ps aux | grep ollama

# Перезапустить
pkill ollama
OLLAMA_HOST=0.0.0.0 ollama serve

# Проверить
curl http://localhost:11434/api/tags
```

### Whisper CoreML ошибка
```bash
# Проверить CoreML
python3 -c "import coremltools; print('OK')"

# Если ошибка — переустановить
pip install whisper-coreml
```

### Нет связи с VPS
```bash
# Проверить ping
ping 10.6.0.4

# Проверить WireGuard
sudo wg show

# Проверить маршруты
netstat -rn | grep 10.6
```

---

## Технические ограничения

- **Mac Studio M1 32GB**: Llama-3-8B максимум (70B не влезет)
- **Backup ASR**: 5-10 минут vs 1 секунда на M1
- **MacBook**: Не надёжен для production RAG (спит, перезагружается)

---

## Домены

- `api.openaiua.fr` → OVHcloud Gateway
- `app.openaiua.fr` → MacBook Open-WebUI
