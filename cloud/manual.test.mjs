import {live,assert} from './live.mjs'
import {catalogue,cardText} from './manual.mjs'
import {parse} from './rules.mjs'
import {words,rp} from './catalog.mjs'
for(const i of [0,1,2])live('Справочник и команды · '+i,async f=>{
 const tr=(...x)=>x[i],items=catalogue(tr)
 for(const id of Object.values(words).flatMap(Object.values))assert.ok(items.some(x=>x.id===id),id)
 for(const alias of Object.keys(rp))assert.ok(items.some(x=>x.example===alias),alias)
 for(const item of items){
   assert.ok(parse(item.example),item.example)
   const text=cardText(item,tr,{})
   assert.ok(text.length>55&&!/undefined|NaN|null/.test(text),text)
 }
})
live('Справка, ошибка и разговор',async f=>{
 await f.send('Как работает антиспам',8)
 assert.match(f.last().text,/15/)
 await f.tick(3);await f.send('Помощь мут',8)
 assert.match(f.last().text,/Мут 10/i)
 await f.tick(3);await f.send('Ириска, как включить рейд',8)
 assert.match(f.last().text,/Антирейд/)
 await f.tick(3);await f.send('Помощь муут',8)
 assert.ok(f.last().reply_markup.inline_keyboard.flat().some(x=>/мут/i.test(x.text)))
 const n=f.calls.length
 await f.send('Антиспам нужен всем',8);assert.equal(f.calls.length,n)
})
live('Меню проверки и версия',async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.tick(3)
 assert.match(f.list('sendMessage')[0].text,/Версия · \d+/)
 await f.press(/Проверить/);assert.match(f.list('editMessageText').at(-1).text,/Антиспам/)
 await f.press(/Журнал/);assert.match(f.list('editMessageText').at(-1).text,/архив/)
})
live('Нет права ограничивать участников',async f=>{
 f.handle=m=>m==='restrictChatMember'?{ok:false,error_code:403}:null
 await f.reply('Мут 10');await f.tick(3)
 assert.match(f.last()?.text,/блокировать/)
})
live('Неполная команда, опечатка и личный справочник',async f=>{
 await f.send('Антиспам');assert.match(f.last().text,/3 15/)
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start');await f.tick(3)
 await f.press(/Команды/);await f.press(/Порядок/)
 assert.ok(f.list('editMessageText').at(-1).reply_markup.inline_keyboard.flat().length>2)
})
