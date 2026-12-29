import {live,assert} from './live.mjs'
import {spell} from './lessons.mjs'
const G=-1001
const talk=async(f,text,answer,who=7)=>{const u={update_id:++f.id,message:f.msg(text,who)};const r=await f.run(u);if(r?.type==='talk')await f.e.run({finish:u.update_id,result:{intent:'chat',answer}});return r}
const react=(f,text,x={})=>f.send(text,8,{reply_to_message:{message_id:f.calls.findLastIndex(x=>x.method==='sendMessage')+1,from:{id:99,is_bot:true},chat:{id:G},text:'x'},...x})
live('Болтовня: смех учит, «кринж» отучает, без имени молчит',async f=>{
 f.env.AI={};f.config({ai:null})
 const a=await talk(f,'Ириска, расскажи анекдот','Мой кот взял ипотеку.');assert.equal(a.type,'talk');assert.deepEqual(a.data.liked,[])
 const n=f.list('sendMessage').length
 assert.equal((await react(f,'ахахах ору'))?.type,undefined);assert.equal(f.list('sendMessage').length,n)
 await f.tick(70);const b=await talk(f,'Ириска, ещё','Борщ подал в отставку.')
 assert.deepEqual(b.data.liked.map(x=>x.a),['мой кот взял ипотеку.']);await react(f,'кринж, не смешно')
 await f.tick(70);const c=await talk(f,'Ириска, привет','Йо');assert.deepEqual(c.data.avoid,['борщ подал в отставку.']);assert.equal(c.data.liked.length,1)
 assert.equal(c.data.examples,undefined)
})
live('Болтовня: учёба выключена – ничего не копит',async f=>{
 f.env.AI={};f.config({flags:{learn:false}});await talk(f,'Ириска, как дела','норм');await react(f,'ахаха');assert.equal(f.e.get('banter:'+G)??null,null)
})
live('Сокращения админов',async f=>{
 for(const [a,b] of [['оск','оскорбление'],['Оск.','оскорбление'],['оск род','оскорбление родные'],['рек','реклама'],['спам','спам'],['оскар','оскар'],['абв','абв']])assert.equal(spell(a),b)
 await f.send('Мут 30 оск',1,{reply_to_message:{message_id:5,text:'ты дно полное',from:{id:60,first_name:'Лис'},chat:{id:G}}});await f.tick(3)
 assert.equal(f.e.exec('SELECT why FROM lessons')[0].why,'оскорбление')
})
