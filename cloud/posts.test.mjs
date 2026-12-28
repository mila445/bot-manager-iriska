import {live,assert} from './live.mjs'
async function draft(f){
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.tick(2);await f.press(/Сделать пост/);await f.tick(2)
 await f.send('Проверка',1,{entities:[{offset:0,length:8,type:'bold'}]})
 await f.tick(2);await f.press(/Пропустить/);await f.tick(2)
}
async function confirm(f){
 await f.press(/Предпросмотр/);await f.tick(2);await f.tick(2)
 await f.press(/Чаты/);await f.tick(2);await f.press(/1001/);await f.tick(2)
 await f.press(/Закрепить/);await f.tick(2);await f.press(/Опубликовать/);await f.tick(2)
 return f.last().reply_markup.inline_keyboard.flat().find(b=>/Подтвердить/.test(b.text))
}
live('Двойное подтверждение, нет права закрепить, сохранение разметки',async f=>{
 await draft(f);const b=await confirm(f)
 f.handle=k=>k==='pinChatMessage'?{ok:false,error_code:403}:null
 await Promise.all([f.click(b),f.click(b)]);await f.tick(2)
 const sent=f.list('sendMessage').filter(x=>x.chat_id<0)
 assert.equal(sent.length,1);assert.equal(sent[0].entities[0].type,'bold')
 assert.match(f.last().text,/не закреп/i)
 await f.press(/Удалить пост/);assert.equal(f.list('deleteMessages').length,1)
})
live('Права сняты перед публикацией',async f=>{
 await draft(f);const b=await confirm(f)
 f.e.save(-1001,{...f.e.cfg(-1001),resigned:true})
 await f.click(b);await f.tick(2)
 assert.equal(f.list('sendMessage').filter(x=>x.chat_id<0).length,0)
})
live('Плохой адрес отклоняется',async f=>{
 await draft(f);await f.press(/Добавить/);await f.tick(2)
 await f.send('Кнопка');await f.tick(2);await f.send('http://test.invalid');await f.tick(2)
 assert.match(f.last().text,/https:/)
})
live('Фото, подпись, ссылка и продолжение после перезапуска',async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.tick(2);await f.press(/Сделать пост/);await f.tick(2)
 await f.send('Тест',1,{entities:[{type:'bold',offset:0,length:4}]});await f.tick(2)
 await f.send('',1,{photo:[{file_id:'large'}]});await f.tick(2)
 f.reset();await f.press(/Добавить/);await f.tick(2);await f.send('Пример');await f.tick(2)
 await f.send('https://example.invalid');await f.tick(2)
 await f.click(await confirm(f));await f.tick(2)
 const a=f.list('sendPhoto')
 assert.equal(a.length,2);assert.equal(a[1].caption,'Тест')
 assert.deepEqual(a[0].reply_markup,a[1].reply_markup)
 assert.equal(a[1].caption_entities[0].type,'bold')
})
live('Черновик истекает через сутки',async f=>{
 await draft(f);await f.tick(86401);await f.press(/Предпросмотр/);await f.tick()
 assert.ok(!f.list('sendMessage').some(x=>x.text==='Проверка'))
})
live('Черновик не уходит в отключённый чат',async f=>{
 await draft(f);const b=await confirm(f)
 f.e.save(-1001,{})
 await f.click(b);await f.tick(2)
 assert.ok(!f.list('sendMessage').some(x=>x.chat_id===-1001))
})
