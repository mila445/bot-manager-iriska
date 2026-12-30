// Полный список команд для кнопки «📖 Команды»: одна тема – одно сообщение, а не десятки кнопок.
// Новая команда без строки здесь не пройдёт commands.test.mjs.
import {parse} from './rules.mjs'
import {rp} from './catalog.mjs'
import {threshold} from './access.mjs'
import {enabled} from './features.mjs'
import {sections} from './guide.mjs'
import {escape} from './person.mjs'
// [команда ru|uk|en, что делает ru|uk|en, ↩ нужен ответ на сообщение, ранг, если он не из прав команды]
// Черта в самой команде записана как ¦.
export const book=[
 {name:'🛡 Порядок|🛡 Порядок|🛡 Moderation',parts:{
  penalties:[
   ['Мут 10 флуд|Мут 10 флуд|Mute 10 flood','молчит 10 минут|мовчить 10 хвилин|silent for 10 minutes',1],
   ['Мут 2 часа реклама|Мут 2 години реклама|Mute 2 hours ads','любой срок: минуты, часы, дни|будь-який термін|any duration',1],
   ['Мут навсегда спам|Мут назавжди спам|Mute forever spam','без срока|без терміну|no end date',1],
   ['Снять мут|Зняти мут|Unmute','снова может писать|знову може писати|can write again',1],
   ['Кик|Кік|Kick','выгнать, вернуться можно|вигнати, повернутися можна|remove, may rejoin',1],
   ['Бан спам|Бан спам|Ban spam','закрыть вход, причина обязательна|закрити вхід, причина обов’язкова|block, reason required',1],
   ['Снять бан|Зняти бан|Unban','вернуть доступ|повернути доступ|allow back',1]],
  warns:[
   ['Пред флуд|Пред флуд|Warn flood','предупреждение на неделю|попередження на тиждень|a one-week warning',1],
   ['Преды|Преди|Warns','сколько предов у человека|скільки предів у людини|how many warnings',1],
   ['Снять пред|Зняти пред|Unwarn','убрать один|прибрати один|remove one',1],
   ['Сбросить преды|Скинути преди|Reset warns','убрать все|прибрати всі|remove all',1]],
  reports:[['Жалоба|Скарга|Report','позвать админов на нарушение|покликати адмінів|call the staff',1]],
  spam:[
   ['Защита|Захист|Guard','что сейчас включено|що зараз увімкнено|what is on'],
   ['Антиспам 3 15 мут 60|Захист спам 3 15 мут 60|Guard spam 3 15 mute 60','3 повтора за 15 секунд – мут на час|3 повтори за 15 секунд – мут на годину|3 repeats in 15 s – mute 1 hour'],
   ['Антифлуд 5 3 мут 10|Захист флуд 5 3 мут 10|Guard flood 5 3 mute 10','5 сообщений за 3 секунды – мут 10 минут|5 повідомлень за 3 секунди – мут 10 хвилин|5 messages in 3 s – mute 10 min'],
   ['Антирейд 8 20|Захист рейд 8 20|Guard raid 8 20','8 новичков за 20 секунд – тревога|8 новачків за 20 секунд – тривога|8 joins in 20 s – alert'],
   ['Защита исключить 123|Захист виняток 123|Guard except 123','не проверять человека с этим ID|не перевіряти людину з цим ID|skip this user ID'],
   ['Защита вернуть 123|Захист повернути 123|Guard include 123','снова проверять|знову перевіряти|check again'],
   ['Защита каналы удалить|Захист каналы видалити|Guard channels delete','удалять сообщения от имени каналов|видаляти повідомлення від каналів|remove posts sent as channels']],
  words:[
   ['Триггер слово ¦ спам ¦ пред|Захист тригер слово ¦ спам ¦ пред|Guard trigger word ¦ spam ¦ warn','запретить слово и выбрать наказание|заборонити слово й обрати покарання|block a word, set the penalty'],
   ['Правила защиты|Захист перелік|Guard list','список запретных слов|список заборонених слів|list blocked words'],
   ['Защита убрать 1|Захист прибрати 1|Guard remove 1','убрать слово по номеру|прибрати слово за номером|remove a word by number'],
   ['Защита тест пример|Захист тест приклад|Guard test example','проверить фразу без наказания|перевірити фразу без покарання|try a phrase safely']],
  stickers:[
   ['Ириска запретить|Іриска заборонити|Iriska block','удалять этот стикер|видаляти цей стікер|remove this sticker',1,'view'],
   ['Ириска разрешить|Іриска дозволити|Iriska allow','больше не трогать|більше не чіпати|leave it alone',1,'view']],
  ai:[
   ['!ИИ совет|!ШІ порада|!ai review','ИИ зовёт админов, решает человек|ШІ кличе адмінів, вирішує людина|AI alerts staff, people decide'],
   ['!ИИ сам удаляет явное|!ШІ авто|!ai auto','явную рекламу удаляет сам|явну рекламу видаляє сам|removes obvious ads itself'],
   ['!ИИ выкл|!ШІ вимк|!ai off','выключить|вимкнути|turn off']]}},
 {name:'👥 Люди|👥 Люди|👥 People',parts:{
  staff:[['Кто админ|Хто адмін|Staff','кто в команде и кто на связи|хто в команді та хто на зв’язку|the team and who is around']],
  ranks:[
   ['Ранги|Ранги|Ranks','что может каждый ранг|що може кожен ранг|what each rank can do'],
   ['Повысить 3|Підвищити 3|Promote 3','дать ранг, от 1 до 6|дати ранг, від 1 до 6|give a rank, 1 to 6',1],
   ['Понизить 2|Понизити 2|Demote 2','опустить до ранга|понизити до рангу|lower to a rank',1],
   ['Снять ранг|Зняти ранг|Remove rank','убрать из команды, можно и с @ником|прибрати з команди, можна з @ніком|remove from staff, @name works too',1],
   ['Покинуть пост|Залишити пост|Resign','самому уйти из команды|самому піти з команди|leave the team'],
   ['Восстановить владельца|Відновити власника|Restore owner','вернуть права создателю группы|повернути права творцю групи|give rights back to the group creator',0,'owner']],
  profile:[
   ['Кто я|Хто я|Who am I','твоя карточка|твоя картка|your card'],
   ['Профиль|Профіль|Profile','карточка другого человека|картка іншої людини|someone’s card',1]],
  bio:[
   ['+ник Сова|+нік Сова|+nick Owl','добавить ник|додати нік|add a nickname'],
   ['Мои ники|Мої ніки|My nicks','список твоих ников|список твоїх ніків|your nicknames'],
   ['-ник|-нік|-nick','убрать ник|прибрати нік|drop the nickname'],
   ['+девиз Чай|+девіз Чай|+motto Tea','девиз в профиле|девіз у профілі|motto in the profile']],
  awards:[
   ['Наградить душа чата|Нагородити душа чату|Award chat legend','дать награду|дати нагороду|give an award',1],
   ['Забрать награду 1|Забрати нагороду 1|Remove award 1','убрать награду по номеру|прибрати нагороду за номером|take one back by number',1,'award'],
   ['Мои награды|Мої нагороди|My awards','что ты получил|що ти отримав|what you earned']],
  rep:[['Спасибо|Дякую|Thanks','+1 к репутации, можно просто «+»|+1 до репутації, можна просто «+»|+1 reputation, a plain “+” works too',1]],
  pairs:[
   ['Брак|Шлюб|Marry','сделать предложение|запропонувати шлюб|propose',1],
   ['Мой брак|Мій шлюб|My marriage','с кем и сколько вы вместе|з ким і скільки ви разом|partner and time together'],
   ['Свидетельство|Свідоцтво|Certificate','свидетельство о браке|свідоцтво про шлюб|marriage certificate'],
   ['Развод|Розлучення|Divorce','разойтись, кнопку жмёт любой из двоих|розійтися, кнопку тисне будь-хто з двох|split up, either of you confirms']],
  top:[
   ['Топ дня|Топ дня|Daily top','самые активные за день|найактивніші за день|most active today'],
   ['Топ недели|Топ тижня|Weekly top','за неделю|за тиждень|this week']]}},
 {name:'🍬 Разговор с Ириской|🍬 Розмова з Іриською|🍬 Talk to Iriska',parts:{
  ask:[
   ['Ириска, как дела?|Іриско, як справи?|Iriska, how are you?','болтаю, когда зовут по имени или отвечают мне|балакаю, коли кличуть на ім’я або відповідають мені|I chat when called by name or replied to',0,0],
   ['Ириска, который час в Киеве?|Іриско, котра година в Києві?|Iriska, what time is it in Kyiv?','время в любом городе|час у будь-якому місті|time in any city',0,0],
   ['Ириска, погода завтра в Одессе|Іриско, погода завтра в Одесі|Iriska, weather tomorrow in Odesa','прогноз|прогноз|forecast',0,0],
   ['Ириска, кто сегодня самый умный?|Іриско, хто сьогодні найрозумніший?|Iriska, who sings best today?','выберу кого-то из чата|оберу когось із чату|I pick someone from the chat',0,0],
   ['Ириска, он поёт?|Іриско, він співає?|Iriska, does @fox sing?','шуточный процент про человека|жартівливий відсоток про людину|a joke percentage',1,0],
   ['Ириска, какова вероятность, что завтра снег?|Іриско, яка ймовірність, що завтра сніг?|Iriska, what is the probability of snow?','погадаю в процентах|поворожу у відсотках|a guess in percent',0,0],
   ['Ириска, кто тебя создал?|Іриско, хто тебе створив?|Iriska, who made you?','расскажу про создателя|розповім про творця|about my creator',0,0]],
  orders:[
   ['Ириска, покажи активные триггеры|Іриско, покажи активні тригери|Iriska, show active features','что включено и что нет; «доска управления», «какие функции работают» – то же самое|що увімкнено, а що ні; «панель керування», «які функції працюють» – те саме|what is on and off; “control panel” works too',0,6],
   ['Ириска, выключи ссылки|Іриско, вимкни посилання|Iriska, turn off links','любой раздел, сначала спрошу «Да»|будь-який розділ, спершу спитаю «Так»|any section, I ask first',0,6],
   ['Ириска, включи антиспам|Іриско, увімкни антиспам|Iriska, turn on spam','так же и включить|так само й увімкнути|and back on',0,6],
   ['Ириска, замуть его на 30 минут|Іриско, заглуши його на 30 хвилин|Iriska, mute him for 30 minutes','и другие дела чата своими словами: почистить, запретить слово, дать ранг. Всегда через «Да»|та інші справи чату своїми словами: почистити, заборонити слово, дати ранг. Завжди через «Так»|and other chat chores in your own words, always with a Yes',1,6]],
  help:[
   ['Помощь мут|Допомога мут|Help mute','объясню любую команду|поясню будь-яку команду|explains any command',0,'help'],
   ['Как работает антиспам|Як працює антиспам|How does guard','объясню раздел|поясню розділ|explains a section',0,'help']]}},
 {name:'🎉 Веселье|🎉 Розваги|🎉 Fun',parts:{
  rp:[
   ['РП|РП|RP','все действия списком|усі дії списком|list all actions'],
   ['Обнять|Обійняти|Hug','так с любым действием; с новой строки можно добавить слова|так з будь-якою дією; з нового рядка можна додати слова|same for any action; add words on a new line',1]],
  adult:[
   ['РП стоп|РП стоп|RP stop','меня в 18+ не трогать|мене у 18+ не чіпати|leave me out of 18+'],
   ['РП можно|РП можна|RP ok','снова участвую|знову беру участь|I am back in']],
  draw:[['Розыгрыш 2 часа 1 Книга|Розіграш 2 години 1 Книга|Giveaway 2 hours 1 Book','срок, сколько победителей, приз|термін, скільки переможців, приз|time, winners, prize']]}},
 {name:'📋 Чат|📋 Чат|📋 Chat',parts:{
  rules:[
   ['Правила|Правила|Rules','показать правила|показати правила|show the rules'],
   ['+правила\nБез спама|+правила\nБез спаму|+rules\nNo spam','записать заново, текст с новой строки|записати наново, текст з нового рядка|write them, text on a new line'],
   ['+правила ещё\nТишина|+правила ще\nТиша|+rules more\nQuiet','дописать|дописати|add more'],
   ['-правила|-правила|-rules','удалить|видалити|delete']],
  notes:[
   ['Заметки|Нотатки|Notes','список|список|list'],
   ['Заметка торг|Нотатка торг|Note Trade','открыть заметку|відкрити нотатку|open a note'],
   ['+заметка торг\nБез спама|+нотатка торг\nБез спаму|+note Trade\nNo spam','записать, текст с новой строки|записати, текст з нового рядка|save, text on a new line']],
  clean:[
   ['Ириска очистить медиа|Іриска очистити медіа|Iriska clear media','фото и видео за 48 часов|фото й відео за 48 годин|photos and videos, 48 hours'],
   ['Ириска очистить голосовые|Іриска очистити голосові|Iriska clear voice','голосовые|голосові|voice messages'],
   ['Ириска очистить гифки|Іриска очистити гіфки|Iriska clear gifs','гифки|гіфки|gifs'],
   ['Ириска очистить стикеры|Іриска очистити стікери|Iriska clear stickers','стикеры|стікери|stickers'],
   ['Ириска очистить кружки|Іриска очистити кружечки|Iriska clear circles','кружки|кружечки|video circles']],
  inactive:[
   ['Ириска неактив 30 дней|Іриска неактив 30 днів|Iriska inactive 30 days','кто давно молчит|хто давно мовчить|who has been silent'],
   ['Ириска кик неактив 30 дней|Іриска кік неактив 30 днів|Iriska kick inactive 30 days','выгнать молчунов, спрошу подтверждение|вигнати мовчунів, спитаю підтвердження|remove them, I ask first']],
  log:[
   ['Ириска номер|Іриска номер|Iriska id','номер этой группы|номер цієї групи|this group’s ID',0,'owner'],
   ['Ириска журнал -100123|Іриска підключити журнал -100123|Iriska link -100123','подключить журнал по номеру|підключити журнал за номером|connect a log by ID',0,'owner'],
   ['Ириска отключить журнал|Іриска відключити журнал|Iriska unlink','отвязать журнал|від’єднати журнал|disconnect the log',0,'owner']],
  access:[
   ['Ириска, покажи админов|Іриско, покажи адмінів|Iriska, show admins','так можно со списками: правила, топ, ранги, заметки|так можна зі списками: правила, топ, ранги, нотатки|works for lists: rules, top, ranks, notes',0,0],
   ['Меню|Меню|Menu','открыть меню, пиши мне в личку|відкрити меню, пиши мені в приватні|open the menu in private',0,0],
   ['Помощь|Допомога|Help','короткая подсказка|коротка підказка|short help'],
   ['Настройки|Налаштування|Settings','настройки группы|налаштування групи|group settings'],
   ['Ириска, называй меня Олег|Іриско, називай мене Олег|Iriska, call me Oleg','как представлять создателя бота|як представляти творця бота|how to name the bot’s creator',0,'owner'],
   ['Язык ru|Мова uk|Language en','язык твоего меню|мова твого меню|your menu language',0,0],
   ['!Уйди из чата|!Вийди з чату|!Leave','выйду из группы|вийду з групи|I leave the group',0,'owner']]}}
]
const headings={spam:'🛡 Защита от спама|🛡 Захист від спаму|🛡 Spam guard',orders:'⚙️ Приказы словами – только владелец|⚙️ Накази словами – лише власник|⚙️ Plain orders – owner only',help:'❓ Подсказки|❓ Підказки|❓ Help',access:'⚙️ Общее|⚙️ Загальне|⚙️ General'}
const pick=(s,tr)=>tr(...s.split('|')).replaceAll('¦','|')
// Только слова языка меню: раньше украинские и английские действия шли вперемешку с русскими.
export function acts(tr,adult){
 const lang=tr('ru','uk','en'),all=Object.keys(rp),edge=all.indexOf("дати п'ять"),by=new Map()
 for(const name of all)if(rp[name][0]===adult)by.set(rp[name][1],[...(by.get(rp[name][1])||[]),name])
 // Русские слова стоят в каталоге до украинских. Обходные написания вроде «уе6ать» не показываем.
 if(lang==='ru')return all.filter((x,i)=>i<edge&&rp[x][0]===adult&&!/[a-zіїєґ0-9]/.test(x))
 return [...by.values()].map(names=>lang==='en'?names.find(x=>/^[a-z ]+$/.test(x)):names.filter(x=>/^[а-яіїєґ'’ ]+$/u.test(x)).at(-1)).filter(Boolean)
}
export function need(example,rule,cfg){
 if(rule==='owner')return rule
 if(typeof rule==='number')return rule
 const cmd=rule?{cmd:rule}:parse(example)
 return threshold(cfg,cmd.down?'demote':{certificate:'marry',marriage:'marry'}[cmd.cmd]||cmd.cmd)
}
export function commandList(i,tr,cfg){
 const {name,parts}=book[i]
 const blocks=Object.entries(parts).map(([key,lines])=>{
   const f=sections.find(s=>s.key===key),off=f&&!headings[key]&&!enabled(cfg,key)
   const text=lines.map(([ex,info,reply,rule])=>{
     const cmd=pick(ex,tr),n=need(cmd,rule,cfg)
     return (reply?'↩ ':'')+'<code>'+escape(cmd.split('\n')[0])+'</code> – '+escape(pick(info,tr))+
       (n==='owner'?' · 👑':n>0?' · '+tr('ранг ','ранг ','rank ')+n:'')
   })
   if(key==='rp')text.push(escape(acts(tr,false).join(', ')))
   if(key==='adult'&&enabled(cfg,'adult'))text.push(escape(acts(tr,true).join(', ')))
   return '<b>'+pick(headings[key]||f.name.join('|'),tr)+'</b>'+(off?' · '+tr('выключено','вимкнено','off'):'')+'\n<blockquote>'+text.join('\n')+'</blockquote>'
 })
 return {title:pick(name,tr),body:blocks.join('\n')+'\n'+tr('↩ – ответом на сообщение человека. 👑 – только владелец. Нажми на команду, она скопируется.',
   '↩ – у відповідь на повідомлення людини. 👑 – лише власник. Натисни на команду, вона скопіюється.',
   '↩ – as a reply to a message. 👑 – owner only. Tap a command to copy it.')}
}
