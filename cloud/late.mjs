import {trigger} from './rules.mjs'
import {enabled} from './features.mjs'
import {rank} from './ranks.mjs'
import {journal,working} from './journal.mjs'

const now=()=>Math.floor(Date.now()/1000)
export const grace=cfg=>cfg.flags?.late===false?0:cfg.editSeconds??300
const exempt=(db,c,u,cfg)=>!u||cfg.owner===u||rank(db,c,u,cfg)>0
export function overdue(m,cfg){
 return m.edited&&m.chat.id<0&&working(cfg)&&grace(cfg)&&m.edit_date-m.sent>grace(cfg)
}
export const spared=(db,m,cfg)=>exempt(db,m.chat.id,m.from?.id,cfg)||m.sender_chat||m.via_bot||m.from.is_bot||m.location?.live_period||
    m.is_pinned||m.pinned_message||m.chat.pinned_message?.message_id===m.message_id
export async function queueLate(db,id,m,cfg){
 const c=m.chat.id,u=m.from?.id,mid=m.message_id
 const key='late:'+c,seen=db.get(key,[])
 if(seen.includes(mid))return
 db.set(key,[...seen.slice(-511),mid])
 const hit=enabled(cfg,'words')&&!cfg.policy.except?.includes(u)&&trigger(m,cfg.policy.rules)
 const sanction=hit&&/^(warn|mute|ban|kick)( |$)/.test(hit.action)?hit:null
 const row={id:mid,u,name:m.from.first_name,age:m.edit_date-m.sent}
 const j={id,started:true,late:[row],sanctionLate:sanction,m:{chat:{id:c,type:m.chat.type},date:m.date,message_id:mid,from:{id:u}}}
 if(!db.pace)return db.start(j)
 j.collectLate=sanction?undefined:c
 db.persist(j,1);await db.schedule(now()+1)
}
// Telegram accepts at most 100 IDs per deleteMessages call.
export function batchLate(db){
 const jobs=db.exec("SELECT body FROM jobs WHERE due<=? AND json_extract(body,'$.collectLate') IS NOT NULL ORDER BY due,id LIMIT 200",now()).map(r=>JSON.parse(r.body))
 if(!jobs.length)return
 const first=jobs[0]
 for(const child of jobs.slice(1))if(child.collectLate===first.collectLate){
   first.late.push(...child.late);db.complete(child)
 }
 delete first.collectLate
 db.persist(first,0)
}
function elapsed(age,tr){
 if(age>=86400)return Math.floor(age/86400)+tr(' дн',' дн',' d')
 if(age>=3600)return Math.floor(age/3600)+tr(' ч',' год',' h')
 return Math.floor(age/60)+tr(' мин',' хв',' min')
}
export async function purgeLate(ctx){
 const {db,j,chat:c,member,call,moderate,send,tr}=ctx
 const cfg=db.cfg(c)
 if(!working(cfg))return
 if(!j.lateResult){
   const users=[...new Set(j.late.map(x=>x.u))]
   const admins=new Set()
   if(users.length>8){
     for(const a of await call('getChatAdministrators',{chat_id:c}))admins.add(a.user.id)
   }else for(const u of users){
     const a=await member(c,u)
     if(a.user?.is_bot||['administrator','creator'].includes(a.status))admins.add(u)
   }
   const current=db.cfg(c)
   const rows=j.late.filter(x=>!admins.has(x.u)&&!exempt(db,c,x.u,current)&&grace(current)&&x.age>grace(current))
   if(!rows.length||!working(current))return
   if(j.sanctionLate&&enabled(current,'words')&&!j.applied){
     const [op,len]=j.sanctionLate.action.split(' ')
     try{await moderate({c,target:rows[0].u,id:rows[0].id,op,seconds:Number(len||0)*60,logged:true,reason:j.sanctionLate.reason})}
     catch(e){if(e.retry||j.inFlight)throw e}
   }
   try{
     for(let i=0;i<rows.length;i+=100)await call('deleteMessages',{chat_id:c,message_ids:rows.slice(i,i+100).map(x=>x.id)})
     j.lateResult=rows.map(x=>tr('✏ Поздняя правка удалена','✏ Пізню правку видалено','✏ Late edit deleted')+
       ' · '+(x.name||x.u)+' · '+tr('через ','через ','after ')+elapsed(x.age,tr)).join('\n')
   }catch(e){
     if(!e.permanent)throw e
     j.lateResult=tr('✏ Не смогла удалить позднюю правку. Проверь право удалять сообщения.',
       '✏ Не вдалося видалити пізню правку. Перевір право видаляти повідомлення.',
       '✏ Could not delete a late edit. Check my permission to delete messages.')
   }
   db.persist(j)
 }
 await journal(ctx,c,async d=>{
   let page=''
   for(const line of j.lateResult.split('\n')){
     if(page.length+line.length>3900){await send(page,{},d);page=''}
     page+=(page?'\n':'')+line
   }
   if(page)await send(page,{},d)
 })
}

export const editOptions=tr=>[[0,tr('Выключено','Вимкнено','Off')],[300,tr('5 минут','5 хвилин','5 minutes')],
       [900,tr('15 минут','15 хвилин','15 minutes')],[3600,tr('1 час','1 година','1 hour')]]
