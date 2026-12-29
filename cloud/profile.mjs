import {lifeProfile,nickname,lifeOn} from './life.mjs'
import {icon} from './style.mjs'
import {activity,cool,span,past} from './activity.mjs'
import {warnings} from './warnings.mjs'
import {board} from './top.mjs'
import {rank,creator,rankTitles} from './ranks.mjs'
import {escape} from './menu.mjs'
import {enabled} from './features.mjs'
const endings=[
 ['Рада тебя видеть!','Рада тебе бачити!','Glad you’re here!'],
 ['Вот что я успела заметить.','Ось що я встигла помітити.','Here’s what I’ve noticed.'],
 ['Собрала всё в одном месте.','Зібрала все докупи.','All in one place.'],
 ['Каждая реплика в счёт.','Кожна репліка важлива.','Every message counts.'],
 ['Заглядывай почаще!','Зазирай частіше!','Come by again soon!'],
 ['Коротко о главном.','Коротко про головне.','Just the highlights.'],
 ['Посчитала до последней точки.','Порахувала до крапки.','Counted every last dot.'],
 ['Держи свежую сводку.','Тримай свіжий підсумок.','Here’s the latest.']
]
// Шуточная роль меняется раз в день, у каждого своя. Без пола.
const roles=[['главный по мемам','головний по мемах','head of memes'],['ночная сова','нічна сова','night owl'],['генератор хаоса','генератор хаосу','chaos generator'],
 ['голос разума','голос розуму','voice of reason'],['мастер паузы','майстер паузи','master of silence'],['двигатель сплетен','двигун пліток','gossip engine'],
 ['душа компании','душа компанії','life of the party'],['тёмная лошадка','темна конячка','dark horse'],['охотник за стикерами','мисливець за стікерами','sticker hunter'],
 ['профессор чата','професор чату','chat professor'],['легенда в отпуске','легенда у відпустці','legend on vacation'],['тайный агент','таємний агент','secret agent']]
const date=t=>new Intl.DateTimeFormat('ru',{timeZone:'Europe/Kyiv'}).format(t*1000)
function caption(ctx,u){
 const {chat:c,db,tr,lang,j}=ctx,cfg=db.cfg(c),x=board(db,c),a=past(db,c,u.id)
 const [name,today,week,first]=x.people[u.id]||['',0,0]
 const level=rank(db,c,u.id,cfg),title=rankTitles(tr)[level-1]||tr('Участник','Учасник','Member')
 const since=a.since||-first
 const total=(a.total||0)+today
 const heat=cool(a.heat||0,x.day-(a.day||0))+today
 const {bar,mood}=activity(heat,x.ref||20,db)
 const label=u.first_name||cfg.ranks?.[u.id]?.name||name||tr('Участник','Учасник','Member')
 const real=label===String(u.id)?tr('Участник','Учасник','Member'):label,nick=nickname(db,c,u.id)
 const lines=['👤 <b>'+escape(nick||real)+'</b>'+(nick&&nick!==real?' ('+escape(real)+')':''),(level?icon(db,'r'+level):'🎖')+' '+title]
 if(c<0)lines.push('🎭 '+tr('Сегодня · ','Сьогодні · ','Today · ')+tr(...roles[(u.id+x.day*7)%roles.length]))
 lines.push(...lifeProfile(db,c,u.id,tr),'')
 if(c>0)lines.push('ID '+u.id)
 if(since){
   const duration=span(Math.abs(since)*1000,Date.now(),lang)
   lines.push('📅 '+(since>0?tr('В чате ','У чаті ','In chat for ')+duration+tr(' · с ',' · з ',' · since ')+date(since):
     tr('Знаю с ','Знаю з ','Known since ')+date(-since)+' · '+duration))
 }
 lines.push('💬 '+tr('Сообщений ','Повідомлень ','Messages ')+total.toLocaleString(lang),
   tr('сегодня ','сьогодні ','today ')+today+tr(' · за неделю ',' · за тиждень ',' · this week ')+week)
 if(week&&enabled(cfg,'top')){
   const pos=Object.values(x.people).filter(r=>r[2]>week).length+1
   lines.push('🏆 '+pos+tr(' место за неделю',' місце за тиждень',' this week'))
 }
 lines.push('',tr('⚡ Активность','⚡ Активність','⚡ Activity')+' · '+tr(...mood),bar,'')
 const n=warnings(db,c,u.id).length
 if(n)lines.push(icon(db,'warn')+tr(' Преды сейчас ',' Преди зараз ',' Active warnings ')+n+'/3')
 const values=[a.warns||0,a.mutes||0,a.kicks||0,a.bans||0]
 const labels=tr(['преды','муты','кики','баны'],['преди','мути','кіки','бани'],['warnings','mutes','kicks','bans'])
 lines.push('📒 '+(values.some(Boolean)?tr('За всё время: ','За весь час: ','All time: ')+labels.map((l,i)=>l+' '+values[i]).join(' · '):
   tr('Чист, ни одного наказания','Чисто, жодного покарання','No penalties')))
 lines.push('',!nick&&c<0&&u.id===j.m.from?.id&&lifeOn(cfg,'bio')?tr('Хочешь свой ник? Напиши: +ник Сова','Хочеш свій нік? Напиши: +нік Сова','Want a nickname? Try: +nick Owl'):tr(...endings[Math.abs(j.id)%8]))
 const end=lines.pop(),head=lines.shift()
 return head+'\n<blockquote>'+lines.join('\n').trim()+'</blockquote>\n'+end
}
async function avatar(db,call,id){
 db.avatars??=new Map()
 const x=db.avatars.get(id)
 if(x?.end>Date.now())return x.file
 try{
   const list=await call('getUserProfilePhotos',{user_id:id,limit:1})
   const file=list?.photos?.[0]?.at(-1)?.file_id
   if(db.avatars.size>=500)db.avatars.delete(db.avatars.keys().next().value)
   db.avatars.set(id,{file,end:Date.now()+3600000})
   return file
 }catch(e){if(e.retry)throw e}
}
export async function profile(ctx){
 const {db,j,m,cmd,call,send,chat}=ctx
 const u=cmd.other&&m.reply_to_message?.from||m.from
 if(u.is_bot)return
 j.ttl='reply'
 const pics=db.get('pictures',{ids:[]})
 const photo=(!pics.own&&await avatar(db,call,u.id))||pics.ids[u.id%pics.ids.length]
 const text=caption(ctx,u)
 if(photo&&!j.photoFailed&&text.length<=1024){
   try{
     return await call('sendPhoto',{chat_id:chat,photo,caption:text,parse_mode:'HTML',message_thread_id:m.message_thread_id})
   }catch(e){
     if(e.retry||j.inFlight)throw e
     j.photoFailed=true
   }
 }
 return send(text,{parse_mode:'HTML'})
}
export async function pictures(ctx,op,index){
 const {db,actor,m,tr,send,call,j}=ctx
 if(!creator(db,actor))return
 const pics=db.get('pictures',{ids:[]})
 if(op==='upload'&&m.photo?.length&&pics.ids.length<10){
   const file=m.photo.at(-1).file_id
   if(!pics.ids.includes(file))pics.ids.push(file)
 }
 if(op==='delete')pics.ids.splice(+index,1)
 if(op==='mode')pics.own=index==='own'
 if(op==='view'&&pics.ids[index])j.preview=(await call('sendPhoto',{chat_id:actor,photo:pics.ids[index]})).message_id
 db.set('pictures',pics)
 return pics
}
