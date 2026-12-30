// «Ириска, выключи ссылки» – приказы владельца обычными словами. Разбирает код, а не ИИ: ошибки тут недопустимы.
// Всегда через кнопку «Точно?». Слушается только шестого ранга и создателя.
import {sections} from './guide.mjs'
import {enabled} from './features.mjs'
import {toggle} from './filters.mjs'
import {mode} from './danger.mjs'
import {rank} from './ranks.mjs'
import {escape} from './person.mjs'
import {wanted} from './intents.mjs'
const w=s=>new RegExp('(?<!\\p{L})(?:'+s+')','iu')
const targets=[['adult',/18\s*(?:\+|плюс)|(?<!\p{L})(?:пошл|взросл|дорос)/iu],['words',w('запретн|заборонен|плохие слова')],['spam',w('анти-?спам|спам')],['flood',w('анти-?флуд|флуд')],['raid',w('анти-?рейд|рейд')],
 ['links',w('ссыл|посилан|линк|link')],['forwards',w('пересыл|переслан|пересил|форвард|репост')],['abuse',w('оскорбл|образи|образ(?!\\p{L})')],['ai',w('ии(?!\\p{L})|ші(?!\\p{L})|аи(?!\\p{L})|искусственн|штучн|ai(?!\\p{L})')],
 ['fights',w('ссор|конфликт|сварк|сварок|конфлікт|перепал')],['stickers',w('стикер|стікер')],['top',w('топ(?!\\p{L})|топы')],['welcome',w('приветств|вітанн|привітан')],['rules',w('правил')],['reports',w('жалоб|скарг')],
 ['danger',w('опасн|небезпе|тревог|тривог|срочно|терміново')],['late',w('поздн|пізн|правк|редагув|исправлен')],['learn',w('уч[её]б|обучени|навчанн')],['awards',w('наград|нагород')],['rep',w('репутац')],['pairs',w('брак|свадьб|шлюб|весілл')],
 ['notes',w('заметк|нотатк')],['draw',w('розыгрыш|розіграш')],['ask',w('вопрос|запитанн|болтовн|общени|спілкуванн')],['clean',w('очистк|очищен')],['inactive',w('неактив')],['profile',w('профил|профіл')],['bio',w('девиз|девіз|ник(?!\\p{L}|огда)|ники|ніки')],['rp',w('рп(?!\\p{L})|ролев|рольов|rp(?!\\p{L})')],
 ['log',w('журнал|мусорк|смітник')],['timers',w('автоудал|автовидал|таймер')],['ranks',w('ранг')],['warns',w('пред(?:ы|ов)?(?!\\p{L})|преди')],['language',w('язык|мова|мову')],['staff',w('кто админ|хто адмін')],['access',w('права')]]
export const orderKeys=targets.map(([k])=>k)
const fixed=['log','timers','ranks','warns','language','staff','access','penalties']
const lead=/^(?:(?:ириска|іриска|іриско|iriska|пожалуйста|будь ласка|слушай|слухай|а|ну|можешь|можеш|давай|please)[\s,!.]+)*/iu
const verb=/^(включи|вруби|активируй|запусти|увімкни|ввімкни|запрети|заборони|enable|turn on|выключи|отключи|выруби|деактивируй|останови|вимкни|відключи|разреши|дозволь|disable|turn off)(?:ть|те)?(?!\p{L})/iu
const state=/^(?:что|що|what).{0,12}(?:включен|увімкнен|ввімкнен|выключен|вимкнен|enabled|is on)|^(?:покажи|какие|які) (?:настройки|налаштування)/iu
export function order(text){
 const t=String(text||'').slice(0,160).replace(lead,'').trim()
 if(state.test(t)||wanted(t)==='state')return {state:true}
 const v=t.match(verb)?.[1].toLowerCase()
 if(!v)return
 const rest=t.slice(v.length),keys=[...new Set(targets.filter(([,re])=>re.test(rest)).map(([k])=>k))]
 // «Запрети ссылки» – значит включить их удаление, «разреши» – выключить.
 const ban=/^(?:запрети|заборони)/.test(v),free=/^(?:разреши|дозволь)/.test(v)
 if((ban||free)&&!keys.some(k=>['links','forwards','abuse'].includes(k)))return
 const on=ban||!free&&/^(?:включи|вруби|актив|запусти|увімкни|ввімкни|enable|turn on)/.test(v)
 return {on,keys,all:!keys.length&&/(?<!\p{L})(?:все|всё|усе|усі|all|everything)(?!\p{L})/iu.test(rest),rest:rest.trim()}
}
const status=(cfg,k)=>k==='danger'?mode(cfg)!=='off':k==='learn'?cfg.flags?.learn!==false:k==='abuse'?!!cfg.abuse&&cfg.flags?.ai!==false:enabled(cfg,k)
const title=(k,tr)=>k==='learn'?tr('🎓 Учёба','🎓 Навчання','🎓 Learning'):k==='abuse'?tr('🤬 Оскорбления','🤬 Образи','🤬 Insults'):
 k==='adult'?tr('🔞 РП 18+','🔞 РП 18+','🔞 RP 18+'):tr(...(sections.find(s=>s.key===k)?.name||[k,k,k]))
