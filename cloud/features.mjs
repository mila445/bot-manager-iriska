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
 ('Ответ «Жалоба» зовёт модераторов. Решение принимают в группе.|'+
   'Відповідь «Скарга» кличе модераторів. Рішення ухвалюють у групі.|'+
   'Reply Report to alert staff. Staff decide in the group.'),
 ('Сайт удалю, @ник оставлю. Модераторов это не касается.|'+
   'Сайт видалю, @нік залишу. Модераторів не стосується.|'+
   'I remove websites but keep @names. Moderators are exempt.'),
 ('Пересылку из канала удалю, цитату оставлю. Модераторы могут пересылать.|'+
   'Допис з каналу видалю, цитату залишу. Модератори можуть пересилати.|'+
   'Forwarded posts go, quotes stay. Moderators can forward.'),
 'Повторяют рекламу — позову модераторов.|Повторюють рекламу — покличу модераторів.|Repeated ads go to staff for review.',
 'Четыре быстрых реплики попадут на проверку.|Чотири швидкі репліки підуть на перевірку.|Four rapid replies trigger review.',
 'При массовом входе приостановлю приветствия.|При масовому вході зупиню вітання.|A join rush silences greetings.',
 'Добавь «казино» для проверки. Цитаты не удаляю.|Додай «казино» для перевірки. Цитати не видаляю.|Add casino for review. Quotes stay.',
 'Подозрительную рекламу покажу команде. Решает человек.|Підозрілу рекламу покажу команді. Вирішує людина.|Suspicious ads go to staff. A human decides.',
 'Если оба ругаются, сначала попрошу остановиться.|Якщо обоє сваряться, спочатку попрошу зупинитись.|If both argue, I ask them to stop first.',
 'Блокирую отдельный стикер, не весь набор.|Блокую один стікер, не весь набір.|Blocking one sticker leaves the rest of its pack alone.',
 '«Топ дня» покажет десятку. Альбом считается один раз.|«Топ дня» покаже десятку. Альбом рахується раз.|Daily top shows ten people. An album counts once.',
 'Ответь «Обнять». Настройка 18+ остаётся в группе.|Відповідай «Обійняти». Перемикач 18+ у групі.|Reply Hug. The 18+ control stays in the group.',
 'Уберу помощь вместе с командой. Журнал останется.|Приберу допомогу разом з командою. Журнал залишиться.|Help expires with its command. Logs stay.',
 ('«Ириска очистить медиа» покажет число фото и видео. Нужно подтверждение.|'+
   '«Іриска очистити медіа» покаже кількість фото й відео. Потрібна згода.|'+
   'Iriska clear media counts photos and videos before confirmation.'),
 ('При бане сохраню сообщение и причину. Выбирай закрытую группу.|'+
   'При бані збережу повідомлення і причину. Обери закриту групу.|'+
   'Bans log the message and reason. Choose a private group.'),
 ('Приветствия будут на языке чата. Личное меню не изменится.|'+
   'Вітання будуть мовою чату. Особисте меню не зміниться.|'+
   'Greetings use the group language. Private menus stay unchanged.')
]
features.forEach((f,i)=>{f.example=examples[i].split('|')})

