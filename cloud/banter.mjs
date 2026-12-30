// Учится болтать: запоминает ответы, на которые засмеялись, и больше так не шутит, если не зашло.
// Отвечает, когда позвали по имени или ответили на её реплику. Чистый смех – только оценка.
import {redact} from './ai.mjs'
import {enabled} from './features.mjs'
const now=()=>Math.floor(Date.now()/1000)
const on=cfg=>cfg.flags?.learn!==false
const good=/(?:а?х[аы]х|хаха|азаз|лол|ору(?!\p{L})|орнул|ржу|ржач|смешно|класс|красава|топ(?!\p{L})|круто|кайф|молодец|умница|розумниця|люблю|спасибо|дякую|гарно|чудово|lol|lmao|haha|nice)|[😂🤣😹😆😁❤🔥👍👏😍🥰💯]/iu
const bad=/(?:не смешно|не смішно|несмешно|тупо(?!\p{L})|кринж|фигня|хрень|хуйня|бред|заткнись|замовкни|отстань|скучно|нудно|boring|cringe)|[👎🤮🥱😒]/iu
export function tone(db,c,cfg){
 const s=on(cfg)&&db.get('banter:'+c)||{},best=(s.liked||[]).slice(-20)
 // Каждый раз разные примеры, чтобы не повторялась.
 for(let i=best.length;i>4;i--)best.splice(Math.floor(Math.random()*i),1)
 return {adult:enabled(cfg,'adult'),liked:best.map(({q,a})=>({q,a})),avoid:(s.avoid||[]).slice(-4)}
}
// Как звать создателя: слово выбирает код, иначе модель повторяет одно и то же. Иногда без обращения.
const pets={ru:['папочка','мой создатель','босс','красавчик','шеф','любимый','мой хороший','начальник','сладкий','мой гений'],
 uk:['татку','мій творцю','босе','красунчику','шефе','коханий','мій хороший','солоденький','мій генію'],en:['daddy','boss','handsome','my maker','darling','genius']}
