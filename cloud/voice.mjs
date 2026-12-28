const lines={
 away:['Помогите, меня украли! Я домой!|Рятуйте, мене викрали! Я додому!|Help, I’ve been kidnapped! Going home!',
   'Ой, не моя остановка!|Ой, не моя зупинка!|Oops, wrong stop!',
   'Заблудилась, убегаю!|Заблукала, тікаю!|Lost my way, bye!',
   'Я тут случайно, пока!|Я тут випадково, бувайте!|Wrong room, bye!',
   'Меня дома ждут!|Мене вдома чекають!|They’re waiting for me at home!'],
 links:['Ай-яй-яй, ссылки тут под запретом!|Ой, тут без посилань!|Oops, no links here!',
   'Ссылочку убрала!|Посилання прибрала!|Link cleared!',
   'Ссылкам вход закрыт!|Посиланням вхід заборонено!|No entry for links!',
   'Давай без ссылок!|Давай без посилань!|Let’s skip the links!',
   'Ссылка ушла гулять!|Посилання пішло гуляти!|That link took a hike!'],
 forwards:['Здесь без пересылок!|Тут без пересилань!|No forwards here!',
   'Пересылку убрала!|Переслане прибрала!|Forward cleared!',
   'Лучше своими словами!|Краще своїми словами!|Use your own words!',
   'Пересылкам стоп!|Пересиланням стоп!|Hold the forwards!',
   'Давай без пересылок!|Давай без пересилань!|Please skip forwards!'],
 fights:['Так, сейчас кому-то по попе дам!|Так, зараз комусь перепаде!|Easy there, troublemakers!',
   'Эй, выдыхаем!|Гей, видихаємо!|Take a breath!',
   'Минута тишины, бойцы!|Хвилина тиші, бійці!|Time out, fighters!',
   'А ну мириться!|Ану миритися!|Let’s make peace!',
   'Стоп, я за мир!|Стоп, я за мир!|Stop, I vote for peace!'],
 stickers:['Стикер убрала.|Стікер прибрала.|Sticker removed.',
   'Этот стикер запрещён.|Цей стікер заборонено.|This sticker is blocked.',
   'Здесь без таких стикеров.|Тут без таких стікерів.|No such stickers here.',
   'Выбери другой стикер.|Обери інший стікер.|Choose another sticker.',
   'Стикер не прошёл проверку.|Стікер не пройшов перевірку.|Sticker failed the check.'],
 hello:['Рада знакомству!|Рада знайомству!|Nice to meet you!',
   'Я на месте!|Я на місці!|I’m here!',
   'Звали? Я пришла!|Кликали? Я прийшла!|You called? Here I am!',
   'Привет, я на связи!|Привіт, я на зв’язку!|Hi, I’m online!',
   'Я готова, поехали!|Я готова, рушаймо!|Ready, let’s go!']
}
export function say(db,j,key,tr){
 j.phrases??={}
 if(j.phrases[key])return j.phrases[key]
 const k='voice:'+j.m.chat.id+':'+key,i=(db.get(k,-1)+1)%lines[key].length
 db.set(k,i)
 return j.phrases[key]=tr(...lines[key][i].split('|'))
}
lines.away.push(
 'Мне пора домой!|Мені час додому!|Time to go home!',
 'Кажется, я не туда зашла.|Здається, я не туди зайшла.|I think I took a wrong turn.',
 'Ой, перепутала двери!|Ой, переплутала двері!|Oops, wrong door!')
lines.links.push(
 'Здесь ссылки не разрешены.|Тут посилання не дозволені.|Links aren’t allowed here.',
 'Расскажи без ссылки!|Розкажи без посилання!|Tell us without a link!',
 'Убрала адрес сайта.|Прибрала адресу сайту.|I removed the web address.')
lines.forwards.push(
 'Пересланное убрала.|Переслане видалила.|I removed the forward.',
 'А если пересказать?|А якщо переказати?|Could you paraphrase?',
 'Здесь ждут твоих слов!|Тут чекають на твої слова!|Let’s hear your own take!')
lines.fights.push(
 'Давайте чуть спокойнее.|Давайте трохи спокійніше.|Let’s slow down.',
 'Пожалуйста, без обид.|Будь ласка, без образ.|Please keep it civil.',
 'Сделаем паузу?|Зробимо паузу?|Can we take a break?')