const tips={
 rules:('Начни с трёх коротких правил и укажи, кому писать при споре.|'+
   'Почни з трьох коротких правил і вкажи, кому писати в разі суперечки.|'+
   'Start with three short rules and say who handles disputes.'),
 welcome:('Добавь {имя} и ссылку на полезную памятку для новичков.|'+
   'Додай {имя} та посилання на корисну пам’ятку для новачків.|'+
   'Use {имя} and link to a useful guide for new arrivals.'),
 ranks:'Сначала назначь помощников, потом нажми «Готово».|Спершу признач помічників, потім натисни «Готово».|Give helpers their ranks before tapping Done.',
 warns:('Начни с короткого мута и объясни причину участнику.|'+
   'Почни з короткого муту й поясни причину учаснику.|'+
   'Try a short mute first and explain why to the member.'),
 reports:('Ответь на спорное сообщение и допиши причину жалобы.|'+
   'Відповідай на спірне повідомлення й додай причину скарги.|'+
   'Reply to the disputed message and include a reason.'),
 links:'Включай, если участники часто оставляют рекламу.|Вмикай, якщо учасники часто залишають рекламу.|Enable this if members often post unwanted ads.',
 forwards:('Если делитесь новостями из каналов, оставь выключенным.|'+
   'Якщо ділитеся новинами з каналів, залиш вимкненим.|'+
   'Leave this off if members share news from channels.'),
 spam:('Перед наказанием проверь, не завис ли у автора интернет.|'+
   'Перед покаранням перевір, чи не зник в автора зв’язок.|'+
   'Check whether the sender lost connection before taking action.'),
 flood:('В активной беседе сначала посмотри, что именно прислали.|'+
   'В активній розмові спершу глянь, що саме надіслали.|'+
   'In a busy chat, read the burst of replies before acting.'),
 raid:('После сигнала проверь последние сообщения новичков.|'+
   'Після сигналу перевір останні повідомлення новачків.|'+
   'After an alert, look at recent messages from newcomers.'),
 words:('Выбирай точные фразы, чтобы не мешать обычной беседе.|'+
   'Обирай точні фрази, щоб не заважати звичайній розмові.|'+
   'Choose specific phrases to avoid flagging everyday conversation.'),
 ai:('Проверь соседние реплики, прежде чем принять решение.|'+
   'Переглянь сусідні репліки, перш ніж ухвалити рішення.|'+
   'Read the surrounding conversation before you decide.'),
 fights:('Для начала оставь решение за модераторами группы.|'+
   'Спочатку залиш рішення за модераторами групи.|'+
   'Start by letting the group moderators decide what to do.'),
 stickers:('Проверь спорный стикер, прежде чем запрещать его.|'+
   'Переглянь сумнівний стікер, перш ніж заборонити його.|'+
   'Review a disputed sticker before blocking it for everyone.'),
 top:('Попроси топ недели, чтобы увидеть активность за несколько дней.|'+
   'Запитай топ тижня, щоб побачити активність за кілька днів.|'+
   'Ask for the weekly top to compare several days of activity.'),
 rp:('Для первого раза ответь другу на сообщение с его согласия.|'+
   'Спочатку відповідай на повідомлення друга за його згодою.|'+
   'Start by replying to a friend who wants to play along.'),
 timers:'Оставь побольше времени на чтение длинных ответов.|Залиш більше часу на читання довгих відповідей.|Give people extra time to read longer replies.',
 clean:('Проверь количество перед удалением. Вернуть файлы я не смогу.|'+
   'Перевір кількість перед видаленням. Повернути файли я не зможу.|'+
   'Check the count carefully. I cannot restore deleted files.'),
 log:('Дай доступ только тем, кто разбирает жалобы участников.|'+
   'Дай доступ лише тим, хто розглядає скарги учасників.|'+
   'Limit access to people who handle reports from members.'),
 language:('Выбери язык, на котором общается большинство участников.|'+
   'Обери мову, якою спілкується більшість учасників.|'+
   'Choose the language that most members use in conversation.')
}
const audience={
 rules:('Читать могут все. За незнание правил я сама не наказываю.|'+
   'Читати можуть усі. За незнання правил я сама не караю.|'+
   'Anyone can read them. I do not penalize people for missing the rules.'),
 welcome:'Пишу при входе людей. Ботов пропускаю.|Пишу, коли заходять люди. Ботів пропускаю.|I greet arriving members and skip bots.',
 ranks:('Ранги действуют в группе. Права в самом Telegram не меняются.|'+
   'Ранги діють у групі. Права в самому Telegram не змінюються.|'+
   'Ranks apply here and leave Telegram permissions unchanged.'),
 warns:('Считаю преды отдельно у каждого. Старые сгорают по одному.|'+
   'Рахую преди окремо для кожного. Старі спливають по одному.|'+
   'Each member has a separate count. Old warnings expire one by one.'),
 reports:('Участники зовут команду прямо в группе. Жалоба на себя никого не отвлечёт.|'+
   'Учасники кличуть команду в групі. Скарга на себе нікого не відверне.|'+
   'Members call staff in the group. Self-reports do not alert anyone.'),
 spam:('Смотрю повторы одного автора. Ответы разных людей не складываю.|'+
   'Рахую повтори одного автора. Відповіді різних людей не додаю.|'+
   'I count repeats from one sender, keeping different authors separate.'),
 flood:('Считаю темп у каждого отдельно. Текст может отличаться.|'+
   'Рахую темп кожного окремо. Текст може відрізнятися.|'+
   'I measure each sender separately, even when their messages differ.'),
 raid:('Считаю входы новичков. Обычная переписка на счёт не влияет.|'+
   'Рахую входи новачків. Звичайне листування не впливає на лічильник.|'+
   'I count arrivals. Regular conversations do not affect the count.'),
 ai:('Команда получает сигнал в группе. ИИ сам не выдаёт бан.|'+
   'Команда отримує сигнал у групі. ШІ сам не блокує людей.|'+
   'Staff get an alert in the group. AI cannot ban anyone on its own.'),
 fights:'Мут возможен только с разрешения владельца.|Мут можливий лише з дозволу власника.|Automatic mutes require the owner to opt in first.',
 stickers:('Проверка касается стикеров. Фото и видео в ИИ не отправляю.|'+
   'Перевіряю стікери. Фото й відео до ШІ не надсилаю.|'+
   'Only stickers are checked. Photos and videos are never sent to AI.'),
 top:('Таблица видна участникам. Если её скрыть, счёт в профиле продолжится.|'+
   'Таблицю бачать учасники. Якщо її сховати, рахунок у профілі триватиме.|'+
   'Members see the table. Profile counts continue when it is hidden.'),
 timers:('Для каждого вида ответов свой срок. ∞ оставляет ответ в чате.|'+
   'Кожен тип відповіді має свій термін. ∞ залишає відповідь у чаті.|'+
   'Each type of reply has a timer. Choose ∞ to keep it in the chat.'),
 clean:('Доступно с пятого ранга. Старые сообщения останутся.|'+
   'Доступно з п’ятого рангу. Старі повідомлення залишаться.|'+
   'Rank five or higher is required. Older messages stay in place.'),
 log:('Журнал для команды необязателен. Жалобы разбирают в самой группе.|'+
   'Журнал для команди необов’язковий. Скарги розглядають у самій групі.|'+
   'The staff log is optional. Reports are handled in the group itself.')
}
export function details(f,tr){
 const scope=audience[f.key]?tr(...audience[f.key].split('|')):tr('Настройка действует только в этой группе. Другие чаты не затронет.',
   'Налаштування діє лише в цій групі. Інших чатів не зачепить.',
   'This setting applies to members of this group only. Other chats stay unchanged.')
 return [tr(...f.info)+'.',scope,tr(...f.example),tr(...tips[f.key].split('|'))].join('\n')
}