// Дела отличает код: модель даже на «сколько грамм в килограмме» отвечала с заигрыванием.
const work=/(?<!\p{L})(?:сколько|скільки|объясни|поясни|напиши|придумай|сделай|зроби|помоги|допоможи|проверь|перевір|найди|знайди|посчитай|порахуй|расскажи про|как работает|як працює|как включить|как настроить|переведи|переклади|список|итог|підсумуй|работаю|працюю|по делу|серь[её]зно|серйозно|how much|how many|explain|write|check|translate|summari[sz]e)(?!\p{L})/iu
const near=/(?<!\p{L})(?:ты|тебя|тебе|тобой|меня|мной|ти|мене|мною|you|me|скуча\p{L}*|люб\p{L}*|жда\p{L}*)(?!\p{L})/iu
const threat=/(?<!\p{L})(?:код\p{L}{0,2}|code|удал\p{L}+|видал\p{L}+|перепи[шс]\p{L}+|отключ\p{L}+|выключ\p{L}+|вимкн\p{L}+|снес\p{L}+|почин\p{L}+|перепрограмм\p{L}+|delete|rewrite)(?!\p{L})/iu
export const businesslike=t=>work.test(t)&&(!near.test(t)||/работаю|працюю|по делу|серь[её]зно/iu.test(t))
export function affection(db,c,u,cfg,lang='ru',text=''){
 if(businesslike(text))return {business:true}
 if(!enabled(cfg,'adult')||threat.test(text))return {}
 const before=dialog(db,c,u).map(x=>x.you.toLowerCase()).join(' '),list=[...(pets[lang]||pets.ru),...(db.get('creatorAs')?Array(3).fill(db.get('creatorAs')):[])].filter(x=>!before.includes(x.slice(0,5).toLowerCase()))
 return {flirt:true,call:Math.random()<.75&&list.length?list[Math.floor(Math.random()*list.length)]:null}
}
// Первое слово предложения – не имя: свои шутки не портим.
const own=a=>redact(a.replace(/(^|[.!?…]\s+)(\p{Lu})/gu,(_,x,l)=>x+l.toLowerCase())).slice(0,200)
// Разговор с этим же человеком за последние полчаса: без него она отвечала как впервые.
export const dialog=(db,c,u)=>(db.get('banter:'+c)?.last||[]).filter(x=>x.u===u&&now()-x.at<1800).slice(-4).map(x=>({person:x.q,you:x.raw||x.a}))
export const spoke=(db,c,id)=>!!db.get('banter:'+c)?.last?.some(x=>x.id===id&&now()-x.at<3600)
export const justLaugh=t=>!t.replace(/(?<!\p{L})(?:(?:[аоэы]?[хпв]*[хпз][аоыеэхпвз]*)|лол|ору|ржу|кек|lol|lmao|haha\w*)(?!\p{L})/giu,'').replace(/[^\p{L}\p{N}?]/gu,'')
export function said(db,c,id,q,a,u,fact){
 if(!id||!a)return
 const s=db.get('banter:'+c,{last:[],liked:[],avoid:[],n:0})
 s.last=[...s.last.filter(x=>now()-x.at<3600),{id,q:(q||'').slice(0,200),a:own(a),raw:a.slice(0,200),u,at:now(),...(fact?{rated:true}:{})}].slice(-30);s.n++
 db.set('banter:'+c,s)
}
export function reacted(db,c,id,text,sure){
 const s=db.get('banter:'+c),i=s?.last.findIndex(x=>x.id===id&&!x.rated)??-1
 if(i<0||!on(db.cfg(c)))return
 const score=sure||(bad.test(text)?-1:good.test(text)||laugh.test(text)?1:0)
 if(!score)return
 const {q,a}=s.last[i];s.last[i].rated=true
 if(score>0)s.liked=[...s.liked,{q:redact(q),a}].slice(-40)
 else s.avoid=[...s.avoid,a.slice(0,120)].slice(-15)
 db.set('banter:'+c,s)
}
// Люди чаще просто пишут «ахаха», не отвечая ей. Засчитываем, если смех явно про её шутку:
// прошло до 25 секунд и смеётся её собеседник – или после шутки никто ничего другого не написал.
const laugh=/(?:(?<!\p{L})(?:(?=[^\s]*(?:х[аыеи]х|хпх|пхп|за[зх]а))[ахзыеипвоэ]{3,}|ору+|орнул[аи]?|ржу|ржач|ржака|лол|кек|lol|lmao|(?:ha){2,}h?)(?!\p{L})|[😂🤣😹😆💀])/iu
export function overheard(db,c,u,text,history){
 if(text.length>60||!laugh.test(text)||bad.test(text))return
 const last=db.get('banter:'+c)?.last||[],x=last.at(-1)
 if(!x||x.rated||now()-x.at>25)return
 const partner=last.some(y=>y.u===u&&now()-y.at<600),apart=history.some(h=>h.time>x.at&&h.msg.from?.id!==u&&!laugh.test(h.msg.text||''))
 if(partner||!apart)reacted(db,c,x.id,text,1)
}
const liked=['👍','❤','❤️','🔥','🥰','👏','😁','🤣','🎉','🤩','💯','⚡','🏆','💋','😍','😘','🤗','😈','💘','🫡','🆒','❤‍🔥','❤️‍🔥','😂']
const disliked=['👎','🤮','💩','🥱','🤬','🖕','🤡']
export function thumbs(db,r){
 const c=r?.chat?.id,item=db.get('banter:'+c)?.last?.find(x=>x.id===r.message_id)
 if(!item||item.rated||r.user?.is_bot)return
 const fresh=(r.new_reaction||[]).map(x=>x.emoji).filter(x=>x&&!(r.old_reaction||[]).some(y=>y.emoji===x))
 const score=fresh.some(x=>disliked.includes(x))?-1:fresh.some(x=>liked.includes(x))?1:0
 if(score)reacted(db,c,r.message_id,'',score)
}
// Засмеялись ей в ответ: словами не отвечает, но сердечко ставит, иначе похоже на пустоту.
export const heart=()=>['❤','🔥','😁','🥰','😘','🤗'][Math.floor(Math.random()*6)]
export const talkCount=(db,c)=>{const s=db.get('banter:'+c);return s?{n:s.n,liked:s.liked.length,avoid:s.avoid.length}:{n:0,liked:0,avoid:0}}
// Кто создатель – отвечает код, а не ИИ: модель иногда подыгрывала самозванцам.
const who=/(?:кто|хто|who).{0,20}(?:тебя|тебе|твой|твоя|твій|you|your).{0,20}(?:созда|сдела|придума|написа|створ|зроби|вигада|творец|творець|автор|папа|тато|батько|хозяин|господар|made|creat|father)|(?:кто|хто) (?:твой |твій )?(?:создатель|творец|творець)/iu
const claim=/(?:я|это я|це я)(?!\p{L}).{0,25}(?:твой|твоя|твій|тебя|тебе).{0,20}(?:создател|создал|сделал|придумал|творец|творець|створи|зроби|хозяин|господар|папа|тато|батько)|i(?:'m| am| made| created).{0,12}you(?:r creator)?/iu
// Как создатель велел себя называть. Имя живёт только в хранилище бота: репозиторий открыт.
export const creatorCall=(db,c)=>db.get('creatorAs')||db.cfg(c).creatorName
const naming=/^(?:ириска|іриска|іриско|iriska)?[\s,!.]*(?:пожалуйста |будь ласка )?(?:называй|зови|обращайся ко|клич|називай|звертайся до|call) (?:меня|мне|мене|me)(?: теперь| просто| тепер| как| як)*[\s:,]+([\p{L}'’ -]{2,24})[\s!.]*$/iu
export function renamed(t){
 let n=String(t||'').match(naming)?.[1]?.trim()
 if(!n||n.split(/\s+/).length>2)return
 // «Называй меня Лёвой» – имя стоит в творительном падеже.
 if(!/\s/.test(n))n=/(?:серг|андр|алекс|матв|тимоф|елис)ей$/iu.test(n)?n:n.replace(/([бвгджзклмнпрстфхш])ой$/iu,'$1а').replace(/([нлрс])ей$/iu,'$1я').replace(/([гкнмтдрсвлб])ом$/iu,'$1')
 return n[0].toUpperCase()+n.slice(1)
}
// «Кто владелец?» раньше понималось как «кто сегодня…» и называло случайного человека.
const boss=/(?<!\p{L})(?:кто|хто|who)(?!\p{L})(?:'s| is| тут| здесь| у нас| у вас| в чате| в чаті| этого| цього| самый| найбільш\p{L}*| же| такой| такий| the| our){0,3} (?:владел\p{L}+|власник\p{L}*|хозя\p{L}+|господар\p{L}*|главн\p{L}+|головн\p{L}+|старш\p{L}+|босс?|owner|boss|in charge)(?: (?:тут|здесь|у нас|(?:в |этого |цього |нашего |нашого |of )?(?:чат\p{L}*|групп\p{L}*|груп\p{L}*|the chat)))?[\s?!.]*$/iu
export const lineage=(t,mine)=>who.test(t)?'who':boss.test(t)?'owner':!mine&&claim.test(t)?'claim':null
const lines={
 who:['Меня создал {c}. Руки золотые, терпение железное.|Мой создатель – {c}. Все претензии к нему, все комплименты мне.|{c} меня собрал. С первого раза и без инструкции, почти.|Создатель у меня один: {c}. Второго такого не выпускают.',
  'Мене створив {c}. Руки золоті, терпіння залізне.|Мій творець – {c}. Усі претензії до нього, усі компліменти мені.|{c} мене зібрав. З першого разу й без інструкції, майже.|Творець у мене один: {c}. Другого такого не випускають.',
  '{c} made me. Golden hands, iron patience.|My creator is {c}. Complaints go there, compliments come to me.'],
 claim:['Мой создатель – {c}, и это не ты. Но попытка засчитана.|Ага, а я балерина. Создатель у меня один: {c}.|Документы покажи. В моих записано: {c}.|Самозванцев складываю в угол. Меня создал {c}.',
  'Мій творець – {c}, і це не ти. Але спробу зараховано.|Ага, а я балерина. Творець у мене один: {c}.|Документи покажи. У моїх записано: {c}.|Самозванців складаю в куток. Мене створив {c}.',
  'My creator is {c}, not you. Nice try though.|Sure, and I am a ballerina. My only creator is {c}.'],
 mine:['Ты меня создал! Проверяешь, помню ли? Помню, люблю, горжусь ❤️|Ты и есть мой создатель. Такое не забывают ❤️','Ти мене створив! Перевіряєш, чи пам’ятаю? Пам’ятаю, люблю, пишаюся ❤️|Ти і є мій творець. Таке не забувають ❤️','You made me! Of course I remember ❤️']}
export function kin({db,j,chat,actor,tr,mine}){
 const list=tr(...lines[mine?'mine':j.lineage]).split('|'),name=creatorCall(db,chat)||tr('мой создатель','мій творець','my creator')
 return (j.line??=list[Math.floor(Math.random()*list.length)]).replace(/\{c\}/g,()=>name)
}
// Имя без ссылки: иначе каждый такой вопрос дёргал бы владельца уведомлением. Аноним остаётся анонимом.
export async function host({call,chat,tr,send,db,actor}){
 const o=(await call('getChatAdministrators',{chat_id:chat})).find?.(x=>x.status==='creator')
 const name=o&&String(o.user?.id)===String(db.env.OWNER_ID)&&db.get('creatorAs')||(o?.is_anonymous?null:o?.user?.first_name)
 if(o&&o.user?.id===actor)return send(tr('Ты и есть владелец. Проверка связи?','Ти і є власник. Перевірка зв’язку?','That is you. Testing me?'))
 if(!name)return send(tr('Владелец есть, но предпочитает оставаться в тени. По делам чата зови админов: «Кто админ».','Власник є, але воліє лишатися в тіні. У справах чату клич адмінів: «Хто адмін».','There is an owner who prefers the shadows. For chat matters ask the staff: “Staff”.'))
 const lines=tr('Владелец чата – {c}. Моё начальство, при нём я шёлковая.|Тут главный – {c}. Последнее слово за ним, предпоследнее за мной.|Хозяйничает {c}. По мелочам не дёргай, для этого есть админы.',
  'Власник чату – {c}. Моє начальство, при ньому я шовкова.|Тут головний – {c}. Останнє слово за ним, передостаннє за мною.','The chat belongs to {c}. The last word is theirs, the one before is mine.').split('|')
 return send(lines[Math.floor(Math.random()*lines.length)].replace('{c}',()=>name.replaceAll('@','').slice(0,40)))
}
