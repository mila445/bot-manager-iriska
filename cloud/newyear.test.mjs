import {live,assert} from './live.mjs'
const setup=f=>f.config({policy:{raid:[8,20,'review']},flags:{raid:true},title:'Чат'})
const run=async(f,texts,ids=12,x={})=>{for(const t of texts)for(let i=0;i<ids;i++)await f.send(t,200+i,x);for(let i=0;i<8;i++)await f.tick(2)}
live('Полночь: одинаковые поздравления не рейд, даже если Ириска в чате первый день',async f=>{
 setup(f)
 for(const t of ['С Новым годом!','С новым годом всех 🎄🎉','З Новим роком!','Happy New Year!!!','С наступающим!!!','Всех с праздником!','Слава Україні!','Героям слава!','Доброе утро всем','ахахахахаха']){
  await run(f,[t,t]);assert.equal(f.list('deleteMessages').length,0,t);assert.equal(f.list('restrictChatMember').length,0,t);await f.tick(120)
 }
})
live('Поздравление со ссылкой – всё ещё рейд, мут новичкам',async f=>{
 setup(f);await run(f,['С Новым годом! Подарки тут https://bad.example'])
 assert.ok(f.list('deleteMessages').length);assert.ok(f.list('restrictChatMember').length)
})
live('Старожил, которого Ириска раньше не видела, вечный мут без ссылки не получает',async f=>{
 setup(f);await run(f,['этот чат полное дно уходите','этот чат полное дно уходите'])
 assert.ok(f.list('deleteMessages').length);assert.equal(f.list('restrictChatMember').length,0)
})
