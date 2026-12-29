import {working,logRoom} from './journal.mjs'
import {groups,replaceMenu,discard,menu} from './menu.mjs'
import {creator,rank} from './ranks.mjs'
import {link} from './reports.mjs'
const now=()=>Math.floor(Date.now()/1000)
const token=()=>crypto.randomUUID().slice(0,12)
const destinations=(db,id)=>groups(db,id,6)
function mayPublish(db,c,id){
 const cfg=db.cfg(c)
 return c<0&&working(cfg)&&rank(db,c,id,cfg)===6
}
function urlOK(raw){
 if(!/^(https|tg):\/\/[^\s]+$/i.test(raw))return false
 try{
   const u=new URL(raw)
   return !!u.hostname&&!u.username&&!u.password&&(u.protocol==='tg:'||u.hostname.includes('.'))
 }catch{return false}
}
async function deliver(call,d,c){
 const base={chat_id:c,reply_markup:d.rows.length?{inline_keyboard:d.rows}:undefined}
 if(d.media)return call(d.media.photo?'sendPhoto':'sendVideo',{...base,...d.media,caption:d.text,caption_entities:d.entities})
 return call('sendMessage',{...base,text:d.text,entities:d.entities})
}
export async function posts(ctx,start=false){
 const {db,j,actor,m,call,send,ack,tr}=ctx
 const key='draft:'+actor,old=db.get(key),[,,op,arg]=(m.data||'').split(':')
 const expired=()=>m.query?ack(tr('Открой меню заново','Відкрий меню знову','Reopen the menu')):send('⏳')
 const no=tr('Нет прав на публикацию','Немає прав на публікацію','No publishing rights')
 const b=(text,action,value='',style)=>({text,callback_data:['p',d.code,action,value].join(':'),style})
 if(!start&&op==='delete'){
   const k='published:'+m.data.split(':')[1],item=db.get(k)
   if(!item||item.actor!==actor||rank(db,item.c,actor)!==6||item.end<=now())return expired()
   await call('deleteMessages',{chat_id:item.c,message_ids:[item.mid]})
   db.del(k);return ack('✓')
 }
 let d=j.draft
 if(!start&&m.query&&db.get('menu:'+actor)?.mid!==m.message_id){
   await discard(ctx,m.message_id);return expired()
 }
 if(!d){
   if(start){
     if(!creator(db,actor)&&!destinations(db,actor).length)return ack(no)
     d=old?.end>now()?old:{step:'text',rows:[],chats:[],history:[],end:now()+86400}
   }else{
     if(!old||old.end<=now()||m.query&&m.data.split(':')[1]!==old.code)return expired()
     d=old
     if(op==='cancel'){j.cancelDraft=true;await ack('✓');return menu({...ctx,m:{...m,query:null,text:''},cmd:{cmd:'menu'}})}
     const move=step=>{d.history.push(d.step);d.step=step}
     delete d.error
     if(op==='back')d.step=d.history.pop()||'text'
     else if(op==='next'){delete d.media;move('buttons')}
     else if(op==='add'){d.side=arg==='side';move('label')}
     else if(op==='remove'){
       const [row,col]=arg.split('.').map(Number)
       d.rows[row].splice(col,1);d.rows=d.rows.filter(x=>x.length)
     }else if(op==='pick'){
       const c=+arg
       d.chats=d.chats.includes(c)?d.chats.filter(x=>x!==c):[...d.chats,c]
     }else if(op==='pin')d.pin=!d.pin
     else if(op==='publish'&&d.step==='confirm'&&d.chats.length)move('publish')
     else if(['preview','text','media','buttons','chats','confirm'].includes(op))move(op)
     else if(!m.query){
       const text=m.text||''
       if(d.step==='text'){
         if(!text||text.length>(d.media?1024:4096))d.error='⚠️ '+(d.media?1024:4096)
         else{d.text=text;d.entities=m.entities||[];move(d.media?'preview':'media')}
       }else if(d.step==='media'){
         if(m.media_group_id||!m.photo&&!m.video||d.text.length>1024)d.error=tr('Нужно одно фото или видео и до 1024 знаков','Одне фото чи відео і до 1024 знаків','One photo or video and up to 1024 characters')
         else{d.media=m.photo?{photo:m.photo.at(-1).file_id}:{video:m.video.file_id};move('buttons')}
       }else if(d.step==='label'){
         if(text.trim()&&[...text].length<=18){d.label=text;move('url')}else d.error='⚠️ 1–18'
       }else if(d.step==='url'){
         if(!urlOK(text))d.error=tr('Проверь адрес','Перевір адресу','Check the URL')
         else{
           if(!d.side||!d.rows.length||d.rows.at(-1).length>=8)d.rows.push([])
           d.rows.at(-1).push({text:d.label,url:text})
           d.step='buttons';d.history=d.history.slice(0,-2)
         }
       }
     }
   }
   d.code=token()
   j.draft=d;j.started=true
   if(d.step==='publish')db.del(key)
   else db.set(key,d)
   db.persist(j)
 }
 if(m.query)await ack('✓')
 const rows=[],step=d.step
 let text=''
 const preview=b(tr('👁 Предпросмотр','👁 Перегляд','👁 Preview'),'preview')
 if(step==='text')text=tr('Пришли текст поста. До 4096 знаков без медиа или 1024 с фото или видео.','Надішли текст. До 4096 знаків без медіа або 1024 з фото чи відео.','Send post text. Up to 4096 characters or 1024 with a photo or video.')
 if(step==='text'){
   text=op==='sample'?tr('📅 Встреча в субботу в 15:00','📅 Зустріч у суботу о 15:00','📅 Meet on Saturday at 15:00'):tr(
    'Соберу пост с кнопками.\nОтправлю после подтверждения.\nВ выбранных чатах появится по одному посту.\nОстальные чаты его не увидят.\n',
    'Створю допис із кнопками.\nНадішлю після підтвердження.\nВ обраних чатах з’явиться по одному допису.\nРешта чатів його не побачить.\n',
    'Create a post with buttons.\nConfirm to publish.\nEach selected chat gets one post.\nOther chats receive nothing.\n')+text
   rows.push([b(tr('🧪 Пример','🧪 Приклад','🧪 Example'),'sample')])
 }
 if(step==='media'){
   text=tr('Добавь одно фото или видео. Подпись до 1024 знаков.','Додай одне фото чи відео. Підпис до 1024 знаків.','Add one photo or video. Caption limit is 1024.')
   rows.push([b(tr('Пропустить','Пропустити','Skip'),'next')])
 }
 if(step==='buttons'){
   text=tr('Кнопки со ссылками','Кнопки з посиланнями','Link buttons')+' · '+d.rows.flat().length+'/10'
   d.rows.forEach((row,i)=>row.forEach((x,h)=>rows.push([b('✕ '+x.text.slice(0,16),'remove',i+'.'+h)])))
   if(d.rows.flat().length<10)rows.push([b(d.rows.length?tr('⬇ Ниже','⬇ Нижче','⬇ Below'):tr('➕ Добавить','➕ Додати','➕ Add'),'add'),...d.rows.length?[b(tr('➡ Рядом','➡ Поруч','➡ Beside'),'add','side')]:[]])
   rows.push([preview])
 }
 if(step==='label')text=tr('Название кнопки до 18 знаков','Назва кнопки до 18 знаків','Button label up to 18 characters')
 if(step==='url')text=tr('Пришли адрес','Надішли адресу','Send URL')+' · https:// / tg://'
 if(step==='preview'){
   try{j.preview=(await deliver(call,d,actor)).message_id}catch(e){if(!e.permanent)throw e;d.error=tr('Telegram отклонил оформление или ссылку','Telegram відхилив оформлення або адресу','Telegram rejected formatting or URL')}
   text=tr('Предпросмотр','Перегляд','Preview')
   rows.push([b(tr('Изменить текст','Змінити текст','Edit text'),'text'),b(tr('Медиа','Медіа','Media'),'media'),b(tr('Кнопки','Кнопки','Buttons'),'buttons')])
   if(!d.error)rows.push([b(tr('💬 Чаты','💬 Чати','💬 Chats'),'chats')])
 }
 if(step==='chats'){
   text=tr('Выбери чаты','Обери чати','Choose chats')
   for(const [c,cfg] of destinations(db,actor))rows.push([b((d.chats.includes(c)?'✅ ':'▫ ')+String(cfg.title||c).slice(0,15),'pick',c)])
   rows.push([b((d.pin?'✅ ':'📌 ')+tr('Закрепить','Закріпити','Pin'),'pin')])
   if(d.chats.length)rows.push([b(tr('Опубликовать','Опублікувати','Publish'),'confirm','','primary')])
 }
 if(step==='confirm'){
   text=tr('Опубликовать в чатах?','Опублікувати в чатах?','Publish to these chats?')+'\n'+d.chats.map(c=>db.cfg(c).title||c).join('\n')
   rows.push([b(tr('Подтвердить','Підтвердити','Confirm'),'publish','','danger')])
 }
 if(step==='publish'){
   j.results??=[]
   if(!j.results.length&&d.chats.some(c=>!mayPublish(db,c,actor)))return send(no)
   for(const [i,c] of d.chats.entries()){
     if(j.results[i])continue
     if(!mayPublish(db,c,actor)){j.results[i]={error:no};continue}
     let result
     try{result=await deliver(call,d,c)}catch(e){
       if(!e.permanent)throw e
       j.results[i]={error:tr('Не опубликовано','Не опубліковано','Not published')};continue
     }
     const mid=result.message_id,code=token()
     let failed=false
     if(d.pin){
       try{await call('pinChatMessage',{chat_id:c,message_id:mid})}catch(e){if(!e.permanent)throw e;failed=true}
     }
     db.set('published:'+code,{c,mid,actor,end:now()+172800})
     j.results[i]={mid,code,failed};db.persist(j)
   }
   for(const [i,r] of j.results.entries()){
     text+=(r.error||link(d.chats[i],r.mid))+(r.failed?tr(' · не закрепила, проверь права',' · не закріпила, перевір права',' · not pinned, check permissions'):'')+'\n'
     if(r.mid)rows.push([{text:tr('Удалить пост','Видалити допис','Delete post')+' '+(i+1),callback_data:'p:'+r.code+':delete',style:i<2?'danger':undefined}])
   }
 }else rows.push([b(tr('‹ Назад','‹ Назад','‹ Back'),'back'),b(tr('✕ Отмена','✕ Скасувати','✕ Cancel'),'cancel')])
 const result=await send((d.error?d.error+'\n':'')+text,{reply_markup:{inline_keyboard:rows},link_preview_options:{is_disabled:true}})
 await replaceMenu(ctx,step==='publish'?null:{post:true,mid:result.message_id,preview:j.preview,end:d.end})
}
