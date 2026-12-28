import {identity} from './journal.mjs'
import {rank,allowed} from './ranks.mjs'
import {callStaff} from './calls.mjs'
export const link=(c,id)=>'https://t.me/c/'+String(c).replace(/^-100/,'').replace(/^-/,'')+'/'+id
const ticket=(c,id)=>'report:'+c+':'+id
const now=()=>Math.floor(Date.now()/1000)
export function register(db,action,cfg){
 const {m,id}=action,r=m.reply_to_message,c=m.chat.id,u=m.from.id
 const key='reports:'+c+':'+u,times=db.get(key,[]).filter(t=>now()-t<3600)
 if(times.length>=2)return false
 db.set(key,[...times,now()])
 const k=ticket(c,r.message_id),old=db.get(k)
 const item=old?.end>now()&&old.room===c?old:{first:id,room:c,users:[],end:now()+3600,
   task:{c,target:r.from.id,id:r.message_id,revision:cfg.revision||0,name:r.from.first_name,logged:false},quiet:u===r.from.id||r.from.is_bot||
     rank(db,c,r.from.id,cfg)>=2}
 if(item.done)return false
 item.users.push(identity(cfg,u,m.from.first_name));db.set(k,item)
 action.report=k
 return true
}
export async function report(ctx){
 const {db,j,m,chat,send,remove,tr}=ctx,x=db.get(j.report)
 await remove(chat,[m.message_id])
 if(!x||x.first!==j.id)return
 if(x.quiet){
   j.ttl='notice'
   return send(tr('Приняла','Прийняла','Got it'))
 }
 const reason=tr('Жалоба','Скарга','Report')
 return callStaff(ctx,{...x.task,reason},{report:j.report})
}
