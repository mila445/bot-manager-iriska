// Приёмка в рабочем темпе: pace=true, часы виртуальные, Телеграм поддельный.
// Сюда добавляются случаи из жизни. Тесты не ослаблять, см. AGENTS.md.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fixture} from './harness.mjs'
import {Engine} from './engine.mjs'
import {setup} from './setup.mjs'
import {blocked} from './clean.mjs'
import {screen} from './sieve.mjs'
import {parseAI} from './ai.mjs'
import {vision} from './stickers.mjs'
let clock=Date.now()
Date.now=()=>clock
function live(settings={}){
 const f=fixture()
 f.handle=(method,p)=>method==='forwardMessages'?{ok:true,result:p.message_ids.map(message_id=>({message_id}))}:undefined
 f.e=new Engine(f.storage,f.env,f.e.tg,true)
 f.e.save(f.chat,{owner:1,dest:-1002,...settings})
 return f
}
async function drain(f,max=5000){
 while(f.storage.alarm&&f.e.exec('SELECT id FROM jobs').length&&max--){
   clock=Math.max(clock,f.storage.alarm);await f.alarm()
 }
}
function check(name,settings,fn){
 test(name,async t=>{const f=live(settings);t.after(()=>f.db.close());await fn(f)})
}
const removed=f=>new Set([...f.list('deleteMessages').flatMap(x=>x.message_ids),...f.list('deleteMessage').map(x=>x.message_id)])
const casino={policy:{rules:[['word','казино','delete']]}}

// Уже работает, не сломать.
check('мут ответом: наказание, журнал, удаление',{},async f=>{
 await f.reply('Мут 2ч флуд',3);await drain(f)
 assert.equal(f.list('restrictChatMember').length,1)
 assert.ok(f.list('forwardMessage').length&&removed(f).size)
})
check('30 РП подряд не задерживают мут',{},async f=>{
 for(let i=0;i<30;i++)await f.reply('Обнять',200+i)
 await f.reply('Мут 5 флуд',3)
 assert.equal(f.list('restrictChatMember').length,1)
})
check('живые фразы, на которые бот молчит',{},async f=>{
 for(const s of ['Подписка на канал друга','Защита у него слабая','Триггер у меня на это','Жалоба на соседей','моей дочке 11 лет, ищу ей репетитора']){
   await f.send(s,7);await drain(f);clock+=61000
 }
 assert.equal(f.list('sendMessage').length,0)
})

// TASKS.md, задача 1.
for(const s of ['ты тупая мразь, сдохни','ты тупа мразота, здохни','ищу девочку 11 лет','шукаю дівчинку 12 років для інтиму'])
 check('до ИИ доходит: '+s,{ai:'review'},async f=>{
   f.env.AI={}
   assert.equal((await f.send(s,7))?.type,'mod')
 })
check('дети: карточка СРОЧНО без бюджета ИИ и без бана',{ai:'review'},async f=>{
 f.env.AI={};f.e.stats.mod=7000
 f.e.stats.day=Math.floor(clock/86400000)
 await f.send('ищу девочку 11 лет, пошленькую',7);await drain(f)
 // 0.6.1: зов админов в группе, в журнале только сделанное.
 assert.ok(f.list('sendMessage').some(x=>x.chat_id===f.chat&&x.text.includes('СРОЧНО')))
 assert.ok(!f.list('sendMessage').some(x=>x.chat_id===-1002))
 assert.equal(f.list('banChatMember').length,0)
})

// TASKS.md, задача 2.
check('200 спамеров: удалены все, меньше минуты, доказательства сохранены',casino,async f=>{
 const from=clock,ids=[]
 for(let i=0;i<200;i++){await f.send('казино',100+i);ids.push(f.id)}
 let done
 while(f.storage.alarm&&f.e.exec('SELECT id FROM jobs').length&&clock-from<600000){
   if(!done&&ids.every(x=>removed(f).has(x)))done=clock-from
   clock=Math.max(clock,f.storage.alarm);await f.alarm()
 }
 const gone=removed(f)
 if(done===undefined&&ids.every(x=>gone.has(x)))done=clock-from
 assert.equal(ids.filter(x=>gone.has(x)).length,200)
 assert.ok(done<60000,'удаляли '+done/1000+' с')
 const kept=new Set([...f.list('forwardMessage').map(x=>x.message_id),...f.list('forwardMessages').flatMap(x=>x.message_ids)])
 assert.ok(ids.every(x=>kept.has(x)))
})

