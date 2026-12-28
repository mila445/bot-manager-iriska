import {lifePanel} from './life.mjs'
import {accessPanel} from './access.mjs'
import {design,icon} from './style.mjs'
import {settings} from './warnings.mjs'
import {working,logRoom} from './journal.mjs'
import {features,details,enabled,delays} from './features.mjs'
import {creator,rank,rights} from './ranks.mjs'
import {guide,helpButtons,helpSection} from './human.mjs'
import {say} from './voice.mjs'
export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export const languages=['🇺🇦 Українська','🇷🇺 Русский','🇬🇧 English']
const span=(n,tr)=>!n?tr('не удалять','не видаляти','keep'):n<60?n+tr(' сек',' с',' sec'):n<3600?n/60+tr(' мин',' хв',' min'):n/3600+tr(' ч',' год',' h')
export const groups=(db,id,min=5)=>db.exec("SELECT k,v FROM state WHERE k LIKE 'chat:%'").map(({k,v})=>[+k.slice(5),JSON.parse(v)]).filter(([c,cfg])=>c<0&&
  working(cfg)&&rank(db,c,id,cfg)>=min)
const grid=a=>a.reduce((rows,b,i)=>{if(i%2===0)rows.push([]);rows.at(-1).push(b);return rows},[])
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
 if(cmd.arg==='help'&&lang)path='help'
 const deep=cmd.arg?.match(/^chat_(\d+)$/)
 if(deep&&rank(db,-Number(deep[1]),actor)>=5)db.set('open:'+actor,-Number(deep[1]))
 const expired=()=>ack(tr('Открой меню заново','Відкрий меню знову','Please reopen the menu'))
 if(m.query){
   const [,code,index]=m.data.split(':')
   if(!prev||prev.code!==code||prev.mid!==m.message_id||prev.end<=time||!prev.ops[index])return expired()
   ;[path,c,page]=prev.ops[index]
   if(path==='sheet'){
     sheet=page
     ;[path,c,page]=prev.view
   }
   db.del(key)
 }
 if(path.startsWith('lang.')){
   lang=path.split('.')[1];db.set('lang:'+actor,lang);path='main'
 }
 if(path==='main'&&db.get('open:'+actor)){
   c=db.get('open:'+actor);db.del('open:'+actor);path='settings'
 }
 if(db.get('input:'+actor))db.del('input:'+actor)
 const cfg=db.cfg(c),level=rank(db,c,actor,cfg),isCreator=creator(db,actor)
 if(c&&level<5)return expired()
 const ops=[],code=j.menuCode??=crypto.randomUUID().slice(0,10)
 const b=(text,to,group=c,n=page,style)=>({text,style,callback_data:'m:'+code+':'+(ops.push([to,group,n])-1)})
 let title='',body='',rows=[],back=c?'settings':'main'
 const main=()=>b(tr('‹ Назад','‹ Назад','‹ Back'),back,back==='main'||back==='groups'?0:c)
 const close=b(tr('✕ Закрыть','✕ Закрити','✕ Close'),'close',0)
 if(isCreator&&db.get('pictureInput')&&!path.startsWith('pictures'))db.del('pictureInput')
 if(isCreator&&cmd.cmd==='iconInput')path='design.input'
 if(isCreator&&!path.startsWith('design')&&db.get('iconInput'))db.del('iconInput')
 if(path==='post')return (await import('./posts.mjs')).posts(ctx,true)
 if(path==='close'){await ack('✓');return call('deleteMessage',{chat_id:chat,message_id:m.message_id})}
 if(path==='locale'){
   title='🌐 Мова · Язык · Language'
   body='Обери мову · Выбери язык · Choose your language'
   rows=languages.map((x,i)=>[b(x,'lang.'+['uk','ru','en'][i])])
 }else if(path==='main'){
   title=say(db,j,'hello',tr)
   body=tr('🍬 Я Ириска. Помогаю следить за порядком и встречать новичков.\nЗагляни в «Команды» или выбери группу в «Мои чаты».',
     '🍬 Я Іриска. Допомагаю стежити за порядком і вітати новачків.\nЗазирни в «Команди» або обери групу в «Мої чати».',
     '🍬 I’m Iriska. I help moderate groups and welcome newcomers.\nExplore Commands or choose a group in My chats.')
   if(isCreator)rows.push([{text:tr('➕ В группу','➕ До групи','➕ Add to group'),url:'https://t.me/'+env.BOT_USERNAME+'?startgroup=true',style:'primary'}])
   rows.push([b(tr('💬 Мои чаты','💬 Мої чати','💬 My chats'),'groups',0,0),b(tr('✍ Сделать пост','✍ Створити допис','✍ Create post'),'post')],
    [b(tr('📖 Команды','📖 Команди','📖 Commands'),'help'),b(tr('🌐 Язык','🌐 Мова','🌐 Language'),'locale')])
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
 }else if(path==='help'||path.startsWith('help.')){
   const myLevel=isCreator?6:Math.max(0,...groups(db,actor,2).map(([id,x])=>rank(db,id,actor,x)))
   title=tr('📖 Команды','📖 Команди','📖 Commands')
   if(path==='help'){body=guide(tr,myLevel);rows=helpButtons(tr,myLevel,b)}
   else{back='help';body=helpSection(tr,myLevel,path.split('.')[1])}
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
 }else if(path.startsWith('life')&&level===6){
   ;({title,body,rows,back}=lifePanel(db,c,cfg,path,b,tr))
 }else if(path.startsWith('access')&&level===6){
   ;({title,body,rows,back}=accessPanel(db,c,cfg,path,b,tr))
 }else if(path==='settings'){
   back='groups';title=escape(cfg.title?cfg.title+' · '+c:c)
   rows=grid(features.filter(f=>f.key!=='ranks').sort((a,b)=>Number(b.key==='reports')-Number(a.key==='reports')).map(f=>{
     const k={reports:'report',warns:'warn'}[f.key],label=tr(...f.name)
     return k?icon(db,k,b(label.slice(label.indexOf(' ')+1),f.key)):b(label,f.key)
   }))
   if(level===6)rows.unshift([b(tr('🌿 Жизнь чата','🌿 Життя чату','🌿 Community'),'life')])
   if(level===6)rows.unshift([b(tr('🔑 Права команд','🔑 Права команд','🔑 Command access'),'access')])
 }else{
   const [key,act,arg,val]=path.split('.'),f=features.find(x=>x.key===key)
   if(!f||key==='ranks')return expired()
   const write=level>=f.rank||level===6&&isCreator
   if(act&&!['more','powers'].includes(act)&&!write)return expired()
   title=tr(...f.name)
   const policy=cfg.policy??={},defaults={spam:[3,15,'review'],flood:[4,1,'review'],raid:[8,20,'review']}
   if(key==='log'&&act==='unlink'){
     if(cfg.dest)db.del('dest:'+cfg.dest)
     delete cfg.dest
     cfg.joined='home';cfg.revision=(cfg.revision||0)+1
     db.save(c,cfg)
   }
   if(act==='toggle'){
     const on=arg==='1'
     ;(cfg.flags??={})[key]=on
     if(defaults[key])policy[key]=on?defaults[key]:null
     if(key==='ai')cfg.ai=on?'review':null
     db.save(c,cfg)
   }
   const on=defaults[key]?!!policy[key]:key==='ai'?!!cfg.ai:key==='rules'?!!cfg.rulesText:key==='log'?!!logRoom(cfg):key==='words'?!!policy.rules?.length:key==='ranks'?!!cfg.migrated:enabled(cfg,key)
   body=(on?'✅ ':'❌ ')+tr(...f.info)
   if(act==='more'||act==='powers'){
     back=key
     body='<blockquote expandable>'+escape(act==='powers'?rights(tr):details(f,tr))+'</blockquote>'
   }else{
     if(write&&!['language','rules','ranks','log','words','warns'].includes(key))rows.push([b(on?tr('✅ Выключить','✅ Вимкнути','✅ Turn off'):tr('Включить',
       'Увімкнути','Enable'),key+'.toggle.'+Number(!on),c,page,on?'success':'primary')])
     if(write&&['rules','words','welcome'].includes(key)){
       if(act==='input'){
         db.set('input:'+actor,{key,c,end:time+600})
         body+='\n'+tr('Пришли текст одним сообщением','Надішли текст одним повідомленням','Send the text in one message')
       }
       body+='\n'+escape(key==='welcome'?cfg.welcome||tr('Привет, малыш, добро пожаловать в чат','Привіт, малюче, ласкаво просимо до чату',
         'Hey there, welcome to the chat!'):key==='rules'?cfg.rulesText||'—':policy.rules?.map(x=>x[1]).join(', ')||'—')
       rows.push([b(tr('✏ Изменить','✏ Змінити','✏ Edit'),key+'.input')])
     }
     if(write&&key==='log')rows.push([b(tr('Выбрать журнал','Обрати журнал','Choose log'),'log.pick')])
     if(write&&key==='log'&&cfg.dest)rows.push([
       b(on?tr('Выключить','Вимкнути','Disable'):tr('Включить','Увімкнути','Enable'),'log.toggle.'+Number(!on)),
       b(tr('Отвязать','Від’єднати','Unlink'),'log.unlink',c,page,'danger')])
     if(key==='log'&&act==='pick'){
       db.set('wizard:'+actor,{c,step:2})
       return (await import('./welcome.mjs')).wizard({...ctx,m:{...m,query:null}})
     }
     if(write&&key==='rp'&&(await ctx.member(c,actor)).status==='creator'){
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
       if(act==='abuse'){cfg.abuse=arg==='1';db.save(c,cfg)}
       rows.push([b((cfg.abuse?'✅ ':'○ ')+tr('Оскорбления','Образи','Insults'),'ai.abuse.'+Number(!cfg.abuse))])
     }
     if(write&&key==='fights'){
       if(act==='auto')cfg.fightAuto=arg==='1'
       if(['firstMinutes','secondMinutes'].includes(act))cfg[act]=+arg
       db.save(c,cfg)
       rows.push([b(cfg.fightAuto?tr('Только звать','Лише кликати','Alerts only'):tr('Разрешить мут','Дозволити мут','Allow mutes'),
         'fights.auto.'+Number(!cfg.fightAuto),c,page,'danger')])
       body+='\n'+(cfg.fightAuto?tr('Сначала предупрежу, потом дам мут.','Спершу попереджу, потім дам мут.','First a warning, then a mute.'):
         tr('После предупреждения позову команду. Мут выключен.','Після попередження покличу команду. Мут вимкнено.',
           'After a warning I alert staff. Mutes are off.'))
       body+='\n① '+tr('Мут тому, кто начал','Мут тому, хто почав','Mute for the starter')+' · '+span((cfg.firstMinutes||15)*60,tr)
       body+='\n② '+tr('Мут второму','Мут другому','Mute for the responder')+' · '+span((cfg.secondMinutes||5)*60,tr)
       for(const k of ['firstMinutes','secondMinutes'])rows.push([5,15,30,60].map(n=>b((k==='firstMinutes'?'① ':'② ')+((cfg[k]||
         (k==='firstMinutes'?15:5))===n?'✓ ':'')+span(n*60,tr),'fights.'+k+'.'+n)))
     }
     if(key==='warns'){
       const panel=settings(cfg,tr,(text,x)=>b(text,'warns.set.'+x),act==='set'?arg:null)
       if(act==='set')db.save(c,cfg)
       body+='\n'+panel.text
       if(write)rows.push(...panel.rows)
     }
     if(write&&key==='reports'){
       if(act==='minutes'){cfg.reportMinutes=+arg;db.save(c,cfg)}
       rows.push([5,15,30,60].map(n=>b((n===(cfg.reportMinutes||15)?'✓ ':'')+span(n*60,tr),'reports.minutes.'+n)))
     }
     if(write&&key==='language'){
       if(act==='set'){cfg.lang=arg;db.save(c,cfg)}
       rows.push(...languages.map((x,i)=>[b(x,'language.set.'+['uk','ru','en'][i])]))
     }
     if(write&&key==='timers'){
       if(act==='set'){(cfg.timers??={})[arg]=+val;db.save(c,cfg)}
       const names=tr('Замечания|Приветствие|Ответы|Меню|Беседа|РП|Наказания','Зауваження|Вітання|Відповіді|Меню|Бесіда|РП|Покарання',
         'Notices|Welcome|Replies|Menus|Talk|RP|Sanctions').split('|')
       if(act==='pick'){
         back=key
         rows.push(...grid([15,60,120,300,900,3600,0].map(n=>b(span(n,tr),'timers.set.'+arg+'.'+n))))
       }else rows.push(...Object.keys(delays).map((k,i)=>[b(names[i]+' · '+(cfg.timers?.[k]===0?'∞':span(cfg.timers?.[k]??delays[k],tr)),'timers.pick.'+k)]))
     }
     rows.push([b(tr('📖 Подробнее','📖 Докладніше','📖 Learn more'),key+'.more')])
   }
 }
 if(path!=='main'&&(lang||path!=='locale')){
   const buttons=rows.flat()
   if(buttons.length>6){
     const start=sheet*5
     rows=grid(buttons.slice(start,start+5))
     const nav=[]
     if(sheet)nav.push(b(tr('‹ Ранее','‹ Раніше','‹ Previous'),'sheet',c,sheet-1))
     if(buttons.length>start+5)nav.push(b(tr('Далее ›','Далі ›','Next ›'),'sheet',c,sheet+1))
     rows.push(nav,[main()])
   }else rows.push([main(),close])
 }
 const extra={parse_mode:'HTML',reply_markup:{inline_keyboard:rows}},text='<b>'+title+'</b>\n'+body
 let mid=m.message_id
 if(m.query){
   await ack('✓')
   await call('editMessageText',{chat_id:chat,message_id:mid,text,...extra})
 }else mid=(await send(text,extra)).message_id
 db.set(key,{view:[path.startsWith('pictures.')?'pictures':path.startsWith('access.')?path.split('.').slice(0,2).join('.'):path,c,page],code,ops,mid,end:time+3600})
 if(lang&&(!m.query||m.data&&prev.ops[+m.data.split(':')[2]][0].startsWith('lang.'))&&!db.get('keyboard:'+actor)){
   await db.start({id:-2000000000000-j.id,m:{chat:m.chat,from:m.from,date:time},cmd:{cmd:'keyboard'}})
 }
}
