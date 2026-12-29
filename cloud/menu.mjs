import {learnPanel} from './lessons.mjs'
import {rankPanel} from './team.mjs'
import {manualPage,release} from './manual.mjs'
import {filters,toggle} from './filters.mjs'
import {grace,editOptions} from './late.mjs'
import {addWords,wordLimit} from './rules.mjs'
import {greeting} from './welcome.mjs'
import {dangerPanel,mode} from './danger.mjs'
import {sections,groupsGuide,describe,demo} from './guide.mjs'
import {accessPanel} from './access.mjs'
import {design,icon} from './style.mjs'
import {settings} from './warnings.mjs'
import {bind,sources,roomName,working,logRoom} from './journal.mjs'
import {details,enabled,delays} from './features.mjs'
import {creator,rank,rights} from './ranks.mjs'
import {say} from './voice.mjs'
export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const languages=['🇺🇦 Українська','🇷🇺 Русский','🇬🇧 English']
const span=(n,tr)=>!n?tr('не удалять','не видаляти','keep'):n<60?n+tr(' сек',' с',' sec'):n<3600?n/60+tr(' мин',' хв',' min'):n/3600+tr(' ч',' год',' h')
export const groups=(db,id,min=5)=>db.exec("SELECT k,v FROM state WHERE k LIKE 'chat:%'").map(({k,v})=>[+k.slice(5),JSON.parse(v)]).filter(([c,cfg])=>c<0&&
  working(cfg)&&rank(db,c,id,cfg)>=min)
