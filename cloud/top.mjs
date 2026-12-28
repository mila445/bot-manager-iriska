import {enabled} from './features.mjs'
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv',dateStyle:'short'})
export function period(t){
 const day=Date.parse(calendar.format(t))/86400000
 return {day,week:day-(day+3)%7}
}
function board(db,c){
 db.boards??=new Map()
 if(!db.boards.has(c))db.boards.set(c,db.get('top:'+c,{people:{},recent:[],albums:[],dirty:0}))
 const x=db.boards.get(c),p=period(Date.now())
 if(x.week!==p.week){x.people={};x.albums=[];x.recent=[]}
 else if(x.day!==p.day)for(const row of Object.values(x.people))row[1]=0
 return Object.assign(x,p)
}
export function flushTop(db,c,x){
 x.dirty=0;db.set('top:'+c,x)
}
async function changed(db,c,x){
 if(!x.dirty){x.due=Math.floor(Date.now()/1000)+60;await db.schedule(x.due)}
 if(++x.dirty>=50)flushTop(db,c,x)
}
export async function count(db,cfg,m,cmd,hit){
 if(!enabled(cfg,'top')||m.edited||m.sender_chat||m.from?.is_bot||!m.from||cmd||hit&&/^(delete|mute)/.test(hit.action))return
 if(/^(ириска|іриска|iriska),\s*.+/iu.test(m.text)||m.reply_to_message?.from?.is_bot&&String(m.reply_to_message.from.id)===String(db.env.BOT_ID))return
 if(!['text','sticker','photo','video','video_note','animation','audio','voice','document','contact','poll','location','dice','game','venue'].some(k=>m[k]))return
 const c=m.chat.id,x=board(db,c),u=m.from.id
 if(m.media_group_id){
   if(x.albums.includes(m.media_group_id))return
   x.albums.push(m.media_group_id);if(x.albums.length>128)x.albums.shift()
 }
 const row=x.people[u]??=['',0,0]
 row[0]=(m.from.first_name||String(u)).replaceAll('@','').slice(0,48)
 row[1]++;row[2]++
 x.recent.push([m.message_id,u,x.day])
 if(x.recent.length>512)x.recent.shift()
 await changed(db,c,x)
}
export async function discount(db,c,ids){
 if(!db.boards?.has(c)&&!enabled(db.cfg(c),'top'))return
 const x=board(db,c),set=new Set(ids)
 let removed=false
 x.recent=x.recent.filter(([id,u,d])=>{
   if(!set.has(id))return true
   const row=x.people[u]
   if(d===x.day)row[1]--
   row[2]--;removed=true
   return false
 })
 if(removed)await changed(db,c,x)
}
export function top({db,chat,actor,tr,send,cmd}){
 if(chat>=0||!enabled(db.cfg(chat),'top'))return
 const i=cmd.week?2:1
 const list=Object.entries(board(db,chat).people).filter(([,v])=>v[i]).sort((a,b)=>b[1][i]-a[1][i])
 const pos=list.findIndex(([id])=>+id===actor)+1
 const lines=list.slice(0,10).map(([,row],n)=>(['🥇','🥈','🥉'][n]||n+1+'.')+' '+row[0]+' · '+row[i])
 return send([cmd.week?tr('Топ недели','Топ тижня','Weekly top'):tr('Топ дня','Топ дня','Daily top'),...lines,
   pos?tr('Ты на '+pos+' месте','Ти на '+pos+' місці','Your place: '+pos):tr('Ты пока вне топа','Ти поки поза топом','No rank yet')].join('\n'))
}
