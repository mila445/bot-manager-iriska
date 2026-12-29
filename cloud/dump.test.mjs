import {live,assert} from './live.mjs'
import {note,compare} from './lessons.mjs'
const T=-1002,rows=f=>f.e.exec('SELECT * FROM lessons ORDER BY rowid')
const put=(f,text,who=70,x={})=>{f.chat=T;return f.send(text,who,x)}
const fwd=(id,name)=>({forward_origin:{type:'user',sender_user:{id,first_name:name,is_bot:false}}})
const GH={from:{id:777,is_bot:true,first_name:'Group Help'}}
live('Мусорка: подпись до и после пересылки, без подписи – просто «наказан»',async f=>{
 await put(f,'мут 3 часа реклама');await put(f,'продам аккаунт недорого',70,fwd(60,'Богдан'));await f.tick(30)
 await put(f,'все мошенники тут Богдан',70,fwd(60,'Богдан'));await f.tick(5);await put(f,'бан за оскорбления');await f.tick(700)
 await put(f,'купи слона',71,fwd(61,'Оля'))
 const [a,b,c]=rows(f)
 assert.deepEqual([a.act,a.secs,a.why],['mute',10800,'реклама']);assert.deepEqual([b.act,b.why],['ban','оскорбления']);assert.equal(c.act,'punished')
 assert.doesNotMatch(JSON.stringify(rows(f)),/Богдан/)
})
live('Мусорка: Group Help пишет причину, связываем по ID, в любом порядке и вперемешку',async f=>{
 await put(f,'#MUTE\nПользователь: Лис [60]\nВремя: 2 часа\nПричина: спам в чате',777,GH);await f.tick(200)
 await put(f,'заходите на канал',70,fwd(60,'Лис'))
 await put(f,'ты дно',70,fwd(61,'Кот'));await put(f,'купи крипту',71,fwd(62,'Пёс'));await f.tick(100)
 await put(f,'#BAN Пёс [62] Причина: крипта',777,GH);await put(f,'#ПРЕД Кот [61]\nПричина: грубость',777,GH);await put(f,'#UNMUTE Лис [60]',777,GH)
 assert.deepEqual(rows(f).map(x=>[x.act,x.secs,x.why]),[['mute',7200,'спам в чате'],['warn',0,'грубость'],['ban',0,'крипта']])
 assert.equal(f.list('sendMessage').length,0)
})
live('Мусорка: чужие группы, сама Ириска и выключенная учёба не считаются',async f=>{
 f.chat=-1001;await f.send('привет',70,fwd(60,'Лис'));assert.equal(rows(f).length,0)
 await put(f,'x y',99,{from:{id:99,is_bot:true},...fwd(60,'Лис')});assert.equal(rows(f).length,0)
 f.chat=-1001;f.config({flags:{learn:false}});await put(f,'реклама',70,fwd(60,'Лис'));assert.equal(rows(f).length,0)
})
live('Мусорка: подписи',async()=>{
 const n=(t)=>{const x=note(t);return x&&[x.act,x.secs,x.why]}
 assert.deepEqual(n('забанила, скам'),['ban',0,'скам']);assert.deepEqual(n('мут на 1 день за мат'),['mute',86400,'мат'])
 assert.deepEqual(n('кік, реклама'),['kick',0,'реклама']);assert.equal(n('снял мут'),undefined);assert.equal(n('банк ограбили')[0],undefined);assert.equal(n('предлагаю чай')[0],undefined)
 assert.equal(compare({act:'punished',x:'обычный длинный текст'},'ban'),'fair');assert.equal(compare({act:'punished',x:'обычный длинный текст'},'allow'),'wrong')
})
