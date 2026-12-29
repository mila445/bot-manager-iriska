import {readFileSync,readdirSync} from 'node:fs'
import {live,assert} from './live.mjs'
import {compare,ponder,judged,steadiness} from './lessons.mjs'
const G=-1001,rows=f=>f.e.exec('SELECT * FROM lessons')
const rep=(text,x={})=>({reply_to_message:{message_id:5,text,from:{id:60,first_name:'Богдан',username:'bodya'},chat:{id:G},...x}})
const say=async(f,t,x)=>{await f.send(t,1,x);await f.tick(3)}
live('Учёба: запоминает за что, без имён и ссылок',async f=>{
 await say(f,'Мут 30 реклама @spam',rep('Богдан продаёт тут https://bad.example пиши @bodya'))
 const [x]=rows(f);assert.equal(rows(f).length,1)
 assert.equal(x.act,'mute');assert.equal(x.secs,1800);assert.match(x.why,/реклама/);assert.match(x.x,/продаёт/)
 assert.doesNotMatch(JSON.stringify(x),/Богдан|bodya|bad\.example|spam/)
 await say(f,'Пред',rep(undefined,{sticker:{file_unique_id:'q'}}));assert.equal(rows(f)[1].kind,'sticker')
})
live('Учёба: снятый сразу мут, дети и чужие права не учат',async f=>{
 await say(f,'Мут 30',rep('обычная фраза'));await say(f,'Снять мут',rep('ой'));assert.equal(rows(f).length,0)
 await say(f,'Мут 30',rep('ищу девочку 12 лет интим'));assert.equal(rows(f).length,0)
 await f.send('Мут 30',77,rep('фраза'));await f.tick(3);assert.equal(rows(f).length,0)
 f.config({flags:{learn:false}});await say(f,'Мут 30',rep('фраза'));assert.equal(rows(f).length,0)
})
live('Учёба: через сутки без связи с человеком, через 90 дней удаляется',async f=>{
 const {tidy}=await import('./lessons.mjs')
 await say(f,'Мут 30',rep('фраза'));assert.equal(rows(f)[0].u,60)
 f.e.exec('UPDATE lessons SET at=at-90000');tidy(f.e);assert.equal(rows(f)[0].u,0)
 f.e.exec('UPDATE lessons SET at=at-8000000');tidy(f.e);assert.equal(rows(f).length,0)
})
live('Учёба: меню показывает, останавливает и забывает',async f=>{
 await say(f,'Бан спам',rep('купи крипту'));assert.equal(rows(f)[0].act,'ban');f.config({title:'Чат',joined:'home'})
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start');await f.press(/Мои чаты/);await f.press(/Чат/);await f.press(/ИИ/);await f.press(/Учёба/)
 assert.match(f.calls.findLast(x=>/Учёба/.test(x.text)&&x.reply_markup).text,/Сама этим не пользуюсь/)
 await f.press(/Остановить/);assert.equal(f.e.cfg(G).flags.learn,false)
 await f.press(/Забыть/);await f.press(/Да, забыть/);assert.equal(rows(f).length,0)
})
live('ЗАПРЕТ: выученное не читает никто, кроме самой учёбы',async()=>{
 const dir=new URL('.',import.meta.url)
 for(const n of readdirSync(dir).filter(n=>/\.mjs$/.test(n)&&!/test|^lessons\.mjs$/.test(n)))
   assert.doesNotMatch(readFileSync(new URL(n,dir),'utf8'),/(?:FROM|JOIN) (?:lessons(?! WHERE c=\?',chat\))|verdicts)/i,n)
})
live('Учёба: кнопки «Всё ок» и мут на карточке жалобы',async f=>{
 f.config({flags:{reports:true}})
 await f.send('Жалоба',7,rep('ты кто такой'));await f.tick(3);await f.press(/Всё ок/);await f.tick(3)
 assert.deepEqual(rows(f).map(x=>x.act),['allow'])
 await f.send('Жалоба',8,{reply_to_message:{...rep('купи слона').reply_to_message,message_id:6}});await f.tick(3);await f.press(/^Мут/);await f.tick(3)
 assert.deepEqual(rows(f).map(x=>x.act),['allow','mute'])
})
live('Логика: думает вслепую, не сошлась – перепроверяет себя',async f=>{
 f.env.AI={}
 const think=()=>{f.e.thought=0;return ponder(f.e)},v=()=>f.e.exec('SELECT * FROM verdicts').at(-1)
 const r=await f.send('Бан хамит',1,rep('всем привет как дела'));await f.tick(3)
 const a=r?.type==='judge'?r:think();assert.equal(a.type,'judge')
 assert.doesNotMatch(JSON.stringify(a.data),/ban|хамит/)
 judged(f.e,a.id,{action:'allow',sure:1,why:'обычный привет'});assert.equal(v().v,null)
 const b=think();assert.match(b.data.objection,/ban · хамит/)
 judged(f.e,b.id,{action:'allow',sure:1,why:'обычный привет'});assert.equal(v().v,'wrong')
 assert.equal(think(),undefined);assert.equal(f.list('banChatMember').length,1)
 f.config({title:'Чат',joined:'home'});f.chat=1;f.e.set('lang:1','ru')
 const page=()=>f.calls.findLast(x=>x.text&&x.reply_markup).text
 await f.send('/start');for(const x of [/Мои чаты/,/Чат/,/ИИ/,/Учёба/,/Спорные · 1/])await f.press(x)
 assert.match(page(),/привет как дела[\s\S]*бан · хамит[\s\S]*не наказывать · обычный привет/)
 await f.press(/Права Ириска/);assert.equal(v().v,'iriska');assert.match(page(),/Спорных решений нет/)
 f.chat=G;await f.send('Пред',1,rep('ты дурак'));await f.tick(3)
 const c=think();assert.deepEqual(c.data.precedents,[{text:'всем привет как дела',action:'allow'}])
})
live('Логика: расчёт',async()=>{
 const c=(act,own,why='',x='обычный длинный текст',sure=1)=>compare({act,why,x},own,sure)
 assert.equal(c('mute','warn'),'fair');assert.equal(c('ban','ban'),'fair');assert.equal(c('ban','warn'),'harsh');assert.equal(c('ban','allow'),'wrong')
 assert.equal(c('allow','ban'),'soft');assert.equal(c('mute','allow','флуд'),'unsure');assert.equal(c('mute','allow','','ок'),'unsure');assert.equal(c('ban','allow','','обычный текст',.3),'unsure')
})
live('Логика: ровность команды, отмену чужим засчитывает',async f=>{
 f.config({ranks:{50:{n:5,name:'Ира'}}})
 await f.send('Мут 30',50,rep('фраза раз'));await f.tick(3);await f.send('Снять мут',1,rep('ой'));await f.tick(3)
 assert.deepEqual(steadiness(f.e,G),[{admin:'50',n:1,rate:0}])
})
live('Логика: сервер отправляет пример в ИИ и возвращает ответ',async()=>{
 const {default:worker}=await import('./worker.mjs'),sent=[],wait=[]
 const env={WEBHOOK_SECRET:'s',AI:{run:async()=>({choices:[{message:{content:'{"action":"warn","sure":1,"why":"грубость"}'}}]})},
   BOT:{idFromName:()=>1,get:()=>({fetch:async(_,{body})=>{sent.push(JSON.parse(body));return Response.json(sent.length===1?{type:'judge',id:7,data:{text:'x'}}:null)}})}}
 await worker.fetch(new Request('https://x/telegram',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'s'},body:'{"update_id":1}'}),env,{waitUntil:p=>wait.push(p)})
 await Promise.all(wait);assert.deepEqual(sent[1],{judged:7,result:{action:'warn',sure:1,why:'грубость'}})
})
