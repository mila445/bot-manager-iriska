import {escape} from './person.mjs'
import {working,journal,logRoom} from './journal.mjs'
import {link} from './reports.mjs'
const now=()=>Math.floor(Date.now()/1000)
export const mode=cfg=>cfg.flags?.danger||'call'
export function current(cfg,alert){
 return !alert||mode(cfg)===alert.mode&&(cfg.dangerVersion||0)===alert.version
}
export function dangerPanel(db,c,cfg,act,arg,tr,b){
 const labels={call:tr('Звать команду','Кликати команду','Alert staff'),
   quiet:tr('Тихо','Тихо','Quiet'),off:tr('Выключено','Вимкнено','Off')}
 if(act==='confirm')return {
   body:tr('Я перестану замечать такие сообщения. Жалобы участников останутся.',
     'Я перестану помічати такі повідомлення. Скарги залишаться.',
     'I will stop flagging these messages. Members can still report them.'),
   rows:[[b(tr('Да, выключить','Так, вимкнути','Yes, disable'),'danger.set.off',c,0,'danger')],
     [b(tr('Отмена','Скасувати','Cancel'),'danger')]]}
 if(act==='set'&&Object.hasOwn(labels,arg)&&mode(cfg)!==arg){
   ;(cfg.flags??={}).danger=arg
   cfg.dangerVersion=(cfg.dangerVersion||0)+1
   db.save(c,cfg);db.del('quiet:'+c)
 }
 return {rows:Object.entries(labels).map(([k,label])=>[b((mode(cfg)===k?'✓ ':'')+label,
   k==='off'?'danger.confirm':'danger.set.'+k,c,0,k==='off'?'danger':undefined)])}
}
// Share the same deduplication record for local detection, AI and edits.
export function claim(db,j,task){
 if(j.called||!task.id)return true
 const key='called:'+task.c,seen=db.get(key,[]).filter(x=>now()-x[2]<86400)
 if(seen.some(([id,who,at])=>id===task.id||j.minor&&who===task.target&&now()-at<600))return false
 seen.push([task.id,j.minor?task.target:0,now()])
 db.set(key,seen.slice(-100));j.called=true;db.persist(j)
 return true
}
export async function route(ctx,task,notify){
 const {db,j,chat:c,m}=ctx,cfg=db.cfg(c)
 const alert=j.alert??={mode:mode(cfg),version:cfg.dangerVersion||0}
 if(alert.mode==='off'||!current(cfg,alert)||!working(cfg)||!claim(db,j,task))return
 if(alert.mode==='call')return notify(ctx,task,{alert})
 const key='quiet:'+c,state=db.get(key,{next:0})
 if(j.deliver)return deliver(ctx)
 if(state.next>now()||state.job){
   state.count=(state.count||0)+1
   state.task=task
   if(!state.job){
     state.job=-6000000000000-j.id
     db.persist({id:state.job,alert,summary:true,started:true,m:{chat:m.chat,date:now(),from:{id:0}}},state.next-now())
   }
   db.set(key,state)
   await db.schedule(state.next)
   return
 }
 j.deliver={task,count:0}
 db.set(key,{next:now()+300})
 db.persist(j)
 return deliver(ctx)
}
export async function deliver(ctx){
 const {db,j,chat:c,tr,card,call}=ctx,cfg=db.cfg(c)
 if(!working(cfg)||!current(cfg,j.alert))return
 if(!j.deliver){
   const key='quiet:'+c,state=db.get(key)
   if(state?.job!==j.id)return
   j.deliver={task:state.task,count:state.count}
   db.set(key,{next:now()+300});db.persist(j)
 }
 const {task,count}=j.deliver
 if(task.revision!==(cfg.revision||0))return
 const owner=cfg.owner||(await call('getChatAdministrators',{chat_id:c})).find(a=>a.status==='creator')?.user?.id
 const title=tr('🚨 Риск для ребёнка','🚨 Ризик для дитини','🚨 Child safety risk')
 const text=title+' · '+escape(cfg.title||c)+' · '+escape(task.name||task.target)+'\n'+
   '<a href="'+link(c,task.id)+'">'+tr('Открыть сообщение','Відкрити повідомлення','Open message')+'</a>'+
   (count?'\n'+tr('и ещё ','і ще ','and ')+count+tr(' за пять минут',' за п’ять хвилин',' more in five minutes'):'')
 const buttons=[[[tr('Бан','Бан','Ban'),'ban'],[tr('Мут','Мут','Mute'),'mute'],[tr('Всё ок','Усе добре','OK'),'skip']]]
 const send=room=>card(room,text,{staff:true,alert:j.alert,actor:room>0?owner:undefined,task,minutes:cfg.reportMinutes||15,text},
   buttons,3600,{parse_mode:'HTML'})
 if(!current(db.cfg(c),j.alert))return
 if(owner&&!j.fallback){
   try{return await send(+owner)}catch(e){
     if(!e.permanent||![400,403].includes(e.code))throw e
     j.fallback=true;db.persist(j)
   }
 }
 if(logRoom(cfg))return journal(ctx,c,send)
}
