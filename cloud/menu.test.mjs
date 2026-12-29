import {live,assert} from './live.mjs'
import {findPage} from './live.mjs'
import {features} from './features.mjs'
live('Меню, навигация, защита кнопок и переводы',async f=>{
 f.chat=1;await f.send('/start');await f.press(/Русский/)
 await f.tick();await f.press(/Мои чаты/);await f.press(/1001/)
 for(const item of features){
     if(item.key==='ranks')continue
     await findPage(f,item.name[0])
   assert.ok([...item.name,...item.info].every(Boolean))
   await f.press(new RegExp(item.name[0].slice(3)))
   await findPage(f,'📖 Подробнее');await f.press(/Подробнее/)
   await f.press(/Назад/)
   await f.press(/Все разделы/)
 }
 for(const a of f.calls)for(const b of a.reply_markup?.inline_keyboard?.flat()||[])assert.ok(!b.callback_data||Buffer.byteLength(b.callback_data)<=64)
 await findPage(f,'🔗 Ссылки');await f.press(/Ссылки/)
 const b=f.calls.findLast(x=>x.reply_markup?.inline_keyboard).reply_markup.inline_keyboard.flat().find(b=>/Включить/.test(b.text))
 await f.click(b,2);assert.ok(!f.e.cfg(-1001).flags?.links)
 await f.click(b);await f.click(b);assert.ok(f.e.cfg(-1001).flags.links)
})
live('Открытие меню второй раз после перезапуска, язык выбран один раз',async f=>{
 f.chat=1
 await f.send('/start');await f.press(/English/);await f.tick(3)
 f.reset();await f.send('/start');await f.tick(2)
 await f.press(/My chats/);await f.press(/1001/)
 await f.press(/Welcome/);await f.press(/Enable/)
 assert.equal(f.e.cfg(-1001).flags.welcome,true)
})
live('При быстром выборе языка постоянная кнопка появляется после паузы Telegram',async f=>{
 f.chat=1;await f.send('/start');await f.press(/Русский/);await f.tick(2)
 assert.ok(f.list('sendMessage').some(x=>x.reply_markup?.keyboard?.[0][0].text==='🍬 Меню'))
})
live('Три меню, повтор после сна, отказ удаления',async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 const ids=[]
 for(let i=0;i<3;i++){
   f.id+=100
   const message=f.msg('🍬 Меню'),u={message,update_id:message.message_id}
   await f.run(u);await f.tick(3)
   ids.push(f.e.get('menu:1').mid)
   f.reset();await f.run(u)
   assert.ok(f.list('deleteMessage').some(x=>x.message_id===message.message_id))
   f.handle=m=>m==='deleteMessage'?{ok:false,error_code:400}:null
 }
 const removed=f.list('deleteMessage').map(x=>x.message_id)
 assert.deepEqual(ids.map(x=>removed.includes(x)),[true,true,false])
})
live('Ошибка отправки сохраняет прежнее меню',async f=>{
 f.chat=1;await f.send('/start');await f.tick(3)
 const old=f.e.get('menu:1')
 f.handle=m=>m==='sendMessage'?{ok:false,error_code:403}:null
 await f.send('Меню')
 assert.deepEqual(f.e.get('menu:1'),old)
})
live('Приветствие сохраняет текст человека и заменяет подсказку',async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.tick(3);await f.press(/Приветствие/);await f.press(/Изменить/)
 const old=f.e.get('menu:1').mid
 f.id=100;await f.send('Добрый вечер');await f.tick(3)
 assert.ok(f.list('deleteMessage').some(x=>x.message_id===old))
 assert.ok(!f.list('deleteMessage').some(x=>x.message_id===101))
 await f.press(/Все разделы/)
})
