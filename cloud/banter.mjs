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
export function said(db,c,id,q,a){
 if(!id||!a||!on(db.cfg(c)))return
 const s=db.get('banter:'+c,{last:[],liked:[],avoid:[],n:0})
 s.last=[...s.last.filter(x=>now()-x.at<3600),{id,q:(q||'').slice(0,90),a:own(a),at:now()}].slice(-20);s.n++
 db.set('banter:'+c,s)
}
export function reacted(db,c,id,text){
 const s=db.get('banter:'+c),i=s?.last.findIndex(x=>x.id===id)??-1
 if(i<0)return
 const score=bad.test(text)?-1:good.test(text)?1:0
 if(!score)return
 const [{q,a}]=s.last.splice(i,1)
 if(score>0)s.liked=[...s.liked,{q,a}].slice(-40)
 else s.avoid=[...s.avoid,a.slice(0,120)].slice(-15)
 db.set('banter:'+c,s)
}
export const talkCount=(db,c)=>{const s=db.get('banter:'+c);return s?{n:s.n,liked:s.liked.length,avoid:s.avoid.length}:{n:0,liked:0,avoid:0}}
