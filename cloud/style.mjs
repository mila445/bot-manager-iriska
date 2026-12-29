import {rankTitles} from './ranks.mjs'
const defaults={r1:'🤡',r2:'🌱',r3:'⚔️',r4:'🔥',r5:'💎',r6:'👑',online:'🟢',silent:'🔴',warn:'⚠️',mute:'🔇',ban:'⛔',kick:'🚪',report:'🚩',
 empty:'⬜',low:'🟥',mid:'🟨',high:'🟩'}
const cells=['empty','low','mid','high']
export function icon(db,key,button,preview){
 const x=preview||db?.icons?.[key]||{e:defaults[key]||''}
 if(button){
   if(x.id)button.icon_custom_emoji_id=x.id
   else button.text=x.e+' '+button.text
   return button
 }
 return x.id?'<tg-emoji emoji-id="'+x.id+'">'+x.e+'</tg-emoji>':x.e
}
export function ordinary(params){
 const p=structuredClone(params)
 let changed=false
 for(const k of ['text','caption'])if(p.parse_mode==='HTML'&&p[k]?.includes('<tg-emoji')){
   p[k]=p[k].replace(/<tg-emoji emoji-id="\d+">([^<]+)<\/tg-emoji>/g,'$1')
   changed=true
 }
 for(const k of ['entities','caption_entities'])if(p[k]?.some(x=>x.type==='custom_emoji')){
   p[k]=p[k].filter(x=>x.type!=='custom_emoji');changed=true
 }
 for(const b of p.reply_markup?.inline_keyboard?.flat()||[])if(b.icon_custom_emoji_id){
   delete b.icon_custom_emoji_id;changed=true
 }
 if(changed)return p
}
export function readEmoji(m,cell){
 const e=m.text||'',custom=m.entities?.find(x=>x.type==='custom_emoji')
 if(!/^\p{RGI_Emoji}$/v.test(e))return
 if(custom){
   if(custom.offset!==0||custom.length!==e.length||!/^\d{1,22}$/.test(custom.custom_emoji_id))return
   return {e,id:custom.custom_emoji_id}
 }
 if(!cell||'⬜🟥🟧🟨🟩🟦🟪🟫⬛'.includes(e.replace('\ufe0f','')))return {e}
}
export function design({db,m,cmd},path,tr,b,time){
 const [,act,key]=path.split('.')
 if(act==='demo')return {title:tr('Пример','Приклад','Example'),body:tr('🟢 Лис · Модератор','🟢 Лис · Модератор','🟢 Fox · Moderator'),rows:[],back:'design'}
 const labels=[...rankTitles(tr),...tr('В чате|Давно не писал|Пред|Мут|Бан|Кик|Жалоба|Пусто|Тихо|Средне|Активно',
 'У чаті|Давно не пише|Пред|Мут|Бан|Кік|Скарга|Порожньо|Тихо|Середньо|Активно',
 'Recent|Quiet|Warning|Mute|Ban|Kick|Report|Empty|Low|Medium|High').split('|')]
 const keys=Object.keys(defaults),draft=db.get('iconInput')
 const title=tr('🎨 Оформление','🎨 Оформлення','🎨 Appearance')
 if(act==='save'&&draft?.value&&draft.end>time){
   db.icons={...db.icons,[draft.key]:draft.value};db.set('icons',db.icons)
 }
 if(act==='pick'||cmd.cmd==='iconInput'&&draft?.end>time){
   const k=key||draft.key,cell=cells.includes(k)
   const value=!key&&readEmoji(m,cell)
   db.set('iconInput',{key:k,end:time+600,value})
   let body=tr('Пришли один эмодзи.','Надішли один емодзі.','Send one emoji.')
   if(cell)body+=' '+tr('Нужен квадрат. Анимация бывает разной ширины.','Потрібен квадрат. Анімації різної ширини.',
     'Use a square. Animated icons may vary in width.')
   const rows=[]
   if(value){
     const sign=icon(db,k,null,value)
     body=tr('Кто админ','Хто адмін','Chat team')+'\n<b>'+icon(db,'r3')+' '+labels[2]+'</b>\n<blockquote>'+
       icon(db,'online')+' '+tr('Лис','Лис','Fox')+'</blockquote>\n'+sign+' '+labels[keys.indexOf(k)]
     if(k.startsWith('r'))body='<b>'+sign+' '+labels[keys.indexOf(k)]+'</b>\n<blockquote>'+icon(db,'online')+' '+tr('Лис','Лис','Fox')+'</blockquote>'
     if(cell)body+='\n'+sign.repeat(10)
     rows.push([icon(db,k,b(tr('Сохранить','Зберегти','Save'),'design.save'),value)])
   }
   rows.push([b(tr('Вернуть как было','Повернути як було','Restore previous'),'design')])
   return {title,body,rows,back:'design'}
 }
 if(draft)db.del('iconInput')
 const rows=keys.map((k,i)=>[icon(db,k,b(i===4?tr('Главный админ','Головний адмін','Head admin'):labels[i],'design.pick.'+k))])
 return {title,body:tr(
 'Меняю значки рангов и событий.\nПосле сохранения заменю один знак.\nНовый знак увидят во всех чатах.\nСтарые сообщения не изменятся.\nВыбери знак, пришли эмодзи и нажми «Сохранить».',
 'Змінюю значки рангів і подій.\nПісля збереження заміню один знак.\nЙого побачать у всіх чатах.\nСтарі повідомлення не зміняться.\nОбери знак, надішли емодзі й натисни «Зберегти».',
 'Change rank and event icons.\nSaving replaces one icon.\nAll chats see it.\nOld messages stay unchanged.\nChoose an icon, send an emoji and tap Save.'),rows,back:'main'}
}
