import {live,assert} from './live.mjs'
live('Владелец выбирает один знак, Telegram отклоняет Premium',async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.press(/Оформление/);await f.press(/Модератор/)
 await f.tick(2);await f.tick(2);await f.send('😃😃');await f.tick(2)
 assert.match(f.last().text,/один/)
 await f.send('😃',1,{entities:[{type:'custom_emoji',offset:0,length:2,custom_emoji_id:'123'}]})
 await f.tick(2);assert.match(f.last().text,/tg-emoji/)
 await f.press(/Сохранить/)
 assert.equal(f.e.get('icons').r3.id,'123')
 f.chat=-1001;f.reset();f.config({ranks:{6:{n:3,name:'Лис'}}})
 f.handle=(m,p)=>p.text?.includes('tg-emoji')?{ok:false,error_code:400,description:'custom emoji'}:undefined
 await f.send('Ранги')
 assert.match(f.last().text,/😃/);assert.doesNotMatch(f.last().text,/tg-emoji/)
})
live('Оформление закрыто для других',async f=>{
 f.chat=7;f.e.set('lang:7','ru');await f.send('/start',7)
 assert.doesNotMatch(JSON.stringify(f.calls),/Оформление/)
})
import {readEmoji,ordinary} from './style.mjs'
live('Квадраты, составные знаки и запасной вариант кнопок',async()=>{
 assert.equal(readEmoji({text:'👩‍🚀'}).e,'👩‍🚀')
 assert.equal(readEmoji({text:'🔥'},true),undefined)
 assert.equal(readEmoji({text:'🟩'},true).e,'🟩')
 assert.equal(readEmoji({text:'abc'}),undefined)
 const p=ordinary({text:'😃 Лис',entities:[{type:'custom_emoji'},{type:'text_link'}],
   reply_markup:{inline_keyboard:[[{text:'Лис',icon_custom_emoji_id:'123'}]]}})
 assert.equal(p.entities.length,1)
 assert.equal(p.reply_markup.inline_keyboard[0][0].icon_custom_emoji_id,undefined)
})

live('Кружки после сна и через четверть часа',async f=>{
 f.config({ranks:{8:{n:3,name:'Лис'}},migrated:true})
 f.reset()
 await f.send('Кто админ',1)
 assert.doesNotMatch(f.last().text,/🔴 <a/)
 await f.tick(901)
 await f.send('Кто админ',1)
 assert.match(f.last().text,/🔴 <a [^>]+>Лис/)
 assert.match(f.last().text,/🟢 сейчас в чате · 🔴 давно не писал/)
})
