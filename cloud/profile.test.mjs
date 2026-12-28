// TASKS.md, часть Д: профиль. Не менять.
import {live,assert} from './live.mjs'
const settle=async f=>{for(let i=0;i<8;i++)await f.tick(2)}
const who={from:{id:7,is_bot:false,first_name:'Вася'}}
const photos=n=>(m,p)=>m==='getUserProfilePhotos'?{ok:true,result:{total_count:n,photos:n?[[{file_id:'small',width:160,height:160},{file_id:'big',width:640,height:640}]]:[]}}:undefined
const setup=f=>f.config({owner:1,title:'Чат',migrated:true,ranks:{7:{n:3,name:'Вася'}}})

live('кто я и мой профиль: аватар и подпись',async f=>{
 setup(f);f.handle=photos(1)
 for(const s of ['Кто я','Мой профиль','Ириска, мой профиль']){
   const n=f.list('sendPhoto').length;await f.send(s,7,who);await settle(f)
   const x=f.list('sendPhoto').slice(n);assert.equal(x.length,1,s)
   assert.equal(x[0].photo,'big');assert.match(x[0].caption,/Вася/);assert.doesNotMatch(x[0].caption,/undefined|null|NaN/)
 }
})
live('аватар закрыт: профиль текстом',async f=>{
 setup(f);f.handle=photos(0);await f.send('Кто я',7,who);await settle(f)
 assert.equal(f.list('sendPhoto').length,0);assert.match(f.last()?.text||'',/Вася/)
})
live('фото не отправилось: профиль текстом',async f=>{
 setup(f);const p=photos(1);f.handle=(m,x)=>m==='sendPhoto'?{ok:false,error_code:400,description:'Bad Request: wrong file identifier'}:p(m,x)
 await f.send('Кто я',7,who);await settle(f);assert.match(f.last()?.text||'',/Вася/)
})
live('пред виден в профиле только у своего',async f=>{
 setup(f);f.handle=photos(0);f.config({ranks:{}})
 await f.send('Пред флуд',1,{reply_to_message:f.msg('плохо',7,who)});await settle(f)
 await f.send('Кто я',7,who);await settle(f);assert.match(f.last().text,/1\s*\/\s*3/)
 await f.send('Кто я',8,{from:{id:8,is_bot:false,first_name:'Петя'}});await settle(f)
 assert.match(f.last().text,/Петя/);assert.doesNotMatch(f.last().text,/\/\s*3/)
})
live('счёт за всё время: сообщения через сутки и перезапуск, без топа',async f=>{
 setup(f);f.handle=photos(0);f.config({ranks:{}})
 for(let i=0;i<5;i++){await f.send('сообщение '+i,7,who);await f.tick(20)}
 await f.tick(86400);f.reset()
 for(let i=0;i<2;i++){await f.send('ещё '+i,7,who);await f.tick(20)}
 await f.send('Кто я',7,who);await settle(f)
 assert.match(f.last().text,/Сообщений\D{0,12}7\b/)
})
live('счёт наказаний не уменьшается от снятия',async f=>{
 setup(f);f.handle=photos(0);f.config({ranks:{}})
 const bad=()=>({reply_to_message:f.msg('плохо',7,who)})
 await f.send('Пред флуд',1,bad());await settle(f);await f.send('Снять пред',1,bad());await settle(f)
 await f.send('Мут 5 флуд',1,bad());await settle(f)
 await f.send('Кто я',7,who);await settle(f)
 assert.match(f.last().text,/преды 1\b/i);assert.match(f.last().text,/муты 1\b/i);assert.doesNotMatch(f.last().text,/1\s*\/\s*3/)
})
live('полоска: длина, цвет и подпись',async()=>{
 const {activity,cool}=await import('./activity.mjs')
 const row=(c,n)=>c.repeat(n)+'⬜'.repeat(10-n)
 for(const [heat,c,n,mood] of [[500,'🟩',10,'огонь чата'],[25,'🟩',8,'в ударе'],[10,'🟨',6,'на связи'],[2,'🟥',3,'затихает'],[0,'⬜',0,'спит']]){
   const x=activity(heat,50);assert.equal(x.cells,n,String(heat));assert.equal(x.bar,row(c,n));assert.equal(x.mood[0],mood);assert.equal(x.mood.length,3)
 }
 assert.equal(cool(40,0),40);assert.equal(cool(40,3),20);assert.equal(cool(40,6),10)
})
live('полоска в профиле остывает, если человек молчит',async f=>{
 setup(f);f.handle=photos(0)
 const cells=()=>{const s=f.last().text.match(/[🟩🟨🟥⬜]{10}/u)?.[0];assert.ok(s,'нет полоски из 10 клеток');return [...s].filter(x=>x!=='⬜').length}
 for(let i=0;i<30;i++){await f.send('сообщение '+i,7,who);await f.tick(5)}
 await f.send('Кто я',7,who);await settle(f);const hot=cells()
 await f.tick(7*86400);await f.send('Кто я',7,who);await settle(f);const mid=cells()
 await f.tick(40*86400);await f.send('Кто я',7,who);await settle(f);const cold=cells()
 assert.ok(hot>=7&&mid<hot&&cold<mid&&cold<=1,[hot,mid,cold].join())
})
live('сколько времени в чате: словами',async()=>{
 const {span}=await import('./activity.mjs')
 const d=s=>Date.parse(s+'Z'),from=d('2026-01-10T10:00')
 for(const [to,x] of [['2026-01-10T10:05','5 минут'],['2026-01-10T13:20','3 часа 20 минут'],['2026-01-12T15:00','2 дня 5 часов'],['2026-02-22T10:00','1 месяц 12 дней'],['2027-01-10T10:00','1 год'],['2027-03-10T10:00','1 год 2 месяца'],['2037-05-10T10:00','11 лет']])
   assert.equal(span(from,d(to),'ru'),x)
})
