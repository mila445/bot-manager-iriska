import {live,assert} from './live.mjs'
import {config,trigger} from './rules.mjs'
live('Свой брак виден без права делать предложение',async f=>{
 f.config({flags:{pairs:true},access:{marry:5}})
 f.e.set('pair:-1001:7',{id:9,name:'Лис'})
 f.reset()
 await f.send('Мой брак',7);await f.tick(2)
 assert.match(f.last()?.text||'',/Лис/)
 await f.send('Мій шлюб',8);await f.tick(2)
 assert.match(f.last().text,/нет пары/)
 await f.reply('Брак',8);await f.tick(2)
 assert.equal(f.list('sendMessage').length,2)
 f.config({flags:{pairs:false}});await f.send('My marriage',7)
 assert.equal(f.list('sendMessage').length,2)
})
live('Список через запятые, строки, повторы, дозапись и страницы',async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.tick(2);await f.press(/Запретные слова/);await f.tick(2)
 await f.press(/Изменить/);await f.tick(2)
 const words=Array.from({length:300},(_,i)=>'слово'+i)
 await f.send('Реклама,  КАЗИНО, ,реклама\n'+words.join(', '));await f.tick(2)
 const rules=()=>f.e.cfg(-1001).policy.rules
 assert.equal(rules().length,302)
 await f.press(/Удалять/);await f.tick(2);f.reset()
 await f.press(/Изменить/);await f.tick(2);await f.send('Казино, акция');await f.tick(2)
 assert.equal(rules().length,303)
 assert.deepEqual(rules().at(-1),['word','акция','delete'])
 await f.press(/Список/);await f.tick(2);await f.press(/Далее/);await f.tick(2)
 assert.match(f.list('editMessageText').at(-1).text,/слово1[0-9]/)
})
live('Одно правило на слово, точное важнее маскировки',async()=>{
 const rules=config({},'trigger word | казино, реклама, кот | delete').rules
 for(const text of ['котёнок','он видит страх','суперказино','рекламодатель'])assert.equal(trigger({text},rules),undefined,text)
 for(const text of ['это КАЗИНО!','кот','реклама'])assert.equal(trigger({text},rules)?.action,'delete',text)
 for(const caption of ['к🟠а🟠зино','к@зино','к​ази́но','к а з и н о','к.а.з.и.н.о','кaз1н0','рекалма','каааазино'])assert.equal(trigger({caption},rules)?.action,'review',caption)
 assert.equal(trigger({text:'к@зино и кот'},rules).action,'delete')
})
live('Прежняя запись с запятыми, своё наказание и соседняя фраза',async f=>{
 f.config({policy:{rules:[['word','лотерея,казино','delete'],['phrase','особый случай','review'],['word','казино','warn']]}})
 f.reset()
 assert.deepEqual(f.e.cfg(f.chat).policy.rules,[['word','лотерея','delete'],['phrase','особый случай','review'],['word','казино','warn']])
})
live('Разные слова и предел списка',async()=>{
 assert.equal(trigger({text:'малина'},[['word','машина','ban']]),undefined)
 const rules=Array.from({length:1000},(_,i)=>['word','пример'+i,'delete'])
 assert.equal(trigger({text:'в конце пример999'},rules).action,'delete')
 assert.equal(config({rules},'trigger word | ещё | delete'),undefined)
 assert.equal(rules.length,1000)
})
