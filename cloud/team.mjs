import {icon} from './style.mjs'
import {rank,rankTitles,assign,creator} from './ranks.mjs'
import {escape,person} from './person.mjs'
import {say} from './voice.mjs'
const signs=db=>Array.from({length:7},(_,n)=>icon(db,'r'+n))
const lines=[
 ['Помогут освоиться|Встречают новичков|Следят за тишиной|Знают, когда взять паузу|Всегда рядом|Первыми замечают шум',
 'Допоможуть освоїтись|Вітають новачків|Стежать за тишею|Знають, коли взяти паузу|Завжди поруч|Першими помічають галас',
 'Here to help|Welcome newcomers|Keep things quiet|Know when to pause|Always nearby|First to notice noise'],
 ['Разбирают жалобы|За честный разговор|Наводят порядок|Читают обе стороны|Берегут беседу|Держат руку на пульсе',
 'Розглядають скарги|За чесну розмову|Наводять лад|Читають обидві сторони|Бережуть бесіду|Тримають руку на пульсі',
 'Review reports|Fair play first|Keep order|Hear both sides|Look after the chat|Keep an eye on things'],
 ['Наставники команды|Помогут при споре|Знают все правила|К ним за советом|Ведут за собой|Опыт и спокойствие',
 'Наставники команди|Допоможуть у суперечці|Знають усі правила|До них по пораду|Ведуть за собою|Досвід і спокій',
 'Team mentors|Settle disputes|Know every rule|Ask them for advice|Lead by example|Calm and experienced'],
 ['Решают сложное|Опора чата|Сначала разберутся|Здесь ищут справедливость|Не боятся спама|Держат оборону',
 'Вирішують складне|Опора чату|Спершу розберуться|Тут шукають справедливості|Не бояться спаму|Тримають оборону',
 'Handle tough calls|Pillars of the chat|Check facts first|Seek fairness|Not afraid of spam|Hold the line'],
 ['Задают курс|Хранители ключей|Здесь всё начиналось|Отвечают за настройки|Собирают команду|Решающий голос',
 'Задають курс|Хранителі ключів|Тут усе починалося|Відповідають за налаштування|Збирають команду|Вирішальний голос',
 'Set the course|Keep the keys|Where it all began|Manage settings|Build the team|Make the final call']
]
export async function roster({db,j,chat:c,tr,send,member}){
 const symbols=signs(db)
 if(!j.pages){
   const cfg=db.cfg(c),rows={...cfg.ranks},owner=db.env.OWNER_ID
   if(owner&&!cfg.resigned)rows[owner]={n:6,name:cfg.creatorName}
   else delete rows[owner]
   const titles=rankTitles(tr),pages=[],seen=db.get('staffSeen:'+c)
   let page='🍬 <b>'+tr('Команда чата','Команда чату','Chat team')+'</b>'
   const add=s=>{
     if(page.length+s.length>4000){pages.push(page);page=''}
     page+=(page?'\n\n':'')+s
   }
   for(let n=6;n>=2;n--){
     const members=[]
     for(const [id,row] of Object.entries(rows)){
       if(row.n!==n)continue
       let name=row.name
       if(!name||name===id){
         try{name=(await member(c,+id)).user?.first_name}catch(e){if(!e.permanent)throw e}
         if(name){
           const fresh=db.cfg(c)
           if(id===owner)fresh.creatorName=name
           else if(fresh.ranks?.[id])fresh.ranks[id].name=name
           db.save(c,fresh)
         }
       }
       name=name&&name!==id?name:tr('Участник','Учасник','Member')
       const here=Date.now()-Math.max(db.online?.get(c+':'+id)||0,(seen?.at[id]||0)*1000)<900000
       const mark=here?'online':seen&&Date.now()-seen.start*1000>=900000?'silent':null
       members.push((mark?icon(db,mark)+' ':'')+person(id,name))
     }
     if(!members.length)continue
     const phrase=tr(...lines[n-2]).split('|')[Math.floor(Math.random()*6)]
     const title='<b>'+symbols[n]+' '+titles[n-1]+'</b>\n<i>'+phrase+'</i>\n<blockquote'+(members.length>5?' expandable':'')+'>'
     let part=[]
     for(const line of members){
       if(part.join('\n').length+line.length>3700){add(title+part.join('\n')+'</blockquote>');part=[]}
       part.push(line)
     }
     add(title+part.join('\n')+'</blockquote>')
   }
   if(!page.includes('<blockquote'))page=tr('Команды пока нет. Ответь на сообщение человека: Повысить 3',
     'Команди ще немає. Дай відповідь учаснику: Підвищити 3','No team yet. Reply to a member with Promote 3.')
   else add(icon(db,'online')+' '+tr('сейчас в чате','зараз у чаті','active recently')+' · '+icon(db,'silent')+' '+tr('давно не писал','давно не пише','quiet for 15 minutes'))
   j.pages=[...pages,page]
 }
 for(const page of j.pages)await send(page,{parse_mode:'HTML'})
}
export function whois(db,c,nick,m={}){
 const same=x=>x?.toLowerCase()===nick.toLowerCase(),from=m.reply_to_message?.from
 if(same(from?.username))return from.id
 return ((db.writers||db.get('writers',{})).rooms?.[c]||[]).findLast(x=>same(x[2]))?.[0]
}
// «Ранги» в личке: список команды кнопками, повысить, понизить, снять.
export function rankPanel(db,c,cfg,actor,path,b,tr){
 const [,act,id,n]=path.split('.'),titles=[tr('Без ранга','Без рангу','No rank'),...rankTitles(tr)],a=rank(db,c,actor,cfg)
 let note=''
 if(act==='set'){
   note=assign(db,c,actor,+id,+n)?'✓ '+tr('Готово','Готово','Done'):tr('Равного или старшего изменить нельзя.','Рівного чи старшого змінити не можна.','You cannot change an equal or higher rank.')
   cfg=db.cfg(c)
 }
 const title=tr('👥 Люди и ранги','👥 Люди й ранги','👥 People and ranks')
 const row=cfg.ranks?.[id]
 if(['who','set'].includes(act)&&row){
   const free=creator(db,actor)||row.n<a
   const rows=free&&!creator(db,id)?Array.from({length:a===6?5:4},(_,i)=>i+1).filter(i=>i!==1||!row.n).map(i=>[b((row.n===i?'✓ ':'')+titles[i],'ranks.set.'+id+'.'+i)]):[]
   if(rows.length&&row.n)rows.push([b(tr('✕ Снять ранг','✕ Зняти ранг','✕ Remove rank'),'ranks.set.'+id+'.0')])
   return {title,body:person(id,row.name||id)+' · '+titles[row.n]+(note?'\n'+note:rows.length?'':'\n'+tr('Равного или старшего изменить нельзя.','Рівного чи старшого змінити не можна.','You cannot change an equal or higher rank.')),rows,back:'ranks.list.0'}
 }
 const list=Object.entries(cfg.ranks||{}).filter(([k,x])=>x.n>0&&!creator(db,k)).sort((x,y)=>y[1].n-x[1].n)
 // Длинный список листает само меню.
 const rows=list.map(([k,x])=>[b(x.n+' · '+[...String(x.name||k)].slice(0,18).join(''),'ranks.who.'+k)])
 return {title,body:list.length?tr('Нажми на человека, чтобы сменить или снять ранг.','Натисни на людину, щоб змінити або зняти ранг.','Tap a person to change or remove their rank.'):
   tr('Команды пока нет. В чате ответь человеку: Повысить 3','Команди ще немає. У чаті дай відповідь людині: Підвищити 3','No team yet. In the chat, reply with Promote 3.'),rows,back:'ranks'}
}
export async function changeRank(ctx,confirmed){
 const {cmd,db,j,m,actor,chat,member,send,tr,card}=ctx
 const symbols=signs(db)
 const a=rank(db,chat,actor)
 if(a<2)return
 const say1=(...x)=>{j.ttl='notice';return send(tr(...x))}
 const deny=()=>say1('Не хватает прав для этого ранга.','Недостатньо прав для цього рангу.','Your rank cannot make this change.')
 if(a<5)return say1('Ранги раздают владельцы и главные администраторы.','Ранги роздають власники та головні адміністратори.','Only owners and head admins change ranks.')
 const target=cmd.target||(cmd.nick?whois(db,chat,cmd.nick,m):m.reply_to_message?.from?.id)
 if(cmd.nick&&!target)return say1('Не знаю @'+cmd.nick+'. Ответь на его сообщение или открой в меню «Ранги».','Не знаю @'+cmd.nick+'. Дай відповідь на його повідомлення або відкрий у меню «Ранги».','I do not know @'+cmd.nick+'. Reply to their message or open Ranks in the menu.')
 if(!target||!cmd.target&&!cmd.nick&&(m.reply_to_message?.from?.is_bot||m.reply_to_message?.sender_chat))return
 const old=rank(db,chat,target)
 const n=cmd.n??(cmd.down?old<=2?0:old-1:Math.max(2,old+1))
 if(!j.promotion){
   if(cmd.down&&!old)return say1('У этого человека нет ранга.','Ця людина не має рангу.','This member has no rank.')
   if(target!==actor&&!creator(db,actor)&&old>=a)return say1('Равного или старшего изменить нельзя.','Рівного чи старшого змінити не можна.','You cannot change an equal or higher rank.')
   if(target===actor||creator(db,target)||cmd.down!==(n<old)||old===n||n>6||n===6&&(!creator(db,actor)||cmd.n!==6))return deny()
   // Снять ранг можно и с того, кто уже вышел.
   const user=await member(chat,target).catch(e=>{if(n<old&&e.permanent)return {};throw e})
   if(n>old&&(!['member','administrator','creator'].includes(user.status)&&!(user.status==='restricted'&&user.is_member)||user.user?.is_bot))return
   const name=cmd.name||(!cmd.target&&!cmd.nick&&m.reply_to_message?.from.first_name)||user.user?.first_name||db.cfg(chat).ranks?.[target]?.name
   if(n===6&&!confirmed)return card(chat,tr('Передать все права?','Надати всі права?','Grant full control?')+' '+(name||target),
     {actor,promotion:{target,n,down:false,name}},[[[tr('Да, сделать владельцем','Так, зробити власником','Yes, make owner'),'grant'],
       [tr('Отмена','Скасувати','Cancel'),'skip']]])
   if(!assign(db,chat,actor,target,n,name))return deny()
   j.promotion={name,old,n}
 }
 const p=j.promotion,titles=[tr('Участник','Учасник','Member'),...rankTitles(tr)]
 const phrase=say(db,j,cmd.down?'demote':'promote',tr)
 const who=person(target,p.name)
 const title=titles[p.n].toLowerCase()
 const caps=tr('без прав|шутка|мут|мут и преды|мут, преды и награды|бан и очистка|управление чатом',
 'без прав|жарт|мут|мут і преди|мут, преди й нагороди|бан і очищення|керування чатом',
 'no powers|joke|mute|mute, warn|mute, warn and awards|ban and clean|manage the chat').split('|')
 const head=phrase.includes('{name}')?phrase.replace('{name}',()=>who)+title:phrase+' · '+who+' · '+title
 return send(symbols[p.n]+' '+head+'\n<blockquote>'+tr('Раньше','Раніше','Previously')+' · '+(p.old?symbols[p.old]+' ':'')+titles[p.old]+
   '\n'+tr('Права','Права','Powers')+' · '+caps[p.n]+'</blockquote>'+(cmd.down?'':'\n'+tr('Поздравляю с новой ролью!','Вітаю з новою роллю!','Enjoy your new role!')),{parse_mode:'HTML'})
}
