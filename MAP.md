# Карта кода Ириски

## Путь сообщения

```
Телеграм → worker.mjs → engine.accept → rules.parse / rules.detect
                              ├─ команда или нарушение → actions.execute → Телеграм
                              └─ подозрительное → ai.infer (в Worker) → engine.run(finish) → карточка админам
Не успело или 429 → таблица jobs → alarm → то же действие продолжается
```

## Где что лежит, папка `cloud/`

| Файл | За что отвечает | Что искать |
|---|---|---|
| `worker.mjs` | Вход: вебхук, проверка секрета, запуск ИИ | `fetch`, класс `Iriska` |
| `engine.mjs` | Мозг: лимиты, окна, очередь, решение, куда идёт сообщение | `accept`, `gate` (темп отправки), `limit`, `requestAI`, `work`, `alarm`, `notify` |
| `rules.mjs` | Разбор текста без сети | `parse` (команды), `duration` (сроки), `config` (настройки защиты), `trigger` (слова), `detect` (спам, флуд, рейд) |
| `actions.mjs` | Все действия в Телеграме | `api`, `execute`, `moderate` (наказания), `review` (карточка), `card`, `remove` |
| `ai.mjs` | ИИ | `suspect` (что отправлять), `system` (задание модели), `context` и `redact` (скрыть имена), `reserve` (бюджет), `parseAI`, `proposed` («замуть его на час») |
| `catalog.mjs` | Слова и тексты | `words`, `rp`, `local`, `labels`, `units`, `langs`, `keys` |
| `payment.mjs` | Подписка Stars, сейчас выключена | `payment` |
| `setup.mjs` | Страница первого подключения `/setup` | `setup` |
| `import.mjs`, `migrate.py` | Перенос старой базы | |
| `harness.mjs` | Поддельный Телеграм для тестов | `fixture`: `send`, `reply`, `card`, `alarm`, `calls` |
| `safety.test.mjs` | Срочные карточки, подтверждение правил, повтор после 429 | |
| `accept.test.mjs` | Приёмка в рабочем темпе, `pace=true` | сюда – случаи из жизни |
| `modern.test.mjs`, `legacy.test.mjs` | Тесты новых и старых функций | |
| `load.mjs` | День на 22 000 сообщений и расход лимитов | |
| `benchmark.mjs` | 200 примеров для сравнения моделей | |

## Хочу изменить…

| Что | Куда идти |
|---|---|
| Слово команды | `catalog.words`, начало `rules.mjs` |
| Текст помощи | `human.guide` |
| Что ИИ считает нарушением | `ai.system.mod` |
| Что вообще доходит до ИИ | `ai.minor`, `ai.suspect`, условие `type` в `engine.accept` |
| Характер Ириски в разговоре | `ai.system.talk` |
| Как часто отвечает | `limit(...)` в `engine.accept` |
| Кнопки на карточке | `review` и обработка `c:` в `actions.mjs` |
| Похожие буквы, обход фильтра | `letters`, `skeleton`, `trigger` в `rules.mjs` |
| Бюджет ИИ | `ai.reserve` |

## Что хранится

Таблица `state`, ключи:

| Ключ | Что внутри |
|---|---|
| `chat:ID` | настройки чата: `owner`, `dest` (журнал), `policy` (защита), `ai`, `rulesText`, `adult`, `feedback`, `free`, `trial`, `end` |
| `dest:ID` | какой чат привязан к этому журналу |
| `warn:ЧАТ:ЧЕЛОВЕК` | варны |
| `window:ID` | недавние сообщения без текста: только отпечатки для антиспама |
| `card:…` | живые кнопки карточек |
| `lang:ID`, `sticker:…`, `sent:ID` | язык, стикеры РП, темп отправки |
| `invoice:…` | счета |
| `check:…` | действие с неясным итогом, проверить вручную |
| `day` | расход лимитов за сутки |

Таблицы: `jobs` – незаконченные действия, включая пачки удалений с доказательствами, `done` – обработанные `update_id`, `receipts` – платежи.

## Сервер

Cloudflare Worker `bot-manager-iriska`, собирается из ветки `feature/iriska-cloudflare`. Обычный коммит ничего не выкладывает. Выкладка начинается, когда в коммите меняется `release.txt`: Cloudflare прогоняет `cloud/*.test.mjs` и выкладывает, только если всё зелёное. Секреты лежат только в Cloudflare: `BOT_TOKEN`, `BOT_ID`, `BOT_USERNAME`, `OWNER_ID`, `WEBHOOK_SECRET`.

