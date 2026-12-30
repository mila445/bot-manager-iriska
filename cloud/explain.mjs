import {punishment,values} from './filters.mjs'
import {escape} from './person.mjs'
import {threshold} from './access.mjs'
import {consequence,warnPolicy} from './warnings.mjs'
const cases={
 rules:['по запросу или под приветствием|за запитом або під вітанням|on request or from a greeting','покажу до 5 частей|покажу до 5 частин|show up to 5 parts','прежний текст до замены|старий текст до заміни|existing rules until replaced'],
 welcome:['через 10 секунд после входа|через 10 секунд після входу|10 seconds after joining','упомяну первых 5 и укажу число остальных|згадаю перших 5 і кількість решти|tag the first 5 and count the rest','ботов и ушедших, при рейде молчу|ботів і тих, хто вийшов, під час рейду мовчу|bots, departed members and raids'],
 ranks:['ответом на сообщение|відповіддю на повідомлення|reply to a message','изменю права в Ириске|зміню права в Ірисці|change bot permissions','админку Telegram|права Telegram|Telegram admin rights'],
 warns:['3 преда за 7 дней|3 преди за 7 днів|3 warnings in 7 days'],
 reports:['ответом на нарушение|відповіддю на порушення|reply to a violation'],
 links:['ссылка в тексте или подписи|посилання в тексті або підписі|a link in text or caption','удалю и напомню о запрете|видалю та нагадаю про заборону|delete and remind'],
 forwards:['пересланное сообщение|переслане повідомлення|forwarded message','удалю пересылку|видалю переслане|delete the forward'],
 words:['совпадение с одним из правил|збіг з одним із правил|a rule matches'],
 ai:['подозрительный текст|підозрілий текст|suspicious text','отправлю обезличенный текст на проверку|надішлю знеособлений текст на перевірку|check redacted text','фото и видео|фото й відео|photos and videos'],
 fights:['взаимные нападки|взаємні напади|mutual attacks'],
 stickers:['при отправке стикера|при надсиланні стікера|a sticker arrives','порно и голое удалю, бельё и купальники оставлю, спорное один раз покажу команде|порно й голе видалю, білизну та купальники залишу, спірне один раз покажу команді|remove porn and nudity, show edge cases to staff once','текстовые сообщения|текстові повідомлення|text messages'],
 top:['за день или неделю|за день або тиждень|daily or weekly','покажу активных участников|покажу активних учасників|show active writers','команды и ботов|команди й ботів|commands and bots'],
 rp:['ответом или по @имени|відповіддю або за @ім’ям|reply or @username','сыграю сценку|зіграю сценку|play a scene','тех, кто написал «РП стоп»|тих, хто написав «РП стоп»|members who opted out'],
 timers:['по истечении срока|після завершення строку|when a timer expires','уберу ответ и команду|приберу відповідь і команду|remove response and command','журнал и личку|журнал і приватні|the log and private messages'],
 clean:['по команде за 48 часов|за командою за 48 годин|on request, last 48 hours','удалю выбранное медиа|видалю вибрані медіа|delete selected media','другие виды медиа|інші види медіа|other media types'],
 log:['после наказания или рейда|після покарання чи рейду|after moderation or raids','сохраню доказательство и итог|збережу доказ та підсумок|save evidence and outcome','публичные группы|публічні групи|public groups'],
 late:['после срока|після строку|after the deadline','тихо удалю правку|тихо видалю правку|silently delete the edit','команду, ботов, каналы и геопозицию|команду, ботів, канали й геопозицію|staff, bots, channels and live locations'],
 language:['после выбора языка|після вибору мови|after selection','изменю язык группы|зміню мову групи|change group language','личное меню других людей|приватне меню інших|other private menus'],
 danger:['при риске для ребёнка|за ризику для дитини|child safety risk',null,'ручные жалобы|ручні скарги|manual reports'],
 penalties:['ответом на нарушение|відповіддю на порушення|reply to a violation','применю выбранную меру|застосую обрану дію|apply the chosen sanction'],
 staff:['по команде|за командою|on request','🟢 писал за 15 минут, 🔴 давно не писал|🟢 писав за 15 хвилин, 🔴 давно не писав|🟢 active in 15 minutes, 🔴 quiet','статус Telegram|статус Telegram|Telegram presence'],
 profile:['по команде или ответом|за командою або відповіддю|command or reply','покажу активность и наказания|покажу активність і покарання|show activity and sanctions','данные других чатов|дані інших чатів|other chats'],
 bio:['после +ник или +девиз|після +нік або +девіз|after +nick or +motto','сохраню до 5 ников|збережу до 5 ніків|save up to 5 nicknames','имя в Telegram|ім’я в Telegram|Telegram name'],
 awards:['ответом с причиной|відповіддю з причиною|reply with reason','добавлю награду, до 10|додам нагороду, до 10|add an award, up to 10','чужие награды|чужі нагороди|other awards'],
 rep:['раз в час на пару|раз на годину на пару|once per pair per hour','добавлю 1 балл|додам 1 бал|add a point','благодарность себе|подяку собі|self-thanks'],
 pairs:['10 минут на согласие|10 хвилин на згоду|10 minutes to accept','вручу кольца и свидетельство|вручу обручки й свідоцтво|give rings and a certificate','занятых и тех, кто не ответил|зайнятих і тих, хто не відповів|existing couples and nonresponders'],
 adult:['после согласия владельца|після згоди власника|after owner confirmation','разрешу взрослые сценки|дозволю дорослі сценки|allow adult roleplay','тех, кто отказался|тих, хто відмовився|people who opted out'],
 ask:['со словом «Ириска» или ответом мне|зі словом «Іриска» або відповіддю мені|when named or replied to','отвечу про время, погоду, «кто» или «он», поболтаю. Приказы своими словами слушаю только от владельца|відповім про час, погоду, «хто» або «він», побалакаю. Накази своїми словами слухаю лише від власника|answer questions and chat. Plain-word orders are taken from the owner only','обычную беседу|звичайну бесіду|ordinary conversation'],
 draw:['после указанного срока|після вказаного часу|when time runs out','выберу победителей кнопки участия|оберу переможців серед учасників|draw from entrants','не участвующих|тих, хто не бере участі|nonparticipants'],
 notes:['по названию|за назвою|by title','покажу сохранённый текст|покажу збережений текст|show saved text','другие заметки|інші нотатки|other notes'],
 inactive:['после указанного срока|після вказаного строку|after the chosen period','покажу до 50, кик по подтверждению|покажу до 50, кік після підтвердження|show up to 50, confirm to kick'],
 access:['при вызове команды|при виклику команди|when a command runs','проверю минимальный ранг|перевірю мінімальний ранг|check the minimum rank','права Telegram|права Telegram|Telegram permissions']
}
export function explain(f,tr,cfg,examples=[],cmd){
 const k=f.key,L=s=>s&&tr(...s.split('|'))
 let [when,result,skip]=(cases[k]||[]).map(L)
 let purpose=tr(...f.info),how=tr('кнопки ниже','кнопки нижче','buttons below')
 if(['spam','flood','raid'].includes(k)){
   const [n,sec,op]=values(cfg,k)
   purpose=k==='spam'?tr('Ловлю повторы одного автора','Ловлю повтори одного автора','Catch repeated messages by one author'):
     k==='flood'?tr('Замечаю слишком частые сообщения','Помічаю надто часті повідомлення','Detect rapid posting'):tr('Останавливаю массовые повторы','Зупиняю масові повтори','Stop coordinated repeats')
   const few=n%10>=2&&n%10<=4&&(n%100<12||n%100>14)
   when=n+(k==='raid'?tr(few?' автора':' авторов',few?' автори':' авторів',' authors'):k==='spam'?tr(few?' одинаковых сообщения':' одинаковых сообщений',few?' однакові повідомлення':' однакових повідомлень',' identical messages'):tr(few?' сообщения':' сообщений',few?' повідомлення':' повідомлень',' messages'))+tr(' за ',' за ',' in ')+sec+tr(' сек',' с',' sec')
   result=punishment(op,tr)
   how=tr('«Числа» и «Наказание»','«Числа» та «Покарання»','Thresholds and Action')
   if(k==='raid'){
     result=tr('удалю повторы новичков, каналов, ссылки и пересылки. Подтверждённым рейдерам — мут навсегда. Бан людей только кнопкой','видалю повтори новачків, каналів, посилання й пересилання. Підтвердженим рейдерам — мут назавжди. Бан людей лише кнопкою','remove newcomer and channel repeats, links and forwards. Confirmed raiders get indefinite mutes. Only people decide bans')
     skip=tr('команду и обычные поздравления старожилов','команду й звичайні привітання старожилів','staff and regulars’ greetings')
     how=tr('включи здесь. «Это не рейд» в журнале снимет мут','увімкни тут. «Це не рейд» у журналі зніме мут','enable here. False alarm in the log lifts mutes')
   }
 }
 if(k==='words'){
   result=[...new Set(cfg.policy?.rules?.map(r=>punishment(r[2],tr))||[])].join(', ')||punishment(cfg.wordAction||'review',tr)
   when=tr('целое слово из списка или попытка его замаскировать','ціле слово зі списку або спроба його замаскувати','a listed word or a disguised spelling')
   if(result!==punishment('review',tr))result+=tr('. При подмене букв только позову команду','. За підміни літер лише покличу команду','. Suspected disguises only alert staff')
   how=tr('«Изменить» → слова через запятую. «Наказание» для всего списка','«Змінити» → слова через кому. «Покарання» для всього списку','Edit → comma-separated words. Action applies to the whole list')
 }
 if(k==='warns'){result=consequence(warnPolicy(cfg),tr);how=tr('выбери меру и срок ниже','обери дію й час нижче','pick penalty and duration below')}
 if(k==='late')when=(cfg.editSeconds||300)/60+tr(' мин после отправки',' хв після надсилання',' min after sending')
 if(k==='reports')result=tr('позову команду, кнопка мута на ','покличу команду, кнопка мута на ','alert staff, mute button for ')+(cfg.reportMinutes||15)+tr(' мин',' хв',' min')
 if(k==='danger'){
   purpose=tr('Срочные сигналы','Термінові сигнали','Urgent alerts')
   result=cfg.flags?.danger==='quiet'?tr('в личку или журнал раз в 5 мин','у приватні або журнал раз на 5 хв','DM or log every 5 min'):cfg.flags?.danger==='off'?tr('промолчу','промовчу','stay silent'):punishment('review',tr)
 }
 if(k==='fights')result=cfg.fightAuto?tr('предупрежу, при повторе мут','попереджу, при повторі мут','warn then mute')+' · '+(cfg.firstMinutes||15)+' / '+(cfg.secondMinutes||5)+tr(' мин',' хв',' min'):punishment('review',tr)
 if(k==='log')how=tr('создай закрытую группу, добавь меня, нажми «Выбрать журнал». Один владелец может подключить несколько чатов','створи приватну групу, додай мене, натисни «Обрати журнал». Один власник може підключити кілька чатів','create a private group you own, add me, tap Choose log. You can share it across your groups')
 if(k==='pairs')examples=tr(['Брак · Свидетельство · Мой брак · Развод'],['Шлюб · Свідоцтво · Мій шлюб · Розлучення'],['Marry · Certificate · My marriage · Divorce'])
 if(k==='ask')examples=[tr('Ириска, он поёт? · Кто танцует? · Погода в Киеве? · Покажи активные триггеры','Іриска, він співає? · Хто танцює? · Погода в Києві? · Покажи активні тригери','Iriska, he sings? · Who dances? · Weather in Kyiv? · What time?')]
 if(['rules','welcome'].includes(k))how=tr('нажми «Изменить»','натисни «Змінити»','tap Edit')
 if(k==='pairs')purpose=tr('Предложи брак ответом. Партнёр решает кнопкой.','Запропонуй шлюб відповіддю. Партнер вирішує кнопкою.','Reply to propose. Your partner decides.')
 if(k==='log')purpose=tr('Веду закрытый архив группы','Веду приватний архів групи','Keep a private group archive')
 if(k==='late'){purpose=tr('Защищаю от подмены старых сообщений','Захищаю від підміни старих повідомлень','Guard against changes to old messages');how=tr('выбери срок или «Выключено»','обери час або «Вимкнено»','choose a time or Off')}
 if(k==='ranks'){how=tr('ответь «Повысить» и укажи ранг','відповідай «Підвищити» й укажи ранг','reply with Promote and a rank');examples=examples.slice(1)}
 if(k==='warns')purpose=tr('Считаю преды участника','Рахую попередження учасника','Count warnings per member')
 if(how===tr('кнопки ниже','кнопки нижче','buttons below'))how=tr('выбери «Включить» или «Выключить»','обери «Увімкнути» або «Вимкнути»','choose Enable or Turn off')
 if(['staff','penalties','access'].includes(k))how=tr('«Права команд» → команда → ранг','«Права команд» → команда → ранг','Command access → command → rank')
 if(k==='language')how=tr('выбери флаг группы или «Язык меню»','обери прапор групи або «Мова меню»','select a group flag or Menu language')
 if(k==='danger')how=tr('выбери режим ниже','обери режим нижче','choose a mode below')
 if(k==='adult')how=tr('владелец подтверждает 18+','власник підтверджує 18+','owner confirms 18+')
 if(cmd&&threshold(cfg,cmd))how+=tr(' · ранг ',' · ранг ',' · rank ')+threshold(cfg,cmd)+'+'
 const labels=tr(['Когда','Что сделаю','Не трону','Как настроить'],['Коли','Що зроблю','Не чіпаю','Як налаштувати'],['When','Result','Exempt','Setup'])
 const lines=[when,result,skip||tr('команду чата и админов','команду чату й адмінів','chat staff and admins'),how]
 return escape(purpose)+'\n<blockquote>'+lines.map((v,i)=>labels[i]+' · '+escape(v)).join('\n')+'</blockquote>'+
   (examples.length?'\n'+escape(examples.join(' · ')):'')
}
