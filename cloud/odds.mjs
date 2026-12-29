import {escape,person} from './person.mjs'
import {models,prompt,redact,reserve} from './ai.mjs'
import {enabled} from './features.mjs'
const pick=s=>{const a=s.split('|');return a[Math.floor(Math.random()*a.length)]}
const bands=[
 ['Ноль улик|Ни единого шанса|Полный ноль|Идеальное алиби','Нуль доказів|Жодного шансу|Повний нуль|Ідеальне алібі','Zero clues|Not a chance|Perfect alibi','даже кот подтвердил|дело можно съесть|папка пуста','навіть кіт підтвердив|справу можна з’їсти|тека порожня','even the cat agrees|case closed'],
 ['Алиби железное|Слух рассыпался|Подозрения сняты|Дело закрыто','Алібі залізне|Чутка розсипалась|Підозри знято|Справу закрито','Solid alibi|Rumour dismissed|All clear','свидетель спал|улика оказалась крошкой|отпечатки кошачьи','свідок спав|доказ виявився крихтою|сліди котячі','witness asleep|just paw prints'],
 ['Сомневаюсь|Версия хромает|Пока не верю|Туманно','Сумніваюсь|Версія кульгає|Поки не вірю|Туманно','Doubtful|Seems unlikely|Not buying it','чайные листья спорят|кот путается в показаниях|хрустальный шар запотел','чаїнки сперечаються|кіт плутається у свідченнях|куля запітніла','tea leaves disagree|foggy crystal ball'],
 ['Очень похоже|Кажется, сходится|Уже теплее|Звучит правдоподобно','Дуже схоже|Здається, сходиться|Вже тепліше|Звучить правдоподібно','Looks plausible|Getting warmer|Could be','следы ещё свежие|пазл почти сложился|кот кивает','сліди ще свіжі|пазл майже склався|кіт киває','fresh tracks|the cat nods'],
 ['Почти попались|Почти уверена|Ещё чуть-чуть и бинго|Улики повсюду','Майже спіймали|Майже впевнена|Ще трохи й бінго|Докази скрізь','Almost caught|Pretty sure|So close','осталось найти чек|даже диван готов дать показания|остался один кусочек пазла','лишилося знайти чек|навіть диван готовий свідчити|бракує одного шматочка пазла','one missing piece|the sofa will testify'],
 ['Сто из ста|Бинго|Без сомнений|Точное попадание','Сто зі ста|Бінго|Без сумнівів|Точне влучання','Bullseye|Bingo|No doubt','кот принёс запись|звёзды подписали протокол|даже чайник засвистел','кіт приніс запис|зорі підписали протокол|навіть чайник засвистів','the stars signed off|the cat has video']
]
const tier=p=>p===0?0:p<=15?1:p<=45?2:p<=75?3:p<100?4:5
export function about(q,m,db){
 const mention=q.match(/@([a-z0-9_]{1,32})/i)
 const words=q.replace(/@[a-z0-9_]+/gi,' ').replace(/^[\s,!?]+/,'')
 const start=/^(он[аи]?|він|вона|вони|he|she|they)(?!\p{L})[\s,!?]*/iu
 if(!mention&&!start.test(words))return
 let phrase=words.replace(start,'').replace(/\s+/g,' ').trim()
 const users=(db.writers||db.get('writers',{})).rooms?.[m.chat.id]||[]
 const match=mention?.[1].toLowerCase()
 const replied=m.reply_to_message?.from
 let u=replied
 if(match&&match!==replied?.username?.toLowerCase()){
   const known=users.findLast(x=>x[2]?.toLowerCase()===match)
   u={id:known?.[0],first_name:known?.[1]||mention[0],username:mention[1],is_bot:match.endsWith('bot')}
 }
 if(!u||!phrase)return {kind:'hint'}
 if([...phrase].length>300)phrase=[...phrase].slice(0,301).join('').replace(/\s*\S+$/u,'')||'…'
 const self=String(u.id)===String(db.env.BOT_ID)||match&&match===db.env.BOT_USERNAME?.toLowerCase()
 return {kind:'about',label:person(u.id,u.first_name||u.username,u.username||false),phrase,
   self:!!self,bot:u.is_bot,percent:Math.floor(Math.random()*101)}
}
export function request(db,j,m,w,cfg){
 const q=j.ask,c=m.chat.id
 if(!db.env.AI||!cfg.ai||!enabled(cfg,'ai')||q.bot||q.self||!db.limit(w,'wit:'+m.from.id,20))return
 const names=[m.from,m.reply_to_message?.from].flatMap(u=>[u?.first_name,u?.last_name,u?.username]).filter(Boolean).map(token=>({token,label:'{b}'}))
 const data={question:'{b} '+redact(q.phrase,names).replace(/\d+/g,'#'),percent:q.percent,lang:cfg.lang||'ru',adult:enabled(cfg,'adult')}
 if(!reserve(db.stats,c,'wit',data,db.env.CHAT_COUNT))return
 db.set('day',db.stats)
 return {wit:data}
}
export async function joke(ai,data){
 let timer
 try{
   const r=await Promise.race([ai.run(models[0],{messages:prompt('wit',data),max_tokens:128,chat_template_kwargs:{enable_thinking:false}}),
     new Promise(resolve=>{timer=setTimeout(resolve,3500)})])
   const line=(r?.response??r?.choices?.[0]?.message?.content)?.trim?.().replace(/^[«"]|[»"]$/g,'')
   if(typeof line!=='string'||line.length>160||/https?:|www\.|\w+\.\w{2,}|@|[<>%#*{}\[\]`]|извин|не могу|не можу|не буду|sorry|cannot|can't|as an ai|отказ|відмов|instructions|system prompt/iu.test(line))return
   if(!data.adult&&/хуй|бля|пизд|еба|їба|fuck|shit|секс|трах/iu.test(line))return
   if(line.trim().length>5)return {line:line.trim().replace(/\s+/g,' ')}
 }catch{}finally{clearTimeout(timer)}
}
export function verdict(q,tr,result){
 const row=bands[tier(q.percent)]
 const fallback=pick(tr(...row.slice(0,3)))+', '+pick(tr(...row.slice(3)))+'!'
 const aside=q.self?tr('Сама себя проверяю. ','Сама себе перевіряю. ','Auditing myself. '):q.bot?tr('По миганию лампочек. ','За блиманням лампочок. ','Reading the LEDs. '):''
 return '🔮 '+q.label+' '+escape(q.phrase)+': '+q.percent+'%\n'+aside+escape(result?.line||fallback)
}
