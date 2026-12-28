// TASKS.md, часть В: вопросы к Ириске. Не менять.
import {live,assert} from './live.mjs'
const settle=async f=>{for(let i=0;i<8;i++)await f.tick(2)}
const said=f=>f.calls.filter(x=>x.chat_id===f.chat&&x.method==='sendMessage').map(x=>x.text)
const PLACE={'Одесса':{name:'Одесса',country:'Украина',latitude:46.48,longitude:30.74,timezone:'Europe/Kyiv'},
 'Токио':{name:'Токио',country:'Япония',latitude:35.68,longitude:139.69,timezone:'Asia/Tokyo'}}
function world(f,t){
 const asked=[],old=globalThis.fetch
 f.net=asked
 globalThis.fetch=async u=>{
   const url=new URL(String(u));asked.push(url)
   if(f.down)throw Error('down')
   const body=url.hostname.startsWith('geocoding')?{results:PLACE[url.searchParams.get('name')]?[PLACE[url.searchParams.get('name')]]:undefined}
     :{current:{temperature_2m:7.4,apparent_temperature:3.1,weather_code:61,wind_speed_10m:6},daily:{temperature_2m_max:[9,8],temperature_2m_min:[2,1],precipitation_probability_max:[70,20]}}
   return new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}})
 }
 f.ai=0
 f.env.AI={run:async(_,p)=>{f.ai++;const s=JSON.stringify(p);return {response:JSON.stringify({city:/Токи/.test(s)?'Токио':/Одес/.test(s)?'Одесса':''})}}}
 return ()=>{globalThis.fetch=old}
}
const ask=(name,fn)=>live(name,async f=>{const back=world(f);try{f.config({joined:'home',owner:1,title:'Чат'});await fn(f)}finally{back()}})

ask('время: сразу, без ИИ',async f=>{
 await f.send('Ириска, сколько времени?',7);await settle(f)
 assert.match(said(f).at(-1)||'',/\b\d{2}:\d{2}\b/);assert.equal(f.ai,0)
})
ask('время в другом городе',async f=>{
 await f.send('Ириска, который час в Токио?',7);await settle(f)
 const x=said(f).at(-1)||'',tokyo=[-1,0,1].map(m=>new Intl.DateTimeFormat('ru',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit'}).format(Date.now()+m*60000))
 assert.match(x,/Токио/);assert.ok(tokyo.some(t=>x.includes(t)),x)
})
ask('погода: город в любом падеже',async f=>{
 await f.send('Ириска, какая погода в Одессе?',7);await settle(f)
 const x=said(f).at(-1)||''
 assert.match(x,/Одесс/);assert.match(x,/7/);assert.match(x,/дожд/i)
})
ask('погода: второй вопрос из памяти',async f=>{
 await f.send('Ириска, какая погода в Одессе?',7);await settle(f)
 const n=f.net.length,ai=f.ai
 await f.send('Ириска, погода в Одессе',8);await settle(f)
 assert.equal(f.net.length,n);assert.equal(f.ai,ai);assert.equal(said(f).filter(x=>/Одесс/.test(x)).length,2)
})
ask('погода сломалась: одна честная фраза',async f=>{
 f.down=true;await f.send('Ириска, какая погода в Одессе?',7);await settle(f)
 const x=said(f);assert.equal(x.length,1);assert.doesNotMatch(x[0],/\d+\s*°/)
})
ask('кто лох: человек из чата и процент',async f=>{
 for(const [id,first_name] of [[11,'Вася'],[12,'Петя'],[13,'Оля']])await f.send('всем привет',id,{from:{id,is_bot:false,first_name}})
 await f.send('бип',14,{from:{id:14,is_bot:true,first_name:'Робот'}})
 for(const s of ['Ириска, кто там лох?','Ириска кто лох','Ириска, кто тут самый красивый?','Ириска, кто сегодня напьётся?','Ириска, кто съел мой борщ?','Ириска, кто меня любит']){
   const n=said(f).length;assert.equal((await f.send(s,11))?.type,undefined,s);await settle(f);await f.tick(20)
   const x=said(f).slice(n).join('\n')
   assert.match(x,/Вася|Петя|Оля/,s);assert.match(x,/\d+\s*%/,s);assert.doesNotMatch(x,/Робот|tg:\/\/user|@/,s)
 }
 assert.equal(f.ai,0)
})
ask('вероятность: процент',async f=>{
 await f.send('Ириска, какая вероятность, что я лох?',11);await settle(f)
 assert.match(said(f).at(-1)||'',/\b(?:100|\d{1,2})\s*%/);assert.equal(f.ai,0)
})
ask('без имени молчит',async f=>{
 for(const s of ['сколько времени?','какая погода в Одессе?','кто там лох?'])await f.send(s,7)
 await settle(f);assert.equal(said(f).length,0);assert.equal(f.net.length,0)
})
ask('разговор работает и при выключенном ИИ защиты',async f=>{
 // type:'talk' значит, что вопрос ушёл в ИИ: сам запрос делает worker.mjs
 f.config({ai:null});assert.equal((await f.send('Ириска, как дела?',7))?.type,'talk')
})
ask('кто такой Пушкин: это вопрос к ИИ, не гадание',async f=>{
 await f.send('всем привет',11,{from:{id:11,is_bot:false,first_name:'Вася'}})
 assert.equal((await f.send('Ириска, кто такой Пушкин?',12))?.type,'talk');await settle(f)
 assert.ok(said(f).every(x=>!/Вася/.test(x)))
})
