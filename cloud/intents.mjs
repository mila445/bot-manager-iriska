// Понять просьбу другими словами. Сначала бесплатные синонимы, а чего в них нет, владельцу разбирает ИИ.
// ИИ только предлагает команду из списка: показать можно сразу, всё, что меняет чат, – через «Да».
import {parse,mods} from './rules.mjs'
import {permitted} from './features.mjs'
import {sections} from './guide.mjs'
import {order} from './orders.mjs'
import {rank} from './ranks.mjs'
import {escape} from './person.mjs'
const lead=/^(?:(?:ириска|іриска|іриско|iriska|пожалуйста|плиз|будь ласка|please|слушай|слухай|а|ну|можешь|можеш|давай|ка)[\s,!.:]+)*/iu
const show=/^(?:(?:покажи|показать|показати|покаж|скинь|кинь|дай|выведи|виведи|открой|відкрий|глянь|глянуть|глянути|посмотреть|подивитися|увидеть|побачити|узнать|хочу|хотел бы|надо|нужн[оаы]|потрібн[оаі]|где|де|какие|які|какой|який|что|що|список|перечень|мне|мені|нам|все|всё|усі|всі|show|list|open|me|the|all|наш[аиуе]?|наші|у нас|тут)(?:ка)?[\s,-]+)+/iu
const tail=/(?:[\s,]+(?:пожалуйста|плиз|пж|будь ласка|please|покажи|открой|дай|скинь|сейчас|зараз|now|тут|здесь|у нас|(?:в|у|нашего|этого|цього|нашого) ?(?:этом|цьому)? ?(?:чате|чата|группе|группы|чаті|чату|групі|групи)|чата|чату|есть|є))+$/iu
const alive='(?:активн|включ|увімкнен|ввімкнен|работающ|рабоч|действующ|діюч|подключ|підключ|текущ|поточн|active|enabled|current)\\p{L}*'
const things='(?:триггер|тригер|настройк|налаштуван|функци|функці|модул|фильтр|фільтр|раздел|розділ|переключател|перемикач|опци|опці|команд|защит|захист|возможност|можливост|trigger|setting|feature|module|filter|option|section)\\p{L}*'
const board='(?:доск[аиу]|дошк[аиу]|панел[ьи]|пульт|щиток|dashboard|panel)(?: (?:управлени[яе]|керування|настроек|админа|адміна|control))?|(?:статус|состояние|стан|status)'
const state=new RegExp('^(?:'+alive+'(?: (?:и |й )?(?:сейчас |зараз )?'+things+')?|'+things.replace('команд|','').replace('|section','')+' '+alive+'|(?:триггер|тригер|настройк|налаштуван|функци|функці|модул|фильтр|фільтр|раздел|розділ|переключател|перемикач|trigger|setting|feature|module|filter|section)\\p{L}*|'+board+')$','iu')
const same=[
 ['Команды',/^(?:команд[аыуи]?|команды бота|команди бота|commands|(?:ты |ти )?(?:умеешь|вмієш|можешь|можеш)(?: делать| робити)?)$/iu],
 ['Кто админ',/^(?:админ(?:ы|ов|и|ів|ка|ку|истраци[яю])|админский состав|адмін(?:и|ів|істраці[яю])|модер(?:ы|ов|и|ів|атор(?:ы|ов|и|ів))|персонал|staff|admins|mods)$/iu],
 ['Правила',/^(?:правил[аи]?|устав|статут|rules)$/iu],
 ['Ранги',/^(?:ранг(?:и|ов|ів)|должност(?:и|ей)|посади|ranks)$/iu],
 ['Топ недели',/^(?:кто|хто) (?:больше всех|больше всего|найбільше|самый)\s*(?:болтал\p{L}*|болтает|писал\p{L}*|пишет|говорил\p{L}*|балакав|писав|болтливый|активный)? ?(?:на неделе|за неделю|на этой неделе|за тиждень|цього тижня)$|^(?:топ|рейтинг|статистик[аиу])(?: активност[иі])? (?:недели|за неделю|тижня|за тиждень)$/iu],
 ['Топ дня',/^(?:топ|рейтинг|статистик[аиу])(?: активност[иі])?(?: (?:дня|за день|сегодня|сьогодні))?$|^(?:самы[ех] активны[ех]|найактивніш(?:і|их))$/iu],
 ['Заметки',/^(?:заметк[иу]|нотатк[иу]|notes)$/iu],
 ['Правила защиты',/^(?:(?:запретн|запрещ[её]нн|заборонен|плох|поган|стоп|чёрн|черн|чорн)\p{L}*[ -](?:слов[а]?|списо?к)|список слов|blocked words)$/iu],
 ['Защита',/^(?:защит[ау]|захист)$/iu],
 ['Меню',/^(?:меню|главное меню|головне меню|menu)$/iu]
]
export function wanted(text){
 let t=String(text||'').slice(0,160).replace(/[?!.)(…]+$/u,'').replace(lead,'').trim(),old
 // «какие триггеры у нас сейчас активны» – вставки смысла не меняют.
 t=t.replace(/(?<!\p{L})(?:у нас|сейчас|зараз|вообще|взагалі|вообщем|там|уже|вже|right now)(?!\p{L})/giu,' ').replace(/\s+/g,' ').trim()
 const bare=t.replace(tail,'').trim()
 if(state.test(bare)&&bare)return 'state'
 do{old=t;t=t.replace(show,'').replace(tail,'').trim()}while(old!==t)
 if(!t)return
 if(state.test(t))return 'state'
 return same.find(([,re])=>re.test(t))?.[0]
}
// Показывают и ничего не меняют.
const look=c=>['help','menu','settings','staff','ranks','me','top','rp','showRules','listNotes','readNote','awards','marriage','certificate','warns','id'].includes(c.cmd)||c.cmd==='guard'&&(!c.arg||c.arg==='list'||/^тест/.test(c.arg))||c.cmd==='nick'&&c.list
// Меняют чат: только после «Да» владельца. Чего тут нет, ИИ не предлагает никогда: владение, журнал, выход, тексты правил.
const change=['unmute','unban','unwarn','resetwarns','assign','clean','inactive','prune','guard','award','draw','stickerRule','ai',...mods]
export const needsReply=['mute','warn','kick','ban','delete','unmute','unban','unwarn','resetwarns','warns','award','assign','stickerRule']
export function resolve(text){
 const t=String(text||'').trim().replace(/\s*\([^)]*\)\s*$/,'').replace(/^(Розыгрыш .+? \d+) (?:победител|переможц)\p{L}*/iu,'$1').slice(0,150)
 if(/[<>]/.test(t))return
 if(/^(?:что|що) (?:включено|увімкнено)/iu.test(t))return {order:{state:true}}
 const o=order(t);if(o?.keys?.length)return {order:o}
 const cmd=parse(t);if(!cmd||cmd.adult||cmd.book)return
 if(look(cmd))return {cmd,text:t}
 if(change.includes(cmd.cmd))return {cmd,text:t,ask:true}
}
const names=()=>sections.filter(s=>!['penalties','warns','ranks','staff','access','language','log','timers'].includes(s.key)).map(s=>s.name[0].replace(/^\S+\s/,'')).join(', ')
// Уходит только владельцу: иначе каждая болтовня чужих стоила бы вдвое дороже.
export const hands=()=>` HANDS rule: the author runs this chat and may give you orders in any words, slang or typos. If "current" asks you to show, find, switch, clean, punish, forgive or change something in the chat, understand the meaning (use "reply" and "dialog") and return {"intent":"do","command":"<one command>","answer":"<short phrase>"}. "command" must be exactly one of these Russian forms, fill in values, invent no others:
что включено; включи <раздел>; выключи <раздел>; Меню; Команды; Кто админ; Ранги; Правила; Топ дня; Топ недели; Заметки; Заметка <имя>; Защита; Правила защиты; Триггер слово | <слово, которое запретить> | <пред, мут 30, бан or удалить>; Антиспам <повторов> <секунд> мут <минут>; Антифлуд <сообщений> <секунд> мут <минут>; Ириска очистить <медиа, голосовые, гифки, стикеры, кружки>; Ириска неактив <N> дней; Ириска кик неактив <N> дней; Розыгрыш <срок> <победителей> <приз>.
Only when "reply" is not null: Мут <минут> <причина>; Снять мут; Пред <причина>; Снять пред; Сбросить преды; Преды; Кик; Бан <причина>; Снять бан; Повысить <1-6>; Понизить <1-6>; Снять ранг; Профиль; Наградить <до трёх слов>; Ириска запретить; Ириска разрешить.
Hints: forbid or stop links, forwards, stickers, bad words = включи <раздел>, because the section deletes them; allow them = выключи <раздел>. "Let him talk", "forgive" = Снять мут. Blocked words list = Правила защиты. Who talked most = Топ дня or Топ недели. <срок> looks like "2 часа" or "1 день", <победителей> is a number. If seconds are not named, use 15. Ириска запретить is only for a sticker.
<раздел> is one of: ${names()}. "Triggers", "functions", "control board", "what works here" mean что включено. If the order fits no command, keep intent "chat" and say honestly in one phrase that you cannot do that. If it is just talk, a question or a joke, intent is "chat" without "command". Never use intents mute, ban, kick, warns here.`
// Возвращает true, если задание превратилось в команду и его надо выполнять, а не отвечать словами.
export function pursue(db,j){
 const r=j.result;if(r?.intent!=='do')return
 j.result={intent:'chat',answer:r.answer}
 if(!j.boss||rank(db,j.m.chat.id,j.m.from.id)!==6)return
 if(/(?<!\p{L})не (?:умею|могу|вмію|можу)|cannot|can't/iu.test(r.answer))return
 const x=resolve(r.command)
 // ИИ уже написал «сделала», хотя такой команды нет: врать нельзя.
 if(!x){delete j.type;j.unable=true;return true}
 const target=j.m.reply_to_message
 if(x.cmd&&needsReply.includes(x.cmd.cmd)&&(!target?.from||String(target.from.id)===String(db.env.BOT_ID)&&x.cmd.cmd!=='stickerRule')){j.result={intent:'mute',answer:''};return}
 delete j.type;delete j.sample
 if(x.order)j.order={...x.order,c:j.m.chat.id}
 else if(x.ask)j.wish=x.text
 else if(!permitted(db,j.m.chat.id,j.m.from.id,x.cmd,db.cfg(j.m.chat.id)))j.off=true
 else{j.cmd=x.cmd;j.m.text=x.text}
 return true
}
export function propose({j,m,actor,chat,tr,card}){
 return card(chat,'<b>'+tr('Сделать?','Зробити?','Do it?')+'</b>\n<blockquote>'+escape(j.wish)+'</blockquote>',
   {actor,section:null,wish:j.wish,mid:m.message_id,reply:m.reply_to_message||null},
   [[[tr('✅ Да','✅ Так','✅ Yes'),'yes'],[tr('Отмена','Скасувати','Cancel'),'skip']]],120,{parse_mode:'HTML'})
}
export async function fulfil({db,j,call,ack,actor,chat,tr,m},item,op,k){
 if(rank(db,chat,actor)!==6)return ack('⛔')
 await ack('✓');db.del(k)
 await call('deleteMessage',{chat_id:chat,message_id:item.card})
 if(op!=='yes')return
 return db.start({id:-9200000000000-j.id,cmd:parse(item.wish),m:{chat:m.chat,from:m.from,message_id:item.mid,date:Math.floor(Date.now()/1000),text:item.wish,...(item.reply?{reply_to_message:item.reply}:{})}})
}
