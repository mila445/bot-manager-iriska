import {person} from './person.mjs'
import {enabled} from './features.mjs'
import {span} from './activity.mjs'
const roll=n=>Math.floor(Math.random()*n)
const scenes={
 offer:['достаёт кольцо из пачки чипсов|прячет букет за спиной|роняет футляр в торт|заказывает марш у кота|встаёт на одно колено|открывает коробочку с суши и кольцом|поправляет бабочку на свидетеле|ловит уезжающее кольцо',
 'дістає обручку з пачки чипсів|ховає букет за спиною|впускає футляр у торт|замовляє марш у кота|стає на одне коліно|відкриває коробочку з суші та обручкою|поправляє метелика на свідку|ловить обручку на ходу',
 'finds a ring in the popcorn|hides a bouquet|drops the box in the cake|takes a knee'],
 accept:['Горько! Букет ловит бот|Кольца на месте, гости на столе|Гости запускают салют из стикеров|Торт режут всей группой|Кот уносит букет|Голуби требуют добавки|Марш играет даже в беззвучном режиме|Чат гремит бокалами',
 'Гірко! Букет ловить бот|Обручки на місці, гості на столі|Гості запускають салют зі стікерів|Торт ріже вся група|Кіт забирає букет|Голуби просять добавки|Марш лунає навіть у тихому режимі|Чат дзвенить келихами',
 'The bot catches the bouquet|Guests dance on the tables|Stickers fly like confetti|The cat claims the cake'],
 skip:['Кольцо ушло под диван|Голуби остаются на ужин|Оркестр переключается на джаз|Торт теперь просто к чаю|Букет переходит в вазу|Кот выдыхает и снимает галстук|Лимузин едет за хлебом|Конфетти остаётся до Нового года',
 'Обручка закотилася під диван|Голуби лишаються на вечерю|Оркестр переходить на джаз|Торт тепер просто до чаю|Букет переїздить у вазу|Кіт зітхає і знімає краватку|Лімузин їде по хліб|Конфеті чекає Нового року',
 'The ring rolls under the couch|The doves stay for dinner|The band switches to jazz|Cake for everyone anyway'],
 timeout:['Кольцо остыло|Таймер уснул на торте|Гости успели связать плед|Свидетель ушёл за кофе|Оркестр доиграл весь репертуар|Свечи догорели|Голуби улетели по делам|Букет пустил корни',
 'Обручка охолола|Таймер заснув на торті|Гості встигли сплести плед|Свідок пішов по каву|Оркестр дограв увесь репертуар|Свічки догоріли|Голуби полетіли у справах|Букет пустив коріння',
 'The ring went cold|The timer fell asleep|The guests knitted a blanket|The bouquet took root'],
 end:['Делят кота и пароль от вайфая|Вилки пересчитаны дважды|Кот выбирает обе квартиры|Диван требует адвоката|Пульт уходит с телевизором|Судья запутался в проводах|Сервиз делят по цвету|За чайником последнее слово',
 'Ділять кота й пароль від вайфаю|Виделки перераховано двічі|Кіт обирає обидві квартири|Диван вимагає адвоката|Пульт іде з телевізором|Суддя заплутався в дротах|Сервіз ділять за кольором|За чайником останнє слово',
 'The cat wants both homes|The forks are counted twice|The couch demands a lawyer|The kettle has the final say']
}
export function scene(tr,p,op){
 const variants=tr(...scenes[op]).split('|'),line=variants[roll(variants.length)]
 const a=person(p.a,p.an),b=person(p.b,p.bn)
 if(op==='offer')return tr('💍 Тишина в зале!','💍 Тиша в залі!','💍 Quiet, please!')+
   '\n<blockquote>'+a+' '+line+'…\n«'+b+tr(', давай состаримся вместе?',', нумо старіти разом?',', will you marry me?')+'»</blockquote>\n'+b+
   tr(', что скажешь? На ответ 10 минут.',', що скажеш? Маєш 10 хвилин.',', what do you say? You have 10 minutes.')
 const heading={accept:tr('💍 Теперь вместе','💍 Тепер разом','💍 Just married'),skip:tr('🙈 Не в этот раз','🙈 Не цього разу','🙈 Not this time'),
 timeout:tr('⌛ Время вышло','⌛ Час вийшов','⌛ Time is up'),end:tr('Брак расторгнут','Шлюб розірвано','Divorced')}
 return heading[op]+'\n<blockquote>'+a+' · '+b+'\n'+line+'!</blockquote>'
}
const clauses=[
 ['кот|пульт|диван|долги|последнее слово|ключи|чайник|подушки|плед|гараж|вилки|кофемолка|аквариум|тапки|левая половина торта',
 'кіт|пульт|диван|борги|останнє слово|ключі|чайник|подушки|плед|гараж|виделки|кавомолка|акваріум|капці|ліва половина торта',
 'cat|remote|sofa|debts|last word|keys|kettle|pillows|blanket|garage|forks|coffee grinder|fish tank|slippers|half a cake'],
 ['варить кофе|гулять с котом|греть ноги|делить пиццу|искать носки|обнимать по вторникам|петь в душе|мыть чашки|хвалить борщ|будить соседей|кормить рыбок|гулять под дождём|танцевать утром|читать вслух|слушать сны',
 'варити каву|гуляти з котом|гріти ноги|ділити піцу|шукати шкарпетки|обіймати щовівторка|співати в душі|мити чашки|хвалити борщ|будити сусідів|годувати рибок|гуляти під дощем|танцювати зранку|читати вголос|слухати сни',
 'make coffee|walk the cat|warm feet|share pizza|find socks|hug on Tuesdays|sing in the shower|wash cups|praise soup|wake neighbours|feed fish|walk in the rain|dance at dawn|read aloud|listen to dreams'],
 ['кот решает всё|пульт пополам|квартира коту|пароль сменить|пиццу доесть|долги на чайник|тапки по одной|ложки по жребию|ключи под коврик|кактус соседям|диван по выходным|посуду не бить|торт свидетелям|фото хомяку|мемы поровну',
 'кіт вирішує все|пульт навпіл|квартира коту|пароль змінити|піцу доїсти|борги на чайник|капці по одному|ложки за жеребом|ключі під килимок|кактус сусідам|диван на вихідні|посуд не бити|торт свідкам|фото хом’яку|меми порівну',
 'cat decides|split remote|cat gets the flat|change password|finish pizza|kettle pays debts|one slipper each|draw lots for spoons|keys under mat|give cactus away|weekend sofa|spare the plates|cake to guests|photos to hamster|share memes'],
 ['храп карается диваном|кот вне очереди|сериал только вместе|холодильник не судья|после полуночи тихо|воскресенье в пижаме|пятница без будильника|завтрак в постель|улыбка вместо штрафа|ванна по записи|никаких спойлеров|споры решает монетка|обиды до ужина|чайник главный|раз в год караоке',
 'хропіння карається диваном|кіт без черги|серіал лише разом|холодильник не суддя|після півночі тихо|неділя в піжамі|п’ятниця без будильника|сніданок у ліжко|усмішка замість штрафу|ванна за записом|жодних спойлерів|суперечки вирішує монета|образи до вечері|чайник головний|раз на рік караоке',
 'snorers get the sofa|cat goes first|watch shows together|fridge cannot judge|quiet after midnight|pyjama Sundays|no Friday alarms|breakfast in bed|smiles pay fines|book the bath|no spoilers|flip a coin|make up by dinner|kettle rules|yearly karaoke']
]
export function issue(db,c,p,since=null){
 const key='weddings:'+c,n=db.get(key,0)+1
 db.set(key,n)
 const x=roll(15)
 return {...p,n,since,parts:[x,(x+1+roll(14))%15,roll(15),roll(15),roll(15)],all:roll(8)===0,flip:roll(2),spicy:enabled(db.cfg(c),'adult')?roll(4):0}
}
export const duration=(doc,lang)=>doc?.since?span(doc.since,Date.now(),lang):''
export function certificate(ctx,d,end=false){
 const {tr,db,chat,lang}=ctx
 const [x,y,z,h,s]=d.parts
 const get=(i,k)=>tr(...clauses[i]).split('|')[k]
 const divorce=tr('При разводе','При розлученні','On divorce')+' · '+get(2,h)
 if(end)return divorce+'\n'+duration(d,lang)
 const hot=enabled(db.cfg(chat),'adult')&&d.spicy
 const names=[person(d.a,d.an),person(d.b,d.bn)]
 if(d.flip)names.reverse()
 const gets=tr(' получает · ',' отримує · ',' gets · ')
 const date=d.since?new Date(d.since).toLocaleDateString(lang,{timeZone:'Europe/Kyiv',dateStyle:'long'}):tr('Дата неизвестна','Дата невідома','Date unknown')
 return '📜 '+tr('СВИДЕТЕЛЬСТВО О БРАКЕ','СВІДОЦТВО ПРО ШЛЮБ','MARRIAGE CERTIFICATE')+' № '+String(d.n).padStart(4,'0')+
 '\n<blockquote>'+names.join(' 💍 ')+'\n'+date+' · '+tr('Свидетель – весь чат','Свідок – увесь чат','Witnessed by the chat')+
 '\n'+names[0]+gets+(d.all?tr('всё','усе','everything'):get(0,x))+
 '\n'+names[1]+gets+(d.all?tr('кредит и тёщу','кредит і тещу','a loan and an in-law'):get(0,y))+
 '\n'+tr('Супружеский долг','Подружній обов’язок','Marital duty')+' · '+(hot&1?tr('секс по вторникам, будильник нахрен','секс щовівторка, будильник до біса','Tuesday sex, screw the alarm'):get(1,z))+
 '\n'+divorce+'\n'+tr('Особый пункт','Особливий пункт','Special clause')+' · '+(hot&2?tr('в спальне к чёрту пижамы','у спальні до біса піжами','to hell with pyjamas in bed'):get(3,s))+
 '</blockquote>\n'+tr('Печать · 🍬 Ириска','Печатка · 🍬 Іриска','Seal · 🍬 Iriska')
}
