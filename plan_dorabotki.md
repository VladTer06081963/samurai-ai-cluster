**⚡ Проект «Самурай»**

План доработки и архитектуры отказоустойчивости

*ASR → LLM → TTS \| 3 режима работы \| WireGuard cluster*

<table style="width:94%;">
<colgroup>
<col style="width: 46%" />
<col style="width: 46%" />
</colgroup>
<tbody>
<tr>
<td><p><strong>Версия документа</strong></p>
<p>1.0 — Март 2026</p></td>
<td><p><strong>Статус</strong></p>
<p>Draft — готов к реализации</p></td>
</tr>
</tbody>
</table>

**Содержание**

**1. Проблемы исходной архитектуры**

Анализ текущей схемы выявил три критических уязвимости, которые
необходимо устранить до начала эксплуатации:

<table style="width:97%;">
<colgroup>
<col style="width: 97%" />
</colgroup>
<tbody>
<tr>
<td><strong>Проблема 1 — Единая точка отказа: ASUS роутер</strong></td>
</tr>
<tr>
<td><ul>
<li><p>WireGuard-сервер стоит на домашнем роутере. Если пропадёт
домашний интернет или роутер перезагрузится — вся VPN-сеть
разваливается.</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Ни Mac Studio M1, ни MacBook Pro недоступны из VPS. Система
полностью теряет доступ к домашнему железу.</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Решение: перенести WireGuard Hub на OVHcloud VPS (он работает
24/7 независимо от дома).</p></li>
</ul></td>
</tr>
</tbody>
</table>

<table style="width:97%;">
<colgroup>
<col style="width: 97%" />
</colgroup>
<tbody>
<tr>
<td><strong>Проблема 2 — MacBook Pro Intel как ненадёжный
узел</strong></td>
</tr>
<tr>
<td><ul>
<li><p>Open-WebUI, RAG (Vector DB) и FFmpeg-worker привязаны к машине,
которая уходит в сон и перезагружается.</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Если MacBook Pro выключен — нет веб-интерфейса, нет базы знаний,
нет предобработки аудио.</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Решение: выделить MacBook Pro в отдельный третий режим,
дублировать критичные сервисы на VPS.</p></li>
</ul></td>
</tr>
</tbody>
</table>

<table style="width:97%;">
<colgroup>
<col style="width: 97%" />
</colgroup>
<tbody>
<tr>
<td><strong>Проблема 3 — Технические неточности в стеке</strong></td>
</tr>
<tr>
<td><ul>
<li><p>QuickSync недоступен на macOS — нужен VideoToolbox (-hwaccel
videotoolbox в FFmpeg).</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Ollama и LM Studio конфликтуют на порту 11434. Нужно выбрать одно
— рекомендуется Ollama.</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Модель TTS ru_RU-alexander-low звучит роботизированно. Лучше
ru_RU-dmitri-medium или ruslan-medium.</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Llama-3-70B не поместится в 32 ГБ (нужно ~40 ГБ). Рабочий выбор —
Llama-3-8B-instruct-q4_0.</p></li>
</ul></td>
</tr>
</tbody>
</table>

**2. Три режима работы системы**

Вся система автоматически определяет доступность узлов каждые 30 секунд
и переключается между тремя режимами. При смене режима пользователь
получает уведомление в Telegram.

**Режим 1 — FULL (Полная мощность)**

<table style="width:97%;">
<colgroup>
<col style="width: 97%" />
</colgroup>
<tbody>
<tr>
<td><strong>Условие активации</strong></td>
</tr>
<tr>
<td><ul>
<li><p>Mac Studio M1 доступен по WireGuard (10.8.0.10)</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>MacBook Pro Intel доступен по WireGuard (10.8.0.20)</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Домашний роутер работает, интернет дома есть</p></li>
</ul></td>
</tr>
</tbody>
</table>