## Версия 0.6

- `features.mjs` — список функций, таймеров и событий. `cleanup` — общая очередь удаления. «Обновить связь» в личке создателя.
- `live.mjs` — стенд с ограничениями скорости. `foundation.test.mjs` — очередь и события.
- `ranks.mjs`, `ranks.test.mjs` — повысить, понизить, снять ранг, ранги, покинуть пост, восстановить владельца. В настройках чата ranks, migrated, resigned и joined.
- `menu.mjs`, `voice.mjs`, `menu.test.mjs`, `screens.test.mjs` — /start, 🍬 Меню, настройки, фразы. Ключи menu, keyboard, input, open и voice. В чате flags, timers, lang.
- `welcome.mjs`, `welcome.test.mjs` — знакомство с группой, выбор журнала, приветствие. Ключи wizard и joins, настройки welcome и lastGreeting.
- `clean.mjs`, `clean.test.mjs` — фильтры и «Ириска очистить …». media — интервалы номеров, notice — частота замечаний.
- `reports.mjs`, `reports.test.mjs` — жалоба ответом, решения в журнале. report — состояние карточки, reports — лимит, reportMinutes — срок мута.
- `top.mjs`, `top.test.mjs` — Топ дня и Топ недели. top:ЧАТ хранит имена, счётчики и номера недавних сообщений.
- `sieve.mjs`, `fights.mjs`, `stickers.mjs`, `moderation.test.mjs` — сито, ссоры, «Ириска запретить/разрешить» ответом на стикер. fight — состояние пары, vision — общее решение по file_unique_id. В чате fightAuto, firstMinutes, secondMinutes. Нагрузка со всеми функциями — node cloud/load.mjs --full.
- `posts.mjs`, `posts.test.mjs` — «Сделать пост» в личке. draft:АВТОР — черновик на сутки, published:КОД — адрес публикации для удаления. abuse — независимое сито оскорблений.

## После 0.6

- `calls.mjs` — общий зов в группе, `calls:ЧАТ` ограничивает автоматические зовы. `reports.mjs` хранит жалобщиков только для журнала. `journal.mjs` — рабочий чат, добровольный журнал (flags.log), предупреждения о сбое (broken:ЧАТ). Проверки в calls.test.mjs и journal.test.mjs.
- `ask.mjs`, ask.test.mjs, questions.test.mjs — Ириска, который час / погода / кто… / вероятность. writers — последние авторы, cities — 500 городов. Worker выполняет поиск и прогноз, ответ возвращается в jobs.
- `warnings.mjs`, warns.test.mjs, warning-extra.test.mjs — Пред, Преды, Снять пред, -пред, Сбросить преды. policy.warns задаёт третье действие. warnMigration — дата обновления, cycle:warn:ЧАТ:УЧАСТНИК защищает от одновременных наказаний.
- `activity.mjs`, `profile.mjs`, profile.test.mjs, activity-extra.test.mjs — Кто я / Мой профиль / Профиль. people — накопленные счётчики и активность, отрицательный since — первое наблюдение. historyImported — перенос предов, window.tail — незавершённая пачка, pictures и pictureInput — картинки создателя.
- `human.mjs` — короткая справка по правам, ответы на команды и подсказки (hint:ЧАТ). Снять мут, снять бан, правила. `look.mjs` печатает экраны.
- `team.mjs`, `person.mjs` — Кто админ, Ранги, Повысить, Понизить, Снять, ссылки на людей. online только в памяти, подтверждение через card.
- `style.mjs`, `style.test.mjs` — Оформление для создателя, icons (набор знаков), iconInput (черновик на 10 минут), повтор без Premium.
- `access.mjs`, `inactive.mjs`, `access.test.mjs` — Права команд в chat.access. Неактив и Кик неактив используют chat.tracking, people.lastSeen и nickname. Подтверждённая пачка до 50 человек идёт через jobs и moderate.
- `life.mjs`, `life.test.mjs` — Жизнь чата. В flags независимые bio (+ник, +девиз), rep (+, Спасибо), awards (Наградить), pairs (Брак, Развод), notes (+заметка, Заметка, Заметки), draw. Ключи bio:чат:человек, thanks:чат:автор:получатель, pair:чат:человек, notes:чат.
- `draw.mjs` — Розыгрыш 2 часа 1 Книга. Участники и итог в draw:чат:событие. Таймер в jobs, повтор отправляет уже выбранных победителей.

