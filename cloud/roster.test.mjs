// done/0.7.md, часть Ж. Не менять. Запуск: node --test cloud/roster.test.mjs
import {live,assert} from './live.mjs'
const settle=async f=>{for(let i=0;i<8;i++)await f.tick(2)}
const kun={from:{id:1,is_bot:false,first_name:'Кун'}}
const ranks={3:{n:5,name:'Оля'},4:{n:3,name:'Макс'},5:{n:1,name:'Шут'}}
const setup=(f,x={})=>f.config({owner:1,title:'Чат',migrated:true,creatorName:'Кун',ranks:structuredClone(ranks),...x})
const said=f=>f.calls.filter(x=>x.chat_id===f.chat&&x.method==='sendMessage').map(x=>x.text)
const say=async(f,t,who=1,target)=>{const n=said(f).length
 await f.send(t,who,{...(who===1?kun:{}),...(target?{reply_to_message:f.msg('привет',target,{from:{id:target,is_bot:false,first_name:'Вася'}})}:{})})
 await settle(f);return said(f).slice(n).join('\n')}
const n=(f,id)=>f.e.cfg(f.chat).ranks?.[id]?.n||0

live('кто админ: ранги Ириски, имена нажимаются',async f=>{
 setup(f);f.handle=(m)=>m==='getChatAdministrators'?{ok:true,result:[{status:'administrator',user:{id:77,first_name:'Телеграмный'}}]}:undefined
 const x=await say(f,'Кто админ')
 for(const [id,name] of [[1,'Кун'],[3,'Оля'],[4,'Макс']]){assert.match(x,new RegExp('tg://user\\?id='+id+'\\b'));assert.match(x,new RegExp(name))}
 assert.doesNotMatch(x,/Шут|Телеграмный|⭐/);assert.ok(x.indexOf('Кун')<x.indexOf('Оля')&&x.indexOf('Оля')<x.indexOf('Макс'))
 assert.match(x,/<blockquote/);assert.doesNotMatch(x,/—\s*$/m)
 assert.equal(f.list('sendMessage').at(-1).parse_mode,'HTML')
})
live('имя с символами разметки не ломает список',async f=>{
 setup(f,{ranks:{3:{n:5,name:'<b>Оля & Ко'}}});const x=await say(f,'Кто админ');assert.match(x,/&lt;b&gt;Оля &amp; Ко/)
})
live('повысить с номером, без номера и словом',async f=>{
 setup(f);await say(f,'Повысить 2',1,9);assert.equal(n(f,9),2)
 await say(f,'Повысить',1,9);assert.equal(n(f,9),3)
 const x=await say(f,'Повысить пять',1,9);assert.equal(n(f,9),5);assert.match(x,/Вас/);assert.doesNotMatch(x,/→/)
})
live('понизить на один, снять полностью',async f=>{
 setup(f);await say(f,'Понизить',1,3);assert.equal(n(f,3),4)
 await say(f,'Снять',1,3);assert.equal(n(f,3),0)
})
live('повысить до владельца только после подтверждения',async f=>{
 setup(f);await say(f,'Повысить 6',1,9);assert.equal(n(f,9),0)
 await f.press(/^Да/,8);await settle(f);assert.equal(n(f,9),0,'чужой нажал')
 await f.press(/^Да/,1);await settle(f);assert.equal(n(f,9),6)
})
live('не хватает прав: коротко отвечает и ничего не меняет',async f=>{
 setup(f);const x=await say(f,'Повысить 5',4,9);assert.ok(x&&x.length<200);assert.equal(n(f,9),0)
 await say(f,'Снять',4,3);assert.equal(n(f,3),5)
})
live('в личке есть справка, но нет списка команды и раздачи рангов',async f=>{
 setup(f);f.chat=1;await f.send('/start');await settle(f)
 const seen=()=>f.calls.flatMap(x=>x.reply_markup?.inline_keyboard?.flat()||[]).map(b=>b.text)
 await f.press(/Русский/);await settle(f)
 if(seen().some(x=>/Мои чаты/.test(x))){await f.press(/Мои чаты/);await settle(f)}
 if(seen().some(x=>/^Чат|Чат$/.test(x))){await f.press(/^Чат|Чат$/);await settle(f)}
 assert.ok(seen().some(x=>/Жалобы/.test(x)),'тест не дошёл до разделов группы: '+seen().join('|'))
 assert.ok(seen().some(x=>/Ранги/.test(x)))
 await f.press(/Ранги/)
 const page=f.calls.findLast(x=>x.reply_markup?.inline_keyboard)
 assert.doesNotMatch(page.text,/Оля|Макс|Шут/)
 assert.doesNotMatch(JSON.stringify(page.reply_markup),/Раздать ранги/)
})
