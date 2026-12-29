export const creator=(db,id)=>!!id&&String(id)===String(db.env.OWNER_ID)
export function rank(db,c,id,cfg=db.cfg(c)){
 return creator(db,id)?cfg.resigned?0:6:cfg.ranks?.[id]?.n||0
}
export const can=(a,b,op)=>a>b&&a>=({mute:2,unmute:2,warn:3,unwarn:3,warns:2,skip:2,wrong:2,view:2}[op]??5)
export async function allowed(db,member,c,id,op,target){
 const cfg=db.cfg(c),r=rank(db,c,id,cfg),b=rank(db,c,target,cfg)
 if(cfg.access?.[op]!=null)return r>=cfg.access[op]&&r>b
 if(r||cfg.ranks||cfg.migrated||creator(db,id)||cfg.ranks?.[id])return can(r,b,op)
 const a=await member(c,id)
 return !b&&(a.status==='creator'||a.status==='administrator'&&a[op==='delete'?'can_delete_messages':'can_restrict_members'])
}
export function assign(db,c,id,target,n,name){
 const cfg=db.cfg(c),a=rank(db,c,id,cfg),b=rank(db,c,target,cfg)
 if(!Number.isSafeInteger(target)||target<=0||creator(db,target)||String(target)===String(db.env.BOT_ID)||!Number.isInteger(n)||n<0||n>6||a<5)return false
 if(!creator(db,id)&&(b>=a||n>({5:4,6:5}[a])))return false
 if(n===1&&b)return false
 cfg.ranks??={}
 cfg.ranks[target]={n,name:(name||cfg.ranks[target]?.name||String(target)).replaceAll('@','')}
 db.save(c,cfg);return true
}
export const rights=tr=>tr('1 · шутка\n2 · мут\n3 · + пред\n4 · + награды и заметки\n5 · + кик, бан, очистка, ранги до 4\n6 · настройки и ранги до 5',
  '1 · жарт\n2 · мут\n3 · + пред\n4 · + нагороди й нотатки\n5 · + кік, бан, очищення, ранги до 4\n6 · налаштування та ранги до 5',
  '1 · joke\n2 · mute\n3 · + warn\n4 · + awards and notes\n5 · + kick, ban, clear, grant up to 4\n6 · settings and grants up to 5')
export function rankCommand(name){
 const words=['','один один one','два дві two','три three','четыре чотири four','пять пʼять п’ять п\'ять five','шесть шість six']
 // Кого: номер или @имя, до ранга или после него.
 const nick=name.match(/(?:^| )@([a-z0-9_]{4,32})(?= |$)/i)?.[1]
 if(nick){
   const cmd=rankCommand(name.replace(/ ?@[a-z0-9_]+/i,'').trim())
   return cmd?.cmd==='assign'&&!cmd.target?{...cmd,nick}:undefined
 }
 const m=name.match(/^(повысить|підвищити|promote|понизить|понизити|demote)(?: (\S+))?(?: (\d+))?$/u)
 if(m){
   let n=m[2]&&(/^[1-6]$/.test(m[2])?+m[2]:words.findIndex(x=>x.split(' ').includes(m[2])))
   if(n===-1){
     if(!m[3]&&/^\d{2,}$/.test(m[2]))return {cmd:'assign',down:/^(пони|dem)/.test(name),target:+m[2]}
     return
   }
   return {cmd:'assign',n,down:/^(пони|dem)/.test(name),target:+m[3]||undefined}
 }
 const remove=name.match(/^(?:(?:снять|забрать|зняти|забрати)(?: (?:ранг|права|админа|админку|модера|модератора|адміна|адмінку))?|(?:снять|зняти) (?:с админки|с должности|с поста|з адмінки|з посади)|разжаловать|розжалувати|remove(?: rank)?)(?: (\d{4,}))?$/u)
 if(remove&&(remove[1]||!/^(?:забрать|забрати)$/.test(name)))return {cmd:'assign',n:0,down:true,target:+remove[1]||undefined}
 if(/^(ранги|ranks)$/.test(name))return {cmd:'ranks'}
 if(/^(покинуть пост|залишити пост|resign)$/.test(name))return {cmd:'resign'}
 if(/^(восстановить владельца|відновити власника|restore owner)$/.test(name))return {cmd:'restore'}
}

export const rankTitles=tr=>tr('Клоун|Младший модератор|Модератор|Старший модератор|Главный администратор|Владелец',
  'Клоун|Молодший модератор|Модератор|Старший модератор|Головний адміністратор|Власник',
  'Clown|Junior moderator|Moderator|Senior moderator|Head admin|Owner').split('|')

export const legend=tr=>rankTitles(tr).slice(0,5).map((x,i)=>(i+1)+' · '+x).join('\n')
export const mark=(cfg,id,n)=>(cfg.ranks?.[id]?.n===n?'✓ ':'')+n