const grid=a=>a.reduce((rows,b,i)=>{if(i%2===0)rows.push([]);rows.at(-1).push(b);return rows},[])
export async function discard(ctx,...ids){
 for(const id of new Set(ids.filter(Boolean))){
   try{await ctx.call('deleteMessage',{chat_id:ctx.actor,message_id:id})}catch{}
 }
}
export async function replaceMenu(ctx,next){
 const key='menu:'+ctx.actor,prev=ctx.db.get(key)
 if(next)ctx.db.set(key,next)
 else ctx.db.del(key)
 await discard(ctx,...[prev?.mid,prev?.preview].filter(id=>id!==next?.mid&&id!==next?.preview))
}
export async function menu(ctx){
 const {db,j,m,actor,chat,send,call,ack,env,cmd}=ctx
 if(cmd.cmd==='keyboard'){
   await send('🍬',{reply_markup:{keyboard:[[{text:'🍬 Меню'}]],resize_keyboard:true,is_persistent:true}})
   db.set('keyboard:'+actor,true)
   return
 }
 const key='menu:'+actor,prev=db.get(key),time=Math.floor(Date.now()/1000)
 let lang=db.get('lang:'+actor),tr=(ru,uk,en)=>lang==='uk'?uk:lang==='en'?en:ru
 let sheet=0
 let path=lang?'main':'locale',c=0,page=0

 const deep=cmd.arg?.match(/^chat_(\d+)$/)
 if(deep&&rank(db,-Number(deep[1]),actor)>=5)db.set('open:'+actor,-Number(deep[1]))
 const expired=async()=>{
   if(m.query&&prev?.mid!==m.message_id)await discard(ctx,m.message_id)
   return ack(tr('Открой меню заново','Відкрий меню знову','Please reopen the menu'))
 }
 if(m.query){
   const [,code,index]=m.data.split(':')
   if(!prev||prev.code!==code||prev.mid!==m.message_id||prev.end<=time||!prev.ops?.[index])return expired()
   ;[path,c,page]=prev.ops[index]
   if(path==='sheet'){
     sheet=page
     ;[path,c,page]=prev.view
   }
 }
 if(path.startsWith('lang.')){
   lang=path.split('.')[1];db.set('lang:'+actor,lang);path='main'
 }
 if(path==='main'&&db.get('open:'+actor)){
   c=db.get('open:'+actor);db.del('open:'+actor);path='settings'
 }
 if(cmd.arg==='commands'&&!m.query&&lang)path='manual'
 const list=groups(db,actor)
 if(path==='settings'){path='main';db.set('selected:'+actor,c)}
 if(path==='main'||path==='manual'&&!m.query){
   const selected=db.get('selected:'+actor)
   c=list.find(([id])=>id===selected)?.[0]||list[0]?.[0]||0
 }
 if(cmd.cmd==='input'){
   const input=j.input??=db.get('input:'+actor)
   if(!input||rank(db,input.c,actor)!==6)return
   path=input.key;c=input.c
 }
 if(cmd.cmd==='picture')path='pictures.upload'
 const cfg=db.cfg(c),level=rank(db,c,actor,cfg),isCreator=creator(db,actor)
 if(c&&level<5)return expired()
 const ops=[],code=j.menuCode??=crypto.randomUUID().slice(0,10)
 const b=(text,to,group=c,n=page,style)=>({text,style,callback_data:'m:'+code+':'+(ops.push([to,group,n])-1)})
 let title='',body='',rows=[],back='main'
 const main=()=>b(back==='main'||back==='settings'?tr('‹ Все разделы','‹ Усі розділи','‹ All sections'):tr('‹ Назад','‹ Назад','‹ Back'),back,c)
 const close=b(tr('✕ Закрыть','✕ Закрити','✕ Close'),'close',0)
 if(isCreator&&db.get('pictureInput')&&!path.startsWith('pictures'))db.del('pictureInput')
 if(isCreator&&cmd.cmd==='iconInput')path='design.input'
 if(isCreator&&!path.startsWith('design')&&db.get('iconInput'))db.del('iconInput')
 if(path==='post')return (await import('./posts.mjs')).posts(ctx,true)
 if(path==='close'){db.del('input:'+actor);await ack('✓');return replaceMenu(ctx,null)}
 if(path.startsWith('manual')||path==='audit'&&level===6&&c){
   ;({title,body,rows,back}=await manualPage(ctx,c,cfg,path,tr,b))
 }else if(path==='locale'){
   title='🌐 Мова · Язык · Language'
   body='Обери мову · Выбери язык · Choose your language'
   rows=languages.map((x,i)=>[b(x,'lang.'+['uk','ru','en'][i])])
 }else if(path==='main'){
   title=say(db,j,'hello',tr)
   body=tr('🍬 Я Ириска. Выбери раздел, чтобы увидеть примеры и настройки.','🍬 Я Іриска. Обери розділ для прикладів і налаштувань.',
     '🍬 I’m Iriska. Choose a section for examples and settings.')
   if(c)body+='\n💬 '+escape(cfg.title||c)
   else body+='\n'+tr('Справка доступна всем.','Довідка доступна всім.','Anyone can browse this guide.')
   if(list.length)rows.push([b(list.length>1?'💬 '+tr('Чат','Чат','Chat')+' · '+String(cfg.title||c).slice(0,9):
     tr('💬 Мои чаты','💬 Мої чати','💬 My chats'),'groups',0,0)])
   rows.push([b(tr('📖 Команды','📖 Команди','📖 Commands'),'manual')])
   if(level===6&&c)rows.push([b(tr('✅ Проверить','✅ Перевірити','✅ Check setup'),'audit')])
   if(level===6||isCreator)body+='\n'+tr('Версия · ','Версія · ','Version · ')+escape(await release())
   groupsGuide.forEach(([name,keys],i)=>{
     rows.push([b(tr(...name.split('|')),'category.'+i)])
     rows.push(...grid(keys.split(' ').map(k=>{
       const label=tr(...sections.find(s=>s.key===k).name)
       const sign={reports:'report',warns:'warn'}[k]
       return sign?icon(db,sign,b(label.slice(label.indexOf(' ')+1),k)):b(label,k)
     })))
   })
   rows.push([b(tr('✍ Сделать пост','✍ Створити допис','✍ Create post'),'post')])
   if(isCreator)rows.push([{text:tr('➕ В группу','➕ До групи','➕ Add to group'),url:'https://t.me/'+env.BOT_USERNAME+'?startgroup=true'}])
   if(isCreator)rows.push([b(tr('🖼 Картинки профиля','🖼 Фото профілю','🖼 Profile pictures'),'pictures')])
   if(isCreator)rows.push([b(tr('🎨 Оформление','🎨 Оформлення','🎨 Appearance'),'design')])
 }else if(isCreator&&path.startsWith('design')){
   ;({title,body,rows,back}=design(ctx,path,tr,b,time))
 }else if(path.startsWith('pictures')&&isCreator){
   const [,act,n]=path.split('.')
   const {pictures}=await import('./profile.mjs')
   const pics=await pictures(ctx,act,n)
   db.set('pictureInput',time+600)
   title=tr('Картинки профиля','Фото профілю','Profile pictures')
   body=tr('Пришли фото. Показывать:','Надішли фото. Показувати:','Send a photo. Show:')+' '+pics.ids.length+'/10'
   rows.push([b((pics.own?'':'✓ ')+tr('Аватар человека','Аватар людини','Member avatar'),'pictures.mode.avatar'),
     b((pics.own?'✓ ':'')+tr('Мои картинки','Мої фото','My pictures'),'pictures.mode.own')])
   pics.ids.forEach((_,i)=>rows.push([b('🖼 '+(i+1),'pictures.view.'+i),
     b(tr('Удалить','Видалити','Delete')+' '+(i+1),'pictures.delete.'+i)]))
 }else if(path.startsWith('category.')){
   const [name,,text]=groupsGuide[+path.split('.')[1]]
   title=tr(...name.split('|'));body=tr(...text.split('|'))
 }
 else if(path==='groups'){
   title=tr('Мои чаты','Мої чати','My chats')
   const list=groups(db,actor)
   body=list.slice(page*8,page*8+8).map(([id,x])=>escape(x.title?x.title+' · '+id:id)).join('\n')
   rows=list.slice(page*8,page*8+8).map(([id,x])=>[b('💬 '+String(x.title||id).slice(0,14),'settings',id)])
   const nav=[]
   if(page)nav.push(b('‹','groups',0,page-1))
   if(list.length>page*8+8)nav.push(b('›','groups',0,page+1))
   if(nav.length)rows.push(nav)
 }else if(path.endsWith('.demo')){
   const f=sections.find(x=>x.key===path.split('.')[0])
   title='🧪 '+tr(...f.name);back=f.key
   body='<blockquote>'+ (f.key==='welcome'?greeting(cfg,tr('Лис','Лис','Fox'),tr):escape(demo(f,tr,cfg)))+'</blockquote>'
 }else if(path.startsWith('ranks.')&&path!=='ranks.more'&&level>=5&&c){
   ;({title,body,rows,back}=rankPanel(db,c,cfg,actor,path,b,tr))
 }else if(/^learn(\.|$)/.test(path)&&level===6&&c){
   ;({title,body,rows,back}=learnPanel(db,c,cfg,path,b,tr,escape))
 }else if(path.startsWith('access')&&level===6&&c){
   ;({title,body,rows,back}=accessPanel(db,c,cfg,path,b,tr))
   if(path==='access')body=describe(sections.find(f=>f.key==='access'),tr,cfg)
 }else{
   const [key,act,arg,val]=path.split('.'),f=sections.find(x=>x.key===key)
   if(!f)return expired()
   const write=!!c&&(level>=f.rank||level===6&&isCreator)
   if(act&&!['more','powers'].includes(act)&&!write)return expired()
   title=tr(...f.name)
   const policy=cfg.policy??={}
   let panelAct=act
   const configurable=['spam','flood','words'].includes(key)
   if(key==='log'&&act==='unlink'){
     bind(db,c)
     delete cfg.dest
     cfg.joined='home';cfg.revision=(cfg.revision||0)+1
     db.save(c,cfg)
   }
   if(act==='toggle'){
     const on=arg==='1'
     if(on&&configurable&&!policy[key]&&!cfg.previous?.[key]&&(key!=='words'||!cfg.wordAction))panelAct='first'
     toggle(cfg,key,on)
     if(key==='ai'){cfg.ai=on?'review':null;if(!on)cfg.abuse=false}
     db.save(c,cfg)
   }
   let wordNote=''
   if(write&&key==='words'&&cmd.cmd==='input'){
     const first=!policy.rules?.length
     const result=addWords(policy,m.text,cfg.wordAction||'review')
     if(result.error){
       j.retryInput=true
       wordNote=result.error==='limit'?tr('Список не изменён. Лимит · ','Список не змінено. Ліміт · ','List unchanged. Limit · ')+wordLimit:
         tr('Ничего не добавила. Проверь разделители и длину слов до 60 знаков.','Нічого не додала. Перевір роздільники й довжину слів до 60 знаків.','Nothing added. Check separators and keep each word within 60 characters.')
     }else{
       wordNote=tr('Добавлено · ','Додано · ','Added · ')+result.added
       if(result.added)db.save(c,cfg)
       if(first&&!cfg.wordAction&&enabled(cfg,key))panelAct='first'
     }
   }
   const options=write&&configurable&&act!=='more'?filters(db,c,cfg,key,panelAct,arg,b,tr):[]
   const panel=key==='danger'&&write?dangerPanel(db,c,cfg,act,arg,tr,b):null
   if(panel)rows.push(...panel.rows)
   if(key==='late'&&write&&act!=='more'){
     const options=editOptions(tr)
     if(act==='set'&&options.some(([seconds])=>seconds===+arg)){
       cfg.editSeconds=+arg
       ;(cfg.flags??={}).late=!!cfg.editSeconds
       db.save(c,cfg)
     }
     for(const [seconds,label] of options)rows.push([b((grace(cfg)===seconds?'✓ ':'')+label,'late.set.'+seconds)])
   }
   const fixed=['late','danger','ranks','penalties','staff','warns','language','access']
   const on=key==='danger'?mode(cfg)!=='off':enabled(cfg,key)
   title+=' · '+(on?tr('✅ включено','✅ увімкнено','✅ enabled'):tr('○ выключено','○ вимкнено','○ disabled'))
   body=describe(f,tr,cfg)+(panel?.note||'')
   if(wordNote)body+='\n'+wordNote
   if(key==='ranks'&&level>=5&&c)rows.push([b(tr('👥 Люди и ранги','👥 Люди й ранги','👥 People and ranks'),'ranks.list.0')])
   if(key==='ranks')body+='\n'+tr('1 · без наказаний\n2 · мут\n3 · пред\n4 · награды\n5 · кик, бан и ранги до 4\n6 · настройки и все ранги','1 · без покарань\n2 · мут\n3 · пред\n4 · нагороди\n5 · кік, бан і ранги до 4\n6 · налаштування та всі ранги','1 · no sanctions\n2 · mute\n3 · warn\n4 · awards\n5 · kick, ban, ranks up to 4\n6 · settings and all ranks')
   if(options.length&&['actions','numbers','count','seconds','confirm','first'].includes(panelAct)){
     back=key
     if(['actions','first'].includes(panelAct))body+='\n'+tr('Что делать, когда поймаю?','Що робити, коли спіймаю?','What should I do when this happens?')
     if(panelAct==='confirm')body+='\n'+tr('Банить автоматически?','Блокувати автоматично?','Automatically ban members?')
     rows.push(...options)
   }else if(key==='words'&&act==='list'){
     back=key
     const all=policy.rules||[],size=12,last=Math.max(0,Math.ceil(all.length/size)-1)
     const n=Math.min(+arg,last),start=n*size,nav=[]
     body=(n+1)+' / '+(last+1)+'\n'+all.slice(start,start+size).map((r,i)=>(start+i+1)+'. '+escape(r[1])).join('\n')
     if(n)nav.push(b(tr('‹ Ранее','‹ Раніше','‹ Previous'),'words.list.'+(n-1)))
     if(n<last)nav.push(b(tr('Далее ›','Далі ›','Next ›'),'words.list.'+(n+1)))
     if(nav.length)rows.push(nav)
   }else if(act==='more'||act==='powers'){
     back=key
     body='<blockquote expandable>'+escape(act==='powers'?rights(tr):details(f,tr,cfg))+'</blockquote>'
   }else{
     if(write&&!fixed.includes(key)&&!['log','adult'].includes(key)&&(key!=='words'||policy.rules?.length))rows.push([b(on?tr('Выключить','Вимкнути','Turn off'):tr('Включить',
       'Увімкнути','Enable'),key+'.toggle.'+Number(!on),c,page,on?'danger':'success')])
     rows.push(...options)
     if(write&&['rules','words','welcome'].includes(key)){
       if(cmd.cmd==='input'&&key==='welcome'){
         cfg.welcome=m.text.slice(0,500);db.save(c,cfg)

       }
       if(cmd.cmd==='input'&&key==='rules'){
         j.pendingRules={text:m.text.slice(0,300),revision:cfg.revision||0}
         body='📋 '+escape(j.pendingRules.text)
         rows.push([b(tr('Сохранить','Зберегти','Save'),'rules.save')])
         back='rules'
       }
       if(key==='rules'&&act==='save'){
         if(!prev.pendingRules||prev.pendingRules.revision!==(cfg.revision||0)||!working(cfg))return expired()
         Object.assign(cfg,{rulebook:undefined,bookVersion:j.id,rulesText:prev.pendingRules.text})
         db.save(c,cfg)
       }
       if(act==='input'||j.retryInput){
         j.nextInput={key,c,end:time+600}
         body+='\n'+(key==='words'?tr('Пришли слова через запятую или с новой строки. Пример · казино, реклама. Повторы пропущу.','Надішли слова через кому або з нового рядка. Приклад · казино, реклама. Повтори пропущу.','Separate words with commas or new lines. Example · casino, ads. Duplicates are skipped.'):tr('Пришли текст одним сообщением','Надішли текст одним повідомленням','Send the text in one message'))
       }
       if(key==='welcome')body+='\n'+tr('{имя} — упоминание, {чат} — название. Так увидит чат:','{имя} — згадка, {чат} — назва. Вигляд у чаті:','{имя} mentions the newcomer, {чат} is the group name. Preview:')+'\n'+greeting(cfg,tr('Лис','Лис','Fox'),tr)
       else if(key==='rules'&&!j.pendingRules)body+='\n'+escape((cfg.rulesText||tr('Правил пока нет. Напиши в группе +правила и с новой строки текст.','Правил поки немає. Напиши в групі +правила і з нового рядка текст.','No rules yet. Send +rules in the group, then the text on a new line.')).slice(0,600))
       if(key==='words'){
         const all=policy.rules||[]
         body+='\n'+tr('В списке','У списку','In list')+' · '+all.length+' / '+wordLimit
         if(all.length){
           body+='\n'+escape(all.slice(0,4).map(r=>r[1]).join(', '))+(all.length>4?'…':'')
           rows.push([b(tr('📋 Список','📋 Список','📋 List'),'words.list.0')])
         }
       }
       if(back!==key)rows.push([b(tr('✏ Изменить','✏ Змінити','✏ Edit'),key+'.input')])
     }
     if(key==='log'&&cfg.dest){
       const list=sources(db,cfg.dest).filter(id=>rank(db,id,actor)>=5)
       if(list.length>1)body+='\n'+tr('Общий журнал · ','Спільний журнал · ','Shared log · ')+list.length+tr(' чата',' чати',' chats')+'\n'+list.map(id=>escape(roomName(db,id,cfg.dest))).join('\n')
     }
     if(write&&key==='log')rows.push([b(tr('Выбрать журнал','Обрати журнал','Choose log'),'log.pick')])
     if(write&&key==='log'&&cfg.dest)rows.push([
       b(on?tr('Выключить','Вимкнути','Disable'):tr('Включить','Увімкнути','Enable'),'log.toggle.'+Number(!on)),
       b(tr('Отвязать','Від’єднати','Unlink'),'log.unlink',c,page,'danger')])
     if(key==='log'&&act==='pick'){
       db.set('wizard:'+actor,{c,step:2})
       return (await import('./welcome.mjs')).wizard({...ctx,m:{...m,query:null}})
     }
     if(write&&['rp','adult'].includes(key)&&(await ctx.member(c,actor)).status==='creator'){
       if(act==='adult'&&['on','off'].includes(arg)){cfg.adult=arg==='on';delete cfg.adultRequest;db.save(c,cfg)}
       if(act==='adult'&&arg==='ask'){
         body='🔞 '+tr('Шутки станут грубыми и пошлыми, их увидит весь чат. Включай, только если всем есть 18 лет.\nКто не хочет участвовать, пишет «РП стоп».',
           'Жарти стануть грубими й вульгарними, їх побачить увесь чат. Вмикай, лише якщо всім є 18 років.\nХто не хоче брати участь, пише «РП стоп».',
           'Jokes get rude and dirty, and the whole chat sees them. Only turn this on if everyone is 18 or older.\nAnyone can opt out with “RP stop”.')
         rows=[[b(tr('Всем есть 18, включить','Усім є 18, увімкнути','Everyone is 18+, turn on'),'rp.adult.on',c,page,'danger')]];back='rp'
       }else rows.push([b(cfg.adult?tr('🔞 Выключить 18+','🔞 Вимкнути 18+','🔞 Turn off 18+'):tr('🔞 Включить 18+','🔞 Увімкнути 18+','🔞 Turn on 18+'),
         cfg.adult?'rp.adult.off':'rp.adult.ask')])
     }
     if(write&&key==='ai'){
       rows.push([b(tr('🎓 Учёба','🎓 Навчання','🎓 Learning'),'learn')])
       if(act==='abuse'){cfg.abuse=arg==='1';db.save(c,cfg)}
       rows.push([b((cfg.abuse?'✅ ':'○ ')+tr('Оскорбления','Образи','Insults'),'ai.abuse.'+Number(!cfg.abuse))])
     }
     if(write&&key==='fights'){
       if(act==='auto')cfg.fightAuto=arg==='1'
       if(['firstMinutes','secondMinutes'].includes(act))cfg[act]=+arg
       db.save(c,cfg)
       body=describe(f,tr,cfg)
       rows.push([b(cfg.fightAuto?tr('Только звать','Лише кликати','Alerts only'):tr('Разрешить мут','Дозволити мут','Allow mutes'),
         'fights.auto.'+Number(!cfg.fightAuto),c,page,'danger')])
       for(const k of ['firstMinutes','secondMinutes'])rows.push([5,15,30,60].map(n=>b((k==='firstMinutes'?'① ':'② ')+((cfg[k]||
         (k==='firstMinutes'?15:5))===n?'✓ ':'')+span(n*60,tr),'fights.'+k+'.'+n)))
     }
     if(key==='warns'){
       const panel=settings(cfg,tr,(text,x)=>b(text,'warns.set.'+x),act==='set'?arg:null)
       if(act==='set')db.save(c,cfg)
       body=describe(f,tr,cfg)
       if(write)rows.push(...panel.rows)
     }
     if(write&&key==='reports'){
       if(act==='minutes'){cfg.reportMinutes=+arg;db.save(c,cfg);body=describe(f,tr,cfg)}
       rows.push([5,15,30,60].map(n=>b((n===(cfg.reportMinutes||15)?'✓ ':'')+span(n*60,tr),'reports.minutes.'+n)))
     }
     if(key==='language')rows.push([b(tr('Язык меню','Мова меню','Menu language'),'locale',0)])
     if(write&&key==='language'){
       if(act==='set'){cfg.lang=arg;db.save(c,cfg)}
       rows.push(...languages.map((x,i)=>[b(x,'language.set.'+['uk','ru','en'][i])]))
     }
     if(write&&key==='timers'){
       if(act==='set'){(cfg.timers??={})[arg]=+val;db.save(c,cfg)}
       const names=tr('Замечания|Встреча|Ответы|Меню|Беседа|РП|Наказания','Зауваження|Вітання|Відповіді|Меню|Бесіда|РП|Покарання',
         'Notices|Welcome|Replies|Menus|Talk|RP|Sanctions').split('|')
       if(act==='pick'){
         back=key
         rows.push(...grid([15,60,120,300,900,3600,0].map(n=>b(span(n,tr),'timers.set.'+arg+'.'+n))))
       }else rows.push(...Object.keys(delays).map((k,i)=>[b(names[i]+' · '+(cfg.timers?.[k]===0?'∞':span(cfg.timers?.[k]??delays[k],tr)),'timers.pick.'+k)]))
     }
     if(f.example)rows.push([b(tr('📖 Подробнее','📖 Докладніше','📖 Learn more'),key+'.more')])
   }
 }
 const current=sections.find(s=>s.key===path.split('.')[0])
 if(current&&back!==current.key&&!path.endsWith('.demo')&&(!path.startsWith('access.')||path==='access'))rows.push([b(tr('🧪 Пример','🧪 Приклад','🧪 Example'),current.key+'.demo')])
 if(path!=='main'&&(lang||path!=='locale')){
   const buttons=rows.flat()
   // Готовые ряды («Мут, Кик, Бан» и сроки под ними) не перемешиваем, листаем только длинные списки.
   if(buttons.length>10||rows.length>7||buttons.length>6&&rows.every(r=>r.length===1)){
     const start=sheet*5
     rows=grid(buttons.slice(start,start+5))
     const nav=[]
     if(sheet)nav.push(b(tr('‹ Ранее','‹ Раніше','‹ Previous'),'sheet',c,sheet-1))
     if(buttons.length>start+5)nav.push(b(tr('Далее ›','Далі ›','Next ›'),'sheet',c,sheet+1))
     rows.push(nav,[main()])
   }else rows.push([main(),close])
 }
 if(path==='design')rows.splice(-1,0,[b(tr('🧪 Пример','🧪 Приклад','🧪 Example'),'design.demo')])
 const extra={parse_mode:'HTML',reply_markup:{inline_keyboard:rows}},text='<b>'+title+'</b>\n'+body.trim()
 let mid=m.message_id
 if(m.query){
   await ack('✓')
   await call('editMessageText',{chat_id:chat,message_id:mid,text,...extra})
 }else mid=(await send(text,extra)).message_id
 if(j.nextInput)db.set('input:'+actor,j.nextInput)
 else if(db.get('input:'+actor))db.del('input:'+actor)
 if(j.cancelDraft)db.del('draft:'+actor)
 await replaceMenu(ctx,{pendingRules:j.pendingRules,preview:j.preview,view:[path.startsWith('pictures.')?'pictures':path.startsWith('access.')?path.split('.').slice(0,2).join('.'):path,c,page],code,ops,mid,end:time+3600})
 if(!m.query&&/^\s*(?:\/start(?:@\w+)?(?: .*)?|(?:🍬 )?(?:меню|menu))\s*$/iu.test(m.text||'')&&mid!==m.message_id)await discard(ctx,m.message_id)
 if(lang&&(!m.query||m.data&&prev.ops[+m.data.split(':')[2]][0].startsWith('lang.'))&&!db.get('keyboard:'+actor)){
   await db.start({id:-2000000000000-j.id,m:{chat:m.chat,from:m.from,date:time},cmd:{cmd:'keyboard'}})
 }
}
