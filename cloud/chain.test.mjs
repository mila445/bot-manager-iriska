import {live,assert} from './live.mjs'
import {parse} from './rules.mjs'
const G=-1001,rep=(id,username)=>({reply_to_message:{message_id:5,from:{id,first_name:'Лис',username},chat:{id:G}}})
const set=(f,r)=>f.config({ranks:Object.fromEntries(Object.entries(r).map(([k,n])=>[k,{n,name:'Лис'}]))})
const n=(f,id)=>f.e.cfg(G).ranks[id]?.n
const say=async(f,t,who,x={})=>{await f.send(t,who,x);await f.tick(61)}
live('Владелец снимает любого: ответом, номером, юзернеймом и разными словами',async f=>{
 for(const w of ['Снять','Снять ранг','Забрать ранг','Снять админа','Снять админку','Снять с должности','Разжаловать','Зняти ранг','Remove rank']){
  set(f,{50:5,60:4});await say(f,w,1,rep(60));assert.equal(n(f,60),0,w)
 }
 set(f,{50:5,60000:4});await say(f,'Снять ранг 60000',1);assert.equal(n(f,60000),0)
 set(f,{50:5,60:4});await say(f,'Снять ранг @lisok',1,rep(60,'Lisok'));assert.equal(n(f,60),0)
 set(f,{50:5,60:4});f.e.writers={rooms:{[G]:[[60,'Лис','Lisok']]},stamp:0};await say(f,'Снять @lisok',1);assert.equal(n(f,60),0,f.last()?.text+JSON.stringify(f.e.writers))
 set(f,{50:5});await say(f,'Снять',1,rep(50));assert.equal(n(f,50),0)
 assert.equal(parse('Снять мут').cmd,'unmute');assert.ok(!parse('забрать'));assert.equal(parse('Повысить @lisok 3').n,3)
})
live('Снять можно и вышедшего, повысить вышедшего нельзя',async f=>{
 set(f,{60:4});f.status.set(60,{status:'left',user:{id:60}})
 await say(f,'Повысить 5',1,rep(60));assert.equal(n(f,60),4)
 await say(f,'Снять',1,rep(60));assert.equal(n(f,60),0)
})
live('Иерархия: ранги раздают только 5 и 6, равных и старших не трогают',async f=>{
 set(f,{40:4,50:5,51:5,60:3,61:6,62:6});f.config({access:{assign:4,demote:4}})
 await say(f,'Повысить 2',40,rep(70));assert.ok(!n(f,70))
 await say(f,'Снять',40,rep(60));assert.equal(n(f,60),3)
 await say(f,'Повысить 4',50,rep(60));assert.equal(n(f,60),4)
 await say(f,'Повысить 5',50,rep(60));assert.equal(n(f,60),4)
 await say(f,'Снять',50,rep(51));assert.equal(n(f,51),5)
 await say(f,'Снять',50,rep(61));assert.equal(n(f,61),6)
 await say(f,'Снять',50,rep(60));assert.equal(n(f,60),0)
 await say(f,'Снять',61,rep(51));assert.equal(n(f,51),0)
 await say(f,'Снять',61,rep(62));assert.equal(n(f,62),6)
 await say(f,'Снять',1,rep(62));assert.equal(n(f,62),0)
})
live('Люди и ранги в меню',async f=>{
 set(f,{50:5,60:4});f.config({title:'Чат',joined:'home'})
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start');await f.press(/Мои чаты/);await f.press(/Чат/);await f.press(/Ранги/);await f.press(/Люди и ранги/);await f.press(/4 · Лис/)
 await f.press(/Снять ранг/);assert.equal(n(f,60),0)
})
