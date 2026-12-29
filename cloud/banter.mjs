// Учится болтать: запоминает ответы, на которые засмеялись, и больше так не шутит, если не зашло.
// Отвечает по-прежнему, только когда позвали по имени. Ответ на её реплику – лишь оценка, не повод говорить.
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
// Первое слово предложения – не имя: свои шутки не портим.
const own=a=>redact(a.replace(/(^|[.!?…]\s+)(\p{Lu})/gu,(_,x,l)=>x+l.toLowerCase())).slice(0,200)
// Разговор с этим же человеком за последние полчаса: без него она отвечала как впервые.
export const dialog=(db,c,u)=>(db.get('banter:'+c)?.last||[]).filter(x=>x.u===u&&now()-x.at<1800).slice(-4).map(x=>({person:x.q,you:x.raw||x.a}))
export function said(db,c,id,q,a,u){
 if(!id||!a)return
 const s=db.get('banter:'+c,{last:[],liked:[],avoid:[],n:0})
 s.last=[...s.last.filter(x=>now()-x.at<3600),{id,q:(q||'').slice(0,200),a:own(a),raw:a.slice(0,200),u,at:now()}].slice(-30);s.n++
 db.set('banter:'+c,s)
}
export function reacted(db,c,id,text){
 const s=db.get('banter:'+c),i=s?.last.findIndex(x=>x.id===id&&!x.rated)??-1
 if(i<0||!on(db.cfg(c)))return
 const score=bad.test(text)?-1:good.test(text)?1:0
 if(!score)return
 const {q,a}=s.last[i];s.last[i].rated=true
 if(score>0)s.liked=[...s.liked,{q:redact(q),a}].slice(-40)
 else s.avoid=[...s.avoid,a.slice(0,120)].slice(-15)
 db.set('banter:'+c,s)
}
export const talkCount=(db,c)=>{const s=db.get('banter:'+c);return s?{n:s.n,liked:s.liked.length,avoid:s.avoid.length}:{n:0,liked:0,avoid:0}}
// Кто создатель – отвечает код, а не ИИ: модель иногда подыгрывала самозванцам.
const who=/(?:кто|хто|who).{0,20}(?:тебя|тебе|твой|твоя|твій|you|your).{0,20}(?:созда|сдела|придума|написа|створ|зроби|вигада|творец|творець|автор|папа|тато|батько|хозяин|господар|made|creat|father)|(?:кто|хто) (?:твой |твій )?(?:создатель|творец|творець)/iu
const claim=/(?:я|это я|це я)(?!\p{L}).{0,25}(?:твой|твоя|твій|тебя|тебе).{0,20}(?:создател|создал|сделал|придумал|творец|творець|створи|зроби|хозяин|господар|папа|тато|батько)|i(?:'m| am| made| created).{0,12}you(?:r creator)?/iu
export const lineage=(t,mine)=>who.test(t)?'who':!mine&&claim.test(t)?'claim':null
const lines={
 who:['Меня создал {c}. Руки золотые, терпение железное.|Мой создатель – {c}. Все претензии к нему, все комплименты мне.|{c} меня собрал. С первого раза и без инструкции, почти.|Создатель у меня один: {c}. Второго такого не выпускают.',
  'Мене створив {c}. Руки золоті, терпіння залізне.|Мій творець – {c}. Усі претензії до нього, усі компліменти мені.|{c} мене зібрав. З першого разу й без інструкції, майже.|Творець у мене один: {c}. Другого такого не випускають.',
  '{c} made me. Golden hands, iron patience.|My creator is {c}. Complaints go there, compliments come to me.'],
 claim:['Мой создатель – {c}, и это не ты. Но попытка засчитана.|Ага, а я балерина. Создатель у меня один: {c}.|Документы покажи. В моих записано: {c}.|Самозванцев складываю в угол. Меня создал {c}.',
  'Мій творець – {c}, і це не ти. Але спробу зараховано.|Ага, а я балерина. Творець у мене один: {c}.|Документи покажи. У моїх записано: {c}.|Самозванців складаю в куток. Мене створив {c}.',
  'My creator is {c}, not you. Nice try though.|Sure, and I am a ballerina. My only creator is {c}.'],
 mine:['Ты меня создал! Проверяешь, помню ли? Помню, люблю, горжусь ❤️|Ты и есть мой создатель. Такое не забывают ❤️','Ти мене створив! Перевіряєш, чи пам’ятаю? Пам’ятаю, люблю, пишаюся ❤️|Ти і є мій творець. Таке не забувають ❤️','You made me! Of course I remember ❤️']}
export function kin({db,j,chat,actor,tr,mine}){
 const list=tr(...lines[mine?'mine':j.lineage]).split('|'),name=db.cfg(chat).creatorName||tr('мой создатель','мій творець','my creator')
 return (j.line??=list[Math.floor(Math.random()*list.length)]).replace(/\{c\}/g,()=>name)
}
