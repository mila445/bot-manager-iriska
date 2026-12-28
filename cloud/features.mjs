export const updates=['message','edited_message','my_chat_member','callback_query','chat_member','pre_checkout_query']
export const delays={notice:15,welcome:120,reply:120,menu:300,talk:600,play:900,penalty:3600}
export const features=[
 ['rules','📋 Правила|📋 Правила|📋 Rules','Показываю правила новичкам|Показую правила новачкам|Show newcomers the rules'],
 ['welcome','👋 Приветствие|👋 Вітання|👋 Welcome','Встречаю новых людей|Вітаю новачків|Greet new members'],
 ['ranks','🎖 Ранги|🎖 Ранги|🎖 Ranks','Выдавай права без админки|Давай права без адмінки|Grant powers without Telegram admin rights'],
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
