import {live,assert} from './live.mjs'
import {order,orderKeys,apply} from './orders.mjs'
import {sections} from './guide.mjs'
import {parse} from './rules.mjs'
const G=-1001
live('Приказы: понимает слова, каждый раздел меню назван',async()=>{
 const o=t=>{const x=order(t);return x&&[x.on,...x.keys].join(' ')}
 for(const [t,r] of [['Ириска, выключи ссылки','false links'],['Ириска включи антиспам','true spam'],['Іриско, вимкни пересилання','false forwards'],['Ириска, отключи, пожалуйста, ИИ и ссоры','false ai fights'],
  ['Ириска, запрети ссылки','true links'],['Ириска, разреши пересылать','false forwards'],['Ириска включи 18+','true adult'],['Ириска, выключи РП 18+','false adult rp'],['Ириска, выключи тревоги','false danger'],['Ириска, включи учёбу','true learn'],['Ириска, выключи браки и награды','false awards pairs'],['Ириска, выключи журнал','false log']])assert.equal(o(t),r,t)
 for(const t of ['Ириска, как выключить ссылки?','Ириска, как дела','Ириска, запрети ему писать','Ириска, расскажи про ссылки','Ириска включила музыку'])assert.equal(order(t),undefined,t)
 assert.ok(order('Ириска, что включено?').state);assert.ok(order('Ириска, выключи всё').all)
 for(const s of sections)if(s.key!=='penalties')assert.ok(orderKeys.includes(s.key),s.key)
 for(const t of ['Ириска выключи ссылки','Ириска включи антиспам','Ириска выключи правила','Ириска выключи топ'])assert.ok(!parse(t,'iriska_bot'),t)
})
live('Приказы: через «Точно», только владелец, каждый выключатель реально срабатывает',async f=>{
 f.config({title:'Чат',ranks:{5:{n:5},6:{n:6}},flags:{links:true}});const flags=()=>f.e.cfg(G).flags
 await f.send('Ириска, выключи ссылки',5);await f.tick(4);assert.match(f.last().text,/владелец/);assert.equal(flags().links,true)
 await f.send('Ириска, выключи ссылки',1);assert.match(f.last().text,/Выключить\?/);assert.equal(flags().links,true)
 await f.press(/Да/,6);assert.equal(flags().links,true)
 await f.press(/Да/,1);assert.equal(flags().links,false);assert.match(f.list('editMessageText').at(-1).text,/Выключила: 🔗 Ссылки/);await f.tick(4)
 await f.send('Ириска, выключи ссылки',1);assert.match(f.last().text,/и так выключено/);await f.tick(4)
 await f.send('Ириска, включи пересылки и журнал',6);assert.match(f.last().text,/нет выключателя/);await f.press(/Отмена/,6);assert.ok(!flags().forwards);await f.tick(4)
 await f.send('Ириска, что включено?',1);assert.match(f.last().text,/○ 🔗 Ссылки/);await f.tick(4)
 await f.send('Ириска, включи пылесос',1);assert.match(f.last().text,/Не поняла/)
 const cfg={policy:{rules:[['word','x','review']]}}
 for(const k of orderKeys.filter(k=>!['log','timers','ranks','warns','language','staff','access'].includes(k)))for(const on of [true,false,true])assert.equal(apply(cfg,k,on),true,k+on)
})
live('Приказы в личке идут в выбранный чат',async f=>{
 f.config({title:'Чат',joined:'home',flags:{links:true}});f.chat=1;f.e.set('lang:1','ru')
 await f.send('выключи ссылки',1);assert.match(f.last().text,/💬 Чат/);await f.press(/Да/);assert.equal(f.e.cfg(G).flags.links,false)
})
live('Разговор: вопрос доходит целым, помнит прошлые реплики',async f=>{
 f.env.AI={};f.config({ai:null})
 const ask=async(t,a,who=7)=>{const u={update_id:++f.id,message:f.msg(t,who)};const r=await f.run(u);await f.e.run({finish:u.update_id,result:{intent:'chat',answer:a}});await f.tick(35);return r.data}
 const a=await ask('Ириска, расскажи про Пушкина и Киев','Поэт и город.');assert.equal(a.current.text,'расскажи про Пушкина и Киев');assert.deepEqual(a.dialog,[])
 await ask('Ириска, привет','Йо',8)
 const b=await ask('Ириска, а он где жил?','В Питере.');assert.deepEqual(b.dialog,[{person:'расскажи про Пушкина и Киев',you:'Поэт и город.'}])
 assert.doesNotMatch(JSON.stringify(await ask('Ириска, звони +380 00 000 00 00 https://bad.example','нет')),/000 00|bad\\.example/)
})
