import {live,assert} from './live.mjs'
import {sections,describe} from './guide.mjs'
for(const i of [0,1,2])live('Пять строк во всех разделах '+i,async f=>{
 const tr=(...a)=>a[i]
 for(const s of sections){
   const text=describe(s,tr,{policy:{spam:[5,30,'mute 60']}})
   for(const label of tr(['Когда','Что сделаю','Не трону','Как настроить'],['Коли','Що зроблю','Не чіпаю','Як налаштувати'],['When','Result','Exempt','Setup']))assert.ok(text.includes(label+' ·'),s.key+label)
   assert.ok(text.length<900,s.key)
   if(s.key==='spam')for(const n of [5,30,60])assert.ok(text.includes(n))
 }
})
live('Антиспам сохраняет сроки и действие',async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.tick(3);await f.press(/Антиспам/);await f.press(/Включить/)
 const last=()=>f.list('editMessageText').at(-1)
 assert.match(last().text,/только позову команду/)
 await f.press(/Мут 1 час/);await f.press(/Числа/);await f.press(/5 сообщ/);await f.press(/30 сек/);await f.press(/Назад/)
 assert.match(last().text,/5 .*30/)
 await f.press(/Выключить/);f.reset();await f.press(/Включить/)
 assert.deepEqual(f.e.cfg(-1001).policy.spam,[5,30,'mute 60'])
 await f.press(/Наказание/);await f.press(/^Бан$/);assert.equal(f.e.cfg(-1001).policy.spam[2],'mute 60')
 await f.press(/Да, бан/);assert.equal(f.e.cfg(-1001).policy.spam[2],'ban')
})
