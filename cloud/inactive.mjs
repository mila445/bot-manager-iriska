import {rank,allowed} from './ranks.mjs'
import {threshold} from './access.mjs'
import {board} from './top.mjs'
import {working} from './journal.mjs'
import {person} from './person.mjs'
const now=()=>Math.floor(Date.now()/1000)
export function inactiveCommand(name){
 const m=name.match(/^(?:(кик|кік|kick) )?(?:неактив|inactive) ([1-9]\d{0,3}) (?:день|дня|дней|дні|днів|days?)$/)
 if(m)return {cmd:m[1]?'prune':'inactive',days:+m[2],direct:true}
}
export function eligible(db,c,id,cut){
 const cfg=db.cfg(c)
 if(!working(cfg)||rank(db,c,id,cfg)>=2||+db.env.BOT_ID===id)return false
 const row=board(db,c).people[id]
 const x=db.exec('SELECT since,lastSeen FROM people WHERE c=? AND u=?',c,id)[0]
 return !!x&&!!x.lastSeen&&Math.max(Math.abs(x.since),x.lastSeen,row?.[5]||0,(db.online?.get(c+':'+id)||0)/1000)<=cut
}
export async function inactive(ctx,item,op,k){
 const {db,chat:c,actor,cmd,j,call,tr,send,card,ack,moderate}=ctx,cfg=db.cfg(c)
 const prune=!!item||!!j.inactive||cmd.cmd==='prune'
 if(!working(cfg)||rank(db,c,actor,cfg)<threshold(cfg,prune?'prune':'inactive')||
    prune&&!await allowed(db,ctx.member,c,actor,'kick'))return item?ack('⛔'):undefined
 if(j.inactive){
   const {id,cut,name}=j.inactive
   if(!j.applied&&!eligible(db,c,id,cut))return
   return moderate({c,target:id,by:actor,op:'kick',name,reason:tr('Неактив','Неактив','Inactive'),logged:true})
 }
 if(item){
   if(item.claim)return ack('⏳')
   item.claim=j.id;db.set(k,item)
   if(op==='confirm'){
     const list=item.inactive
     for(const [i,row] of list.entries()){
       const job={id:-4000000000000-j.id*64-i,started:true,inactive:row,m:{chat:ctx.m.chat,from:ctx.m.from,date:now()}}
       db.persist(job,Math.floor(i/2))
     }
     await db.schedule(now())
   }
   db.del(k);return ack('✓')
 }
 board(db,c)
 const cut=now()-cmd.days*86400
 const start=cfg.tracking||now()
 const since=tr('Считаю с ','Рахую з ','Tracking since ')+new Intl.DateTimeFormat('ru',{timeZone:'Europe/Kyiv'}).format(start*1000)
 const admins=new Set((await call('getChatAdministrators',{chat_id:c})).map(x=>x.user.id))
 const list=[]
 if(start<=cut)for(const {u:id,nickname:name} of db.exec('SELECT u,nickname FROM people WHERE c=? AND lastSeen BETWEEN 1 AND ? ORDER BY lastSeen',c,cut)){
   if(admins.has(id)||!eligible(db,c,id,cut))continue
   {
     let a
     try{a=await ctx.member(c,id)}catch(e){if(e.permanent)continue;throw e}
     if(a.user?.is_bot||!['member','restricted'].includes(a.status)||a.status==='restricted'&&!a.is_member)continue
   }
   list.push({id,name:name||cfg.ranks?.[id]?.name,cut})
   if(list.length===50)break
 }
 const heading=since+'\n'+tr('Неактив за ','Неактив за ','Inactive for ')+cmd.days+tr(' дн.',' дн.',' days')+' · '+list.length+
   (list.length===50?tr(' (первые 50)',' (перші 50)',' (first 50)'):'')
 if(!prune||!list.length)return send([heading,...list.map(x=>person(x.id,x.name))].join('\n'),{parse_mode:'HTML'})
 return card(c,heading+'\n'+tr('Исключить из группы?','Вилучити з групи?','Remove from group?'),{actor,inactive:list},
   [[[tr('Подтвердить','Підтвердити','Confirm'),'confirm'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
}
