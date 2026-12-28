export const updates=['message','edited_message','my_chat_member','callback_query','chat_member','pre_checkout_query']
export const delays={notice:15,welcome:120,reply:120,menu:300,talk:600,play:900,penalty:3600}
export const features=[
 ['rules','📋 Правила|📋 Правила|📋 Rules','Показываю правила новичкам|Показую правила новачкам|Show newcomers the rules'],
 ['welcome','👋 Приветствие|👋 Вітання|👋 Welcome','Встречаю новых людей|Вітаю новачків|Greet new members'],
 ['ranks','🎖 Ранги|🎖 Ранги|🎖 Ranks','Выдавай права без админки|Давай права без адмінки|Grant powers without Telegram admin rights'],
 ['warns','⚠️ Преды|⚠️ Преди|⚠️ Warnings','Каждый пред действует неделю|Кожен пред діє тиждень|Each warning lasts a week',true],
 ['reports','🚩 Жалобы|🚩 Скарги|🚩 Reports','Зову команду по жалобе|Кличу команду за скаргою|Alert staff on reports',true],
 ['links','🔗 Ссылки|🔗 Посилання|🔗 Links','Удаляю ссылки участников|Видаляю посилання учасників|Remove member links'],
 ['forwards','↪ Пересылки|↪ Пересилання|↪ Forwards','Удаляю пересланное|Видаляю переслане|Remove forwarded messages'],
 ['spam','🛡 Антиспам|🛡 Антиспам|🛡 Anti-spam','Ищу три повтора за 15 секунд|Шукаю три повтори за 15 секунд|Check three repeats in 15 seconds'],
 ['flood','🌊 Антифлуд|🌊 Антифлуд|🌊 Flood','Проверяю 4 сообщения за секунду|Перевіряю 4 повідомлення за секунду|Check four messages in one second'],
 ['raid','🚧 Антирейд|🚧 Антирейд|🚧 Raids','Слежу за 8 входами за 20 секунд|Стежу за 8 входами за 20 секунд|Watch eight joins in 20 seconds'],
 ['words','🔍 Запретные слова|🔍 Заборонені слова|🔍 Blocked words','Ищу заданные слова|Шукаю вказані слова|Match chosen words'],
 ['ai','🤖 ИИ|🤖 ШІ|🤖 AI','Показываю подозрительное админам|Показую підозріле адмінам|Send suspicious messages to staff'],
 ['fights','⚡ Ссоры|⚡ Сварки|⚡ Conflicts','Вмешиваюсь в перепалки|Втручаюсь у сварки|Intervene in arguments'],
 ['stickers','🖼 Стикеры|🖼 Стікери|🖼 Stickers','Проверяю стикеры на порно|Перевіряю стікери на порно|Check stickers for porn'],
 ['top','🏆 Топ|🏆 Топ|🏆 Leaders','Считаю сообщения за день и неделю|Рахую повідомлення за день і тиждень|Count daily and weekly messages'],
 ['rp','🎭 РП|🎭 РП|🎭 RP','Ролевые действия участников|Рольові дії учасників|Member roleplay actions',true],
 ['timers','⏳ Автоудаление|⏳ Автовидалення|⏳ Auto-delete','Убираю свои ответы по таймеру|Прибираю відповіді за таймером|Expire my replies',true],
 ['clean','🧹 Очистка|🧹 Очищення|🧹 Clean up','Удаляю медиа за 48 часов|Видаляю медіа за 48 годин|Clear media from the last 48 hours',true,5],
 ['log','📒 Журнал|📒 Журнал|📒 Log','Храню доказательства в закрытой группе|Зберігаю докази в закритій групі|Keep evidence in a private group',false,7],
 ['language','🌐 Язык|🌐 Мова|🌐 Language','Язык ответов в группе|Мова відповідей у групі|Group response language',true]
].map(([key,name,info,on=false,rank=6])=>({key,name:name.split('|'),info:info.split('|'),on,rank}))
export const enabled=(cfg,key)=>cfg.flags?.[key]??features.find(x=>x.key===key)?.on??false
const examples=[
 'Участник нажимает «Правила» в приветствии.|Учасник тисне «Правила» у вітанні.|A newcomer taps Rules in the greeting.',
 'Трое вошли вместе — получат одно приветствие.|Троє зайшли разом — одне вітання.|Three people join together and get one greeting.',
 'Ранг 2 может выдать мут, но не бан.|Ранг 2 може дати мут, але не бан.|Rank 2 can mute but cannot ban.',
 'Три преда за неделю — мут, кик или бан.|Три преди за тиждень — мут, кік чи бан.|Three warnings in a week trigger a mute, kick or ban.',
 'Ответ «Жалоба» зовёт модераторов. На себя — тихо в журнал.|Відповідь «Скарга» кличе модераторів. На себе — лише в журнал.|Reply Report to alert staff. Self-reports stay in the log.',
 'Сайт удалю, @ник оставлю. Модераторов это не касается.|Сайт видалю, @нік залишу. Модераторів не стосується.|I remove websites but keep @names. Moderators are exempt.',
 'Пересылку из канала удалю, цитату оставлю. Модераторы могут пересылать.|Допис з каналу видалю, цитату залишу. Модератори можуть пересилати.|Forwarded posts go, quotes stay. Moderators can forward.',
 'Повторяют рекламу — позову модераторов.|Повторюють рекламу — покличу модераторів.|Repeated ads go to staff for review.',
 'Четыре быстрых реплики попадут на проверку.|Чотири швидкі репліки підуть на перевірку.|Four rapid replies trigger review.',
 'При массовом входе приостановлю приветствия.|При масовому вході зупиню вітання.|A join rush silences greetings.',
 'Добавь «казино» для проверки. Цитаты не удаляю.|Додай «казино» для перевірки. Цитати не видаляю.|Add casino for review. Quotes stay.',
 'Подозрительную рекламу отправлю в журнал. Решает человек.|Підозрілу рекламу надішлю в журнал. Вирішує людина.|Suspicious ads go to the log. A human decides.',
 'Если оба ругаются, сначала попрошу остановиться.|Якщо обоє сваряться, спочатку попрошу зупинитись.|If both argue, I ask them to stop first.',
 'Блокирую отдельный стикер, не весь набор.|Блокую один стікер, не весь набір.|Blocking one sticker leaves the rest of its pack alone.',
 '«Топ дня» покажет десятку. Альбом считается один раз.|«Топ дня» покаже десятку. Альбом рахується раз.|Daily top shows ten people. An album counts once.',
 'Ответь «Обнять». Настройка 18+ остаётся в группе.|Відповідай «Обійняти». Перемикач 18+ у групі.|Reply Hug. The 18+ control stays in the group.',
 'Уберу помощь вместе с командой. Журнал останется.|Приберу допомогу разом з командою. Журнал залишиться.|Help expires with its command. Logs stay.',
 '«Ириска очистить медиа» покажет число фото и видео. Нужно подтверждение.|«Іриска очистити медіа» покаже кількість фото й відео. Потрібна згода.|Iriska clear media counts photos and videos before confirmation.',
 'При бане сохраню сообщение и причину. Выбирай закрытую группу.|При бані збережу повідомлення і причину. Обери закриту групу.|Bans log the message and reason. Choose a private group.',
 'Приветствия будут на языке чата. Личное меню не изменится.|Вітання будуть мовою чату. Особисте меню не зміниться.|Greetings use the group language. Private menus stay unchanged.'
]
features.forEach((f,i)=>{f.example=examples[i].split('|')})
