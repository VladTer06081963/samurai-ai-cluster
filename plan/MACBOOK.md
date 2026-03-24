# План Доработки для MacBook Pro — MACBOOK.md

Версия: 1.0 — Март 2026

---

## Обзор
MacBook Pro (Intel) — узел для UI (Open-WebUI), RAG (Qdrant), FFmpeg processing. План решает проблемы sleep mode, hardware accel и надежности. Фокус на wake-on-LAN, исправления FFmpeg и добавление резервов.

---

## Фаза 1: WireGuard Перенастройка — Неделя 1
**Цель:** ПереПодключение к OVHCLOUD Hub.  

### Задачи:
1. **Обновить /etc/wireguard/wg0.conf** — Peer 10.8.0.20.
2. **Добавить endpoint OVHCLOUD** — persistentkeepalive 25s.
3. **Тест WireGuard** — Пинг после boot.

---

## Фаза 2: Исправления и Оптимизации — Неделя 1–2
**Цель:** Устранить технические Issues.  

### Задачи:
1. **Исправить FFmpeg** — VideoToolbox вместо QuickSync.
2. **Удалить LM Studio** — Фокус на UI/processing.
3. **Настроить Wake-on-LAN** — Magic Packet от OVHCLOUD.

---

## Фаза 3: Сервисы и Отказоустойчивость — Неделя 2
**Цель:** Стабильное UI/RAG.  

### Задачи:
1. **Развернуть Open-WebUI** — В Docker, подключ к Qdrant/VPS.
2. **Настроить Qdrant** — Локальный 1TB индекс, rsync с OVHCLOUD.
3. **Добавить /health endpoint** — Для Qdrant.

---

## Фаза 4: Автоматизации и Мониторинг — Неделя 2–3
**Цель:** Автозапуск и проверка.  

### Задачи:
1. **launchd сервис** — Автозапуск после wake-up.
2. **Cron задачи** — Health, rsync.
3. **Логирование** — Системные логи для сервисов.

---

## Фаза 5: Тестирование и Docs — Неделя 3
**Цель:** Валидация.  

### Задачи:
1. **Тест wake-up** — <2 мин загрузка.
2. **Тест production** — 10 параллельных FFmpeg.
3. **Обновить docs** — Troubleshooting.

---

## Фаза 6: Завершение — Неделя 3–4
**Цель:** Reserve plan.  

### Задачи:
1. **Reserve plan** — Move to OVHCLOUD if unreliable.

---

## Риски
- Sleep mode: Wake-on-LAN mitigates.
- Reliance: Qdrant sync to VPS.

*Обновлено: 2026-03-25*