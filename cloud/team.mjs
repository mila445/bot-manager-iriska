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
export async function changeRank(ctx,confirmed){
 const {cmd,db,j,m,actor,chat,member,send,tr,card}=ctx
 const symbols=signs(db)
 const a=rank(db,chat,actor)
 if(a<2)return
 const deny=()=>{j.ttl='notice';return send(tr('Не хватает прав для этого ранга.','Недостатньо прав для цього рангу.','Your rank cannot make this change.'))}
 if(a<4)return deny()
 const target=cmd.target||m.reply_to_message?.from?.id
 if(!target||m.reply_to_message?.from?.is_bot||m.reply_to_message?.sender_chat)return
 const old=rank(db,chat,target)
 const n=cmd.n??(cmd.down?old<=2?0:old-1:Math.max(2,old+1))
 if(!j.promotion){
   if(target===actor||creator(db,target)||cmd.down!==(n<old)||old===n||n>6||n===6&&(!creator(db,actor)||cmd.n!==6))return deny()
   const user=await member(chat,target)
   if(!['member','administrator','creator'].includes(user.status)&&!(user.status==='restricted'&&user.is_member)||user.user?.is_bot)return
   const name=cmd.name||(!cmd.target&&m.reply_to_message?.from.first_name)||user.user?.first_name||db.cfg(chat).ranks?.[target]?.name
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
 const caps=tr('без прав|шутка|мут|мут и преды|раздача младших рангов|бан и очистка|управление чатом',
 'без прав|жарт|мут|мут і преди|надання молодших рангів|бан і очищення|керування чатом',
 'no powers|joke|mute|mute and warn|appoint junior staff|ban and clean|manage the chat').split('|')
 const head=phrase.includes('{name}')?phrase.replace('{name}',()=>who)+title:phrase+' · '+who+' · '+title
 return send(symbols[p.n]+' '+head+'\n<blockquote>'+tr('Раньше','Раніше','Previously')+' · '+(p.old?symbols[p.old]+' ':'')+titles[p.old]+
   '\n'+tr('Права','Права','Powers')+' · '+caps[p.n]+'</blockquote>'+(cmd.down?'':'\n'+tr('Поздравляю с новой ролью!','Вітаю з новою роллю!','Enjoy your new role!')),{parse_mode:'HTML'})
}