const about=(k,tr)=>k==='learn'?tr('Молча запоминаю, за что наказывает команда','Мовчки запам’ятовую, за що карає команда','I take notes on what the team punishes'):
 k==='abuse'?tr('ИИ зовёт команду на оскорбления','ШІ кличе команду на образи','AI alerts the team about insults'):tr(...(sections.find(s=>s.key===k)?.info||['','','']))
export function apply(cfg,k,on){
 const flags=cfg.flags??={}
 if(k==='adult'){cfg.adult=on;delete cfg.adultRequest;if(on)flags.rp=true}
 else if(k==='danger'){flags.danger=on?'call':'off';cfg.dangerVersion=(cfg.dangerVersion||0)+1}
 else if(k==='learn')flags.learn=on
 else if(k==='abuse'){cfg.abuse=on;if(on)flags.ai=true}
 else if(k==='late'){flags.late=on;cfg.editSeconds=on?cfg.editSeconds||300:0}
 else{
   toggle(cfg,k,on)
   if(k==='ai'){cfg.ai=on?'review':null;if(!on)cfg.abuse=false}
 }
 return status(cfg,k)===on
}
export async function command(ctx){
 const {db,j,m,actor,chat,tr,send,card}=ctx,{c,on,keys,all,state}=j.order,cfg=db.cfg(c)
 j.ttl='talk'
 if(rank(db,c,actor)!==6)return send(tr('Кнопками тут командует владелец. А ты командуй чайником.','Кнопками тут командує власник. А ти командуй чайником.','Only the owner runs my buttons. You can run the kettle.'))
 const list=k=>(status(cfg,k)?'✅ ':'○ ')+title(k,tr)
 const usable=orderKeys.filter(k=>!fixed.includes(k))
 if(state){
   const on=usable.filter(k=>status(cfg,k)),off=usable.filter(k=>!status(cfg,k)),block=l=>'<blockquote expandable>'+l.map(list).join('\n')+'</blockquote>'
   return send('<b>'+escape(cfg.title||tr('Настройки','Налаштування','Settings'))+'</b>\n'+tr('Включено','Увімкнено','On')+' · '+on.length+(on.length?'\n'+block(on):'')+'\n'+tr('Выключено','Вимкнено','Off')+' · '+off.length+(off.length?'\n'+block(off):'')+
     '\n'+tr('Скажи «выключи …» или «включи …», и я сделаю.','Скажи «вимкни …» або «увімкни …», і я зроблю.','Say “turn off …” or “turn on …” and I will do it.'),
     {parse_mode:'HTML',reply_markup:{inline_keyboard:[[{text:tr('⚙️ Открыть настройки','⚙️ Відкрити налаштування','⚙️ Open settings'),url:'https://t.me/'+ctx.env.BOT_USERNAME+'?start=chat_'+Math.abs(c)}]]}})
 }
 if(!keys.length)return send(all?tr('Всё разом не трону, это опасно. Скажи, что именно: «выключи тревоги и ИИ».','Все разом не чіпатиму, це небезпечно. Скажи, що саме: «вимкни тривоги і ШІ».','I will not switch everything at once. Name it: “turn off links and AI”.'):
   tr('Не поняла, что именно. Умею: ','Не зрозуміла, що саме. Умію: ','I did not get what exactly. I can switch: ')+usable.map(k=>title(k,tr).replace(/^\S+\s/,'')).join(', '))
 const menu=keys.filter(k=>fixed.includes(k)),work=keys.filter(k=>!fixed.includes(k)&&status(cfg,k)!==on),same=keys.filter(k=>!fixed.includes(k)&&status(cfg,k)===on)
 const notes=[]
 if(menu.length)notes.push(menu.map(k=>title(k,tr)).join(', ')+tr(': тут нет выключателя, это настраивается в меню.',': тут немає вимикача, це налаштовується в меню.',': no switch here, set it up in the menu.'))
 if(same.length)notes.push(same.map(k=>title(k,tr)).join(', ')+(on?tr(' и так включено.',' і так увімкнено.',' already on.'):tr(' и так выключено.',' і так вимкнено.',' already off.')))
 if(on&&work.includes('words')&&!cfg.policy?.rules?.length){work.splice(work.indexOf('words'),1);notes.push(tr('Запретные слова: список пуст, сначала добавь слова в меню.','Заборонені слова: список порожній, спершу додай слова в меню.','Blocked words: the list is empty, add words in the menu first.'))}
 if(!work.length)return send(notes.join('\n'))
 const head=on?tr('Включить?','Увімкнути?','Turn on?'):tr('Выключить?','Вимкнути?','Turn off?')
 const body=work.map(k=>'<b>'+title(k,tr)+'</b> · '+escape(about(k,tr))).join('\n')
 if(on&&work.includes('adult'))notes.push(tr('Только если всем в чате есть 18.','Лише якщо всім у чаті є 18.','Only if everyone here is 18 or older.'))
 if(!on&&work.includes('danger'))notes.push(tr('Я перестану замечать риск для детей.','Я перестану помічати ризик для дітей.','I will stop flagging child safety risks.'))
 return card(chat,'<b>'+head+'</b>\n<blockquote>'+body+'</blockquote>'+(chat>0?'💬 '+escape(cfg.title||String(c))+'\n':'')+notes.map(escape).join('\n'),{actor,order:{c,on,keys:work}},
   [[[tr('✅ Да','✅ Так','✅ Yes'),'yes'],[tr('Отмена','Скасувати','Cancel'),'skip']]],120,{parse_mode:'HTML'})
}
export async function carryOut(ctx,item,op,k){
 const {db,j,call,ack,actor,chat,tr}=ctx,{c,on,keys}=item.order
 if(rank(db,c,actor)!==6)return ack('⛔')
 await ack('✓')
 let text=tr('Ладно, не трогаю.','Гаразд, не чіпаю.','Okay, leaving it.')
 if(op==='yes'){
   const cfg=db.cfg(c),done=keys.filter(k=>apply(cfg,k,on)),failed=keys.filter(k=>!done.includes(k))
   db.save(c,cfg);if(keys.includes('danger'))db.del('quiet:'+c)
   text=(done.length?(on?tr('✅ Включила: ','✅ Увімкнула: ','✅ Turned on: '):tr('✅ Выключила: ','✅ Вимкнула: ','✅ Turned off: '))+done.map(k=>title(k,tr)).join(', '):'')+
     (failed.length?'\n'+tr('Не получилось: ','Не вийшло: ','Failed: ')+failed.map(k=>title(k,tr)).join(', '):'')
   const call1=on&&done.filter(k=>['spam','flood'].includes(k)&&cfg.policy?.[k]?.[2]==='review')
   if(call1?.length)text+='\n'+tr('Пока только зову команду. Наказание выбери в меню.','Поки лише кличу команду. Покарання обери в меню.','For now I only alert the team. Pick a punishment in the menu.')
 }
 db.del(k)
 return call('editMessageText',{chat_id:chat,message_id:item.card,text,reply_markup:{inline_keyboard:[]}})
}
