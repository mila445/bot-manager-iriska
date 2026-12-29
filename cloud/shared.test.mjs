import {live,assert} from './live.mjs'
const join=async f=>{
 f.config({title:'Кот <&>'})
 f.chat=-1003;f.config({joined:'home',title:'Кот <&>'})
 await f.send('Ириска журнал -1002');f.reset();await f.tick(4)
 assert.deepEqual(f.e.get('dest:-1002'),[-1001,-1003])
}
live('Число, общий журнал, переименование и отвязка',async f=>{
 await join(f)
 await f.reply('Мут 10 флуд');await f.tick(3)
 assert.match(f.last().text,/💬 Кот <&>.*1003/)
 await f.send('',7,{new_chat_title:'Новый'})
 await f.tick(3);await f.reply('Мут 20');await f.tick(3)
 assert.match(f.last().text,/💬 Новый/)
 await f.send('Ириска отключить журнал');await f.tick(3)
 assert.deepEqual(f.e.get('dest:-1002'),[-1001])
})
live('Переезд обеих групп',async f=>{
 await join(f)
 await f.send('',1,{migrate_to_chat_id:-1005})
 f.chat=-1002;await f.send('',1,{migrate_to_chat_id:-1006})
 assert.deepEqual(f.e.get('dest:-1006'),[-1001,-1005])
 for(const c of [-1001,-1005])assert.equal(f.e.cfg(c).dest,-1006)
})
live('Чужой владелец не подключается',async f=>{
 f.config({owner:9});f.chat=-1003;f.config({joined:'home'})
 await f.send('Ириска журнал -1002')
 assert.match(f.last().text,/чуж|другого/)
 assert.equal(f.e.cfg(f.chat).dest,undefined)
})
live('Две группы, соседние записи и повтор',async f=>{
 await join(f)
 for(let i=0;i<6;i++){
   f.chat=i%2?-1001:-1003
   const m=f.msg('Мут 10 тест'+i,1,{reply_to_message:f.msg('',40+i)})
   const update={message:m,update_id:m.message_id}
   await f.run(update);await f.run(update)
 }
 f.reset()
 for(let i=0;i<45;i++)await f.tick(2)
 const rows=f.calls.filter(x=>x.chat_id===-1002&&/^(forward|send)/.test(x.method)).slice(1)
 assert.equal(rows.length,12)
 for(let i=0;i<rows.length;i+=2)assert.ok(rows[i+1].text.includes(String(-rows[i].from_chat_id)))
})
live('Анонимная подсказка только один раз',async f=>{
 for(const text of ['Ириска номер','Ириска журнал -1007'])await f.send(text,8,{sender_chat:{id:f.chat,type:'supergroup'}})
 await f.tick(2);assert.equal(f.list('sendMessage').length,1);assert.match(f.last().text,/аноним/)
})
