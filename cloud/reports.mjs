import {rank,allowed} from './ranks.mjs'
import {escape} from './menu.mjs'
export const link=(c,id)=>'https://t.me/c/'+String(c).replace(/^-100/,'').replace(/^-/,'')+'/'+id
const ticket=(c,id)=>'report:'+c+':'+id
const now=()=>Math.floor(Date.now()/1000)
export function register(db,action,cfg){
 const {m,id}=action,r=m.reply_to_message,c=m.chat.id,u=m.from.id
 const key='reports:'+c+':'+u,times=db.get(key,[]).filter(t=>now()-t<3600)
 if(times.length>=2)return false
 db.set(key,[...times,now()])
 const k=ticket(c,r.message_id),old=db.get(k)
 const item=old?.end>now()&&old.room===cfg.dest?old:{first:id,room:cfg.dest,users:[],end:now()+86400,
   task:{c,target:r.from.id,id:r.message_id,revision:cfg.revision||0,logged:true},quiet:u===r.from.id||r.from.is_bot||rank(db,c,r.from.id,cfg)>=2}
 if(item.done)return false
 item.users.push(u);db.set(k,item)
 action.report=k
 return true
}
const title=(x,tr)=>tr('🚩 Жалоба','🚩 Скарга','🚩 Report')+' × '+x.users.length+'\n'+tr('На','На','Against')+' '+x.task.target+' · '+tr('От','Від','From')+' '+x.users.slice(0,30).join(', ')+'\n'+link(x.task.c,x.task.id)+(x.viewer?'\n'+tr('Смотрит','Переглядає','Reviewing')+' · '+x.viewer:'')
export async function report({db,j,m,chat,call,send,remove,valid,card,tr}){
 const k=j.report,x=db.get(k),cfg=db.cfg(chat)
 if(!x||x.done||cfg.dest!==x.room||!await valid(chat,x.room,cfg.owner))return
 j.ttl='keep'
 await remove(chat,[m.message_id])
 if(j.id!==x.first){
   if(x.mid&&!x.claim)await call('editMessageText',{chat_id:x.room,message_id:x.mid,text:title(db.get(k),tr),reply_markup:x.markup})
   return
 }
 const staff={...cfg.ranks}
 if(db.env.OWNER_ID&&!cfg.resigned)staff[db.env.OWNER_ID]={n:6,name:cfg.creatorName||'👑'}
 const names=Object.entries(staff).filter(([,v])=>v.n>=2).sort((a,b)=>b[1].n-a[1].n).slice(0,20)
 if(!x.quiet&&names.length){
   j.tags??=names.map(([id,v])=>'<a href="tg://user?id='+id+'">'+escape(v.name||id)+'</a>').join(' ')
   const r=await send('🚩 '+j.tags,{parse_mode:'HTML',reply_parameters:{message_id:x.task.id,allow_sending_without_reply:true}})
   j.tag=r.message_id
 }
 try{await call('forwardMessage',{chat_id:x.room,from_chat_id:chat,message_id:x.task.id})}
 catch(e){if(!e.permanent)throw e}
 const minutes=cfg.reportMinutes||15
 await card(x.room,title(db.get(k),tr),{report:k,task:x.task,minutes},[
   [[tr('👀 Смотрю','👀 Дивлюсь','👀 Looking'),'view'],[tr('Мут ','Мут ','Mute ')+minutes+' min','mute']],
   [[tr('Варн','Попередження','Warn'),'warn'],[tr('Бан','Бан','Ban'),'ban'],[tr('✅ Всё ок','✅ Усе добре','✅ OK'),'skip']]],86400)
 const saved=db.get('card:'+j.token)
 db.set(k,{...db.get(k),mid:saved.card,markup:j.markup,tag:j.tag})
}
export async function decide({db,j,actor,m,call,member,ack,moderate,remove,tr,valid},item,op){
 const k=item.report,{c,target}=item.task,cfg=db.cfg(c)
 if(!await allowed(db,member,c,actor,op,target)||!await valid(c,item.room,cfg.owner)||db.cfg(c).dest!==item.room||(cfg.revision||0)!==item.task.revision)return ack('⛔')
 const x=db.get(k)
 if(!x||x.mid!==m.message_id||x.done||x.claim&&x.claim!==j.id)return ack('⛔')
 const name=(m.from.first_name||String(actor)).replaceAll('@','')
 const edit=(text,markup)=>call('editMessageText',{chat_id:item.room,message_id:x.mid,text,reply_markup:markup})
 if(op==='view'){
   x.viewer=name;db.set(k,x)
   await ack('✓')
   if(!db.get(k)?.claim)return edit(title(x,tr),x.markup)
   return
 }
 x.claim=j.id;db.set(k,x)
 await ack('✓')
 if(op!=='skip'){
   await moderate({...item.task,op,seconds:op==='mute'?item.minutes*60:0,by:actor,reason:tr('Жалоба','Скарга','Report')+' · '+link(c,item.task.id)})
   if(!j.applied){delete x.claim;db.set(k,x);return}
 }
 const result={skip:'✅',ban:tr('Бан','Бан','Ban'),mute:tr('Мут','Мут','Mute')+' '+item.minutes+' min',warn:tr('Варн','Попередження','Warn')}[op]
 await edit(title(x,tr)+'\n'+result+' · '+name,{inline_keyboard:[]})
 if(x.tag)await remove(c,[x.tag])
 db.set(k,{...x,done:true})
 db.del('card:'+m.data.split(':')[1])
}
