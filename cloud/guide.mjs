import {explain} from './explain.mjs'
import {threshold} from './access.mjs'
import {rankTitles} from './ranks.mjs'
import {escape} from './person.mjs'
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
 ['words','🔍 Запретные слова|🔍 Заборона слів|🔍 Blocked words','Ищу заданные слова|Шукаю вказані слова|Match chosen words'],
 ['ai','🤖 ИИ|🤖 ШІ|🤖 AI','Показываю подозрительное админам|Показую підозріле адмінам|Send suspicious messages to staff'],
 ['fights','⚡ Ссоры|⚡ Сварки|⚡ Conflicts','Вмешиваюсь в перепалки|Втручаюсь у сварки|Intervene in arguments'],
 ['stickers','🖼 Стикеры|🖼 Стікери|🖼 Stickers','Проверяю стикеры на порно|Перевіряю стікери на порно|Check stickers for porn'],
 ['top','🏆 Топ|🏆 Топ|🏆 Leaders','Считаю сообщения за день и неделю|Рахую повідомлення за день і тиждень|Count daily and weekly messages'],
 ['rp','🎭 РП|🎭 РП|🎭 RP','Ролевые действия участников|Рольові дії учасників|Member roleplay actions',true],
 ['timers','⏳ Автоудаление|⏳ Автовидалення|⏳ Auto-delete','Убираю свои ответы по таймеру|Прибираю відповіді за таймером|Expire my replies',true],
 ['clean','🧹 Очистка|🧹 Очищення|🧹 Clean up','Удаляю медиа за 48 часов|Видаляю медіа за 48 годин|Clear media from the last 48 hours',true,5],
 ['log','📒 Журнал|📒 Журнал|📒 Log','Храню доказательства в закрытой группе|Зберігаю докази в закритій групі|Keep evidence in a private group',false,7],
 ['late','✏ Поздняя правка|✏ Пізня правка|✏ Late edits','Молча удаляю сообщения, изменённые после срока|Тихо видаляю повідомлення, змінені після строку|Silently delete messages edited after the deadline',true],
 ['language','🌐 Язык|🌐 Мова|🌐 Language','Язык ответов в группе|Мова відповідей у групі|Group response language',true]
].map(([key,name,info,on=false,rank=6])=>({key,name:name.split('|'),info:info.split('|'),on,rank}))
const scenarios=[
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
 'По умолчанию на исправление есть 5 минут.|Типово на виправлення є 5 хвилин.|By default members can edit for five minutes.',
 ('Приветствия будут на языке чата. Личное меню не изменится.|'+
   'Вітання будуть мовою чату. Особисте меню не зміниться.|'+
   'Greetings use the group language. Private menus stay unchanged.')
]
features.forEach((f,i)=>{f.example=scenarios[i].split('|')})

