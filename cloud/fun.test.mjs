// РП, ники и награды.
import {live,assert,findPage} from './live.mjs'
import {lines,line,outcomes} from './roleplay.mjs'
import {acts} from './roleplay-acts.mjs'
import {labels} from './catalog.mjs'
const settle=async f=>{for(let n=0;n<4;n++)await f.tick(3)}
const vasya={id:7,is_bot:false,first_name:'Вася$&'},lis={id:9,is_bot:false,first_name:'Лис'}
const say=async(f,t,from=vasya,to)=>{const n=f.list('sendMessage').length;await f.send(t,from.id,{from,...(to?{reply_to_message:f.msg('текст',to.id,{from:to})}:{})});await settle(f);await f.tick(10);return f.list('sendMessage').slice(n).filter(x=>x.chat_id===f.chat).map(x=>x.text).join('\n')}
live('РП: у каждой команды варианты на двух языках, оба имени на месте',async()=>{
 for(const l of Object.values(labels))assert.ok(lines[l],l)
 for(const [l,sets] of Object.entries(lines)){
   assert.ok(sets[2]?sets[3]:sets[0]&&sets[1],l)
   for(const s of sets)if(s)for(const x of s.split('|')){assert.match(x,/\{b\}/,l+': '+x);assert.doesNotMatch(x,/\{(?![ab]\})|undefined/)}
 }
 assert.match(line('убить',{lang:'ru',a:'$&',b:'Б'}),/Б/)
})
live('РП 18+: грубые тексты только в включённой группе, отказ уважается',async f=>{
 f.config({title:'Ч'});assert.equal(await say(f,'трахнуть',vasya,lis),'')
 const soft=await say(f,'убить',vasya,lis);assert.ok(Object.values(outcomes('убить',{lang:'ru'})).flat().some(x=>soft===x.replaceAll('{a}',()=>vasya.first_name).replaceAll('{b}','Лис')),soft)
 f.config({adult:true});const hard=await say(f,'убить',vasya,lis);assert.match(hard,/🔪|💀/)
 assert.match(await say(f,'прирезать',vasya,lis),/🔪/)
 await say(f,'РП стоп',lis);f.reset()
 assert.match(await say(f,'трахнуть',vasya,lis),/не играет/);assert.doesNotMatch(await say(f,'убить',vasya,lis),/🔪/)
 await say(f,'РП можно',lis);assert.match(await say(f,'трахнуть',vasya,lis),/❤️‍🔥/)
})
live('Ники: до пяти, замена имени, удаление',async f=>{
 f.config({title:'Ч'});for(const x of ['Сова','Кот','Лев','Рысь','Ёж'])await say(f,'+ник '+x)
 assert.match(await say(f,'+ник Шестой'),/Уже 5/);assert.match(await say(f,'Кто я'),/<b>Ёж<\/b> \(Вася/)
 await say(f,'+ник сова');assert.match(await say(f,'Мои ники'),/✅ Сова/);assert.match(await say(f,'Мои ники'),/5\/5/)
 await say(f,'-ник Сова');assert.match(await say(f,'Мои ники'),/4\/5/)
 assert.match(await say(f,'+ник t.me/x'),/убери ссылки/)
})
live('Награды: до трёх слов, список, снятие, старый вид',async f=>{
 f.config({title:'Ч',migrated:true,ranks:{1:{n:6,name:'Кун'}}});const kun={id:1,is_bot:false,first_name:'Кун'}
 f.e.set('bio:-1001:9',{awards:['старая награда']})
 assert.match(await say(f,'Наградить самый смешной человек чата',kun,lis),/До трёх слов/)
 assert.match(await say(f,'Наградить душа <чата>',kun,lis),/&lt;чата&gt;/)
 assert.equal(await say(f,'Наградить сам себе',vasya,lis),'')
 const x=await say(f,'Мои награды',lis);assert.match(x,/🥇 <b>старая награда/);assert.match(x,/🥈 <b>душа/);assert.match(x,/от Кун/)
 await say(f,'Забрать награду 1',kun,lis);assert.doesNotMatch(await say(f,'Мои награды',lis),/старая/)
 assert.match(await say(f,'Мои награды',vasya),/пустая/)
})
live('18+ в личке: только создатель группы, с подтверждением',async f=>{
 f.config({title:'Ч'});f.chat=1;f.e.set('lang:1','ru');await f.send('/start');await f.press(/Мои чаты/);await f.press(/1001|Ч/)
 await findPage(f,'🎭 РП');await f.press(/^🎭 РП$/);await f.press(/Включить 18/);assert.ok(!f.e.cfg(-1001).adult)
 await f.press(/Всем есть 18/);assert.equal(f.e.cfg(-1001).adult,true);await f.press(/Выключить 18/);assert.equal(f.e.cfg(-1001).adult,false)
})
live('РП: действие происходит, срывается или смешит',async()=>{
 for(const l of Object.values(labels)){
   if(l==='изнасиловать'){assert.ok(!acts[l]);continue}
   for(const lang of ['ru','uk'])for(const adult of [false,true]){
     if(!adult&&!lines[l][0])continue
     const o=outcomes(l,{lang,adult});assert.ok(o.done?.length>=2&&o.miss?.length&&o.fun?.length,l+lang+adult)
     for(const x of [...o.done,...o.miss]){assert.match(x,/\{a\}/,x);assert.match(x,/\{b\}/,x);assert.doesNotMatch(x,/\{(?![ab]\})|\(а\)|(?:^| )[уУ] \{b\}/,x)}
   }
 }
 let done=0;const list=outcomes('кастрировать',{lang:'ru',adult:true}).done
 for(let i=0;i<2000;i++)if(list.includes(line('кастрировать',{lang:'ru',adult:true,a:'{a}',b:'{b}'})))done++
 assert.ok(done>1050&&done<1350,String(done))
})
