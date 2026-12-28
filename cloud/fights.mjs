import {screen} from './sieve.mjs'
import {enabled} from './features.mjs'
import {rank,allowed} from './ranks.mjs'
import {say} from './voice.mjs'
const now=()=>Math.floor(Date.now()/1000)
export function pair(db,m,cfg){
 if(!enabled(cfg,'fights')||m.forward_origin||m.quote||m.edited||m.sender_chat)return
 const a=m.from.id,r=m.reply_to_message,b=r?.from?.id
 if(!b||b===a||r.from.is_bot||r.sender_chat||r.chat?.id!==m.chat.id)return
 const key=['fight',m.chat.id,m.message_thread_id||0,Math.min(a,b),Math.max(a,b)].join(':')
 const active=db.get(key)?.end>now()
 if(screen(m)||active&&/ахах|хаха|😂|🤣|отстань|оставь|відчеп|припини|досить|хватит|прекрати|стоп|stop|лол|😆/iu.test(m.text||''))return {key,b}
}
export async function fight(ctx){
 const {db,j,m,chat,actor,send,review,member,card,tr,valid}=ctx
 const cfg=db.cfg(chat),{key,b}=j.pair
 if(!enabled(cfg,'fights'))return
 const ask=()=>review({action:'review',reason:tr('Ссора · нужна проверка','Сварка · потрібна перевірка','Argument · check needed')})
 if(!j.decision){
   const x=db.get(key),active=x?.end>now(),r=j.result
   if(!r||['attack','stop'].includes(r.reaction)&&r.confidence<.93){db.del(key);return ask()}
   if(r.reaction==='neutral')return
   if(r.reaction==='laugh'){if(active&&actor!==x.first)db.del(key);return}
   if(!active){
     if(r.reaction==='attack')db.set(key,{first:actor,second:b,end:now()+600,ids:{[actor]:m.message_id}})
     return
   }
   if(r.reaction==='stop'){if(actor===x.second&&!x.warned)x.stop=true;db.set(key,x);return}
   x.ids[actor]=m.message_id
   if(x.stop&&actor===x.first)j.decision=[actor]
   else if(!x.warned){
     if(actor===x.first){db.set(key,x);return}
     x.warned=true;x.end=now()+300;x.again={}
     db.set(key,x);j.decision=[]
   }else{
     x.again[actor]=true
     if(!x.again[b]){db.set(key,x);return}
     j.decision=[x.first,x.second]
   }
   j.fight=x
   if(j.decision.length)db.del(key)
   db.persist(j)
 }
 const x=j.fight
 if(!cfg.dest||!await valid(chat,cfg.dest,cfg.owner))return
 for(const id of [x.first,x.second]){
   const info=await member(chat,id)
   if(rank(db,chat,id)>=2||info.status!=='member'||info.user?.is_bot)return ask()
 }
 j.ttl='notice'
 if(!j.decision.length||x.stop)await send(say(db,j,'fights',tr))
 if(!cfg.fightAuto)return ask()
 if(!j.decision.length)return send(tr('Предупредила','Попередила','Warned')+' · '+x.first+' / '+x.second,{},cfg.dest)
 for(const [i,target] of j.decision.entries()){
   const id=-1000000000000-j.id*2-i
   if(db.exec('SELECT id FROM done WHERE id=? UNION ALL SELECT id FROM jobs WHERE id=?',id,id).length)continue
   await db.start({id,m:{chat:m.chat,from:{id:target},message_id:x.ids[target],date:m.date},sanction:{target,seconds:60*(i?cfg.secondMinutes||5:cfg.firstMinutes||15)}})
 }
}
export async function sanction({db,j,chat,m,moderate,card,tr}){
 const cfg=db.cfg(chat),{target,seconds}=j.sanction
 if(!cfg.fightAuto||!enabled(cfg,'fights')||rank(db,chat,target)>=2)return
 await moderate({c:chat,id:m.message_id,op:'mute',target,seconds,reason:tr('Ссора','Сварка','Argument')})
 if(!j.applied)return
 await card(cfg.dest,'⚡ '+target+' · '+seconds/60+' min',{undoFight:{c:chat,target,until:j.until}},[[[tr('ИИ ошибся','ШІ помилився','AI was wrong'),'undo']]],seconds)
}
export async function undoFight({db,j,chat,actor,member,ack,moderate},item,k){
 const {c,target,until}=item.undoFight
 if(db.cfg(c).dest!==chat||!await allowed(db,member,c,actor,'unmute',target))return ack('⛔')
 const a=await member(c,target)
 if(a.status!=='restricted'||a.until_date!==until||!db.get(k))return ack('⛔')
 db.del(k);await ack('✓')
 await moderate({c,target,by:actor,op:'unmute',reason:'⚡ ↩'})
}
