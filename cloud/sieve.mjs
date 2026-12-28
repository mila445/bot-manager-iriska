// Только отбор для модели. Совпадение само по себе не даёт права наказать.
const abuse=/чм[оа*]|шл[юу*]х|сучк|сук[аио]|твар|мраз|мерзот|покидь|д[еє]б[иі*]л|д[ау]рак|[иі]д[іи]от|долбо[еє*]б|муд[а*]к|лошар|виродок|урод|туп[аои]|закр[ио]йрот|заткнись|п[иі*]дор|гандон|пош[ео]лна|йдинаху/u
export function screen(m){
 const t=(m.text||m.caption||'').normalize('NFKC').toLowerCase()
 if(m.quote||m.forward_origin||/[«»“”"]|(?:сказал|написал|каже|написав|цитат|сказав|переказ)/u.test(t)||
    (m.entities||m.caption_entities||[]).some(e=>/blockquote|code|pre/.test(e.type)))return false
 const s=t.replace(/[0-9a-zё]/g,x=>({'0':'о','3':'з','4':'ч','6':'б','1':'і',a:'а',o:'о',x:'х',c:'с',e:'е',i:'і',ё:'е'}[x]||x)).replace(/[^а-яіїєґ*]/gu,'')
 return !!((m.reply_to_message?.from||/(?:^|\s)(?:ты|ти|ви|вы|тебе|тебя)(?!\p{L})|@\w+/u.test(t))&&abuse.test(s))
}
