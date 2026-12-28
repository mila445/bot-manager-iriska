import {live,assert} from './live.mjs'
import {sections,examples} from './guide.mjs'
import {parse} from './rules.mjs'
for(const [i,lang] of ['ru','uk','en'].entries()){
 const tr=(...x)=>x[i]
 live('Все разделы на одном экране · '+lang,async f=>{
   f.chat=7;f.e.set('lang:7',lang)
   await f.send('/start',7)
   const menu=()=>f.calls.findLast(x=>x.reply_markup?.inline_keyboard)
   const keys=()=>menu().reply_markup.inline_keyboard.flat()
   for(const s of sections){
     for(const cmd of examples(s.key,tr))assert.ok(parse(cmd),cmd)
     const button=keys().find(x=>x.text===tr(...s.name))
     assert.ok(button,s.key)
     await f.click(button,7)
     assert.match(menu().text,/blockquote/)
     assert.doesNotMatch(menu().text,/undefined|NaN/)
     assert.ok(!keys().some(x=>/Включить|Увімкнути|Enable/.test(x.text)))
     await f.press(/Все разделы|Усі розділи|All sections/,7)
   }
 })
}
live('Выбор группы после перезапуска и заголовки разделов',async f=>{
 f.e.save(-1009,{title:'Тестовая',joined:'home'})
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start')
 await f.press(/💬 Чат/);await f.press(/Тестовая/);await f.tick(3)
 f.reset();await f.send('/start');await f.tick(3)
 const page=()=>f.calls.findLast(x=>x.reply_markup?.inline_keyboard)
 assert.match(page().text,/Тестовая/)
 for(const title of [/Порядок/,/Люди/,/Веселье/,/^📋 Чат$/]){
   await f.press(title);assert.ok(page().text.length>20);await f.press(/Все разделы/)
 }
 await f.press(/Ссылки/);await f.press(/Включить/)
 assert.ok(f.e.cfg(-1009).flags.links);assert.ok(!f.e.cfg(-1001).flags?.links)
})
