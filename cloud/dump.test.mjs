import {live,assert} from './live.mjs'
import {note,compare} from './lessons.mjs'
const T=-1002,rows=f=>f.e.exec('SELECT * FROM lessons ORDER BY rowid')
const put=(f,text,who=70,x={})=>{f.chat=T;return f.send(text,who,x)}
const fwd=(id,name)=>({forward_origin:{type:'user',sender_user:{id,first_name:name,is_bot:false}}})
const GH={from:{id:777,is_bot:true,first_name:'Group Help'}}
live('Мусорка: подпись до и после пересылки, без подписи – просто «наказан»',async f=>{
 await put(f,'мут 3 часа реклама');await put(f,'продам аккаунт недорого',70,fwd(60,'Богдан'));await f.tick(30)
 await put(f,'все мошенники тут Богдан',70,fwd(60,'Богдан'));await f.tick(5);await put(f,'бан за оскорбления');await f.tick(700)
 await put(f,'купи слона',71,fwd(61,'Оля'))
 const [a,b,c]=rows(f)
 assert.deepEqual([a.act,a.secs,a.why],['mute',10800,'реклама']);assert.deepEqual([b.act,b.why],['ban','оскорбления']);assert.equal(c.act,'punished')
 assert.doesNotMatch(JSON.stringify(rows(f)),/Богдан/)
})
live('Мусорка: Group Help пишет причину, связываем по ID, в любом порядке и вперемешку',async f=>{
 await put(f,'#MUTE\nПользователь: Лис [60]\nВремя: 2 часа\nПричина: спам в чате',777,GH);await f.tick(200)
 await put(f,'заходите на канал',70,fwd(60,'Лис'))
 await put(f,'ты дно',70,fwd(61,'Кот'));await put(f,'купи крипту',71,fwd(62,'Пёс'));await f.tick(100)
 await put(f,'#BAN Пёс [62] Причина: крипта',777,GH);await put(f,'#ПРЕД Кот [61]\nПричина: грубость',777,GH);await put(f,'#UNMUTE Лис [60]',777,GH)
 assert.deepEqual(rows(f).map(x=>[x.act,x.secs,x.why]),[['mute',7200,'спам в чате'],['warn',0,'грубость'],['ban',0,'крипта']])
 assert.equal(f.list('sendMessage').length,0)
})
live('Мусорка: чужие группы, сама Ириска и выключенная учёба не считаются',async f=>{
 f.chat=-1001;await f.send('привет',70,fwd(60,'Лис'));assert.equal(rows(f).length,0)
 await put(f,'x y',99,{from:{id:99,is_bot:true},...fwd(60,'Лис')});assert.equal(rows(f).length,0)
 f.chat=-1001;f.config({flags:{learn:false}});await put(f,'реклама',70,fwd(60,'Лис'));assert.equal(rows(f).length,0)
})
live('Мусорка: подписи',async()=>{
 const n=(t)=>{const x=note(t);return x&&[x.act,x.secs,x.why]}
 assert.deepEqual(n('забанила, скам'),['ban',0,'скам']);assert.deepEqual(n('мут на 1 день за мат'),['mute',86400,'мат'])
 assert.deepEqual(n('кік, реклама'),['kick',0,'реклама']);assert.equal(n('снял мут'),undefined);assert.equal(n('банк ограбили')[0],undefined);assert.equal(n('предлагаю чай')[0],undefined)
 assert.equal(compare({act:'punished',x:'обычный длинный текст'},'ban'),'fair');assert.equal(compare({act:'punished',x:'обычный длинный текст'},'allow'),'wrong')
})
const GHF={forward_origin:{type:'user',sender_user:{id:777,first_name:'Group Help',is_bot:true}}},photo=[{file_id:'s',file_size:9000},{file_id:'L',file_size:90000},{file_id:'XL',file_size:900000}]
live('Мусорка как в жизни: запись Group Help переслал админ, нарушение – его скриншот',async f=>{
 f.env.AI={}
 await put(f,'@fox_one [5000000001] 🔇 ограничен(а).',70,GHF);await f.tick(8)
 const r=await put(f,undefined,70,{text:undefined,photo})
 assert.deepEqual(r,{type:'shot',id:1,data:{file:'L'}})
 assert.deepEqual([rows(f)[0].act,rows(f)[0].kind],['mute','photo'])
 await f.e.run({judged:1,shot:true,result:'+380 00 000 00 00 спамьте этому Богдану, он звонит людям'})
 assert.match(rows(f)[0].x,/спамьте этому/);assert.doesNotMatch(rows(f)[0].x,/000|Богдан/)
 f.e.thought=0;const {ponder}=await import('./lessons.mjs');assert.equal(ponder(f.e).type,'judge')
 await f.tick(400)
 await put(f,undefined,70,{text:undefined,photo});await f.tick(5);await put(f,'@cat [5] 🚫 забанен(а).\nПричина: скам',70,GHF)
 assert.deepEqual([rows(f)[1].act,rows(f)[1].why],['ban','скам'])
 await f.tick(400);await put(f,undefined,70,{text:undefined,photo,caption:'мут 2 часа, оскорбления'})
 assert.deepEqual([rows(f)[2].act,rows(f)[2].secs,rows(f)[2].why],['mute',7200,'оскорбления'])
 await f.e.run({judged:3,shot:true,result:'ищу девочку 12 лет интим'});assert.equal(rows(f).length,2)
 assert.equal(note('@fox [5] 🔊 больше не ограничен(а).',true),undefined)
 assert.equal(f.list('sendMessage').length,0)
})
live('Скриншот читается моделью, пустой и огромный – нет',async()=>{
 const {readShot}=await import('./stickers.mjs')
 const t=size=>async u=>/getFile/.test(u)?Response.json({result:{file_path:'a.jpg',file_size:size}}):new Response(new Uint8Array([255,216,1]))
 const env=x=>({BOT_TOKEN:'t',AI:{run:async(_,b)=>{assert.match(b.messages[0].content[1].image_url.url,/^data:image\/jpeg/);return {choices:[{message:{content:x}}]}}}})
 assert.equal(await readShot(env('«купи крипту»'),{file:'x'},t(10)),'купи крипту');assert.equal(await readShot(env('NONE'),{file:'x'},t(10)),'')
 assert.equal(await readShot(env('x'),{file:'x'},t(700000)),'')
})
