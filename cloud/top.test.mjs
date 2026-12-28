import {live,assert} from './live.mjs'
import test from 'node:test'
import {period} from './top.mjs'
test('Киев, зимняя и летняя полночь понедельника',()=>{
 for(const iso of ['2026-01-04T22:00:00Z','2026-07-05T21:00:00Z']){
   const t=Date.parse(iso)
   for(const k of ['day','week'])assert.notEqual(period(t)[k],period(t-1)[k])
 }
})
live('Топ после сна, альбом считается раз, канал и команды не считаются',async f=>{
 f.config({flags:{top:true}})
 for(let i=0;i<50;i++)await f.send('текст',2)
 f.reset()
 for(let i=0;i<2;i++)await f.send('',2,{photo:[{}],media_group_id:'a'})
 await f.send('Топ дня',2)
 assert.match(f.last().text,/51/);assert.match(f.last().text,/🥇/)
 await f.tick();await f.send('Топ недели',2);assert.match(f.last().text,/51/)
 await f.tick();await f.send('Топ',2);assert.equal(f.list('sendMessage').length,2)
})
live('Обращение к Ириске не входит в топ',async f=>{
 f.config({flags:{top:true},ai:'review'})
 await f.send('Ириска, привет',2)
 await f.send('Топ дня',2);assert.doesNotMatch(f.last().text,/🥇/)
})