const tips={
 late:'На команду чата это не действует.|Команди чату це не стосується.|Chat staff are exempt.',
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
 words:('«Кот» не заденет «котёнок». Для проверки без наказания напиши в группе «Защита тест к.о.т».|'+
   '«Кіт» не зачепить «кітель». Для перевірки без покарання напиши «Захист тест к.і.т».|'+
   '“Cat” skips “catalog”. Try “Guard test c.a.t” in the group without taking action.'),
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
 rules:('Читать могут все, менять – только владелец. За незнание правил я сама не наказываю.|'+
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
export function details(f,tr,cfg={}){
 if(['spam','flood','raid','late','words'].includes(f.key)){
   const lines=describe(f,tr,cfg).replace(/<[^>]*>/g,'').split('\n')
   lines.push(tr(...tips[f.key].split('|')))
   if(f.key==='raid')lines.push(tr('Новичок — меньше суток или 5 сообщений. Мут только при пороге новичков и ссылке, повторе или совместном входе.','Новачок — менш як доба або 5 повідомлень. Мут лише за порога новачків і посилання, повтору або спільного входу.','New means under one day or five posts. Mute only after the newcomer threshold and a link, repeat or shared arrival.'))
   return lines.join('\n')
 }
 const scope=audience[f.key]?tr(...audience[f.key].split('|')):tr('Настройка действует только в этой группе. Другие чаты не затронет.',
   'Налаштування діє лише в цій групі. Інших чатів не зачепить.',
   'This setting applies to members of this group only. Other chats stay unchanged.')
 return [tr(...f.info)+'.',scope,tr(...f.example),tr(...tips[f.key].split('|'))].join('\n')
}
export const groupsGuide=[
 ['🛡 Порядок|🛡 Порядок|🛡 Moderation','penalties warns reports danger spam flood raid late links forwards words stickers fights ai',
 'Здесь выбирают, что проверять и когда звать команду.|Тут обирають, що перевіряти й коли кликати команду.|Choose filters and when to alert staff.'],
 ['👥 Люди|👥 Люди|👥 People','ranks staff profile bio awards rep pairs top',
 'Права помощников, профили и достижения участников.|Права помічників, профілі й досягнення учасників.|Staff roles, member profiles and achievements.'],
 ['🎉 Веселье|🎉 Розваги|🎉 Fun','rp adult ask draw',
 'Игры, вопросы и призы для чата.|Ігри, запитання та призи для чату.|Games, questions and prizes for the group.'],
 ['📋 Чат|📋 Чат|📋 Chat','welcome rules notes clean inactive log timers language access',
 'Правила, уборка и доступ к командам.|Правила, прибирання й доступ до команд.|Rules, cleanup and command access.']
]
const extra={
 danger:['🚨 Опасное|🚨 Небезпека|🚨 Child safety',
 'При риске для ребёнка сразу позову команду. В тихом режиме напишу владельцу, а если личка закрыта — в подключённый журнал.|'+
 'За ризику для дитини покличу команду. Тихий режим сповіщає власника або підключений журнал, якщо приватні закриті.|'+
 'Child safety alerts normally go to staff. Quiet mode notifies the owner or the linked log if private messages fail.',
 'В тихом режиме одно уведомление за пять минут. Жалобы работают отдельно.|У тихому режимі одне сповіщення за п’ять хвилин. Скарги діють окремо.|'+
 'Quiet mode sends at most one alert every five minutes. Reports work independently.'],
 penalties:['🛡 Наказания|🛡 Покарання|🛡 Penalties','Ответь нарушителю командой. Укажи срок и причину.|Відповідай командою. Додай термін і причину.|Reply to a message with a duration and reason.',
 'Равного или старшего наказать нельзя.|Рівного чи старшого карати не можна.|Peers and higher ranks are protected.'],
 staff:['👥 Кто админ|👥 Хто адмін|👥 Staff','Покажу команду по рангам. Нажми на имя для связи.|Покажу команду за рангами. Натисни ім’я для зв’язку.|See staff by rank. Tap a name to get in touch.',
 'Зелёный знак означает активность за 15 минут.|Зелений знак означає активність за 15 хвилин.|Green marks activity in the last 15 minutes.'],
 profile:['👤 Профиль|👤 Профіль|👤 Profile','Соберу стаж и активность. Ответь другу, чтобы увидеть его карточку.|Покажу стаж та активність. Відповідай другу, щоб побачити його картку.|See tenure and activity. Reply to a friend to see their profile.',
 'Если фото скрыто, пришлю текст.|Якщо фото приховане, надішлю текст.|Private photos are skipped.'],
 bio:['🏷 Ники|🏷 Ніки|🏷 Nicknames','Выбери имя и девиз для профиля. Повтори ник для выбора.|Обери ім’я та девіз. Повтори нік для вибору.|Pick a name and motto. Repeat a nickname to select it.',
 'До пяти ников. Ссылки не принимаю.|До п’яти ніків. Без посилань.|Up to five nicknames. No links.'],
 awards:['🏆 Награды|🏆 Нагороди|🏆 Awards','Ответь человеку, чтобы отметить заслугу. Награды видны в профиле.|Відповідай людині, щоб відзначити заслугу. Нагороди видно у профілі.|Reply to recognise a member. Awards appear on their profile.',
 'До трёх слов, до десяти наград.|До трьох слів, до десяти нагород.|Three words per award, ten awards per member.'],
 rep:['💛 Репутация|💛 Репутація|💛 Reputation','Ответь на полезное сообщение. Автор получит балл.|Відповідай на корисне повідомлення. Автор отримає бал.|Reply to a helpful message. Its author earns a point.',
 'Одному человеку раз в час. Себе нельзя.|Одній людині раз на годину. Собі не можна.|Once an hour per person. No self-votes.'],
 pairs:['💍 Браки|💍 Шлюби|💍 Marriage','Предложи брак ответом. Партнёр решает кнопкой. Мой брак · Свидетельство.|Запропонуй шлюб відповіддю. Партнер вирішує кнопкою. Мій шлюб · Свідоцтво.|Reply to propose. Your partner accepts with a button. My marriage · Certificate.',
 'Одна пара, десять минут на согласие.|Одна пара, десять хвилин на згоду.|One partner. Ten minutes to accept.'],
 adult:['🔞 РП 18+|🔞 РП 18+|🔞 RP 18+','Режим для взрослых групп. Ответы видит весь чат.|Режим для дорослих груп. Відповіді бачить весь чат.|For adult groups. Everyone sees the replies.',
 'Включает только создатель группы.|Вмикає лише творець групи.|Only the Telegram group owner can enable this.'],
 ask:['🍬 Вопросы Ириске|🍬 Питання Ірисці|🍬 Ask Iriska','Позови меня по имени. Спрашивай о времени или погоде.|Поклич мене на ім’я. Запитай про час або погоду.|Use my name. Ask about the time or the weather.',
 'Для прогноза укажи город. Ответом: Ириска, он поёт?|Для прогнозу вкажи місто. У відповідь: Іриско, він співає?|Include a city for the forecast. Reply with Iriska, does @fox sing?'],
 draw:['🎁 Розыгрыши|🎁 Розіграші|🎁 Giveaways','Укажи срок, число победителей и приз. Участники жмут кнопку.|Вкажи термін, число переможців і приз. Учасники тиснуть кнопку.|Give a duration, winner count and prize. Members tap to enter.',
 'Приз передаёт организатор.|Приз передає організатор.|The organiser delivers the prize.'],
 notes:['📝 Заметки|📝 Нотатки|📝 Notes','Сохрани текст под названием. Потом его можно вызвать по имени.|Збережи текст під назвою. Знайди його за назвою.|Save text under a title. Recall it by name.',
 'Текст с новой строки. До ста заметок.|Текст з нового рядка. До ста нотаток.|Start text on a new line. Up to 100 notes.'],
 inactive:['🕰 Неактивные|🕰 Неактивні|🕰 Inactive','Сначала проверь список. Кик требует подтверждения.|Спершу перевір список. Кік потребує згоди.|Review the list first. Removal requires confirmation.',
 'До 50 за раз. Команда защищена.|До 50 за раз. Команда захищена.|Up to 50 at a time. Staff are protected.'],
 access:['🔑 Права команд|🔑 Права команд|🔑 Command access','Выбери команду и минимальный ранг. Изменение действует в выбранном чате.|Обери команду та мінімальний ранг. Зміна діє в обраному чаті.|Choose a command and minimum rank. Only this group changes.',
 '«Как было» вернёт исходный порог.|«Як було» поверне початковий поріг.|Reset restores the default.']
}
export const usage={
 penalties:'mute|Мут 10 флуд;Снять мут|Заглушити 10 флуд;Зняти мут|Mute 10 flood;Unmute',
 warns:'warn|Пред флуд;Преды|Попередження флуд;Преди|Warn flood;Warns',
 reports:'report|Жалоба|Скарга|Report',ranks:'assign|Повысить 3;Ранги|Підвищити 3;Ранги|Promote 3;Ranks',
 staff:'staff|Кто админ|Хто адмін|Staff',profile:'me|Кто я;Профиль|Хто я;Профіль|Who am I;Profile',
 bio:'nick|+ник Сова;Мои ники;+девиз Чай|+нік Сова;Мої ніки;+девіз Чай|+nick Owl;My nicks;+motto Tea',
 awards:'award|Наградить душа чата;Мои награды|Нагородити душа чату;Мої нагороди|Award chat legend;My awards',
 rep:'thanks|Спасибо;+|Дякую;+|Thanks;+',pairs:'marry|Брак;Развод|Шлюб;Розлучення|Marry;Divorce',
 top:'top|Топ дня;Топ недели|Топ дня;Топ тижня|Daily top;Weekly top',rp:'play|Обнять;РП|Обійняти;РП|Hug;RP',
 adult:'rp|РП стоп|РП стоп|RP stop',draw:'draw|Розыгрыш 2 часа 1 Книга|Розіграш 2 години 1 Книга|Giveaway 2 hours 1 Book',
 rules:'showRules|Правила;+правила\nБез спама;+правила ещё\nБез рекламы;-правила|Правила;+правила\nБез спаму;-правила|Rules;+rules\nNo spam;-rules',notes:'writeNote|+заметка торг\nБез спама;Заметки|+нотатка торг\nБез спаму;Нотатки|+note Trade\nNo spam;Notes',
 clean:'clean|Ириска очистить медиа|Іриска очистити медіа|Iriska clear media',
 inactive:'inactive|Ириска неактив 30 дней|Іриска неактив 30 днів|Iriska inactive 30 days'
}
export function examples(key,tr){
 return usage[key]?tr(...usage[key].split('|').slice(1)).split(';'):[]
}
export const sections=groupsGuide.flatMap(([,keys])=>keys.split(' ').map(key=>{
 const f=features.find(x=>x.key===key)
 return f||{key,name:extra[key][0].split('|'),info:extra[key][1].split('|'),rank:6}
}))
export function describe(f,tr,cfg){
 return explain(f,tr,cfg,examples(f.key,tr),usage[f.key]?.split('|')[0])
}
export function demo(f,tr,cfg){
 if(f.key==='welcome')return tr('Привет, Лис! Добро пожаловать в «Чай»','Привіт, Лис! Вітаємо в «Чай»','Hello, Fox! Welcome to “Tea”')
 if(f.key==='raid')return tr('🚧 Рейд. Убираю повторы.','🚧 Рейд. Прибираю повтори.','🚧 Raid. Removing repeats.')
 if(f.key==='warns')return tr('⚠️ Лис, пред 1/3 · флуд','⚠️ Лис, пред 1/3 · флуд','⚠️ Fox, warning 1/3 · flood')
 if(f.key==='pairs')return tr('💍 Лис, что скажешь? На ответ 10 минут.','💍 Лис, що скажеш? Маєш 10 хвилин.','💍 Fox, what do you say? You have 10 minutes.')
 if(f.key==='ask')return tr('🔮 Лис поёт: 87%\nКот уже просит автограф.','🔮 Лис співає: 87%\nКіт уже просить автограф.','🔮 Fox sings: 87%\nThe cat wants an autograph.')
 const samples={
   danger:'🚨 Срочно · риск для ребёнка|🚨 Терміново · ризик для дитини|🚨 Urgent · child safety risk',
   adult:'🔞 Лис отключил участие в РП|🔞 Лис вимкнув участь у РП|🔞 Fox opted out of roleplay',
   rp:'🤗 Лис обнимает Сову|🤗 Лис обіймає Сову|🤗 Fox hugs Owl',
   access:'Мут · с ранга |Мут · від рангу |Mute · minimum rank ',
   language:'🌐 Язык · Русский|🌐 Мова · Українська|🌐 Language · English',
   clean:'🧹 Удалено сообщений · 5|🧹 Видалено повідомлень · 5|🧹 Messages removed · 5',
   timers:'⏳ Ответ исчезнет по таймеру|⏳ Відповідь зникне за таймером|⏳ The reply will disappear on a timer',
   stickers:'🖼 Стикер удалён|🖼 Стікер видалено|🖼 Sticker removed',
   fights:'⚡ Давайте без ссор|⚡ Давайте без сварок|⚡ Please keep it civil',
   ai:'🤖 Команда чата, проверьте сообщение|🤖 Командо чату, перевірте повідомлення|🤖 Staff, please review this message',
   links:'🔗 Ссылка удалена|🔗 Посилання видалено|🔗 Link removed',
   forwards:'↪ Пересылка удалена|↪ Переслане видалено|↪ Forward removed',
   rules:'📋 Правила · Без рекламы|📋 Правила · Без реклами|📋 Rules · No ads',
   staff:'🟢 Лис · 🔴 Сова|🟢 Лис · 🔴 Сова|🟢 Fox · 🔴 Owl',
   ranks:'⚔️ Лис теперь модератор|⚔️ Лис тепер модератор|⚔️ Fox is now a moderator',
   profile:'👤 Лис · 17 сообщений|👤 Лис · 17 повідомлень|👤 Fox · 17 messages',
   bio:'🏷 Теперь в профиле ты · Сова|🏷 Тепер у профілі ти · Сова|🏷 Your profile name is now · Owl',
   rep:'💛 Лис · +1|💛 Лис · +1|💛 Fox · +1',
   awards:'🏆 Лис получает награду за помощь|🏆 Лис отримує нагороду за допомогу|🏆 Fox earns a helping hand award',
   reports:'🚩 Жалоба · нарушитель Лис|🚩 Скарга · порушник Лис|🚩 Report · Fox',
   late:'✏ Поздняя правка удалена · Лис · через 3 ч|✏ Пізню правку видалено · Лис · через 3 год|✏ Late edit deleted · Fox · after 3 h',
   log:'📒 Мут · 10 мин · Лис · флуд|📒 Мут · 10 хв · Лис · флуд|📒 Mute · 10 min · Fox · flood',
   notes:'📝 Торг · Договоритесь о цене|📝 Торг · Домовтеся про ціну|📝 Trade · Agree on a price',
   draw:'🎁 Книга · Участвовать|🎁 Книга · Взяти участь|🎁 Book · Enter',
   top:'🏆 Лис · 22 сообщения|🏆 Лис · 22 повідомлення|🏆 Fox · 22 messages',
   inactive:'Неактив за 30 дн. · 2|Неактив за 30 дн. · 2|Inactive for 30 days · 2',
   penalties:'🔇 Лис молчит 10 минут, до 18:12 · флуд|🔇 Лис мовчить 10 хвилин, до 18:12 · флуд|🔇 Fox muted for 10 minutes until 18:12 · flood'
 }
 if(samples[f.key])return tr(...samples[f.key].split('|'))+(f.key==='access'?threshold(cfg,'mute'):'')
 if(['spam','flood','words'].includes(f.key))return tr('Лис','Лис','Fox')+' · '+describe(f,tr,cfg).split('\n')[2].split(' · ').slice(1).join(' · ')
 return f.example?tr(...f.example):tr(...extra[f.key][2].split('|'))
}