| **Компонент** | **Решение** | **Производительность** |
|----|----|----|
| **ASR** | Whisper-Turbo / Core ML на Mac Studio M1 | 60 мин аудио за ~1 сек |
| **LLM** | Ollama (Llama-3-8B-instruct) на M1 | Ответ за 2–5 сек |
| **TTS** | Piper ru_RU-dmitri-medium на OVHcloud VPS | Синтез за \<1 сек |
| **RAG** | Qdrant на MacBook Pro Intel (1 ТБ) | Полный индекс |
| **UI** | Open-WebUI на MacBook Pro Intel | Полный функционал |
| **FFmpeg** | VideoToolbox на MacBook Pro Intel | Аппаратное ускорение |
| **Таймаут** | 3 сек до переключения на следующий узел | Агрессивный failover |

**Режим 2 — PARTIAL (MacBook Pro выключен)**

<table style="width:97%;">
<colgroup>
<col style="width: 97%" />
</colgroup>
<tbody>
<tr>
<td><strong>Условие активации</strong></td>
</tr>
<tr>
<td><ul>
<li><p>Mac Studio M1 доступен по WireGuard (10.8.0.10)</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>MacBook Pro Intel НЕДОСТУПЕН — спит, в поездке, выключен</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Домашний роутер работает, M1 подключён к WireGuard</p></li>
</ul></td>
</tr>
</tbody>
</table>

| **Компонент** | **Решение** | **Производительность** |
|----|----|----|
| **ASR** | Whisper-Turbo / Core ML на Mac Studio M1 | Скорость не меняется |
| **LLM** | Ollama (Llama-3-8B-instruct) на M1 | Скорость не меняется |
| **TTS** | Piper на OVHcloud VPS | Без изменений |
| **RAG** | Qdrant-lite на OVHcloud VPS (синхр. копия) | Ограниченный индекс |
| **UI** | Open-WebUI на OVHcloud VPS (резерв) | Без кастомизаций MacBook |
| **FFmpeg** | FFmpeg CPU на OVHcloud VPS | Медленнее в 3–5 раз |
| **Таймаут** | 10 сек — M1 под нагрузкой может тормозить | Мягче failover |

**Режим 3 — EMERGENCY (Роутер / домашняя сеть недоступна)**

<table style="width:97%;">
<colgroup>
<col style="width: 97%" />
</colgroup>
<tbody>
<tr>
<td><strong>Условие активации</strong></td>
</tr>
<tr>
<td><ul>
<li><p>Mac Studio M1 НЕДОСТУПЕН (нет VPN-соединения от домашней
сети)</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>MacBook Pro Intel НЕДОСТУПЕН</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Роутер упал, отключили интернет дома, WireGuard от роутера
отвалился</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Работают только: OVHcloud VPS + Hostinger VPS</p></li>
</ul></td>
</tr>
</tbody>
</table>

| **Компонент** | **Решение** | **Производительность** |
|----|----|----|
| **ASR** | faster-whisper medium int8 — CPU, 8 ядер VPS | 60 мин аудио за ~5–10 мин |
| **LLM** | Ollama Llama-3-8B-q4_0 на OVHcloud VPS CPU | Ответ за 30–90 сек |
| **TTS** | Piper на OVHcloud VPS | Без изменений |
| **RAG** | Qdrant-lite на OVHcloud VPS | Только синхр. данные |
| **UI** | Open-WebUI на OVHcloud VPS | Полностью работает |
| **FFmpeg** | FFmpeg CPU на OVHcloud VPS | Медленнее |
| **Таймаут** | 30 сек — VPS-CPU требует времени | Пользователь предупреждён |

*Важно: в Режиме 3 Telegram-бот автоматически отправляет сообщение: «⚠️
Система работает в аварийном режиме. Ответы будут медленнее обычного.»*

**3. Новая сетевая архитектура — WireGuard Hub на VPS**

Ключевое изменение: OVHcloud VPS становится центральной точкой WireGuard
(Hub), а все остальные узлы — клиентами (Spoke). ASUS роутер перестаёт
быть критичным.

