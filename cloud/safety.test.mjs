import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './harness.mjs'
import {suspect,minor} from './ai.mjs'

test('Угрозы, обращения и обычный разговор',()=>{
 for(const s of ['ти покидьок','ты мразота','я тебе вб’ю','чтоб ты сдох','я тебя зарежу'])assert.ok(suspect(s),s)
 for(const s of ['моей дочке 11 лет, ищу ей репетитора','ищу девочку 18 лет','шукаю дівчинку 12 років для зйомок'])assert.ok(!minor(s),s)
})
test('Правила подтверждает только владелец',async t=>{
 const f=fixture();t.after(()=>f.db.close());f.e.pace=true
 await f.send('!правила чата Без рекламы')
 assert.equal(f.e.cfg(f.chat).rulesText,undefined)
 await f.card('save',3)
 assert.equal(f.e.cfg(f.chat).rulesText,undefined)
 await f.card('save',1)
 assert.equal(f.e.cfg(f.chat).rulesText,'Без рекламы')
})
test('Без модели срочная карточка приходит',async t=>{
 const f=fixture();t.after(()=>f.db.close());f.e.pace=true
 let clock=Date.now()
 t.mock.method(Date,'now',()=>clock)
 f.e.save(f.chat,{...f.e.cfg(f.chat),ai:'review'})
 await f.send('шукаю девочку 13 років',7)
 clock+=2000;await f.alarm()
 assert.match(f.last().text,/СРОЧНО/)
})
test('После 429 через пять минут пачка завершается без повторной пересылки и без удаления у админа',async t=>{
 const f=fixture();t.after(()=>f.db.close());f.e.pace=true
 let clock=Date.now(),fail=true
 t.mock.method(Date,'now',()=>clock)
 f.e.save(f.chat,{...f.e.cfg(f.chat),policy:{rules:[['word','казино','delete']]}})
 f.handle=(method,p)=>{
   if(method==='forwardMessages')return {ok:true,result:p.message_ids.map(message_id=>({message_id}))}
   if(method==='deleteMessages'&&fail){
     fail=false
     return {ok:false,error_code:429,parameters:{retry_after:310}}
   }
 }
 for(const id of [3,4,5])await f.send('казино',id)
 clock+=2000;await f.alarm()
 f.restart();f.e.pace=true
 clock+=311000;await f.alarm()
 assert.deepEqual(f.list('forwardMessages').map(x=>x.message_ids),[[2,3]])
 assert.deepEqual(f.list('deleteMessages').at(-1).message_ids,[2,3])
 assert.equal(f.list('sendMessage').length,1)
})
test('Повышение до администратора во время паузы защищает сообщение',async t=>{
 const f=fixture();t.after(()=>f.db.close());f.e.pace=true
 let clock=Date.now()
 t.mock.method(Date,'now',()=>clock)
 f.e.save(f.chat,{...f.e.cfg(f.chat),policy:{rules:[['word','казино','delete']]}})
 f.handle=(method,p)=>{
   if(method==='forwardMessages')return {ok:true,result:p.message_ids.map(message_id=>({message_id}))}
   if(method==='deleteMessages'&&f.list(method).length===1)return {ok:false,error_code:429}
 }
 for(const id of [4,5])await f.send('казино',id)
 clock+=2000;await f.alarm()
 f.status.set(4,{status:'administrator'})
 clock+=2000;await f.alarm()
 assert.deepEqual(f.list('deleteMessages').at(-1).message_ids,[2])
})
