import {rankTitles} from './ranks.mjs'
export const commands={
 mute:[2,'Мут|Мут|Mute'],unmute:[2,'Снять мут|Зняти мут|Unmute'],warn:[3,'Пред|Пред|Warn'],
 unwarn:[3,'Снять пред|Зняти пред|Unwarn'],warns:[2,'Преды|Преди|Warnings'],resetwarns:[5,'Сброс предов|Скинути преди|Reset warnings'],
 kick:[5,'Кик|Кік|Kick'],ban:[5,'Бан|Бан|Ban'],unban:[5,'Снять бан|Зняти бан|Unban'],delete:[5,'Удалить|Видалити|Delete'],
 report:[0,'Жалоба|Скарга|Report'],view:[2,'Разбор жалоб|Розгляд скарг|Review reports'],
 assign:[5,'Дать ранг|Надати ранг|Assign rank'],demote:[5,'Понизить|Понизити|Demote'],ranks:[0,'Ранги|Ранги|Ranks'],
 staff:[0,'Кто админ|Хто адмін|Staff'],resign:[1,'Покинуть пост|Залишити пост|Resign'],
 clean:[5,'Очистить|Очистити|Clean up'],inactive:[5,'Неактив|Неактив|Inactive'],prune:[5,'Кик неактив|Кік неактив|Kick inactive'],
 me:[0,'Профиль|Профіль|Profile'],top:[0,'Топ|Топ|Top'],play:[0,'РП|РП|Roleplay'],rp:[0,'Список РП|Список РП|RP list'],
 help:[0,'Помощь|Допомога|Help'],showRules:[0,'Правила|Правила|Rules'],language:[0,'Язык|Мова|Language'],
 settings:[2,'Настройки|Налаштування|Settings'],rules:[6,'Изменить правила|Змінити правила|Edit rules'],
 guard:[6,'Защита|Захист|Protection'],ai:[6,'ИИ|ШІ|AI'],ask:[0,'Вопросы|Запитання|Questions'],
 nick:[0,'Ник|Нік|Nickname'],motto:[0,'Девиз|Девіз|Motto'],thanks:[0,'Спасибо|Дякую|Thanks'],
 award:[4,'Наградить|Нагородити|Award'],awards:[0,'Мои награды|Мої нагороди|My awards'],marry:[0,'Брак|Шлюб|Marry'],divorce:[0,'Развод|Розлучення|Divorce'],
 writeNote:[4,'Создать заметку|Створити нотатку|Create note'],readNote:[0,'Заметка|Нотатка|Read note'],
 listNotes:[0,'Заметки|Нотатки|List notes'],draw:[5,'Розыгрыш|Розіграш|Giveaway'],enter:[0,'Участие|Участь|Enter giveaway']
}
// Ранги раздают только главные администраторы и владельцы, старая настройка ниже не действует.
export const threshold=(cfg,k)=>Math.max(['assign','demote'].includes(k)?5:0,cfg.access?.[k]??commands[k]?.[0]??6)
export function accessPanel(db,c,cfg,path,b,tr){
 const [,key,val]=path.split('.')
 const title=tr('🔑 Права команд','🔑 Права команд','🔑 Command access')
 const label=k=>tr(...commands[k][1].split('|'))
 if(!key)return {title,body:tr('Выбери команду.','Обери команду.','Pick a command.'),back:'settings',
   rows:Object.keys(commands).map(k=>[b(label(k),'access.'+k)])}
 const names=[tr('Все','Усі','Everyone'),...rankTitles(tr)]
 const min=({assign:5,demote:5,prune:5,resign:1})[key]||0
 if(val){
   cfg.access??={}
   if(val==='reset')delete cfg.access[key]
   else if(+val>=min&&+val<=6)cfg.access[key]=+val
   db.save(c,cfg)
 }
 const rows=names.map((name,i)=>[b((threshold(cfg,key)===i?'✓ ':'')+name.replace('администратор','админ').replace('адміністратор','адмін'),
   'access.'+key+'.'+i)]).slice(min)
 rows.push([b(tr('Как было','Як було','Reset'),'access.'+key+'.reset')])
 return {title,body:label(key)+' · '+names[threshold(cfg,key)],rows,back:'access'}
}