| **Узел** | **WG-IP** | **Роль в WireGuard** | **Критичность отключения** |
|----|----|----|----|
| **OVHcloud VPS** | 10.8.0.1 | **HUB (Server)** | Критично (всегда онлайн) |
| Hostinger VPS | 10.8.0.2 | Spoke (Peer) | Не критично — только фасад |
| Mac Studio M1 | 10.8.0.10 | Spoke (Peer) | Режим 1/2 недоступен → Mode 3 |
| MacBook Pro | 10.8.0.20 | Spoke (Peer) | Только Режим 1 → Mode 2 без него |
| ASUS роутер | 10.8.0.30 | Spoke (Peer) | НЕ критично — больше не Hub |

**4. Детальный план действий**

**Фаза 1 — Переезд WireGuard на OVHcloud VPS (Неделя 1)**

Самое важное изменение. Всё остальное зависит от этого шага.

| **\#** | **Задача** | **Узел / Инструмент** | **Приоритет** |
|----|----|----|----|
| **1** | Установить WireGuard на OVHcloud VPS, создать wg0 (10.8.0.1/24, порт 51820) | OVHcloud VPS | **КРИТИЧНО** |
| **2** | Выдать каждому узлу пару ключей WireGuard, занести PublicKey в конфиг Hub | Все узлы | **КРИТИЧНО** |
| **3** | Перенастроить Mac Studio M1: из WG-сервера (ASUS) → WG-клиент (OVHcloud) | Mac Studio M1 | **КРИТИЧНО** |
| **4** | Перенастроить MacBook Pro: переключить Endpoint на OVHcloud VPS | MacBook Pro | **КРИТИЧНО** |
| **5** | Перенастроить ASUS роутер как обычный WG-peer (больше не сервер) | ASUS роутер | **КРИТИЧНО** |
| **6** | Обновить маршруты в Traefik на Hostinger: все проксируемые адреса → 10.8.0.x | Hostinger VPS | **КРИТИЧНО** |
| **7** | Тест отказоустойчивости: отключить домашний интернет, проверить доступ к VPS | Все узлы | **КРИТИЧНО** |

**Фаза 2 — Аварийные сервисы на OVHcloud VPS (Неделя 1–2)**

Добавляем на VPS всё необходимое для Режима 3 (Emergency).

| **\#** | **Задача** | **Узел / Инструмент** | **Приоритет** |
|----|----|----|----|
| **1** | Установить Ollama в Docker, скачать llama3:8b-instruct-q4_0 (~4.5 ГБ) | OVHcloud VPS | **КРИТИЧНО** |
| **2** | Установить faster-whisper в Docker (модель medium, int8, CPU-режим) | OVHcloud VPS | **КРИТИЧНО** |
| **3** | Развернуть Qdrant в Docker для хранения векторов (резервная RAG-база) | OVHcloud VPS | **КРИТИЧНО** |
| **4** | Развернуть Open-WebUI в Docker, подключить к локальному Ollama на VPS | OVHcloud VPS | Высокий |
| **5** | Настроить Piper TTS с моделью ru_RU-dmitri-medium (вместо alexander-low) | OVHcloud VPS | Высокий |
| **6** | Добавить cron-задачу: ежедневный rsync снапшота Qdrant с MacBook → VPS | MacBook Pro + VPS | Высокий |

**Фаза 3 — Умный шлюз с определением режима (Неделя 2)**

Node.js Gateway превращается в интеллектуальный маршрутизатор, который
знает о состоянии кластера.

| **\#** | **Задача** | **Узел / Инструмент** | **Приоритет** |
|----|----|----|----|
| **1** | Добавить Redis в Docker на OVHcloud VPS (хранение текущего режима и сессий) | OVHcloud VPS | **КРИТИЧНО** |
| **2** | Реализовать health-check loop (каждые 30 сек): GET /health на 10.8.0.10 и 10.8.0.20 | Node.js Gateway | **КРИТИЧНО** |
| **3** | Логика определения режима: FULL / PARTIAL / EMERGENCY на основе health-check | Node.js Gateway | **КРИТИЧНО** |
| **4** | Маршрутизация ASR по режиму: M1 CoreML → M1 CoreML → VPS faster-whisper | Node.js Gateway | **КРИТИЧНО** |
| **5** | Маршрутизация LLM по режиму: M1 Ollama → M1 Ollama → VPS Ollama (малая модель) | Node.js Gateway | **КРИТИЧНО** |
| **6** | Маршрутизация FFmpeg по режиму: MacBook VideoToolbox → VPS CPU → VPS CPU | Node.js Gateway | Высокий |
| **7** | Telegram-уведомление при смене режима (с указанием причины и ожидаемой скорости) | Telegram Bot | Высокий |
| **8** | Настроить таймауты: 3 сек (FULL) / 10 сек (PARTIAL) / 30 сек (EMERGENCY) | Node.js Gateway | Высокий |

