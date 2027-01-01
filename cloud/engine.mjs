import {order} from './orders.mjs'
import {groups} from './menu.mjs'
import {pursue,wanted} from './intents.mjs'
import {renamed,affection,heart,thumbs,overheard,spoke,justLaugh,tone,reacted,lineage,dialog} from './banter.mjs'
import {lookup} from './manual.mjs'
import {watch,arrivals,raiding} from './wave.mjs'
import {overdue,spared,queueLate,batchLate} from './late.mjs'
import {request} from './odds.mjs'
import {mode} from './danger.mjs'
import {collect} from './rulebook.mjs'
import {permitted,updates} from './features.mjs'
import {creator,rank} from './ranks.mjs'
import {initPeople,joined} from './activity.mjs'
import {addressed,question,rememberWriter,flushWriters,prepare,cacheWorld} from './ask.mjs'
import {working,sources,bind} from './journal.mjs'
import {classify} from './stickers.mjs'
import {pair} from './fights.mjs'
import {screen} from './sieve.mjs'
import {count,flushTop,checkpoint} from './top.mjs'
import {register} from './reports.mjs'
import {remember,blocked,flushMedia} from './clean.mjs'
import {gather,departed} from './welcome.mjs'
import {returned} from './absent.mjs'
import {delays,enabled} from './features.mjs'
import {parse,norm,detect,splitLegacyWords} from './rules.mjs'
import {snapshot,tidy,dump,ponder,judged,seen} from './lessons.mjs'
import {context,minor,suspect,reserve,parseAI} from './ai.mjs'
import {execute} from './actions.mjs'
const short=['help','settings','staff','plan','language','rp']
const now=()=>Math.floor(Date.now()/1000)
const day=()=>Math.floor(now()/86400)
const key=id=>'chat:'+id
function message(u){
 const q=u.callback_query,c=u.chat_member
 if(q)return q.message?.chat&&q.message.date?{chat:q.message.chat,from:q.from,message_id:q.message.message_id,message_thread_id:q.message.message_thread_id,query:q.id,data:q.data,date:now()}:null
 if(c){
   const present=x=>['member','administrator','creator'].includes(x.status)||x.status==='restricted'&&x.is_member
   if(present(c.old_chat_member)||!present(c.new_chat_member)||c.new_chat_member.user.is_bot)return
   return {chat:c.chat,from:c.from,new_chat_members:[c.new_chat_member.user],date:c.date,message_id:-u.update_id}
 }
 return u.edited_message?{...u.edited_message,edited:true,sent:u.edited_message.date,date:u.edited_message.edit_date||u.edited_message.date}:u.message
}
export class Engine {
 constructor(storage,env,tg,pace=true){
   this.pace=pace
   this.sent=[]
   this.storage=storage;this.env=env;this.tg=tg
   this.busy=new Set();this.memory=new Map();this.windows=new Map()
   this.sql=storage.sql
   for(const query of [
     'CREATE TABLE IF NOT EXISTS state (k TEXT PRIMARY KEY,v TEXT) WITHOUT ROWID',
     'CREATE TABLE IF NOT EXISTS lessons(c INTEGER,at INTEGER,u INTEGER,act TEXT,secs INTEGER,why TEXT,kind TEXT,x TEXT)',
     'CREATE TABLE IF NOT EXISTS verdicts(id INTEGER PRIMARY KEY,admin INTEGER,own TEXT,v TEXT,expl TEXT,tries INTEGER DEFAULT 0)',
     'CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY,due INTEGER,body TEXT)',
     'CREATE TABLE IF NOT EXISTS done(id INTEGER PRIMARY KEY,stamp INTEGER)',
     'CREATE TABLE IF NOT EXISTS receipts(charge TEXT PRIMARY KEY,v TEXT) WITHOUT ROWID'
   ])this.sql.exec(query)
   if(!this.get('warnMigration')){
     const stamp=now()
     for(const {k,v} of this.exec("SELECT k,v FROM state WHERE k LIKE 'warn:%'")){
       const rows=JSON.parse(v)
       if(rows.some(x=>!x.time))this.set(k,rows.map(x=>({time:stamp,...x})))
     }
     this.set('warnMigration',stamp)
   }
   initPeople(this)
   this.icons=this.get('icons',{})
   this.stats=this.get('day',{})
   // Recover small counters together with a protection window after eviction.
   const saved=this.exec("SELECT v FROM state WHERE k LIKE 'window:%' ORDER BY json_extract(v,'$.meter.do') DESC LIMIT 1")[0]
   const meter=saved&&JSON.parse(saved.v).meter
   if(meter?.day===day()&&(this.stats.day!==day()||meter.do>this.stats.do))Object.assign(this.stats,meter)
 }
 exec(q,...args){
   const c=this.sql.exec(q,...args),rows=[...c]
   if(this.stats){this.stats.read+=c.rowsRead||0;this.stats.write+=c.rowsWritten||0}
   return rows
 }
 get(k,d=null){const row=this.exec('SELECT v FROM state WHERE k=?',k)[0];return row?JSON.parse(row.v):d}
 set(k,v){this.exec('INSERT INTO state VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v',k,JSON.stringify(v))}
 del(k){this.exec('DELETE FROM state WHERE k=?',k)}
 cfg(c){
   const cfg=this.get(key(c),{})
   if(cfg.policy?.rules)cfg.policy.rules=splitLegacyWords(cfg.policy.rules)
   return cfg
 }
 save(c,data){this.set(key(c),data)}
 limit(w,k,seconds,n=1){
   const a=(w.rates[k]||[]).filter(t=>now()-t<seconds)
   if(a.length>=n)return false
   w.rates[k]=[...a,now()];return true
 }
 // Apply Telegram output limits before the side effect, never sleep in the DO.
 gate(chat){
   if(!this.pace)return
   const time=Date.now(),k='sent:'+chat
   const recent=this.get(k,[]).filter(t=>time-t<60000)
   this.sent=this.sent.filter(t=>time-t<1000)
   const wait=Math.max((recent.at(-1)||0)+1000,chat<0&&recent.length>=20?recent[0]+60000:0,
       this.sent.length>=25?this.sent[0]+1000:0)-time
   if(wait>0)throw {retry:Math.ceil(wait/1000)}
   this.sent.push(time);this.set(k,[...recent,time])
 }
 async schedule(at){
   const current=await this.storage.getAlarm()
   if(!current||current>at*1000){this.stats.write++;await this.storage.setAlarm(at*1000)}
 }
 persist(j,delay=30){
   this.exec('INSERT INTO jobs VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET due=excluded.due,body=excluded.body',j.id,now()+delay,JSON.stringify(j))
 }
 async run(x){
   const start=Date.now()
   if(this.stats.day!==day()){
     this.stats={day:day(),worker:0,do:0,read:0,write:0,gb:0,notices:{}}
     for(const {k,v} of this.exec("SELECT k,v FROM state WHERE k LIKE 'media:%'")){
       const rows=JSON.parse(v).filter(x=>x[0]>now()-172800)
       if(rows.length)this.set(k,rows);else this.del(k)
     }
     tidy(this)
     this.exec("DELETE FROM state WHERE (k LIKE 'report:%' AND json_extract(v,'$.end')<?) OR (k LIKE 'reports:%' AND json_extract(v,'$[#-1]')<?)",now(),now()-3600)
     this.exec("DELETE FROM state WHERE k LIKE 'owe:%' AND json_extract(v,'$.end')<?",now())
     this.exec("DELETE FROM state WHERE k LIKE 'fight:%' AND json_extract(v,'$.end')<?",now())
     this.exec("DELETE FROM state WHERE (k LIKE 'draft:%' OR k LIKE 'published:%' OR k LIKE 'input:%') AND json_extract(v,'$.end')<?",now())
     this.exec("DELETE FROM state WHERE k LIKE 'dump:%' AND json_extract(v,'$.end')<?",now())
     this.exec("DELETE FROM state WHERE k LIKE 'thanks:%' AND CAST(v AS INTEGER)<?",now())
     this.exec('DELETE FROM done WHERE stamp<?',now()-7*86400)
     this.exec("DELETE FROM state WHERE (k LIKE 'wave:%' OR k LIKE 'signal:%' OR k LIKE 'arrivals:%' OR k LIKE 'series:%') AND json_extract(v,'$.end')<?",now())
     this.exec("DELETE FROM state WHERE k LIKE 'card:%' AND json_extract(v,'$.expires')<?",now()-3600)
   }
   this.stats.do++
   try{
     if(x.finish!==undefined){
       const row=this.exec('SELECT body FROM jobs WHERE id=?',x.finish)[0]
       if(!row)return
       const job=JSON.parse(row.body)
       if(!job.waiting)return
       if(job.waiting==='world'){
         job.result=x.result;cacheWorld(this,job,x.result)
       }else job.result=parseAI(job.waiting,x.result)
       if(job.waiting==='talk')pursue(this,job)
       delete job.waiting
       this.persist(job)
       return await this.work(job)
     }
     if(x.judged!==undefined)return x.shot?seen(this,x.judged,x.result):judged(this,x.judged,x.result)
     if(!x.update)return
     this.stats.worker++
     // Ничего срочного – обдумать один пример из учёбы.
     return await this.accept(x.update,x.url)||ponder(this)
   }finally{
     this.stats.gb+=(Date.now()-start)*.000128
     if(this.env.OWNER_ID)await this.notify()
     if(!this.windows.size||this.stats.do%100===1||x.finish!==undefined)this.set('day',this.stats)
   }
 }
 async notify(){
   const s=this.stats
   const levels={Worker:s.worker/100000,DO:s.do/100000,SQL:s.write/100000,Reads:s.read/5000000,
     'GB-s':s.gb/13000,AI:((s.mod||0)+(s.talk||0)+(s.vision||0))/10000}
   const notices=[]
   s.notices??={}
   for(const [k,v] of Object.entries(levels))for(const pct of [70,90]){
     if(v>=pct/100&&!s.notices[k+pct]){
       s.notices[k+pct]=true;notices.push(k+' '+pct+'%')
     }
   }
   if(notices.length){
     this.set('day',s)
     await this.start({id:-1-s.day*100-Object.keys(s.notices).length,notice:notices.join(', ')})
   }
 }
 async accept(u,url){
   // Реакций в большом чате тысячи, поэтому чужие отбрасываем сразу и без записи.
   if(u.message_reaction)return thumbs(this,u.message_reaction)
   const id=u.update_id,m=message(u),q=u.pre_checkout_query
   // Появился новый вид событий – сами просим Телеграм его присылать, владельцу ничего нажимать не надо.
   const hook=updates.join()
   if(url&&this.env.OWNER_ID&&this.get('hook')!==hook&&now()-this.get('hookTry',0)>3600){
     this.set('hookTry',now())
     const self={id:Number(this.env.OWNER_ID)}
     await this.start({id:-9100000000000-id,m:{chat:{...self,type:'private'},from:self,date:now()},url,quiet:true})
   }
   if(this.exec('SELECT id FROM done WHERE id=? UNION ALL SELECT id FROM jobs WHERE id=?',id,id).length)return
   if(u.my_chat_member){
     const {chat,from,old_chat_member:old,new_chat_member:next}=u.my_chat_member
     if(chat.id>=0||!['group','supergroup'].includes(chat.type))return
     const cfg=this.cfg(chat.id)
     if(sources(this,chat.id).length)return
     if(['left','kicked'].includes(next.status)){bind(this,chat.id);delete cfg.dest;delete cfg.joined;this.save(chat.id,cfg);return}
     if(cfg.dest||cfg.joined||!['left','kicked'].includes(old.status)||!['member','administrator'].includes(next.status))return
     cfg.joined=String(from.id)===String(this.env.OWNER_ID)?'home':'away'
     if(cfg.joined==='home')cfg.migrated=true
     cfg.title=chat.title;this.save(chat.id,cfg)
     return this.start({id,m:{chat,from},cmd:{cmd:cfg.joined}})
   }
   if(q)return this.start({id,checkout:q})
   if(u.chat_member&&['kicked','left'].includes(u.chat_member.new_chat_member.status)){
     departed(this,u.chat_member.chat.id,u.chat_member.new_chat_member.user.id)
     rememberWriter(this,u.chat_member.chat.id,u.chat_member.new_chat_member.user,true)
   }
   if(!m?.chat)return
   if(m.query&&typeof m.data!=='string')return
   const chat=m.chat.id,uid=m.from?.id,ts=now(),t=m.text||m.caption||''
   if(m.successful_payment||m.refunded_payment||m.migrate_to_chat_id)return this.start({id,m})
   if(m.new_chat_title&&working(this.cfg(chat)))this.save(chat,{...this.cfg(chat),title:m.new_chat_title})
   // Журнал: учимся на том, что туда пересылают админы и пишет Group Help.
   if(chat<0&&!m.query&&ts-m.date<=300&&!working(this.cfg(chat)))dump(this,sources(this,chat),m)
   if(m.sender_chat?.id===chat&&ts-m.date<=300&&!m.edited&&['id','link'].includes(parse(t,this.env.BOT_USERNAME)?.cmd)){
     if(ts-this.get('anonymous:'+chat,0)>=600){
       this.set('anonymous:'+chat,ts);return this.start({id,m,anonymous:true})
     }
     return
   }
   if(ts-m.date>300||(!m.sender_chat&&m.from?.is_bot&&!m.new_chat_members)||m.is_automatic_forward||
     (m.sender_chat&&m.sender_chat.type!=='channel'))return
   const cfg=this.cfg(chat),w=this.windows.get(chat)||this.get('window:'+chat,{rates:{},seen:[],fresh:{},quiet:{}})
   if(chat<0&&working(cfg)&&!cfg.tracking){cfg.tracking=ts;this.save(chat,cfg)}
   if(w.seen.includes(id))return this.pending?.get(chat)
   if(chat<0&&working(cfg)&&String(uid)===String(this.env.OWNER_ID)&&m.from.first_name&&cfg.creatorName!==m.from.first_name){
     cfg.creatorName=m.from.first_name.replaceAll('@','')
     this.save(chat,cfg)
   }
   if(chat<0&&uid&&!m.query&&!m.edited&&!m.sender_chat&&!m.new_chat_members&&!m.left_chat_member){
     this.online??=new Map()
     this.online.set(chat+':'+uid,m.date*1000)
     // Объект засыпает в тихом чате, поэтому команду помним в хранилище, запись не чаще раза в пять минут.
     if(rank(this,chat,uid,cfg)>0){
       const seen=this.get('staffSeen:'+chat)||{start:m.date,at:{}}
       if(m.date-(seen.at[uid]||0)>=300){
         for(const u in seen.at)if(m.date-seen.at[u]>=900)delete seen.at[u]
         seen.at[uid]=m.date;this.set('staffSeen:'+chat,seen)
       }
     }
     if(this.online.size>5000)for(const [k,t] of this.online)if(Date.now()-t>=900000)this.online.delete(k)
   }
   w.seen.push(id);if(w.seen.length>512)w.seen.shift()
   if(this.windows.size>=256&&!this.windows.has(chat))this.windows.delete(this.windows.keys().next().value)
   this.windows.set(chat,w)
   const save=()=>{
     w.meter=Object.fromEntries(['worker','do','read','write','day','gb'].map(k=>[k,this.stats[k]]))
     checkpoint(this,chat,w)
     this.set('window:'+chat,w)
   }
   if(overdue(m,cfg)&&!spared(this,m,cfg))return queueLate(this,id,m,cfg)
   if(chat<0&&!m.query&&!m.edited&&enabled(cfg,'raid')&&!minor(t)&&await watch(this,id,m,cfg,w)){return}
   const parsed=parse(m.text||m.caption,this.env.BOT_USERNAME)
   const topic=!m.query&&!m.edited&&!m.forward_origin&&!m.sender_chat&&lookup(t)
   if(topic&&(chat===uid||working(cfg)&&permitted(this,chat,uid,{cmd:'help'},cfg)))return this.start({id,m,topic})
   const writing=chat<0&&!m.query&&!m.edited&&!m.forward_origin&&!m.sender_chat&&working(cfg)&&rank(this,chat,uid,cfg)===6
   if(chat<0&&!m.query&&working(cfg)&&!(writing&&parsed?.book)){
     const block=blocked(m,cfg)
     if(block&&!minor(t))return this.start({id,m,block})
     if(enabled(cfg,'clean'))await remember(this,m)
   }
   if(parsed?.adult&&(m.forward_origin||m.sender_chat||!m.text))return
   const query=m.query
   let cmd=!m.edited&&!m.sender_chat&&!m.forward_origin&&(m.text||m.photo&&parsed?.book)&&parsed
   if(!cmd&&!query&&!m.edited&&!m.sender_chat&&!m.forward_origin&&creator(this,uid)&&(chat===uid||addressed(t))){
     const n=renamed(t);if(n){this.set('creatorAs',n);return this.start({id,m,renamed:n})}
   }
   // «Покажи админов», «скинь правила» – то же, что сама команда.
   if(!cmd&&!m.edited&&!m.sender_chat&&!m.forward_origin&&!query&&chat<0&&addressed(t)){
     const same=wanted(t);if(same&&same!=='state')cmd=parse(same,this.env.BOT_USERNAME)
   }
   if(chat===uid&&String(uid)===String(this.env.OWNER_ID)&&!m.edited&&!query&&!m.forward_origin&&
      !['menu','start'].includes(cmd?.cmd)&&this.get('iconInput')?.end>ts)return this.start({id,m,cmd:{cmd:'iconInput'}})
   if(chat===uid&&!m.edited&&!query&&!m.chat_shared&&!['menu','start'].includes(cmd?.cmd)&&this.get('draft:'+uid)?.end>ts&&this.get('menu:'+uid)?.post)return this.start({id,m,cmd:{cmd:'draft'}})
   if(chat===uid&&m.photo&&String(uid)===String(this.env.OWNER_ID)&&this.get('pictureInput')>ts){
     return this.start({id,m,cmd:{cmd:'picture'}})
   }
   if(chat===uid&&m.chat_shared)return this.start({id,m,cmd:{cmd:'shared'}})
   if(chat===uid&&!m.edited&&!query&&t&&!['menu','start'].includes(cmd?.cmd)&&this.get('input:'+uid)?.end>ts)return this.start({id,m,cmd:{cmd:'input'}})
   if(!m.edited&&!m.forward_origin&&chat===uid&&String(uid)===String(this.env.OWNER_ID)&&url&&/^(обновить связь|оновити зв’язок|refresh connection)$/iu.test(m.text))return this.start({id,m,url})
   if(this.env.BILLING!=='1'&&['plan','terms','paysupport','cancelplan'].includes(cmd?.cmd))return

   if(chat<0&&this.env.BILLING==='1'&&this.env.SUPPORT&&cfg.dest&&!cfg.free&&cfg.trial==null){
     cfg.trial=ts+172800;this.save(chat,cfg)
     await this.remind(chat,cfg)
   }
   const plan=chat>0||cfg.free||this.env.BILLING!=='1'||!this.env.SUPPORT||Math.max(cfg.end||0,cfg.trial||0)>ts
   if(query&&!plan&&!/^(review:|locale:|c:)/.test(m.data))return
   if(query){
     if(chat<0&&/^(policy:|powers$|locale:)/.test(m.data))await this.refreshMenu(chat,m.message_id)
     return this.start({id,m,cmd:{cmd:'callback'}})
   }
   if(!plan&&!['plan','link','id','unlink','help','settings','language','locale','terms','paysupport','cancelplan'].includes(cmd?.cmd))return
   if(writing&&m.media_group_id&&m.photo&&(!m.caption||parsed?.book))return collect(this,id,m,parsed)
   if(cmd?.cmd==='ignore')return
   if(m.sticker&&chat>0&&String(uid)===String(this.env.OWNER_ID)&&!m.forward_origin)return this.start({id,m})
   if(cmd?.cmd==='grant'&&String(uid)!==String(this.env.OWNER_ID))return
   const active=chat<0&&working(cfg)&&plan
   const linked=m.reply_to_message
   // Продолжают разговор ответом на её слова: имя уже не нужно. На меню, муты и карточки это не действует.
   const replied=active&&!m.query&&!m.edited&&!m.sender_chat&&!m.forward_origin&&!m.from?.is_bot&&!addressed(t)&&!!linked&&
     String(linked.from?.id)===String(this.env.BOT_ID)&&spoke(this,chat,linked.message_id)&&!justLaugh(t)&&permitted(this,chat,uid,{cmd:'ask'},cfg)
   if(replied&&cmd?.cmd==='thanks')cmd=null
   const action={id,m,cmd}
   if(cmd?.life&&(!active||cmd.cmd==='thanks'&&!linked)){
     cmd=null;action.cmd=null
   }
   if(chat<0&&cmd&&!permitted(this,chat,uid,cmd,cfg)&&!(cmd.cmd==='divorce'&&this.get('pair:'+chat+':'+uid))){
     if(cmd.direct&&active&&permitted(this,chat,uid,{cmd:'help'},cfg)&&this.limit(w,'denial',60)){
       save();return this.start({id,m,denied:cmd})
     }
     return
   }
   if(active&&!m.edited&&!m.sender_chat&&!m.forward_origin&&(linked||rank(this,chat,uid)||addressed(t))){
     const bare=norm(t).replace(/^(?:ириска|іриска|іриско|iriska)[, ]+/,'')
     const missing=/^(антиспам|антифлуд|антирейд|anti-spam|anti-flood|anti-raid)$/.test(bare)
     if(missing||cmd?.cmd==='assign'&&!linked&&!cmd.target&&!cmd.nick)return this.start({id,m,incomplete:bare,cmd:{cmd:'help'}})
   }
   if(active&&uid&&!m.sender_chat&&(cmd||addressed(t))){
     // A command counts as a visit but must not inflate the leaderboard.
     this.exec('UPDATE people SET lastSeen=? WHERE c=? AND u=? AND lastSeen<?',ts,chat,uid,ts-3600)
   }
   if(cmd?.cmd==='me'){
     if(!this.limit(w,'profile:'+uid,10))return
     save();return this.start(action)
   }
   if(cmd?.cmd==='play'){
     if(chat>=0||!enabled(cfg,'rp'))return
     if(cmd.adult&&!cfg.adult)return
     if(!cmd.target&&!linked&&!cmd.adult)return this.start(action)
     if(!cmd.target&&(!linked?.from||linked.sender_chat||linked.chat?.id!==chat))return
     if(!this.limit(w,'rp:'+uid,10)||!this.limit(w,'rp',60,10))return
     save()
     if(this.pace){
       this.persist(action,1);await this.schedule(ts+1);return
     }
     return this.start(action)
   }
   if(cmd&&!cmd.direct&&short.includes(cmd.cmd)&&!this.limit(w,'short:'+cmd.cmd,60))return
   if(cmd&&!cmd.direct&&short.includes(cmd.cmd))save()
   if(cmd?.cmd==='report'){
     if(!cmd.arg&&active&&enabled(cfg,'reports')&&linked?.from&&!linked.sender_chat&&linked.chat?.id===chat&&register(this,action,cfg))return this.start(action)
     return
   }
   if(cmd)return this.start(action)
   if(chat===uid&&t&&!m.edited&&!m.forward_origin){
     const wish=order(t),mine=wish&&groups(this,uid,6),c=mine&&(mine.find(([id])=>id===this.get('selected:'+uid))||mine[0])?.[0]
     if(c)return this.start({id,m,order:{...wish,c}})
     return this.start({id,m,cmd:{cmd:'menu'}})
   }
   if(m.left_chat_member)departed(this,chat,m.left_chat_member.id)
   if(active&&m.left_chat_member)rememberWriter(this,chat,m.left_chat_member,true)
   if(m.new_chat_title||m.left_chat_member||m.pinned_message||m.new_chat_photo||m.delete_chat_photo)return
   if(!active||(!uid&&!m.sender_chat))return
   const named=addressed(t)&&!m.sender_chat&&!m.forward_origin&&!m.edited
   if(!named&&!m.sender_chat&&!m.new_chat_members&&!m.edited)rememberWriter(this,chat,m.from)
   const policy={...cfg.policy}
   for(const k of ['spam','flood','raid','words'])if(!enabled(cfg,k))delete policy[k==='words'?'rules':k]
   for(const field of ['rates','fresh','quiet'])for(const [k,v] of Object.entries(w[field]))
      if(ts-(Array.isArray(v)?v.at(-1):v)>300)delete w[field][k]
   for(const u of m.new_chat_members||[])if(!u.is_bot){
     w.fresh[u.id]=ts
     joined(this,chat,u.id,m.date)
     await returned(this,id,m,u)
   }
   if(t&&minor(t)){
     if(mode(cfg)==='off')return
     action.authorName=m.from?.first_name;action.minor=true;action.type='mod';action.started=true
     const data=context([],m,ts,cfg)
     action.m={chat:{id:chat,type:m.chat.type,has_protected_content:m.chat.has_protected_content},from:{id:uid},sender_chat:m.sender_chat&&{id:m.sender_chat.id},
       message_id:m.message_id,date:m.date,has_protected_content:m.has_protected_content}
     await this.start(action)
     if(cfg.ai&&this.env.AI&&reserve(this.stats,chat,'mod',data,this.env.CHAT_COUNT)){
       this.set('day',this.stats)
       return {type:'mod',data,urgent:true}
     }
     return
   }
   const hit=detect(m,m.new_chat_members?policy:{...policy,externalRaid:true},w,m.date||ts)
   if(m.new_chat_members&&enabled(cfg,'raid')&&await arrivals(this,id,m,cfg,w,hit)){save();return}
   const counted=await count(this,cfg,m,cmd,hit)
   if(m.new_chat_members&&enabled(cfg,'welcome'))await gather(this,action,hit?.raid||enabled(cfg,'raid')&&raiding(this,chat,cfg))
   const actor=hit?.raid?0:m.sender_chat?.id||uid
   if(hit){
     action.hit=hit
     action.quiet=ts-(w.quiet[actor]||0)<30
     if(!action.quiet)w.quiet[actor]=ts
   }
   if(policy.flood||policy.spam||policy.raid||hit||m.new_chat_members)save()
   else if(counted){
     // Concurrent deliveries share a single durable checkpoint before acknowledgement.
     this.pending??=new Map()
     if(!this.pending.has(chat)){
       const ready=this.batchDelay?new Promise(resolve=>setTimeout(resolve,this.batchDelay)):Promise.resolve()
       this.pending.set(chat,ready.then(save).finally(()=>this.pending.delete(chat)))
     }
     await this.pending.get(chat)
   }
   if(hit&&(!hit.uncertain||action.quiet||!cfg.ai))return this.start(action)
   if(m.sticker?.file_unique_id&&enabled(cfg,'stickers')&&!m.sender_chat)return classify(this,action)
   if(!t||m.sender_chat||policy.except?.includes(uid))return hit?this.start(action):undefined
   if(m.edited)return
   const thread=chat+':'+(m.message_thread_id||0)
   const history=(this.memory.get(thread)||[]).filter(x=>ts-x.time<120)
   // Говорит, если её позвали по имени или ответили на её реплику.
   if(named&&!permitted(this,chat,uid,{cmd:'ask'},cfg))return
   const heard=named||replied&&!hit&&!suspect(t)
   const wish=heard&&!hit&&order(t)
   if(wish&&(named||wish.state||wish.keys?.length)){
     if(!this.limit(w,'talk:'+uid,3))return
     action.order={...wish,c:chat};save();return this.start(action)
   }
   action.lineage=heard&&!hit&&lineage(t,creator(this,uid))||undefined
   if(action.lineage){
     if(!this.limit(w,'talk:'+uid,5))return
     action.ttl='talk';save();return this.start(action)
   }
   const ask=heard&&!hit&&question(named?t:'Ириска, '+t,cfg,m,this)
   if(ask&&(named||!ask.personal&&!['about','hint'].includes(ask.kind))){
     if(!ask.personal&&!['about','hint'].includes(ask.kind)&&(!this.limit(w,'ask:'+uid,5)||!this.limit(w,'ask',60,20)))return
     action.ask=ask;action.ttl='talk';action.cmd={cmd:'ask'}
     action.m={chat:m.chat,from:{id:uid},message_id:m.message_id,message_thread_id:m.message_thread_id,date:m.date}
     const data=ask.kind==='about'?request(this,action,m,w,cfg):prepare(this,action)
     save()
     if(!data)return this.start(action)
     action.waiting='world';this.persist(action,5);await this.schedule(ts+5)
     return {type:'world',data}
   }
   action.pair=pair(this,m,cfg)
   const type=action.pair?'fight':heard&&!hit?'talk':enabled(cfg,'ai')&&(cfg.ai&&(hit||suspect(t)||w.fresh[uid])||cfg.abuse&&screen(m))?'mod':null
   const hidden=parse(linked?.text||'',this.env.BOT_USERNAME)?.adult
   const data=type&&context(history,hidden?{...m,reply_to_message:null}:m,ts,cfg,type==='talk')
   if(type==='talk'){delete data.examples;if(chat<0&&(m.chat.title||cfg.title))data.chatName=String(m.chat.title||cfg.title).slice(0,100);if(rank(this,chat,uid,cfg)===6)data.boss=action.boss=true;action.replied=replied;if(data.reply&&String(linked?.from?.id)===String(this.env.BOT_ID))data.reply.author='Iriska (you)';Object.assign(data,tone(this,chat,cfg),{creator:creator(this,uid),dialog:dialog(this,chat,uid)},creator(this,uid)?affection(this,chat,uid,cfg,cfg.lang||this.get('lang:'+uid)||'ru',data.current.text):{});action.asked=data.current.text.slice(0,200)}
   if(!named&&t&&linked&&String(linked.from?.id)===String(this.env.BOT_ID)){
     reacted(this,chat,linked.message_id,t)
     if(!hit&&active&&uid&&!m.from.is_bot&&justLaugh(t)&&spoke(this,chat,linked.message_id)&&permitted(this,chat,uid,{cmd:'ask'},cfg)&&this.limit(w,'heart',20)){
       save();return this.start({id,m:{chat:m.chat,from:{id:uid},message_id:m.message_id,date:m.date},heart:heart()})
     }
   }else if(!named&&t&&!linked)overheard(this,chat,uid,t,history)
   this.memory.set(thread,[...history.slice(-5),{time:ts,msg:{text:t.slice(0,400),from:m.from,entities:m.entities}}])
   for(const [k,v] of this.memory)if(ts-v.at(-1).time>=120)this.memory.delete(k)
   if(!type)return
   if(type==='mod'&&m.reply_to_message&&m.reply_to_message.from?.is_bot&&hidden)return
   // С создателем болтает почти без пауз: молчание в ответ выглядело как холодность.
   if(type==='talk'&&(!this.limit(w,'talk:'+uid,creator(this,uid)?5:replied?8:30)||!this.limit(w,'talk',60,replied?12:5)))return
   if(type==='mod'&&!hit){
     if(ts-(w.quiet[actor]||0)<30)return
     w.quiet[actor]=ts
   }
   save()
   if(type==='mod'){action.authorName=m.from?.first_name;action.mild=!hit&&!suspect(t)}
   action.type=type
   action.sample=data.current.text.slice(0,90)
   action.m={chat:{id:chat,type:m.chat.type,has_protected_content:m.chat.has_protected_content},from:{id:uid},
       quote:!!m.quote||/[«»“”"]/.test(t)||[...(m.entities||[]),...(m.caption_entities||[])].some(e=>/blockquote|code|pre/.test(e.type)),forward_origin:!!m.forward_origin,has_protected_content:m.has_protected_content,message_id:m.message_id,date:m.date,message_thread_id:m.message_thread_id,
       text:type==='talk'?t.slice(0,300):'',reply_to_message:linked&&{from:linked.from,chat:linked.chat,message_id:linked.message_id,sender_chat:linked.sender_chat}}
   return this.requestAI(action,data)
 }
 async requestAI(action,data){
   const chat=action.m.chat.id,type=action.type,ts=now()
   if(type==='fight'&&!this.env.AI)return this.start(action)
   if(!reserve(this.stats,chat,type,data,this.env.CHAT_COUNT)){
     if(type!=='talk')return this.start(action)
     // Запас кончился: честно говорим об этом раз в час, а не молчим и не твердим одно и то же.
     if(ts-this.get('spent:'+chat,0)<3600)return
     this.set('spent:'+chat,ts);action.spent=true;return this.start(action)
   }
   this.set('day',this.stats)
   action.waiting=type;this.persist(action,9);await this.schedule(ts+9)
   return {type,data}
 }
 async remind(chat,cfg){
   const end=Math.max(cfg.end||0,cfg.trial||0)
   if(this.env.BILLING!=='1'||!this.env.SUPPORT||!end||cfg.free)return
   const due=cfg.trial===end&&end-now()>21600?end-21600:end
   const id=Number(chat)*2
   if(!Number.isSafeInteger(id))return
   this.persist({id,expiry:chat,end},due-now())
   await this.schedule(due)
 }
 async start(j){
   if(j.m?.reply_to_message){
     if(j.cmd?.cmd==='stickerRule')j.stickerID=j.m.reply_to_message.sticker?.file_unique_id
     if(j.cmd?.cmd==='assign')j.name=j.m.reply_to_message.from?.first_name
     const r=j.m.reply_to_message
     if(['mute','warn','kick','ban','delete','report'].includes(j.cmd?.cmd)&&r.chat?.id===j.m.chat.id&&!r.from?.is_bot&&!r.sender_chat)j.lesson=snapshot(r)
     j.m={...j.m,reply_to_message:{chat:{id:r.chat?.id},message_id:r.message_id,
       from:r.from&&{id:r.from.id,first_name:r.from.first_name,username:j.cmd?.nick&&r.from.username,is_bot:!!r.from.is_bot},sender_chat:r.sender_chat&&{id:r.sender_chat.id}}}
   }
   // Keep only IDs and flags for evidence. Telegram forwards by message_id.
   if(j.hit&&!j.type){
     const m=j.m
     j.m={chat:{id:m.chat.id,type:m.chat.type,has_protected_content:m.chat.has_protected_content},
       message_id:m.message_id,date:m.date,from:m.from&&{id:m.from.id},sender_chat:m.sender_chat&&{id:m.sender_chat.id},
       message_thread_id:m.message_thread_id,has_protected_content:m.has_protected_content}
   }
   if(this.pace&&j.hit?.action==='delete'&&!j.m.sender_chat&&!j.m.has_protected_content&&!j.m.chat.has_protected_content&&!j.hit.series){
     j.batchable=true;j.started=true
     this.persist(j,1);await this.schedule(now()+1);return
   }
   this.persist(j)
   await this.schedule(now()+30)
   return this.work(j)
 }
 async work(j){
   if(this.busy.has(j.id))return
   this.busy.add(j.id)
   try{
     if(j.inFlight){this.set('check:'+j.id,{method:j.inFlight});return this.complete(j)}
     delete j.waiting
     if(j.notice||!j.m?.date||j.m.successful_payment||j.m.refunded_payment||j.m.migrate_to_chat_id||now()-j.m.date<=300||j.started)
       await execute(this,j)
     this.complete(j)
     if(j.expiry&&j.end>now())await this.remind(j.expiry,this.cfg(j.expiry))
   }catch(e){
     if(e.retry){
       delete j.inFlight
       this.persist(j,e.retry);await this.schedule(now()+e.retry)
     }else if(!j.inFlight&&!e.permanent&&!j.failed){
       j.failed=true;this.persist(j,3);await this.schedule(now()+3)
     }else{
       this.set('check:'+j.id,{method:j.inFlight||'internal',code:e.code||0})
       this.complete(j)
     }
   }finally{this.busy.delete(j.id)}
 }
 complete(j){
   if(j.logLock&&this.get('writing:'+j.logLock)===j.id)this.del('writing:'+j.logLock)
   this.exec('INSERT OR IGNORE INTO done VALUES(?,?)',j.id,now())
   this.exec('DELETE FROM jobs WHERE id=?',j.id)
 }
 async track(chat,kind,ids,stamp=now()){
   if(chat>=0||!ids[0])return
   const cfg=this.cfg(chat),fixed={staff:3600,result:60}[kind]
   const seconds=fixed??cfg.timers?.[kind]??delays[kind]
   if(!seconds||!fixed&&!enabled(cfg,'timers')||sources(this,chat).length)return
   const q=this.get('cleanup',{}),room=q[chat]??={}
   for(const id of ids)if(id>0)room[id]=[now()+seconds,stamp+172800,kind==='menu'?ids[0]:0]
   this.set('cleanup',q)
   await this.schedule(now()+seconds)
 }
 async refreshMenu(chat,mid){
   const q=this.get('cleanup',{}),room=q[chat]
   if(!room?.[mid]?.[2])return
   const delay=this.cfg(chat).timers?.menu??delays.menu
   for(const row of Object.values(room))if(row[2]===mid&&delay)row[0]=now()+delay
   this.set('cleanup',q)
 }
 async cleanup(){
   const queue=this.get('cleanup',{})
   let budget=8
   for(const [chat,room] of Object.entries(queue)){
     const due=Object.keys(room).filter(id=>room[id][0]<=now()).map(Number)
     while(due.length&&budget-->0){
       const ids=due.splice(0,100),batch=ids.filter(id=>room[id][1]>now())
       const r=batch.length?await this.tg('deleteMessages',{chat_id:+chat,message_ids:batch}).catch(()=>({})): {ok:true}
       const latest=this.get('cleanup',{}),current=latest[chat]
       for(const id of ids)if(current?.[id]?.[0]===room[id][0]){
         if(r.ok||r.error_code===400||r.error_code===403)delete current[id]
         else current[id][0]=now()+(r.parameters?.retry_after||5)
       }
       if(current&&!Object.keys(current).length)delete latest[chat]
       this.set('cleanup',latest)
     }
   }
   let next=Infinity
   for(const room of Object.values(this.get('cleanup',{})))for(const [at] of Object.values(room))next=Math.min(at,next)
   if(next<Infinity)await this.schedule(Math.max(now()+1,next))
 }
 async alarm(){
   await this.run({})
   for(const [c,x] of this.boards||[])if(x.dirty&&x.due<=now())flushTop(this,c,x)
   for(const [c,data] of this.media||[])if(data.dirty){
     if(data.due<=now())flushMedia(this,c)
     else await this.schedule(data.due)
   }
   flushWriters(this)
   await this.cleanup()
   batchLate(this)
   // Merge queued deletes synchronously before any Telegram call. The parent
   // owns all IDs across retries, including after eviction.
   const pending=this.exec("SELECT body FROM jobs WHERE due<=? AND json_extract(body,'$.batchable')=1 ORDER BY due,id LIMIT 18",now()).map(r=>JSON.parse(r.body))
   if(pending.length){
     const first=pending[0],group=pending.filter(x=>x.m.chat.id===first.m.chat.id&&x.hit.reason===first.hit.reason)
     delete first.batchable
     first.batch=group.map(x=>({target:x.m.from.id,id:x.m.message_id}))
     this.persist(first,0)
     for(const child of group.slice(1))this.complete(child)
   }
   for(const row of this.exec("SELECT body FROM jobs WHERE due<=? AND json_extract(body,'$.collectLate') IS NULL AND json_extract(body,'$.batchable') IS NULL ORDER BY json_extract(body,'$.logLock') IS NULL,(json_extract(body,'$.minor') IS TRUE OR json_extract(body,'$.alert') IS NOT NULL) DESC,coalesce(json_extract(body,'$.cmd.cmd')='play',0),due LIMIT 2",now()))await this.work(JSON.parse(row.body))
   const next=this.exec('SELECT min(due) AS t FROM jobs')[0]?.t
   if(next)await this.schedule(Math.max(now()+1,next))
 }
}
