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
