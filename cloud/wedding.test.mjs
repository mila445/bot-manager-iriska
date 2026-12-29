import {live,assert} from './live.mjs'
import {duty,clause} from './wedding-hot.mjs'
const hot=t=>[duty,clause].every(l=>l[0].split('|').some(x=>t.includes(x)))
const offer=async f=>{
 f.config({flags:{pairs:true}})
 await f.reply('Брак',7,{from:{id:7,first_name:'Сова'},reply_to_message:f.msg('',9,{from:{id:9,first_name:'Лис'}})})
 f.reset();await f.tick(2)
}
live('Свидетельство одно на двоих',async f=>{
 await offer(f);await f.card('accept',9);await f.tick(3)
 assert.match(f.last().text,/СВИДЕТЕЛЬСТВО.*0001/)
 await f.send('Свидетельство',7);await f.tick(3)
 const text=f.last().text
 assert.equal(f.list('sendMessage').length,3);assert.doesNotMatch(text,/Теперь вместе/)
 f.reset();await f.send('Свидетельство',9);await f.tick(3)
 assert.equal(f.last().text,text);assert.match(text,/Сова/);assert.match(text,/Лис/)
 assert.equal(f.list('sendMessage').length,4)
 await f.send('Мой брак',7);await f.tick(3);assert.match(f.last().text,/Лис.*минут/)
})
for(const op of ['skip','timeout'])live('Без согласия '+op,async f=>{
 await offer(f)
 if(op==='skip')await f.card(op,9)
 await f.tick(601)
 assert.equal(f.e.get('pair:-1001:7'),null)
 assert.match(op==='skip'?f.last().text:f.list('editMessageText')[0]?.text,/Сова.*Лис/s)
})
live('Пара без даты получает номер один раз, развод удаляет оба экземпляра',async f=>{
 f.config({flags:{pairs:true}})
 f.e.set('pair:-1001:7',{name:'Лис',id:9,token:'old'})
 f.e.set('pair:-1001:9',{name:'Сова',id:7,token:'old'})
 await f.send('Свидетельство',9);await f.tick(3)
 const first=f.last().text
 assert.match(first,/Дата неизвестна/)
 f.reset();await f.send('Свідоцтво',7);await f.tick(3)
 assert.equal(f.last().text,first)
 await f.send('Развод',7);await f.tick(3);await f.card('end',7);await f.tick(3)
 assert.ok(f.last().text.includes(first.match(/При разводе · .+/)[0]))
 for(const u of [7,9])assert.equal(f.e.get('pair:-1001:'+u),null)
})
live('Смена 18+ скрывает взрослые условия',async f=>{
 await offer(f);await f.card('accept',9);await f.tick(3)
 const p=f.e.get('pair:-1001:7')
 p.doc.spicy=3;f.e.set('pair:-1001:7',p)
 f.config({adult:true,flags:{rp:true,pairs:true}})
 await f.send('Certificate',7);await f.tick(3);assert.ok(hot(f.last().text))
 f.config({adult:false})
 await f.send('Certificate',7);await f.tick(3);assert.ok(![duty,clause].some(l=>l[0].split('|').some(x=>f.last().text.includes(x))));assert.doesNotMatch(f.last().text,/undefined|\{/)
})