**Фаза 4 — MacBook Pro: исправления и независимость (Неделя 2–3)**

| **\#** | **Задача** | **Узел / Инструмент** | **Приоритет** |
|----|----|----|----|
| **1** | Исправить FFmpeg: заменить QuickSync на VideoToolbox (-hwaccel videotoolbox) | MacBook Pro | **КРИТИЧНО** |
| **2** | Убрать LM Studio, оставить только Ollama (конфликт порта 11434) | MacBook Pro | Высокий |
| **3** | Настроить Wake-on-LAN: скрипт запуска MacBook Pro через Magic Packet с VPS | MacBook Pro + VPS | Средний |
| **4** | Добавить launchd-сервис: автозапуск Ollama и Qdrant после пробуждения MacBook | MacBook Pro | Средний |
| **5** | Cron на MacBook: каждые 6 часов rsync обновлений Qdrant-индекса на OVHcloud VPS | MacBook Pro | Средний |

**Фаза 5 — Мониторинг и качество (Неделя 3)**

| **\#** | **Задача** | **Узел / Инструмент** | **Приоритет** |
|----|----|----|----|
| **1** | Развернуть Uptime Kuma в Docker на OVHcloud VPS (мониторинг всех узлов) | OVHcloud VPS | Высокий |
| **2** | Настроить алерты Uptime Kuma → Telegram при падении любого узла | OVHcloud VPS | Высокий |
| **3** | Добавить метрики в Node.js Gateway (Prometheus endpoint /metrics) | Node.js Gateway | Средний |
| **4** | Добавить дашборд Grafana для визуализации нагрузки и переключений режимов | OVHcloud VPS | Средний |

**Фаза 6 — Тестирование и документация (Неделя 3–4)**

| **\#** | **Задача** | **Узел / Инструмент** | **Приоритет** |
|----|----|----|----|
| **1** | Тест Mode 1→2: выключить MacBook Pro, проверить переход и уведомление за \<60 сек | Все узлы | Высокий |
| **2** | Тест Mode 2→3: отключить домашний интернет, проверить Emergency режим | Все узлы | **КРИТИЧНО** |
| **3** | Тест Mode 3→2→1: восстановление соединений, автоматический возврат в FULL | Все узлы | **КРИТИЧНО** |
| **4** | Нагрузочный тест: 10 одновременных запросов в каждом режиме | Все узлы | Средний |
| **5** | Обновить документацию trandcribator.md с учётом всех изменений | Документация | Средний |

**5. Логика умного шлюза (псевдокод)**

Node.js Gateway на OVHcloud VPS управляет маршрутизацией всех запросов:

<table style="width:94%;">
<colgroup>
<col style="width: 93%" />
</colgroup>
<tbody>
<tr>
<td><p>// Health-check каждые 30 секунд</p>
<p>async function detectMode() {</p>
<p>const m1Ok = await ping('http://10.8.0.10:8000/health', 3000);</p>
<p>const mbOk = await ping('http://10.8.0.20:3000/health', 3000);</p>
<p>if (m1Ok &amp;&amp; mbOk) return 'FULL';</p>
<p>if (m1Ok &amp;&amp; !mbOk) return 'PARTIAL';</p>
<p>return 'EMERGENCY';</p>
<p>}</p>
<p>// Маршрутизация ASR</p>
<p>function getASR(mode) {</p>
<p>if (mode !== 'EMERGENCY') return 'http://10.8.0.10:8000/transcribe';
// M1 CoreML</p>
<p>return 'http://localhost:8001/transcribe'; // VPS faster-whisper
int8</p>
<p>}</p>
<p>// Маршрутизация LLM</p>
<p>function getLLM(mode) {</p>
<p>if (mode !== 'EMERGENCY') return 'http://10.8.0.10:11434'; // M1
Ollama</p>
<p>return 'http://localhost:11434'; // VPS Ollama (Llama-3-8B-q4_0)</p>
<p>}</p>
<p>// Таймауты по режиму</p>
<p>const TIMEOUT = { FULL: 3000, PARTIAL: 10000, EMERGENCY: 30000
};</p></td>
</tr>
</tbody>
</table>

