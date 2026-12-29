import {norm,hash} from './rules.mjs'
import {enabled} from './features.mjs'
import {rank,allowed} from './ranks.mjs'
import {working,logRoom,roomName,journal,kyiv} from './journal.mjs'
import {past} from './activity.mjs'
const now=()=>Math.floor(Date.now()/1000)
const key=id=>'wave:'+id
const exposed=(m,t)=>!!(m.forward_origin||/@\w+|https?:|www\.|t\.me\//iu.test(t)||[...m.entities||[],...m.caption_entities||[]].some(e=>['url','text_link','mention','text_mention'].includes(e.type)))
const immune=(db,c,u,cfg)=>u===c||u===cfg.owner||rank(db,c,u,cfg)>0||cfg.policy?.except?.includes(u)
// Это толпа пишет одинаково и без рейда: праздник, привет, смех, лозунг. Ссылка или пересылка исключение снимает.
const crowd=t=>t.length<=70&&(/(?:нов[а-яіїєё]*\s+(?:год|рок)|новогодн|новорічн|наступающ|наступаюч|праздник|свят(?:ом|а|ами)|рождеств|різдв|new year|christmas|поздравля|вітаю|привет|привіт|добр[а-яіїєё]*\s+(?:утр|ранк|ранок|д[её]н|дня|вечер|веч[іо]р|ноч)|спокойной ночи|добраніч|слава\s+укра|героям\s+слава|good (?:morning|night))/u.test(t)||
 /^[ахпвоaxho\s!)(.😂🤣]+$/u.test(t))
function wave(db,id){
 db.waves??=new Map()
 for(const [i,w] of db.waves)if(w.end<now())db.waves.delete(i)
 if(!db.waves.has(id)){
   const x=db.get(key(id))
   if(x?.end>now())db.waves.set(id,x)
 }
 return db.waves.get(id)
}
function save(db,x){db.set(key(x.id),x)}
async function schedule(db,x,delay=1){
 if(x.job)return
 const id=x.job=-7600000000000-x.id*1000-(++x.seq)
 const j={id,wave:x.id,started:true,m:{chat:{id:x.c,type:'supergroup'},from:{id:0},date:now()}}
 save(db,x)
 if(!db.pace&&!delay)return db.start(j)
 db.persist(j,delay)
 await db.schedule(now()+delay)
}
// Only fingerprints and eligibility hints enter the sliding window.
export async function watch(db,id,m,cfg,w){
 const c=m.chat.id,u=m.sender_chat?.id||m.from?.id,t=norm(m.text||m.caption),time=now()
 if(!enabled(cfg,'raid')||!working(cfg)||m.query||m.edited||!u||immune(db,c,u,cfg)||t.length<8||crowd(t)&&!exposed(m,t))return false
 const [limit,seconds]=cfg.policy.raid
 const sig=hash(t.replace(/https?:\/\/\S+/g,'url').replace(/[\p{P}\p{Cf}\s]/gu,''))
 const k='signal:'+c+':'+sig
 const state=db.get(k)
 if(state?.ignore>time)return false
 let x=state&&wave(db,state.id)
 const row={id:m.message_id,u,at:time,sig,link:exposed(m,t)}
 let rows=[row]
 if(!x||time-x.last>=60||x.stop||x.version!==(cfg.raidVersion||0)){
   w.candidates=(w.candidates||[]).filter(r=>time-r.at<seconds&&r.id!==row.id)
   w.candidates.push(row)
   rows=w.candidates.filter(r=>r.sig===sig)
   if(new Set(rows.map(r=>r.u)).size<limit)return false
   w.candidates=w.candidates.filter(r=>r.sig!==sig)
   x=create(db,c,id,cfg,k)
   x.sample=(m.text||m.caption).slice(0,200)
 }
 for(const r of rows){
   if(x.seen.includes(r.id))continue
   x.seen.push(r.id)
   if(!x.notice)(x.authors??={})[r.u]=r.at
   let a=x.people[r.u]
   if(!a){
     if(Object.keys(x.people).length>=500)continue
     const p=past(db,c,r.u)
     const fresh=r.u>0&&(!p.since||time-Math.abs(p.since)<86400||p.total<5)
     if(!fresh&&!r.link&&r.u>0)continue
     a=x.people[r.u]={fresh,joined:p.since>0?p.since:0,n:0}
   }
   if(!a.fresh&&!r.link&&r.u>0)continue
   a.n++;a.link||=r.link
   x.queue.push([r.id,r.u])
 }
 x.seen=x.seen.slice(-1000)
 x.last=time
 if(!x.queue.length){
   if(!x.job&&!x.notice){db.del(k);db.waves.delete(id)}
   return false
 }
 if(db.get('joins:'+c))db.del('joins:'+c)
 await checkpoint(db,x)
 return true
}
function create(db,c,id,cfg,k){
 const x={id,c,k,version:cfg.raidVersion||0,start:now(),last:now(),end:now()+86400,seq:0,people:{},queue:[],seen:[],deleted:0}
 db.waves??=new Map();db.waves.set(id,x)
 db.set(k,{id,end:x.end})
 return x
}
async function checkpoint(db,x){
 // Concurrent updates share a single SQLite checkpoint before acknowledgement.
 db.waveWrites??=new Map()
 if(!db.waveWrites.has(x.id)){
   const ready=db.batchDelay?new Promise(r=>setTimeout(r,db.batchDelay)):Promise.resolve()
   db.waveWrites.set(x.id,ready.then(async()=>{
     db.waveWrites.delete(x.id)
     if(x.job)save(db,x)
     else await schedule(db,x,db.pace?1:0)
   }))
 }
 await db.waveWrites.get(x.id)
}
export function raiding(db,c,cfg){
 const rows=db.exec("SELECT v FROM state WHERE k LIKE 'wave:%' AND json_extract(v,'$.c')=? AND json_extract(v,'$.last')>?",c,now()-60)
 return rows.some(({v})=>{
   const x=JSON.parse(v)
   return !x.stop&&!x.pending&&x.version===(cfg.raidVersion||0)
 })
}
export async function arrivals(db,id,m,cfg,w,hit){
 const c=m.chat.id,k='arrivals:'+c
 let x=wave(db,db.get(k)?.id)
 if(!x||x.stop||now()-x.last>=60||x.version!==(cfg.raidVersion||0)){
   if(!hit?.raid)return false
   x=create(db,c,id,cfg,k);x.joins=[]
 }
 x.joins=[...new Set([...x.joins,...w.rows.filter(r=>r.j).map(r=>r.j)])].slice(-500)
 x.dirty=true;x.last=now();db.del('joins:'+c)
 await checkpoint(db,x)
 return true
}
const members=x=>Object.keys(x.people).map(Number).filter(u=>!x.people[u].exempt)
function qualifies(x,u,n){
 const a=x.people[u],fresh=members(x).filter(i=>x.people[i].fresh)
 if(fresh.length<n)return false
 // Вечный мут – только за явное: ссылка, пять и больше повторов или вход в чат за последние сутки. Кого просто раньше не видели, не мутим.
 return u<0||a.fresh&&(a.link||a.n>=5||a.n>=2&&a.joined&&x.start-a.joined<86400||a.joined&&fresh.filter(i=>{
   const b=x.people[i];return b.joined&&Math.abs(b.joined-a.joined)<3600
 }).length>=4)
}
function panel(db,x,tr){
 const all=members(x),n=all.length,mutes=all.filter(u=>x.people[u].muted).length
 const title=x.joins?tr('🚧 Вступления','🚧 Вступи','🚧 Arrivals')+' · '+x.joins.length:tr('🚧 РЕЙД','🚧 РЕЙД','🚧 RAID')
 const lines=[title,'💬 '+roomName(db,x.c,x.room)]
 const button=(text,op)=>({text,callback_data:'wave:'+x.id+':'+op})
 const rows=[]
 if(!x.joins){
   lines.push(tr('Удалено','Видалено','Deleted')+' · '+x.deleted,tr('Участников','Учасників','Participants')+' · '+n,
     tr('Мут навсегда','Мут назавжди','Muted indefinitely')+' · '+mutes,
     tr('Время','Час','Time')+' · '+kyiv(x.start*1000).slice(-5)+'–'+kyiv(x.last*1000).slice(-5),
     tr('Текст','Текст','Sample')+' · «'+x.sample+'»')
   if(!x.stop)lines.push(tr('Рейд закончится через минуту тишины.','Рейд завершиться за хвилину тиші.','The wave ends after a quiet minute.'))
   if(x.error)lines.push(tr('Проверь права на удаление и блокировку.','Перевір права видалення та блокування.','Check deletion and restriction rights.'))
   if(x.stop)lines.push(tr('Остановлено. Удалённое не вернуть.','Зупинено. Видалене не повернути.','Stopped. Deleted messages cannot be restored.'))
   if(x.result)lines.push((x.result.op==='ban'?tr('Забанено','Заблоковано','Banned'):x.result.op==='undo'?tr('Снято мутов','Знято мутів','Unmuted'):tr('Мут','Мут','Muted'))+' '+x.result.count+tr(' из ',' з ',' of ')+x.result.total)
   if(!x.stop&&!x.manual){
     if(x.confirm)rows.push([button(x.confirm.op==='ban'?tr('Да, бан','Так, бан','Yes, ban'):tr('Да, мут','Так, мут','Yes, mute'),'yes'),button(tr('Отмена','Скасувати','Cancel'),'cancel')])
     else rows.push([button(tr('⛔ Бан всем ','⛔ Бан усім ','⛔ Ban all ')+n,'ban'),button(tr('🔇 Остальным ','🔇 Решті ','🔇 Mute others ')+(n-mutes),'mute')])
     rows.push([button(tr('✅ Это не рейд','✅ Це не рейд','✅ False alarm'),'undo')])
   }
 }
 return {text:lines.join('\n'),reply_markup:{inline_keyboard:rows}}
}
export async function waveButton(ctx){
 const {db,m,actor,chat,member,ack}=ctx,[,id,op]=m.data.split(':'),x=wave(db,+id)
 if(!x||x.stop||x.room!==chat||x.mid!==m.message_id||logRoom(db.cfg(x.c))!==chat||
    !await allowed(db,member,x.c,actor,'ban',0))return ack('⛔')
 if(x.manual&&op!=='undo')return ack('⏳')
 if(op==='undo'){
   x.stop=true;x.queue=[]
   db.set(x.k,{ignore:now()+3600,end:now()+3600})
   x.manual={op,actor,ids:members(x).filter(u=>x.people[u].muted)}
 }else if(op==='yes'){
   if(x.confirm?.actor!==actor||x.confirm.until<now())return ack('⏳')
   const action=x.confirm.op
   x.manual={op:action,actor,ids:members(x).filter(u=>!x.people[u].banned&&(action==='ban'||!x.people[u].muted))}
   delete x.confirm
 }else if(op==='cancel')delete x.confirm
 else if(['ban','mute'].includes(op))x.confirm={op,actor,until:now()+60}
 else return ack('⏳')
 if(x.manual)x.result={op:x.manual.op,count:0,total:x.manual.ids.length}
 x.dirty=true;save(db,x);await schedule(db,x);await ack('✓')
}
export async function processWave(ctx){
 const {db,j,call,member,send,tr,moderate}=ctx,x=wave(db,j.wave)
 if(!x||x.job!==j.id)return
 const c=x.c,cfg=db.cfg(c),live=()=>{const g=db.cfg(c);return working(g)&&enabled(g,'raid')&&(g.raidVersion||0)===x.version&&!x.stop}
 if(!live()&&!x.stop){x.stop=true;x.job=null;save(db,x);return}
 if(!x.joins&&!x.stop){
   const admins=await call('getChatAdministrators',{chat_id:c})
   const protectedIds=new Set(admins.map(a=>a.user?.id))
   if(members(x).some(u=>u<0))protectedIds.add((await call('getChat',{chat_id:c})).linked_chat_id)
   for(const u of members(x))if(protectedIds.has(u)||immune(db,c,u,cfg))x.people[u].exempt=true
   x.queue=x.queue.filter(([,u])=>!x.people[u].exempt)
   if(!admins.some(a=>a.user?.id)){
     for(const u of members(x))if(u>0&&['administrator','creator'].includes((await member(c,u)).status))x.people[u].exempt=true
     x.queue=x.queue.filter(([,u])=>!x.people[u].exempt)
   }
   if(!x.notice&&x.authors){
     const [limit,seconds]=cfg.policy.raid
     const ids=Object.keys(x.authors).map(Number).filter(u=>x.last-x.authors[u]<seconds&&!protectedIds.has(u)&&!x.people[u]?.exempt&&!immune(db,c,u,cfg))
     if(ids.length<limit){
       x.job=null;x.pending=true;save(db,x);return
     }
     x.pending=false;delete x.authors
   }
   if(!members(x).length){x.job=null;save(db,x);return}
   if(!x.example&&x.queue.length&&live()){
     await journal(ctx,c,async d=>{
       try{await call('forwardMessage',{chat_id:d,from_chat_id:c,message_id:x.queue[0][0]})}
       catch(e){if(!e.permanent)throw e}
     })
     x.example=true;save(db,x)
   }
   if(!x.notice&&live()){
     j.ttl='notice'
     await send(tr('🚧 Рейд. Убираю повторы.','🚧 Рейд. Прибираю повтори.','🚧 Raid. Removing repeats.'))
     x.notice=true;save(db,x)
   }
   if(!j.deletedBatch&&x.queue.length&&live()){
     const ids=x.queue.slice(0,100).map(([mid])=>mid)
     try{await call('deleteMessages',{chat_id:c,message_ids:ids});x.deleted+=ids.length}
     catch(e){if(!e.permanent)throw e;x.error=true}
     j.deletedBatch=true;x.queue.splice(0,ids.length);x.dirty=true;save(db,x)
   }
 }
 if(!x.joins){
   const auto=()=>members(x).filter(u=>{
     const a=x.people[u]
     return !a.attempt&&!a.muted&&!a.banned&&qualifies(x,u,cfg.policy?.raid?.[0]||Infinity)
   })
   const list=x.manual?.ids||(!live()?[]:auto())
   const mode=x.manual?.op
   for(const u of list.slice(0,j.processed?0:8)){
     if(mode!==x.manual?.op||mode!=='undo'&&!live())break
     const a=x.people[u],op=mode==='undo'?'unmute':mode==='ban'||u<0?'ban':'mute'
     j.applied=false
     try{
       if(!immune(db,c,u,db.cfg(c))&&(!mode||await allowed(db,member,c,x.manual.actor,'ban',u))&&
         !(op==='mute'&&db.get('pardoned:'+c,[]).includes(u))){
         await moderate({c,target:u,channel:u<0,op,forever:true,logged:true,id:0})
         if(j.applied){
           if(op==='ban')a.banned=true
           else a.muted=op==='mute'
           if(mode)x.result.count++
           if(mode==='undo')db.set('pardoned:'+c,[...new Set([...db.get('pardoned:'+c,[]),u])])
         }
       }
     }catch(e){if(!e.permanent)throw e;x.error=true}
     if(mode)x.manual.ids.shift()
     else a.attempt=true
     x.dirty=true
     // Completed members are removed from the plan, so do not replay their slots.
     for(const k of Object.keys(j.calls))if(/:(restrictChatMember|banChatMember|banChatSenderChat):/.test(k))delete j.calls[k]
     save(db,x)
   }
   j.processed=true
   if(x.manual&&!x.manual.ids.length)delete x.manual
   x.more=!!x.manual||live()&&auto().length>0
 }
 const due=(x.updated||0)+5
 if(!x.mid||now()>=due){
   await journal(ctx,c,async d=>{
     if(x.room&&d!==x.room)return
     x.room=d
     const p=panel(db,x,tr)
     if(!x.mid)x.mid=(await send(p.text,{reply_markup:p.reply_markup},d)).message_id
     else try{await call('editMessageText',{chat_id:d,message_id:x.mid,...p})}catch(e){if(!e.permanent)throw e}
     x.updated=now();x.dirty=false
   })
 }
 x.job=null
 save(db,x)
 if(x.queue.length||x.more)await schedule(db,x)
 else if(x.mid&&(x.dirty||x.last>x.updated))await schedule(db,x,Math.max(1,due-now()))
}
