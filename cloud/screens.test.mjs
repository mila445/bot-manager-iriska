import {live,assert} from './live.mjs'
import {findPage} from './live.mjs'
import {features} from './features.mjs'
import {say} from './voice.mjs'
function screen(f){
 const x=f.calls.findLast(x=>x.reply_markup?.inline_keyboard)
 assert.ok(x.text&&!/^\s|undefined|NaN/.test(x.text),x.text)
 assert.ok(x.text.length<=4096)
 for(const b of x.reply_markup.inline_keyboard.flat()){
   assert.ok(x.reply_markup.inline_keyboard.flat().length<=8)
   assert.ok(b.text&&[...b.text].length<=22,b.text)
   assert.ok(!b.callback_data||Buffer.byteLength(b.callback_data)<=64)
 }
 return x.text
}
for(const [i,lang] of ['ru','uk','en'].entries()){
 live('Все разделы, кнопки, переводы · '+lang,async f=>{
   f.config({creatorName:'Лис',ranks:{88:{n:3,name:'Сова'}},title:'Чат & друзья',timers:{welcome:0}})
   f.chat=1;f.e.set('lang:1',lang)
   await f.send('/start')
   assert.ok(screen(f).split('\n').length>=3)
   const back=async()=>{await f.press(/Назад|Back/);screen(f)}
   await f.press(/Картинки профиля|Фото профілю|Profile pictures/);screen(f);await back()
   await f.press(/Команды|Команди|Commands/);screen(f)
   for(const title of [/Наказания|Покарання|Penalties/,/Ранги|Ranks/,/РП|RP/,/Очистка|Очищення|Cleanup/]){
     await f.press(title);screen(f);await back()
   }
   await back()
   await f.press(/Мои чаты|Мої чати|My chats/);screen(f)
   await f.press(/Чат/);screen(f)
   for(const item of features){
     if(item.key==='ranks')continue
     await findPage(f,item.name[i])
     await f.press(new RegExp(item.name[i]))
     const text=screen(f)
     assert.doesNotMatch(text,/Сова · 88/)
     if(lang!=='en')assert.doesNotMatch(text,/\b(min|sec|off|on|true|false)\b/i)
     if(item.key==='timers'){
       await f.press(/Приветствие|Вітання|Welcome/);screen(f);await back()
     }
     await findPage(f,['📖 Подробнее','📖 Докладніше','📖 Learn more'][i])
     await f.press(/Подробнее|Докладніше|Learn more/)
     const info=screen(f).split('expandable>')[1].split('</blockquote>')[0]
     assert.ok(info.length>=150,item.key+' · '+lang+' · '+info)
     assert.ok(info.split('\n').length>=4&&info.split('\n').length<=7)
     for(let n=0;n<2;n++)await f.press(/Назад|Back/)
   }
 })
 live('Восемь фраз в каждой ситуации · '+lang,async f=>{
   for(const k of ['away','links','forwards','fights','stickers','hello','top','clean','promote','demote','resign','mute','ban']){
     const variants=new Set()
     for(let n=0;n<8;n++)variants.add(say(f.e,{m:{chat:{id:f.chat}}},k,(...a)=>a[i]))
     assert.equal(variants.size,8,k);assert.ok([...variants].every(Boolean))
   }
 })
}
for(const [i,lang] of ['ru','uk','en'].entries()){
 live('Знакомство с группой · '+lang,async f=>{
   await f.run({update_id:99,my_chat_member:{chat:{id:-77,type:'supergroup'},from:{id:1},
     old_chat_member:{status:'left'},new_chat_member:{status:'member'}}})
   assert.match(screen(f),/1 .*8/)
   await f.press([/Русский/,/Українська/,/English/][i])
   for(let n=2;n<=8;n++){
     await f.tick(2)
     assert.match(screen(f),new RegExp(n+' .*8'))
     await f.press(/Пропустить|Пропустити|Skip/)
   }
   await f.tick(2)
   assert.match(screen(f),/🔎/)
 })
}
live('В пустом топе пока нет лидеров',async f=>{
 f.config({flags:{top:true}})
 await f.send('Топ дня')
 assert.match(f.last().text,/пока пуст/)
})