lines.stickers.push(
 'Такой стикер пришлось удалить.|Такий стікер довелося видалити.|I had to remove that sticker.',
 'Этот стикер сюда не подходит.|Цей стікер сюди не підходить.|This sticker isn’t suitable here.',
 'Пожалуйста, без этого стикера.|Будь ласка, без цього стікера.|Please skip this sticker.')
lines.hello.push(
 'Привет! С чего начнём?|Привіт! З чого почнемо?|Hi! Where shall we start?',
 'Рада тебя видеть!|Рада тебе бачити!|Good to see you!',
 'Ириска здесь!|Іриска тут!|Iriska here!')
lines.top=[
 'Вот кто оживляет чат!|Ось хто оживляє чат!|Here’s who keeps the chat going!',
 'Спасибо за беседу!|Дякую за розмову!|Thanks for chatting!',
 'Кто у нас на пьедестале?|Хто в нас на п’єдесталі?|Who made the podium?',
 'Счёт на табло!|Рахунок на табло!|Scores are in!',
 'Заглянем в таблицу?|Заглянемо в таблицю?|Shall we check the standings?',
 'Посчитала ваши реплики!|Порахувала ваші репліки!|I counted your messages!',
 'Вот как идёт беседа.|Ось як триває розмова.|Here’s how the conversation is going.',
 'Слово участникам!|Слово учасникам!|Over to you!']
lines.clean=[
 'Удалить?|Видалити?|Delete these?',
 'Подтверждаешь очистку?|Підтверджуєш очищення?|Confirm cleanup?',
 'Удалить найденное?|Видалити знайдене?|Remove the matches?',
 'Начать очистку?|Почати очищення?|Start cleanup?',
 'Проверь число перед удалением.|Перевір кількість перед видаленням.|Check the count before deleting.',
 'Очистить сейчас?|Очистити зараз?|Clean up now?',
 'Жду подтверждения.|Чекаю на підтвердження.|Waiting for confirmation.',
 'Всё верно? Удаляем?|Усе правильно? Видаляємо?|Look right? Delete these?']
lines.promote=[
 '{name} теперь |{name} тепер |{name} is now ','Повышение|Підвищення|Promotion','Ранг повышен|Ранг підвищено|Rank increased',
 'Новая роль|Нова роль|New role','Назначение|Призначення|Appointment','Ранг присвоен|Ранг надано|Rank granted',
 'Повышаю ранг|Підвищую ранг|Moving up','Роль назначена|Роль призначено|Role assigned']
lines.demote=[
 'Ранг понижен|Ранг знижено|Rank lowered','Смена ранга|Зміна рангу|Rank change','Понижение|Пониження|Demotion',
 'Роль изменена|Роль змінено|Role changed','Ранг изменён|Ранг змінено|Rank changed','Перевод|Переведення|Reassignment',
 'Ранг снижен|Ранг понижено|Rank reduced','Прежний ранг снят|Попередній ранг знято|Previous rank removed']
lines.resign=[
 'Покинуть пост?|Залишити пост?|Resign?',
 'Сложить полномочия?|Скласти повноваження?|Step down?',
 'Отказаться от ранга?|Відмовитися від рангу?|Give up your rank?',
 'Уйти с поста?|Піти з посади?|Leave your post?',
 'Снять твой ранг?|Зняти твій ранг?|Remove your rank?',
 'Подтверждаешь уход?|Підтверджуєш вихід з посади?|Confirm resignation?',
 'Уйти с должности?|Залишити посаду?|Leave your role?',
 'Завершить работу на посту?|Завершити роботу на посаді?|End your term?']
lines.mute=[
 '{name} молчит |{name} мовчить |{name} muted for ','Запрет на сообщения|Заборона повідомлень|Messaging disabled',
 'Мут включён|Мут увімкнено|Mute enabled','Временный мут|Тимчасовий мут|Temporary mute',
 'Нельзя писать|Не можна писати|Cannot post','Сообщения запрещены|Повідомлення заборонено|Posting disabled',
 'Мут выдан|Мут надано|Mute applied','Право писать ограничено|Право писати обмежено|Posting restricted']
lines.ban=[
 'Бан|Бан|Banned','Вход закрыт|Вхід закрито|Entry blocked','Бан выдан|Бан надано|Ban applied',
 'Доступ закрыт|Доступ закрито|Access denied','Блокировка|Блокування|Blocked',
 'Вход запрещён|Вхід заборонено|Entry denied','Бан действует|Бан діє|Ban in effect',
 'Доступ в группу заблокирован|Доступ до групи заблоковано|Group access blocked']
