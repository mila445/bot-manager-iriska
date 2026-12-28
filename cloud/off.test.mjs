// TASKS.md, часть 2: выключено значит выключено. Не менять.
import {live,assert} from './live.mjs'
import {features} from './features.mjs'
const keys=[...features.map(f=>f.key),'bio','rep','awards','pairs','notes','draw']
const off=Object.fromEntries(keys.map(k=>[k,false]))
const settle=async f=>{for(let n=0;n<4;n++)await f.tick(3)}
const list=[['Обнять',1],['трахнуть',1],['РП'],['Жалоба',1],['+ник Сова'],['Мои ники'],['-ник'],['+девиз Чай'],['Мои награды'],['Наградить друг',1],['Забрать награду 1',1],['спасибо',1],['+',1],['Брак',1],['Развод'],['Заметки'],['Заметка а'],['+заметка а\nб'],['Розыгрыш 1 мин 1 Книга'],['Ириска очистить медиа']]
const act=f=>f.calls.filter(x=>x.chat_id===-1001&&!/^get/.test(x.method))
live('всё выключено: ни ответа, ни действия, ни записи',async f=>{
 f.config({title:'Ч',migrated:true,joined:'home',ranks:{8:{n:5,name:'А'}},flags:off,ai:null,policy:{}})
 for(const [t,rep] of list)for(const id of [7,8]){
   const n=act(f).length;await f.send(t,id,{from:{id,is_bot:false,first_name:'П'},...(rep?{reply_to_message:f.msg('x',9,{from:{id:9,is_bot:false,first_name:'Л'}})}:{})});await settle(f);await f.tick(12)
   assert.equal(act(f).length,n,t+' от '+id+': '+JSON.stringify(act(f).slice(n).map(x=>x.text||x.method)))
 }
 for(const id of [7,8,9])assert.equal(f.e.get('bio:-1001:'+id),null)
})
live('карточка из включённого раздела не срабатывает после выключения',async f=>{
 f.config({title:'Ч',migrated:true,flags:{pairs:true}})
 await f.send('Брак',7,{from:{id:7,is_bot:false,first_name:'П'},reply_to_message:f.msg('x',9,{from:{id:9,is_bot:false,first_name:'Л'}})});await settle(f)
 f.config({flags:{pairs:false}});f.reset();await f.press(/Соглас/,9);await settle(f)
 assert.equal(f.e.get('pair:-1001:7'),null)
})
