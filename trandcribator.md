

---

## 🏗️ Домашний ИИ-Кластер: Проект "Самурай"

Архитектура распределенной системы транскрибации, обработки текста и синтеза речи (ASR -> LLM -> TTS) на базе Node.js, Docker и WireGuard.

## 📡 Сетевая структура

- VPN: WireGuard развернут на роутере ASUS (статический IP).
- Внешний шлюз: VPS Hostinger (Traefik + SSL + Домены) + VPS OVHcloud (8 ядер, 16 ГБ RAM).
- Внутренняя сеть: Все узлы общаются по внутренним IP (10.6.0.x).

---

## 🖥️ Распределение ролей по узлам

## 1. VPS Hostinger (4 ядра, 4-8 ГБ RAM) — "Фасад"

- Роль: Reverse Proxy (Traefik).
- Задача: Прием HTTPS-запросов с внешних доменов, проверка SSL-сертификатов и проброс трафика во внутреннюю сеть WireGuard.

## 2. Основной VPS OVHcloud (8 ядер, 16 ГБ RAM) — "Дирижер"

- Роль: Node.js Gateway + TTS Engine.
- Задачи:
    
    - Node.js API: Принимает запросы, управляет логикой переключения (Failover).
    - Piper (Docker): Генерация голоса (TTS) на 8 ядрах CPU.
    - Telegram Bot: Обработка входящих сообщений (OGG -> WAV).
    - Резервный ASR: `faster-whisper` (int8) на случай отключения Mac Studio.
    

## 3. Mac Studio M1 (32 ГБ RAM) — "Мускулы"

- Роль: Основной вычислитель (ASR + LLM).
- Задачи:
    
    - Whisper-Turbo: Транскрибация (60 мин за 1 сек через Core ML).
    - Ollama / LM Studio: Запуск Llama-3 или других тяжелых моделей.
    - API: Слушает порт 8000/11434 для запросов от VPS.
    

## 4. MacBook Pro Intel i9 (32 ГБ RAM, 1 ТБ SSD) — "База знаний"

- Роль: Media-worker + Storage + UI.
- Задачи:
    
    - Open-WebUI: Интерфейс для взаимодействия с кластером (в Docker).
    - FFmpeg Worker: Предварительная очистка аудио и конвертация (используя QuickSync).
    - RAG (Vector DB): Индексация документов и истории на диске 1 ТБ.
    - Архив: Хранение логов и медиафайлов.
    

---

## 🛠️ Технологический стек (JS-разработка)

## Логика "Умного шлюза" (Node.js)

```javascript
// Приоритеты обработки:
1. Mac Studio (M1) -> Если таймаут > 3 сек...
2. MacBook Pro (Intel) -> Если недоступен...
3. Local VPS (8 cores) -> Резервный расчет.
```

## Конвертация (FFmpeg)

Обязательный этап для Telegram (Opus -> WAV 16kHz):  
`ffmpeg -i input.ogg -ar 16000 -ac 1 -c:a pcm_s16le output.wav`

## Docker-стек на VPS

- Image: `node:20-slim` + `ffmpeg` + `python3`.
- TTS: `rhasspy/piper-http` (модель `ru_RU-alexander-low`).

---

## 🛡️ Безопасность

- Публичные порты закрыты.
- Доступ к API только через Traefik с авторизацией или через защищенный туннель WireGuard.
- Внутренние сервисы (Ollama, Whisper) слушают только интерфейс VPN.

---

## 🚀 План реализации (Next Steps)

1. Конфиг Traefik: Прописать `External Service` на Hostinger для проброса на VPS.
2. Docker на VPS: Запуск шлюза и Piper TTS.
3. Docker на Mac Pro: Установка Open-WebUI и монтирование диска 1 ТБ.
4. JS-Код: Финализация скрипта переключения нагрузки (Failover) между M1 и Intel.

---

