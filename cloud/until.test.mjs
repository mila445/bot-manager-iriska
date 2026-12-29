import {live,assert} from './live.mjs'
const check=async(f,why)=>{
 for(let i=0;i<6;i++)await f.tick(2)
 const text=c=>f.list('sendMessage').findLast(x=>x.chat_id===c)?.text||''
 assert.match(text(-1001),/до (?:\d\d\.\d\d, )?\d\d:\d\d/)
 assert.match(text(-1002),/До · \d\d\.\d\d, \d\d:\d\d/)
 assert.match(text(-1002),why)
}
live('Срок без причины',async f=>{await f.reply('Мут 30');await check(f,/За что · не указана/)})
live('Срок антифлуда',async f=>{
 f.config({policy:{flood:[2,5,'mute 10']}})
 await f.send('один',8);await f.send('два',8)
 await check(f,/слишком быстро/)
})
live('Третий пред со сроком',async f=>{
 for(let i=0;i<3;i++){await f.reply('Пред флуд');await f.tick(3);await f.tick(3)}
 await check(f,/третий пред/)
})
live('Срок за ссору',async f=>{
 f.config({fightAuto:true,flags:{fights:true}})
 await f.e.start({id:77,m:f.msg('тест',9),sanction:{target:9,seconds:300}})
 await check(f,/Ссора/)
})
