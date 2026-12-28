// Владелец: «Три раза подряд? На одно и то же сообщение?»
import {live,assert} from './live.mjs'
const T='ищу девочку 14 лет',who=id=>({id,is_bot:false,first_name:'П'})
const urgent=f=>f.list('sendMessage').filter(x=>/СРОЧНО/.test(x.text)).length
const wait=async f=>{for(let i=0;i<12;i++)await f.tick(5)}
live('СРОЧНО: правки, перезапуск и повтор не зовут снова, другой человек зовёт',async f=>{
 f.config({title:'Ч',migrated:true,ranks:{3:{n:5,name:'О'}}})
 const m=f.msg(T,7,{from:who(7)});await f.run({update_id:900,message:m});await f.tick(5)
 for(let i=1;i<4;i++){await f.run({update_id:900+i,edited_message:{...m,edit_date:m.date+i}});await f.tick(5)}
 f.reset();await wait(f);assert.equal(urgent(f),1)
 await f.send(T,7,{from:who(7)});await wait(f);assert.equal(urgent(f),1)
 await f.send(T,8,{from:who(8)});await wait(f);assert.equal(urgent(f),2)
 await f.tick(700);await f.send(T,7,{from:who(7)});await wait(f);assert.equal(urgent(f),3)
})
live('Правка обычного сообщения на опасное всё равно зовёт',async f=>{
 f.config({title:'Ч',migrated:true,ranks:{3:{n:5,name:'О'}}})
 const m=f.msg('привет',7,{from:who(7)});await f.run({update_id:900,message:m});await f.tick(5)
 await f.run({update_id:901,edited_message:{...m,text:T,edit_date:m.date+5}});await wait(f);assert.equal(urgent(f),1)
})
