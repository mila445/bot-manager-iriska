import {learn} from './lessons.mjs'
import {claim,current} from './danger.mjs'
import {icon} from './style.mjs'
import {person} from './person.mjs'
import {allowed} from './ranks.mjs'
import {escape} from './menu.mjs'
import {working} from './journal.mjs'
const now=()=>Math.floor(Date.now()/1000)
async function tags({db,call,chat},cfg){
 const staff={...cfg.ranks}
 if(!cfg.migrated&&!cfg.ranks){
   for(const {user} of await call('getChatAdministrators',{chat_id:chat})){
     if(user?.id&&!user.is_bot&&!staff[user.id])staff[user.id]={n:2,name:user.first_name}
   }
 }
 const owner=db.env.OWNER_ID
 if(owner&&!cfg.resigned)staff[owner]={n:6,name:cfg.creatorName||staff[owner]?.name||'👑'}
 else delete staff[owner]
 return Object.entries(staff).filter(([,v])=>v.n>=2).sort((a,b)=>b[1].n-a[1].n).slice(0,20)
   .map(([id,v])=>person(id,(v.name||id).slice(0,50))).join(', ')
}
export async function callStaff(ctx,task,options={}){
 const {db,j,chat,tr,card}=ctx,cfg=db.cfg(chat)
 if(!working(cfg))return
 const human=!!options.report,minutes=cfg.reportMinutes||15
 if(!human&&!claim(db,j,task))return
 if(!human&&!j.minor&&j.mention===undefined){
   const key='calls:'+chat,state=db.get(key,{at:[],tag:0})
   state.at=state.at.filter(x=>now()-x<600)
   if(state.at.length>=5)return
   state.at.push(now())
   j.mention=now()-state.tag>=120
   if(j.mention)state.tag=now()
   db.set(key,state)
 }
 const flag=icon(db,'report')+tr(' Жалоба',' Скарга',' Report')
 const urgent=tr('🚨 СРОЧНО · риск для ребёнка','🚨 ТЕРМІНОВО · ризик для дитини','🚨 URGENT · child safety')
 const title=human?flag+tr(' · нарушитель: ',' · порушник: ',' · reported: ') +person(task.target,task.name):
   j.minor?urgent:tr('🔎 Глянь','🔎 На перевірку','🔎 Check this')+' · '+task.reason
 const mention=human||j.minor||j.mention?await tags(ctx,cfg):''
 const text=(human?title:escape(title))+(mention?'\n'+mention:'')
 const view=[tr('👀 Смотрю','👀 Дивлюсь','👀 Looking'),'view']
 const skip=[tr('✅ Всё ок','✅ Усе добре','✅ OK'),'skip']
 const mute=[tr('Мут ','Мут ','Mute ')+minutes+tr(' мин',' хв',' min'),'mute']
 const ban=[tr('Бан','Бан','Ban'),human?'ban':'ask']
 let rows=[[view,skip]]
 if(options.vision)rows.push([[tr('Запретить','Заборонити','Block'),'porn'],[tr('Разрешить','Дозволити','Allow'),'safe']])
 else if(task.target){
   rows=task.channel?[[view,ban,skip]]:[[view,mute],[[tr('Пред','Пред','Warn'),'warn'],ban,skip]]
   if(!human)rows.push([[tr('Удалить','Видалити','Delete'),'delete']])
 }
 if(j.type==='mod'&&j.sample)rows.push([[tr('ИИ ошибся','ШІ помилився','AI was wrong'),'wrong']])
 j.ttl='keep'
 const extra={parse_mode:'HTML'}
 if(task.id>0)extra.reply_parameters={message_id:task.id,allow_sending_without_reply:true}
 await card(chat,text,{staff:true,...options,text,task:{...task,logged:false},minutes,sample:j.sample,lesson:j.lesson||(j.type==='mod'&&j.sample&&!j.minor?{x:j.sample}:undefined)},rows,3600,extra)
}
export async function decide(ctx,item,op,k){
 const {db,j,actor,call,member,ack,moderate,remove,tr,m,card}=ctx
 const {c,target,id}=item.task,cfg=db.cfg(c)
 const deny=()=>ack(tr('Это кнопки для админов','Це кнопки для адмінів','These buttons are for moderators'))
 if(!current(cfg,item.alert)||!working(cfg)||(cfg.revision||0)!==item.task.revision||cfg.policy?.except?.includes(target))return deny()
 const right=['safe','porn','view','skip','wrong'].includes(op)?'view':['ask','yes'].includes(op)?'ban':op
 if(!await allowed(db,member,c,actor,right,right==='view'?0:target)||!current(db.cfg(c),item.alert))return deny()
 const x=db.get(k)
 if(!x||x.claim&&x.claim!==j.id||x.actor&&x.actor!==actor)return deny()
 const name=(m.from.first_name||cfg.ranks?.[actor]?.name||String(actor)).replaceAll('@','')
 const edit=(text,markup)=>call('editMessageText',{chat_id:item.room,message_id:item.card,text,parse_mode:'HTML',reply_markup:markup})
 if(op==='view'){
   await ack('✓')
   if(!db.get(k)?.claim)return edit(item.text+'\n'+tr('Смотрит','Переглядає','Reviewing')+': '+escape(name),item.markup)
   return
 }
 x.claim=j.id;db.set(k,x)
 await ack('✓')
 if(op==='ask'){
   await card(c,tr('Подтвердить бан?','Підтвердити бан?','Confirm ban?'),{staff:true,section:item.section,alert:item.alert,actor,task:{...item.task,lesson:item.lesson},lesson:item.lesson,original:item.card},
    [[[tr('Забанить','Забанити','Ban'),'yes'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
 }else if(op==='wrong'){
   db.save(c,{...cfg,feedback:[...(cfg.feedback||[]),item.sample].slice(-20)})
 }else if(item.vision&&['safe','porn'].includes(op)){
   db.set(item.vision,op)
   if(op==='porn')await moderate({...item.task,by:actor,op:'delete'})
 }else if(op!=='skip'){
   if(op==='yes')op='ban'
   const reporters=item.report&&db.get(item.report)?.users.join(', ')
   await moderate({...item.task,lesson:item.lesson,alert:item.alert,by:actor,op,seconds:op==='mute'?item.minutes*60:0,reporters,fromCall:true})
   if(!j.applied){delete x.claim;db.set(k,x);return}
 }
 if(['skip','wrong'].includes(op)&&!item.original)learn(db,c,item.lesson,{target,op:'allow',by:actor})
 if(['skip','wrong','ask'].includes(op))await remove(item.room,[item.card])
 else{
   const label={mute:tr('Мут','Мут','Mute')+' '+item.minutes+tr(' мин',' хв',' min'),warn:tr('Пред','Пред','Warn'),
     ban:tr('Бан','Бан','Ban'),delete:tr('Удалено','Видалено','Deleted'),safe:'✅',porn:'⛔'}[op]
   await edit(escape(label+' · '+name),{inline_keyboard:[]})
   await db.track(item.room,'result',[item.card])
 }
 db.del(k)
}