check('админ уже удалил часть налёта: остальное всё равно удаляется',casino,async f=>{
 const ids=[],gone=[5,17]
 f.handle=(method,p)=>method==='forwardMessages'?{ok:true,result:p.message_ids.filter(x=>!gone.includes(x)).map(message_id=>({message_id}))}:undefined
 for(let i=0;i<40;i++){await f.send('казино',100+i);ids.push(f.id)}
 await drain(f)
 assert.ok(ids.filter(x=>!gone.includes(x)).every(x=>removed(f).has(x)))
})

// TASKS.md, задача 3.
check('обычная фраза владельца не меняет правила и ИИ',{ai:'review',rulesText:'Не рекламировать'},async f=>{
 for(const s of ['правила чата кто читал','ии выкл','ии нас всех заменит']){await f.send(s,1);await drain(f)}
 assert.equal(f.e.cfg(f.chat).rulesText,'Не рекламировать')
 assert.equal(f.e.cfg(f.chat).ai,'review')
})

// TASKS.md, задача 4.
test('страница /setup разрешает браузеру прислать Origin, имя Worker верное',async()=>{
 const origin='https://test.example.workers.dev'
 const r=await setup(new Request(origin+'/setup'),{SETUP_KEY:'k'.repeat(40),SETUP_ORIGIN:origin},[])
 assert.equal(r.status,200)
 assert.notEqual(r.headers.get('Referrer-Policy'),'no-referrer')
 assert.equal(JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8')).name,'bot-manager-iriska')
})

// Версия 0.6, найдено при проверке.
test('запрет ссылок не трогает точку без пробела',()=>{
 const cfg={flags:{links:true}}
 for(const text of ['ок.пошли','да.нет.наверное','привет.как дела','ха.ха','файл.txt скинь','сегодня 28.12.2026','@vasya привет'])assert.equal(blocked({text},cfg),undefined,text)
 for(const text of ['https://x.com/a','t.me/abc','www.abc.com','tg://join?invite=1'])assert.equal(blocked({text},cfg),'links',text)
 assert.equal(blocked({text:'site.ua',entities:[{type:'url',offset:0,length:7}]},cfg),'links')
})
test('ответ модели в ```json понимается',()=>{
 assert.deepEqual(parseAI('fight',{response:'```json\n{"reaction":"stop","confidence":1.0}\n```'}),{reaction:'stop',confidence:1})
 assert.equal(parseAI('fight',{response:'```json\nмусор\n```'}),null)
})
test('сито зовёт ИИ на прямую грубость ответом',()=>{
 for(const text of ['ты чмо','шлюха ты','закрий рота, тварюко','иди нахуй','ебало закрой','ты гондон','еблан','дэбил','козел'])assert.ok(screen({text,reply_to_message:{from:{id:2}}}),text)
 for(const text of ['природа красивая','ну что, пошли?','скукота','купил машину'])assert.ok(!screen({text,reply_to_message:{from:{id:2}}}),text)
})

test('стикер: ответ «Safe for…» это safe, непонятный ответ не считается',async()=>{
 const net=async url=>String(url).includes('/getFile')?Response.json({ok:true,result:{file_path:'a.webp',file_size:16}}):new Response(new TextEncoder().encode('RIFF0000WEBP0000'))
 for(const [say,want] of [['safe for','safe'],['Safe.','safe'],['porn','porn'],['review','review'],['I am not sure','error'],['','error']])
   assert.equal(await vision({BOT_TOKEN:'x',AI:{run:async()=>({response:say})}},{file:'f'},net),want,say)
})

check('Ириска говорит, только когда её зовут по имени',{ai:'review'},async f=>{
 f.env.AI={}
 const hers={reply_to_message:{message_id:900,chat:{id:f.chat},from:{id:99,is_bot:true},text:'🎖 Ранги'}}
 for(const s of ['эх','ого круто','а почему так?','спасибо'])assert.equal((await f.send(s,7,hers))?.type,undefined,s)
 let who=20
 for(const s of ['Ириска, как дела?','как дела, Ириска?','скажи ириска что там','Іриска, привіт']){assert.equal((await f.send(s,who++))?.type,'talk',s);clock+=61000}
 for(const s of ['ирисками угостили','@iriska_bot2 привет','привет всем'])assert.notEqual((await f.send(s,who++))?.type,'talk',s)
})
