import {live,assert} from './live.mjs'
const G=-1001,st=(id,x={})=>({sticker:{file_unique_id:id,file_id:'f'+id,...x}})
const put=async(f,id,result,x)=>{const u={update_id:++f.id,message:f.msg('',7,st(id,x))};const r=await f.run(u);if(r?.type==='vision'){await f.e.run({finish:u.update_id,result});await f.tick(3)};await f.tick(3);return r}
const on=f=>{f.env.AI={};f.config({flags:{stickers:true},timers:{notice:0}})}
live('18+ стикер удаляется, потом узнаётся без ИИ',async f=>{
 on(f);assert.equal((await put(f,'a','porn'))?.type,'vision');assert.equal(f.list('deleteMessages').length,1)
 assert.equal((await put(f,'a'))?.type,undefined);assert.equal(f.list('deleteMessages').length,2)
 assert.equal((await put(f,'b','safe'))?.type,'vision');assert.equal(await put(f,'b'),undefined);assert.equal(f.list('deleteMessages').length,2)
})
live('ИИ не ответил – тишина и повторная проверка; спорный зовёт команду один раз',async f=>{
 on(f);await put(f,'c','error');assert.equal(f.list('sendMessage').length,0);assert.equal((await put(f,'c','porn'))?.type,'vision');assert.equal(f.list('deleteMessages').length,1)
 const n=f.list('sendMessage').length;await put(f,'d','review');assert.equal(f.list('sendMessage').length,n+1);await put(f,'d');assert.equal(f.list('sendMessage').length,n+1)
 await f.press(/Запретить/);await f.tick(3);await put(f,'d');assert.ok(f.list('deleteMessages').length>=3)
})
live('Старое «можно» перепроверяется, старый запрет действует, грязный набор без ИИ',async f=>{
 on(f);f.e.set('vision:o','safe');f.e.set('vision:z','porn')
 assert.equal((await put(f,'o','porn'))?.type,'vision');await put(f,'z');await put(f,'h',0,{set_name:'hentai_pack_by_x'});assert.equal(f.list('deleteMessages').length,3)
 for(const s of ['pack_2018_by_bot','cats18_by_x','sextant'])assert.equal((await put(f,s,'safe',{set_name:s}))?.type,'vision',s)
})
live('Настройки запросов понятны Cloudflare',async()=>{
 const {readFileSync,readdirSync}=await import('node:fs'),dir=new URL('.',import.meta.url)
 for(const n of readdirSync(dir).filter(n=>/\.mjs$/.test(n)&&!/test/.test(n)))assert.doesNotMatch(readFileSync(new URL(n,dir),'utf8').replace(/\/\/.*$/gm,''),/redirect:\s*['"]error/,n)
})
