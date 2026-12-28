import {person,linked} from './person.mjs'
import {say} from './voice.mjs'
import {rollover} from './activity.mjs'
import {addressed} from './ask.mjs'
import {enabled} from './features.mjs'
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv',dateStyle:'short'})
export function period(t){
 const day=Date.parse(calendar.format(t))/86400000
 return {day,week:day-(day+3)%7}
}
export function board(db,c){
 db.boards??=new Map()
 if(!db.boards.has(c)){
   const x=db.get('top:'+c,{people:{},recent:[],albums:[],dirty:0})
   const tail=(db.windows.get(c)||db.get('window:'+c))?.tail
   if(tail&&tail.version===(x.version||0)){
     Object.assign(x.people,tail.people)
     x.recent=[...x.recent,...tail.recent].slice(-512)
     Object.assign(x,{dirty:tail.recent.length,albums:tail.albums,day:tail.day,week:tail.week,due:tail.due})
   }
   db.boards.set(c,x)
 }
 const x=db.boards.get(c),p=period(Date.now())
 if(x.day!==undefined&&x.day!==p.day){
   rollover(db,c,x,p.day)
   if(x.week!==p.week){x.people={};x.albums=[];x.recent=[]}
   else for(const row of Object.values(x.people))row[1]=0
   Object.assign(x,p)
   flushTop(db,c,x)
 }
 return Object.assign(x,p)
}
export function flushTop(db,c,x){
 x.dirty=0;x.version=(x.version||0)+1;db.set('top:'+c,x)
}
function changed(db,c,x){
 // The durable tail survives sleep. Fold it into the full snapshot on the next
 // event or existing alarm, without waking a quiet chat just to rewrite it.
 const now=Math.floor(Date.now()/1000)
 if(!x.dirty)x.due=now+60
 if(++x.dirty>=50||x.due<=now)flushTop(db,c,x)
}
// Save the open batch alongside the existing deduplication window.
// A new full snapshot invalidates its tail even if the object sleeps between writes.
export function checkpoint(db,c,w){
 const x=db.boards?.get(c)
 if(!x)return
 if(!x.dirty){delete w.tail;return}
 const recent=x.recent.slice(-x.dirty)
 const people=Object.fromEntries(recent.map(([,id])=>[id,x.people[id]]))
 w.tail={version:x.version||0,recent,people,albums:x.albums,day:x.day,week:x.week,due:x.due}
}
export async function count(db,cfg,m,cmd,hit){
 if(m.edited||m.sender_chat||m.from?.is_bot||!m.from||cmd||hit&&/^(delete|mute)/.test(hit.action))return
 if(addressed(m.text||m.caption||''))return
 if(!['text','sticker','photo','video','video_note','animation','audio','voice','document','contact','poll','location','dice','game',
   'venue'].some(k=>m[k]))return
 const c=m.chat.id,x=board(db,c),u=m.from.id
 if(m.media_group_id){
   if(x.albums.includes(m.media_group_id))return
   x.albums.push(m.media_group_id);if(x.albums.length>128)x.albums.shift()
 }
 const row=x.people[u]??=['',0,0]
 row[0]=(m.from.first_name||String(u)).replaceAll('@','').slice(0,48)
 row[5]=Math.max(row[5]||0,m.date);row[3]??=m.date;row[4]=m.from.username||null
 row[1]++;row[2]++
 x.recent.push([m.message_id,u,x.day])
 if(x.recent.length>512)x.recent.shift()
 changed(db,c,x)
 return true
}
export async function discount(db,c,ids){
 if(!db.boards?.has(c)&&!db.get('top:'+c))return
 const x=board(db,c),set=new Set(ids)
 let removed=false
 x.recent=x.recent.filter(([id,u,d])=>{
   if(!set.has(id))return true
   const row=x.people[u]
   if(d===x.day)row[1]--
   row[2]--;removed=true
   return false
 })
 if(removed)flushTop(db,c,x)
}
export function top({db,j,chat,actor,tr,send,cmd}){
 if(chat>=0||!enabled(db.cfg(chat),'top'))return
 const i=cmd.week?2:1
 const list=Object.entries(board(db,chat).people).filter(([,v])=>v[i]).sort((a,b)=>b[1][i]-a[1][i])
 const title=cmd.week?tr('Топ недели','Топ тижня','Weekly top'):tr('Топ дня','Топ дня','Daily top')
 if(!list.length)return send(title+'\n'+tr('Топ пока пуст.','Топ поки порожній.','No messages yet.'))
 const pos=list.findIndex(([id])=>+id===actor)+1
 const lines=list.slice(0,10).map(([id,row],n)=>(['🥇','🥈','🥉'][n]||n+1+'.')+' '+person(id,row[0],row[4]||true)+' · '+row[i])
 const place=pos?tr('Ты на '+pos+' месте','Ти на '+pos+' місці','Your place: '+pos):tr('Ты пока вне топа','Ти поки поза топом','No rank yet')
 return send('',linked([title,...lines,place,say(db,j,'top',tr)].join('\n')))
}
