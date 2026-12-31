// Наказание для того, кто успел выйти: мут записываем и ставим снова, как только человек вернётся. Баны и преды Telegram и база держат сами.
import {logRoom,journal,muteEnd,identity} from './journal.mjs'
import {linked} from './person.mjs'
const key=(c,u)=>'owe:'+c+':'+u,now=()=>Math.floor(Date.now()/1000)
export const owe=(db,c,u,{until,forever,name})=>db.set(key(c,u),forever?{forever:true,name}:{end:until,name})
export const settle=(db,c,u)=>db.get(key(c,u))&&db.del(key(c,u))
export async function returned(db,update,m,user){
 const c=m.chat.id,debt=db.get(key(c,user.id))
 if(!debt)return
 if(!debt.forever&&debt.end-now()<40)return db.del(key(c,user.id))
 // О входе приходят два события, работа нужна одна.
 const id=-8000000000000-Math.abs(update)
 if(db.exec('SELECT id FROM done WHERE id=? UNION ALL SELECT id FROM jobs WHERE id=?',id,id).length)return
 await db.start({id,m:{chat:m.chat,from:{id:user.id},date:m.date},debt:user.id})
}
export async function collect(ctx){
 const {db,j,m,call,member,send,tr}=ctx,c=m.chat.id,u=j.debt,debt=db.get(key(c,u))
 if(!debt)return
 if(!debt.forever&&debt.end-now()<40)return db.del(key(c,u))
 const a=await member(c,u)
 if(a.status!=='member'&&!(a.status==='restricted'&&a.is_member)||a.user?.is_bot)return
 await call('restrictChatMember',{chat_id:c,user_id:u,permissions:{can_send_messages:false},until_date:debt.forever?0:debt.end})
 db.del(key(c,u))
 if(logRoom(db.cfg(c)))await journal(ctx,c,d=>send('',linked('🔇 '+identity(db.cfg(c),u,debt.name||a.user?.first_name)+' · '+
   tr('вернулся в чат, мут снова действует ','повернувся в чат, мут знову діє ','came back, still muted ')+muteEnd({forever:debt.forever,until:debt.end},tr)),d))
}
