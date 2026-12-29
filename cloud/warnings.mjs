import {icon} from './style.mjs'
import {person,linked,escape} from './person.mjs'
import {allowed,rank} from './ranks.mjs'
const now=()=>Math.floor(Date.now()/1000)
const week=604800
export const warnKey=(c,u)=>'warn:'+c+':'+u
export function warnings(db,c,u){
 const k=warnKey(c,u),old=db.get(k,[])
 const live=old.filter(x=>(x.time??now())+week>now())
 if(old.length!==live.length||live.some(x=>x.time==null)){
   for(const x of live)x.time??=now()
   db.set(k,live)
 }
 return live
}
export function warnPolicy(cfg){
 const p=cfg.policy?.warns
 return {act:['ban','kick'].includes(p?.act)?p.act:'mute',minutes:[60,360,1440,10080].includes(p?.minutes)?p.minutes:1440}
}
export function consequence(p,tr){
 if(p.act==='kick')return tr('кик','кік','kick')
 if(p.act==='ban')return tr('бан','бан','ban')
 return tr('мут на ','мут на ','mute for ')+tr(
   {60:'час',360:'6 часов',1440:'сутки',10080:'неделю'}[p.minutes],
   {60:'годину',360:'6 годин',1440:'добу',10080:'тиждень'}[p.minutes],
   {60:'one hour',360:'6 hours',1440:'one day',10080:'one week'}[p.minutes])
}
export function settings(cfg,tr,make,choice){
 const p=warnPolicy(cfg)
 if(['ban','kick','mute'].includes(choice))p.act=choice
 if([60,360,1440,10080].includes(+choice))p.minutes=+choice
 if(choice)(cfg.policy??={}).warns=p
 const text=tr('Три преда — ','Три преди — ','Three warnings — ')+consequence(p,tr)
 const names=tr(['Мут','Кик','Бан'],['Мут','Кік','Бан'],['Mute','Kick','Ban'])
 const rows=[['mute','kick','ban'].map((k,i)=>make((p.act===k?'✓ ':'')+names[i],k))]
 const times=tr(['1 час','6 часов','Сутки','Неделя'],['1 год','6 год','Доба','Тиждень'],['1 hour','6 hours','Day','Week'])
 if(p.act==='mute')rows.push([60,360,1440,10080].map((n,i)=>make((p.minutes===n?'✓ ':'')+times[i],n)))
 return {text,rows}
}
export function listText(db,c,target,tr){
 const rows=warnings(db,c,target)
 return [tr('Преды','Преди','Warnings')+' · '+rows.length+'/3',...rows.map(({time,reason},i)=>{
   const days=Math.ceil((time+week-now())/86400)
   const d=days===1?tr('день','день','day'):days<5?tr('дня','дні','days'):tr('дней','днів','days')
   return (i+1)+'. '+(reason||'—').slice(0,300)+tr(' · сгорит через ',' · зникне за ',' · expires in ')+days+' '+d
 })].join('\n')
}
export function beginWarning(ctx,task){
 const {db,j}=ctx,{c,target,op}=task,k=warnKey(c,target)
 if(op==='warn'&&rank(db,c,target)>=2)return false
 j.cycle??=db.get('cycle:'+k,0)
 return j.warning||j.cycle===db.get('cycle:'+k,0)
}
export function changeWarning(ctx,task){
 const {db,j}=ctx,{c,target,op,reason}=task,k=warnKey(c,target)
 if(j.warning)return j.warning
 if(!beginWarning(ctx,task))return
 const rows=warnings(db,c,target)
 if(rows.some(x=>x.pending&&x.id!==j.id&&db.exec('SELECT id FROM jobs WHERE id=?',x.id).length))return
 if(op==='warn'){
   if(rows.length>=3)rows.splice(0,rows.length-2)
   rows.push({id:j.id,time:now(),reason:reason||'—',pending:rows.length===2})
 }else if(op==='resetwarns')rows.length=0
 else rows.pop()
 db.set(k,rows)
 j.warning={rows,policy:warnPolicy(db.cfg(c)),third:op==='warn'&&rows.length===3}
 db.persist(j)
 return j.warning
}
export function completeWarning(ctx,task){
 const {db,j}=ctx,k=warnKey(task.c,task.target)
 if(j.warning.third&&!j.applied){
   if(!j.warning.failed){db.set(k,[]);db.set('cycle:'+k,j.id)}
   else db.set(k,j.warning.rows.map(x=>({...x,pending:false})))
 }
}
export function warningText(ctx,task){
 const {tr,j}=ctx,{rows,policy,third,failed}=j.warning
 const head=task.op==='warn'?tr('пред','пред','warning'):task.op==='unwarn'?
   tr('снятие преда · осталось','зняття преда · залишилось','warning removed · remaining'):
   tr('преды сброшены','преди скинуто','warnings cleared')
 const label=head+' '+rows.length+'/3'
 const what=consequence(policy,tr)
 const reason=task.op==='warn'&&task.reason&&task.reason!=='—'?' · '+(task.publicReason||task.reason||'—').slice(0,200):''
 const more=third?failed?tr('мне не хватает прав','мені бракує прав','I lack permissions'):what:
   rows.length===2?tr('Ещё один, и ','Ще один, і ','One more means ')+what:''
 return {label:label+(third?' · '+more:''),extra:third?rows.map(x=>x.reason.slice(0,150)).join(' · '):'',
   text:icon(ctx.db,third?policy.act:'warn')+' '+person(task.target,task.name)+', '+label+escape(reason)+(more?'. '+more:'')}
}
export async function warningCard(ctx,task,text){
 const {card,tr,j,db}=ctx
 const {c,target,id}=task
 j.ttl='penalty'
 const body={warning:{c,target,id,name:task.name,revision:db.cfg(c).revision||0}}
 const buttons=[[tr('Снять','Зняти','Remove'),'unwarn'],[tr('Мут','Мут','Mute'),'mute'],[tr('Бан','Бан','Ban'),'ban']]
 await card(c,text,body,[buttons],db.cfg(c).timers?.penalty||3600,linked(text))
}
export async function warningButton(ctx,item,k,op){
 const {db,member,actor,ack,j,moderate,call,tr}=ctx,{c,target,revision}=item.warning
 if(!await allowed(db,member,c,actor,op,target)||revision!==(db.cfg(c).revision||0))return ack('⛔')
 const x=db.get(k)
 if(!x||x.claim&&x.claim!==j.id)return ack('⛔')
 x.claim=j.id;db.set(k,x)
 await ack('✓')
 await moderate({...item.warning,by:actor,op,seconds:op==='mute'?900:0,reason:tr('Пред','Пред','Warning')})
 if(j.applied){
   db.del(k)
   return call('editMessageReplyMarkup',{chat_id:c,message_id:item.card,reply_markup:{inline_keyboard:[]}})
 }
}
