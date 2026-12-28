const lines={
 away:['Помогите, меня украли! Я домой!|Рятуйте, мене викрали! Я додому!|Help, I’ve been kidnapped! Going home!', 'Ой, не моя остановка!|Ой, не моя зупинка!|Oops, wrong stop!', 'Заблудилась, убегаю!|Заблукала, тікаю!|Lost my way, bye!', 'Я тут случайно, пока!|Я тут випадково, бувайте!|Wrong room, bye!', 'Меня дома ждут!|Мене вдома чекають!|They’re waiting for me at home!'],
 links:['Ай-яй-яй, ссылки тут под запретом!|Ой, тут без посилань!|Oops, no links here!', 'Ссылочку убрала!|Посилання прибрала!|Link cleared!', 'Ссылкам вход закрыт!|Посиланням вхід заборонено!|No entry for links!', 'Давай без ссылок!|Давай без посилань!|Let’s skip the links!', 'Ссылка ушла гулять!|Посилання пішло гуляти!|That link took a hike!'],
 forwards:['Здесь без пересылок!|Тут без пересилань!|No forwards here!', 'Пересылку убрала!|Переслане прибрала!|Forward cleared!', 'Лучше своими словами!|Краще своїми словами!|Use your own words!', 'Пересылкам стоп!|Пересиланням стоп!|Hold the forwards!', 'Давай без пересылок!|Давай без пересилань!|Please skip forwards!'],
 fights:['Так, сейчас кому-то по попе дам!|Так, зараз комусь перепаде!|Easy there, troublemakers!', 'Эй, выдыхаем!|Гей, видихаємо!|Take a breath!', 'Минута тишины, бойцы!|Хвилина тиші, бійці!|Time out, fighters!', 'А ну мириться!|Ану миритися!|Let’s make peace!', 'Стоп, я за мир!|Стоп, я за мир!|Stop, I vote for peace!'],
 stickers:['Стикер убрала.|Стікер прибрала.|Sticker removed.', 'Этот стикер запрещён.|Цей стікер заборонено.|This sticker is blocked.', 'Здесь без таких стикеров.|Тут без таких стікерів.|No such stickers here.', 'Выбери другой стикер.|Обери інший стікер.|Choose another sticker.', 'Стикер не прошёл проверку.|Стікер не пройшов перевірку.|Sticker failed the check.'],
 hello:['Я Ириска, рада знакомству!|Я Іриска, рада знайомству!|I’m Iriska, nice to meet you!', 'Я на месте!|Я на місці!|I’m here!', 'Звали? Я пришла!|Кликали? Я прийшла!|You called? Here I am!', 'Привет, я на связи!|Привіт, я на зв’язку!|Hi, I’m online!', 'Я готова, поехали!|Я готова, рушаймо!|Ready, let’s go!']
}
export function say(db,j,key,tr){
 if(j.line)return j.line
 const k='voice:'+j.m.chat.id+':'+key,i=(db.get(k,-1)+1)%lines[key].length
 db.set(k,i)
 return j.line=tr(...lines[key][i].split('|'))
}
