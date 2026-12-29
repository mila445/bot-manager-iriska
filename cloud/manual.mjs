import {dict,parse,norm} from './rules.mjs'
import {rp} from './catalog.mjs'
import {commands,threshold} from './access.mjs'
import {enabled} from './features.mjs'
import {usage,examples,groupsGuide,sections,describe} from './guide.mjs'
import {escape} from './person.mjs'
import {values,punishment} from './filters.mjs'
import {consequence,warnPolicy} from './warnings.mjs'

export async function release(){
 const text=globalThis.process?.getBuiltinModule?.('fs')?.readFileSync(new URL('../release.txt',import.meta.url),'utf8')??(await import('../release.txt')).default
 return text.split(/\r?\n/)[0]
}
const aliases={
 mute:'Мут 10 флуд|Мут 10 флуд|Mute 10 flood',ban:'Бан спам|Бан спам|Ban spam',guard:'Защита|Захист|Guard',
 'guard spam':'Антиспам 3 15 мут 60|Захист спам 3 15 мут 60|Guard spam 3 15 mute 60',
 'guard flood':'Антифлуд 5 3 мут 10|Захист флуд 5 3 мут 10|Guard flood 5 3 mute 10',
 'guard raid':'Антирейд 8 20|Захист рейд 8 20|Guard raid 8 20',
 'guard trigger':'Триггер слово | спам | пред|Захист тригер слово | спам | пред|Guard trigger word | spam | warn',
 'guard list':'Правила защиты|Захист перелік|Guard list',
 id:'Ириска номер|Іриска номер|Iriska id',link:'Ириска журнал -100123|Іриска підключити журнал -100123|Iriska link -100123',
 ai:'!ИИ совет|!ШІ порада|!ai review',rules:'+правила\nБез спама|+правила\nБез спаму|+rules\nNo spam',
 leave:'!Уйди из чата|!Вийди з чату|!Leave',grant:'!Доступ чата|!Доступ чату|!Grant',
 unmute:'Снять мут|Зняти мут|Unmute',unban:'Снять бан|Зняти бан|Unban',warn:'Пред флуд|Пред флуд|Warn flood',
 report:'Жалоба|Скарга|Report',start:'/start',language:'Язык|Мова|Language'
}
const other=[
 'Ириска очистить голосовые|Іриска очистити голосові|Iriska clear voice','Ириска очистить гифки|Іриска очистити гіфки|Iriska clear gifs','Ириска очистить кружки|Іриска очистити кружечки|Iriska clear circles',
 'Защита тест пример|Захист тест приклад|Guard test example','Защита убрать 1|Захист прибрати 1|Guard remove 1',
 'Защита исключить 123|Захист виняток 123|Guard except 123','Защита вернуть 123|Захист повернути 123|Guard include 123',
 'Защита каналы удалить|Захист каналы видалити|Guard channels delete',

 'Заметка торг|Нотатка торг|Note Trade',
 'Понизить 2|Понизити 2|Demote 2','Снять ранг|Зняти ранг|Remove rank','Покинуть пост|Залишити пост|Resign',
 'Восстановить владельца|Відновити власника|Restore owner','Ириска кик неактив 30 дней|Іриска кік неактив 30 днів|Iriska kick inactive 30 days',
 'Мой брак|Мій шлюб|My marriage','Свидетельство|Свідоцтво|Certificate','-ник|-нік|-nick',
 'Забрать награду 1|Забрати нагороду 1|Remove award 1','РП можно|РП можна|RP ok',
 'Ириска запретить|Іриска заборонити|Iriska block','Ириска разрешить|Іриска дозволити|Iriska allow',
 '+правила ещё\nТишина|+правила ще\nТиша|+rules more\nQuiet','Меню|Меню|Menu',
 'Язык ru|Мова uk|Language en','Ириска очистить стикеры|Іриска очистити стікери|Iriska clear stickers'
]
const routes={mute:'penalties',ban:'penalties',kick:'penalties',unmute:'penalties',unban:'penalties',warn:'warns',unwarn:'warns',resetwarns:'warns',report:'reports',assign:'ranks',resign:'ranks',restore:'ranks',me:'profile',play:'rp',stickerRule:'stickers',prune:'inactive',id:'log',link:'log',unlink:'log',guard:'spam',trigger:'words',list:'words',showRules:'rules',locale:'language',help:'access',settings:'access',start:'access',menu:'access'}
const section=k=>sections.find(f=>f.key===k)
const localized=(s,tr)=>s.includes('|')?tr(...s.split('|')):s
export function catalogue(tr){
 const list=[],i=tr('ru','uk','en')
 const add=(example,id,group)=>{
   const cmd=parse(example)
   if(!cmd)throw Error('Unknown example: '+example)
   const k=cmd.down?'demote':cmd.cmd
   const topic=id?.split(' ')[1]||cmd.cmd
   const key=group||cmd.life||routes[topic]||topic
   if(!id&&list.some(x=>x.example===example))return
   list.push({example,id:id||k,k,section:section(key)?key:'access',adult:cmd.adult})
 }
 for(const id of new Set([...dict.values()].map(([id])=>id))){
   const names=[...dict].filter(([,v])=>v[0]===id)
   const name=names.find(([,v])=>v[1]===i)?.[0]||names[0][0]
   const sample=aliases[id]
   const example=id==='guard trigger'?tr('Триггер слово | спам | пред','Захист тригер слово | спам | пред','Guard trigger word | spam | warn'):
     sample?localized(sample,tr):name
   add(example,id)
 }
 for(const k of Object.keys(usage))for(const ex of examples(k,tr))add(ex,null,k)
 for(const s of other)add(localized(s,tr))
 for(const alias of Object.keys(rp))add(alias,null,rp[alias][0]?'adult':'rp')
 return list
}
const extras={
 start:'Открою меню|Відкрию меню|Open menu',menu:'Открою меню|Відкрию меню|Open menu',
 help:'Покажу помощь по твоим правам|Покажу довідку за правами|Show help for your rank',
 settings:'Открою настройки в личке|Відкрию налаштування у приватних|Open group settings privately',
 guard:'Покажу защиту группы|Покажу захист групи|Show protection settings',
 id:'Покажу номер группы|Покажу номер групи|Show group ID',
 link:'Подключу закрытую группу по её номеру|Підключу приватну групу за номером|Link a private log by ID',
 unlink:'Отключу журнал только здесь|Відключу журнал лише тут|Disconnect this group’s log',
 leave:'Покину группу|Залишу групу|Leave group',restore:'Верну права создателя|Поверну права творця|Restore creator rights',
 stickerRule:'Изменю решение о стикере|Зміню рішення про стікер|Change sticker decision',
 stickers:'Настрою стикеры действий|Налаштую стікери дій|Configure roleplay stickers',
 locale:'Изменю язык меню|Зміню мову меню|Change menu language',
 certificate:'Покажу свидетельство вашей пары|Покажу свідоцтво пари|Show your marriage certificate',
 marriage:'Покажу пару и срок брака|Покажу пару й тривалість шлюбу|Show partner and marriage duration'
}
export function cardText(item,tr,cfg){
 const {k,example}=item,f=section(item.section)
 const access=['certificate','marriage'].includes(k)?'marry':k
 const n=['menu','start','locale','plan','terms','paysupport','cancelplan'].includes(k)?0:threshold(cfg,access)
 const result=extras[k]?localized(extras[k],tr):commands[k]?localized(commands[k][1],tr):tr('Оплата сейчас отключена','Оплату зараз вимкнено','Billing is disabled')
 const reply=['mute','ban','kick','unmute','unban','warn','unwarn','report','assign','demote','marry','play','thanks','award','stickerRule'].includes(k)
 const mode=enabled(cfg,item.section)?'✓':'○'
 const outcome={
   mute:'Ограничу отправку сообщений на указанный срок|Забороню писати на вказаний час|Restrict posting for this duration',
   ban:'Заблокирую вход в группу|Заблокую вхід у групу|Block group access',
   kick:'Исключу, но можно вернуться|Виключу, можна повернутися|Remove member but allow rejoining',
   unmute:'Разрешу снова писать|Дозволю знову писати|Restore posting',
   unban:'Разрешу вернуться в группу|Дозволю повернутися до групи|Allow rejoining',
   warn:'Добавлю пред на 7 дней|Додам пред на 7 днів|Add a seven-day warning',
   play:'Сыграю сценку с выбранным участником|Зіграю сценку з обраним учасником|Play a scene with the chosen member',
   assign:'Дам права выбранного ранга|Надам права обраного рангу|Grant the selected rank',
   demote:'Снижу ранг участника|Знижу ранг учасника|Lower a member’s rank',
   divorce:'Спрошу подтверждение и расторгну брак|Спитаю підтвердження й розірву шлюб|Ask for confirmation before divorce',
   marry:'Партнёр сможет ответить за 10 минут|Партнер має 10 хвилин на відповідь|Partner has 10 minutes to respond',
   guard:'Покажу или изменю параметры защиты|Покажу або зміню параметри захисту|Show or change protection settings'
 }
 const description=item.id.startsWith('guard ')?tr(...f.info):outcome[k]?localized(outcome[k],tr):extras[k]?result:tr(...f.info)
 const lines=[tr('Кто','Хто','Who')+' · '+(n?tr('ранг ','ранг ','rank ')+n+'+':tr('все','усі','everyone')),
   tr('Где','Де','Where')+' · '+mode+' '+tr(...f.name),
   tr('Что будет','Що буде','Result')+' · '+description]
 return '<b>'+escape(example.split('\n')[0])+'</b>\n<blockquote>'+escape(lines.join('\n'))+'</blockquote>\n'+
   (reply?tr('Ответом на сообщение','У відповідь на повідомлення','Reply to a message')+'\n':'')+'<code>'+escape(example)+'</code>'
}
function distance(a,b){
 let row=Array.from({length:b.length+1},(_,i)=>i)
 for(const c of a){
   const prev=row;row=[prev[0]+1]
   for(let i=0;i<b.length;i++)row.push(Math.min(row[i]+1,prev[i+1]+1,prev[i]+Number(c!==b[i])))
 }
 return row.at(-1)
}
export function lookup(text){
 const q=norm(text).replace(/^(?:ириска|іриска|іриско|iriska)[, ]+/, '').replace(/[?!.]+$/,'')
 return q.match(/^(?:помощь|допомога|help|как (?:работает|включить|настроить)|як (?:працює|увімкнути|налаштувати)|how (?:to enable|to set up|does)) (.{1,64})$/u)?.[1]
}
export async function assist(ctx){
 const {db,chat,m,tr,j,ack,send,actor}=ctx,cfg=db.cfg(chat)
 const list=catalogue(tr).filter(x=>!x.adult||enabled(cfg,'adult'))
 const q=j.topic
 if(m.query)await ack('✓')
 const topic=q==='рейд'?'антирейд':q==='raid'?'raids':q
 const title=s=>tr(...s.name).replace(/^\S+ /,'')
 const f=sections.find(s=>norm(title(s))===topic)
 if(f)return send('<b>'+tr(...f.name)+'</b>\n'+describe(f,tr,cfg),{parse_mode:'HTML'})
 const translated=dict.get(q)?.[0]
 const suggested=translated&&list.find(x=>x.id===translated)
 if(suggested&&!norm(suggested.example).startsWith(q))return send(tr('Эта команда?','Ця команда?','This command?'),{reply_markup:{inline_keyboard:[[{text:suggested.example.split('\n')[0],callback_data:'doc:'+choicesIndex(norm(suggested.example))}]]}})
 const match=list.find(x=>norm(x.example)===q||norm(x.example).split(' ')[0]===q)
 if(match)return send(cardText(match,tr,cfg),{parse_mode:'HTML'})
 const choices=[...new Set(list.map(x=>norm(x.example.split('\n')[0])).concat(sections.map(s=>norm(title(s)))))]
 choices.sort((a,b)=>distance(q,a.split(' ')[0])-distance(q,b.split(' ')[0]))
 return send(tr('Ты имеешь в виду…','Ти маєш на увазі…','Did you mean…'),{reply_markup:{inline_keyboard:choices.slice(0,3).map(x=>[{text:x,callback_data:'doc:'+choicesIndex(x)}])}})
 function choicesIndex(x){return encodeURIComponent(x).length<59?x:x.split(' ')[0].slice(0,16)}
}
export async function manualPage(ctx,c,cfg,path,tr,b){
 const {member,env}=ctx,rows=[]
 const [,group,no]=path.split('.')
 const title=tr('📖 Команды','📖 Команди','📖 Commands')
 if(path==='audit'){
   let bot={}
   try{bot=await member(c,+env.BOT_ID)}catch(e){if(!e.permanent)throw e}
   const checks=[
     ['penalties',bot.can_delete_messages&&bot.can_restrict_members?'✓':tr('дай права удалять и блокировать','дай права видаляти й блокувати','grant delete and restrict rights')],
     ['log',enabled(cfg,'log')?'✓':tr('не подключён, можно пропустить','не підключено, можна пропустити','optional, disconnected')],
     ['ranks',Object.keys(cfg.ranks||{}).length||tr('назначь помощников','признач помічників','assign staff')],
     ['rules',cfg.rulesText?'✓':tr('нет текста','немає тексту','no text')],
     ['warns',consequence(warnPolicy(cfg),tr)],
     ['spam',enabled(cfg,'spam')?punishment(values(cfg,'spam')[2],tr):tr('выключен','вимкнено','off')]
   ]
   return {title:tr('✅ Проверка настройки','✅ Перевірка налаштувань','✅ Setup check'),back:'main',rows,
     body:checks.map(([key,result])=>{
       const label=tr(...section(key).name)
       rows.push([b(label,key)])
       return label+' · '+result
     }).join('\n')}
 }
 if(!group){
   for(const [i,[name]] of groupsGuide.entries())rows.push([b(localized(name,tr),'manual.'+i)])
   return {title,rows,back:'main',body:tr('Выбери тему, затем команду.','Обери тему, потім команду.','Choose a topic, then a command.')}
 }
 const items=catalogue(tr).filter(x=>groupsGuide[+group][1].split(' ').includes(x.section)&&(!x.adult||enabled(cfg,'adult')))
 if(no!==undefined){
   const item=items[+no]
   if(!item)return {title,body:'⏳',rows,back:'manual'}
   rows.push([b(tr(...section(item.section).name),item.section)])
   return {title,body:cardText(item,tr,cfg),rows,back:'manual.'+group}
 }
 for(const [i,x] of items.entries())rows.push([b(x.example.split('\n')[0],path+'.'+i)])
 return {title,body:localized(groupsGuide[+group][0],tr),rows,back:'manual'}
}