**6. Исправления технического стека**

**6.1 FFmpeg на MacBook Pro — VideoToolbox**

Заменить QuickSync (Windows/Linux Intel) на VideoToolbox (macOS):

<table style="width:94%;">
<colgroup>
<col style="width: 93%" />
</colgroup>
<tbody>
<tr>
<td><p># БЫЛО (неверно, QuickSync — это Windows/Linux):</p>
<p>ffmpeg -hwaccel qsv -i input.ogg -ar 16000 -ac 1 -c:a pcm_s16le
output.wav</p>
<p># СТАЛО (VideoToolbox — аппаратное ускорение macOS):</p>
<p>ffmpeg -hwaccel videotoolbox -i input.ogg -ar 16000 -ac 1 -c:a
pcm_s16le output.wav</p></td>
</tr>
</tbody>
</table>

**6.2 TTS — Обновление модели голоса**

Заменить низкокачественную модель на более естественную:

<table style="width:94%;">
<colgroup>
<col style="width: 93%" />
</colgroup>
<tbody>
<tr>
<td><p># БЫЛО:</p>
<p>rhasspy/piper-http --voice ru_RU-alexander-low</p>
<p># СТАЛО (лучшее качество):</p>
<p>rhasspy/piper-http --voice ru_RU-dmitri-medium</p></td>
</tr>
</tbody>
</table>

**6.3 LLM — Выбор одной системы**

Ollama и LM Studio конфликтуют на порту 11434. Оставить только Ollama:

- Удалить LM Studio с Mac Studio M1 (или отключить автозапуск)

- Ollama: ollama pull llama3:8b-instruct-q4_0 — рабочая модель для 32 ГБ
  RAM

- Ollama: ollama pull llama3:13b-instruct-q4_K_M — если нужна мощнее
  (занимает ~8 ГБ)

- НЕ использовать Llama-3-70B — не помещается в 32 ГБ ни в каком формате

**7. Итоговая матрица отказоустойчивости**

| **Сценарий** | **FULL** | **PARTIAL** | **EMERGENCY** |
|----|:--:|:--:|:--:|
| Все узлы работают | ✅ ASR: ~1 сек | — | — |
| MacBook Pro выключен | — | ✅ ASR: ~1 сек | — |
| Домашний роутер упал | — | — | ✅ ASR: ~8 мин |
| Mac Studio M1 выключен | — | — | ✅ (Emergency) |
| OVHcloud VPS упал | ❌ критично | ❌ критично | ❌ критично |
| Hostinger VPS упал | ⚠️ нет внеш. доступа | ⚠️ нет внеш. доступа | ⚠️ нет внеш. доступа |

<table style="width:97%;">
<colgroup>
<col style="width: 97%" />
</colgroup>
<tbody>
<tr>
<td><strong>Главный вывод</strong></td>
</tr>
<tr>
<td><ul>
<li><p>OVHcloud VPS — единственный узел, от которого зависит вся
система. Его нужно беречь и мониторить в первую очередь.</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>После переноса WireGuard Hub на VPS — ASUS роутер становится
некритичным, Режим 3 начинает работать.</p></li>
</ul></td>
</tr>
<tr>
<td><ul>
<li><p>Реализация фаз 1–3 даёт 90% результата. Фазы 4–6 — шлифовка и
удобство.</p></li>
</ul></td>
</tr>
</tbody>
</table>
