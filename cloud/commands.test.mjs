import {live,assert} from './live.mjs'
import {book,commandList,acts,need} from './commands.mjs'
import {catalogue} from './manual.mjs'
import {parse,dict} from './rules.mjs'
import {commands} from './access.mjs'
import {question,addressed} from './ask.mjs'
import {wanted} from './intents.mjs'
import {order} from './orders.mjs'
import {lineage,renamed} from './banter.mjs'
import {proposed} from './ai.mjs'
import {lookup} from './manual.mjs'
const full={adult:true,flags:{rp:true}}
for(const i of [0,1,2])live('Список команд полный и рабочий · '+i,async f=>{
 const tr=(...x)=>x[i],seen=new Set(),pick=s=>s.split('|')[i].replaceAll('¦','|')
 for(const {parts} of book)for(const [key,lines] of Object.entries(parts))for(const [ex,info,,rule] of lines){
   assert.equal(ex.split('|').length,3,ex);assert.equal(info.split('|').length,3,info)
   const text=pick(ex),cmd=parse(text)||parse(wanted(text)||'')
   if(renamed(text))assert.equal(rule,'owner')
   else if(key==='ask')assert.ok(addressed(text)&&(question(text,{},{chat:{id:f.chat},from:{id:1},reply_to_message:{from:{id:5,first_name:'Лис'}}},f.e)||lineage(text)||/дела|справи|how are/.test(text)),text)
   else if(key==='orders')assert.ok(order(text)||proposed(text,'mute'),text)
   else if(key==='help')assert.ok(lookup(text),text)
   else{
     assert.ok(cmd,text)
     seen.add(cmd.down?'demote':cmd.cmd)
     if(cmd.arg)seen.add(cmd.cmd+' '+parse(text).arg.split(' ')[0])
   }
   const n=need(text,rule,{});assert.ok(n==='owner'||n>=0&&n<=6,text)
 }
 // Всё, что бот понимает, должно быть в списке. Исключения – служебное и платное.
 const hidden=['start','plan','terms','paysupport','cancelplan','grant','stickers','restore','view','delete','enter','ask','readNote']
 for(const k of [...Object.keys(commands),...[...dict.values()].map(([id])=>id.split(' ')[0]),...catalogue(tr).map(x=>x.k)])
   if(!hidden.includes(k))assert.ok(seen.has(k)||k==='rp'||k==='locale'||k==='language'&&seen.has('locale'),k)
 for(let n=0;n<book.length;n++){
   const {title,body}=commandList(n,tr,full),plain=(title+'\n'+body).replace(/<[^>]*>/g,'')
   assert.ok(plain.length<4000,n+' '+plain.length)
   assert.doesNotMatch(plain,/undefined|NaN|¦/)
 }
})
live('Действия РП на языке меню, 18+ только когда включено',async()=>{
 const ru=(a)=>a,uk=(a,b)=>b,en=(a,b,c)=>c
 assert.ok(acts(ru,false).includes('обнять')&&!acts(ru,false).some(x=>/[a-zіїє]/.test(x)))
 assert.ok(acts(uk,false).includes('обійняти')&&!acts(uk,false).includes('обнять'))
 assert.ok(acts(en,false).includes('hug'))
 const hot=acts(ru,true)[0]
 assert.ok(!commandList(3,ru,{}).body.includes(hot));assert.ok(commandList(3,ru,full).body.includes(hot))
})
live('Команды из чата открываются списком в личке',async f=>{
 await f.send('Команды');await f.tick(3)
 assert.ok(f.last().reply_markup.inline_keyboard.flat().some(x=>x.url?.endsWith('start=commands')))
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start commands');await f.tick(3)
 await f.press(/Порядок/)
 const page=f.list('editMessageText').at(-1)
 assert.match(page.text,/Мут 10 флуд/);assert.match(page.text,/Антирейд 8 20/)
 await f.press(/Назад/);await f.press(/Разговор/)
 assert.match(f.list('editMessageText').at(-1).text,/выключи ссылки/)
})