`cloud/roleplay-acts.mjs` – РП: получилось и не вышло; `cloud/roleplay.mjs` – смешные варианты и выбор исхода. Имена в именительном падеже, пол не угадывать.
- `guide.mjs`, `guide.test.mjs` — единое меню, описания, примеры и проверка переходов. selected:человек запоминает выбранную группу.
- `features.mjs`, `gates.test.mjs` — enabled проверяет раздел, permitted — команду и порог, source — источник отложенной задачи или карточки.
- `rulebook.mjs`, `book-extra.test.mjs` — +правила, +правила ещё, -правила. chat.rulebook хранит части, chat.rulesText текст для ИИ, bookVersion защищает удаление. album:чат:автор:альбом собирается три секунды.
- `layout.mjs`, `layout.test.mjs` — заголовки, цитаты, кнопки и проверка разметки. Для форматированных правил сохраняем исходные entities.
- `danger.mjs`, `danger.test.mjs` — flags.danger задаёт режим срочных сигналов. dangerVersion отзывает карточки и сводки. quiet:чат хранит очередь, called:чат защищает от повторов.
- `wedding.mjs`, wedding.test.mjs — Мой брак, Свидетельство, сцены и срок предложения в jobs. weddings:чат — номер, pair.doc — дата и варианты условий.
- `odds.mjs`, odds.test.mjs — вопросы «Ириска, он …», процент, запасные фразы, запрос wit через Worker в общем бюджете разговоров.
- `late.mjs`, late.test.mjs — Поздняя правка. chat.editSeconds задаёт срок, flags.late отключает удаление, late:чат хранит последние 512 номеров поздних правок. Очередь jobs объединяет удаления.
- `wedding-hot.mjs` — условия развода и пошлые пункты свидетельства. staffSeen:чат — когда команда писала последний раз, нужно для кружков 🟢🔴.
- Общий журнал — journal.mjs, shared.test.mjs. dest:журнал хранит список групп или старый номер, writing:журнал связывает доказательство с записью, digest:чат собирает сводку, anonymous:чат ограничивает подсказки.
- `wave.mjs`, wave.test.mjs — wave:событие хранит волну сутки, signal:чат:отпечаток и arrivals:чат связывают повторы, pardoned:чат — снятые муты, series:чат:автор:тип — счётчик спама и флуда. raidVersion останавливает старые волны.
- `until.test.mjs` — срок по Киеву и причина мута. muteNotice:чат ограничивает объявления автоматического мута.
- `explain.mjs`, `filters.mjs`, explain.test.mjs — пояснения по текущим настройкам, выбор сроков и наказаний. previous и wordAction сохраняют выбор после выключения.
- `manual.mjs`, manual.test.mjs — Команды, Помощь …, Как работает …, Проверить настройку. Версия читается из release.txt. Доступ к подсказкам учитывает права группы.
- `upgrade.test.mjs` — проверка данных версии 0.9, выбора нового журнала, примеров оформления и поста, настройки первого запретного слова.
- `word-list.test.mjs` — «Мой брак» без ранга при включённых браках. В rules.mjs addWords добавляет слова через запятую или перенос строки, splitLegacyWords читает прежние списки. В меню «Запретные слова» → «Список» показывает по 12 записей.
- Ранги меняют только 5 и 6 (`assign` в ranks.mjs). `rankPanel` в team.mjs — «Люди и ранги» в меню. `chain.test.mjs` — иерархия.
- `banter.mjs` — болтовня: удачные и неудачные ответы по реакции людей, попадают в подсказку `talk`. Говорит, только когда позвали по имени.
- `dump` в lessons.mjs — учёба на журнале: пересланное нарушение, запись Group Help (переслал админ или написал сам бот), подпись админа, скриншот. Скриншот читает `readShot` (stickers.mjs), до 40 в сутки, текст обезличивается, картинка не хранится.
- `lessons.mjs` — учёба: таблицы lessons и verdicts. `ponder` даёт ИИ один пример вслепую, `compare` сравнивает с админом расчётом, спорное перепроверяется и ждёт владельца, `steadiness` — ровность команды. Не больше 80 раз в сутки. Владелец ЗАПРЕТИЛ использовать выученное в наказаниях и карточках, пока сам не скажет «да»; запрет держит тест.
