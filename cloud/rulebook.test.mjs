// TASKS.md, часть 3: +правила. Не менять.
import {live,assert} from './live.mjs'
const settle=async f=>{for(let n=0;n<4;n++)await f.tick(3)}
const kun={id:1,is_bot:false,first_name:'Кун'},vasya={id:7,is_bot:false,first_name:'Вася'}
const setup=f=>f.config({title:'Ч',migrated:true,joined:'home',ranks:{}})
const shown=async f=>{const n=f.calls.length;await f.send('Правила',7,{from:vasya});await settle(f);return f.calls.slice(n).filter(x=>x.chat_id===-1001&&/^send/.test(x.method))}
live('+правила: текст с новой строки, оформление и ссылки сохраняются',async f=>{
 setup(f);const text='+правила\n1. Не спамить & не ругаться\n2. Подробнее тут'
 const at=text.indexOf('тут')
 await f.send(text,1,{from:kun,entities:[{type:'text_link',offset:at,length:3,url:'https://t.me/rules'},{type:'bold',offset:text.indexOf('1.'),length:2}]});await settle(f);f.reset()
 const x=(await shown(f)).at(-1);assert.match(x.text,/Не спамить & не ругаться|Не спамить &amp; не ругаться/)
 const e=x.entities||[],link=e.find(q=>q.type==='text_link')
 if(link)assert.equal(x.text.slice(link.offset,link.offset+link.length),'тут');else assert.match(x.text,/<a href="https:\/\/t\.me\/rules">тут<\/a>/)
 assert.doesNotMatch(x.text,/\+правила/)
})
live('+правила с фото',async f=>{
 setup(f);await f.send(undefined,1,{from:kun,photo:[{file_id:'s'},{file_id:'big'}],caption:'+правила\nЖивём дружно'});await settle(f);f.reset()
 const x=await shown(f);assert.ok(x.some(q=>q.photo==='big'||JSON.stringify(q.media||'').includes('big')))
 assert.match(x.map(q=>(q.caption||'')+(q.text||'')+JSON.stringify(q.media||'')).join(),/Живём дружно/)
})
live('+правила: длинный текст с фото не обрезан',async f=>{
 setup(f);const long='Правило. '.repeat(400).trim()
 await f.send('+правила\n'+long,1,{from:kun});await settle(f)
 const x=await shown(f);assert.equal(x.map(q=>q.text||'').join('').split('Правило.').length-1,400)
 for(const q of x){assert.ok((q.text||'').length<=4096);assert.ok((q.caption||'').length<=1024)}
})
live('+правила может только владелец',async f=>{
 setup(f);await f.send('+правила\nВсё можно',7,{from:vasya});await settle(f)
 assert.doesNotMatch((await shown(f)).map(q=>q.text).join(),/Всё можно/)
})
