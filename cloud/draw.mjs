import {person,escape} from './person.mjs'
import {units} from './catalog.mjs'
import {working} from './journal.mjs'
import {threshold} from './access.mjs'
import {rank} from './ranks.mjs'
const now=()=>Math.floor(Date.now()/1000)
function select(ids,count){
 const result=[],random=new Uint32Array(1)
 while(ids.length&&result.length<count){
   const n=ids.length,max=2**32-2**32%n
   do{crypto.getRandomValues(random)}while(random[0]>=max)
   const i=random[0]%n
   result.push(ids[i]);ids[i]=ids[n-1];ids.pop()
 }
 return result
}
export async function draw({db,chat:c,cmd,actor,m,ack,j,card,tr,send},item){
 if(item){
   const x=db.get(item.draw)
   if(!x||x.end<=now()||m.from.is_bot||rank(db,c,actor)<threshold(db.cfg(c),'enter'))return ack('⏳')
   if(Object.hasOwn(x.players,actor))return ack(tr('Ты уже в списке','Ти вже у списку','Already entered'))
   x.players[actor]=m.from.first_name||tr('Участник','Учасник','Member')
   db.set(item.draw,x);return ack('✓')
 }
 const match=cmd.value.match(/^(\d+\s*\p{L}+)\s+(\d{1,2})\s+(.{1,150})$/u)
 const length=match?.[1].match(/^(\d+)\s*(\p{L}+)$/u)
 const seconds=length&&Number(length[1])*units[length[2].toLowerCase()]
 if(!seconds||seconds>2592000||+match[2]<1||+match[2]>20)return send(tr('Например «Розыгрыш 2 часа 1 Книга».',
   'Наприклад «Розіграш 2 години 1 Книга».','Try “Giveaway 2 hours 1 Book”.'))
 const key='draw:'+c+':'+j.id
 j.ttl='keep'
 j.drawEnd??=now()+seconds
 const end=j.drawEnd
 const text='🎁 '+match[3]+'\n'+tr('Победителей','Переможців','Winners')+' · '+match[2]+'\n'+
   tr('До','До','Until')+' '+new Intl.DateTimeFormat('ru',{timeZone:'Europe/Kyiv',dateStyle:'short',timeStyle:'short'}).format(end*1000)+
   tr(' по Киеву',' за Києвом',' Kyiv time')
 await card(c,text,{life:'draw',draw:key},[[[tr('Участвовать','Взяти участь','Enter'),'enter']]],Math.max(1,end-now()))
 if(db.get(key))return
 db.set(key,{players:{},count:+match[2],prize:match[3],end})
 db.persist({id:-5000000000000-j.id,finishDraw:key,started:true,m:{chat:m.chat,from:m.from,date:now()}},end-now())
 await db.schedule(end)
}
export async function finishDraw({db,chat,j,tr,send}){
 const x=db.get(j.finishDraw)
 if(!x||!working(db.cfg(chat)))return
 if(!x.result){
   const ids=select(Object.keys(x.players),x.count)
   x.result='🎁 '+escape(x.prize)+'\n'+(ids.length?tr('Победители','Переможці','Winners')+'\n'+
     ids.map(id=>person(id,x.players[id])).join('\n'):tr('Участников не было.','Учасників не було.','No entries.'))
   delete x.players
   db.set(j.finishDraw,x)
 }
 j.ttl='keep'
 return send(x.result,{parse_mode:'HTML'})
}
