// Only a verified Telegram receipt can grant a paid period.
export async function payment(db,j,call,helpers={}){
 const m=j.m||{},q=j.checkout,actor=q?.from?.id||m.from?.id,c=m.chat?.id
 const data=q||m.successful_payment||m.refunded_payment
 const active=db.env.BILLING==='1'&&!!db.env.SUPPORT
 const now=Math.floor(Date.now()/1000)
 if(data){
   const token=data.invoice_payload,invoice=db.get('invoice:'+token)
   const valid=invoice&&invoice.actor===actor&&data.currency==='XTR'&&data.total_amount===250
   const cfg=valid&&db.cfg(invoice.chat)
   if(q){
     let ok=false
     if(active&&valid&&invoice.end>now&&!cfg.free&&cfg.dest&&!(cfg.end>now)&&
       (await call('getChatMember',{chat_id:invoice.chat,user_id:actor})).status==='creator'){
       const fresh=db.cfg(invoice.chat)
       if(!(fresh.lock>now)&&!fresh.free&&!(fresh.end>now)){
         fresh.lock=now+600;db.save(invoice.chat,fresh);ok=true
       }
     }
     return call('answerPreCheckoutQuery',{pre_checkout_query_id:q.id,ok,...ok?{}:{error_message:'Оплата недоступна · /plan'}})
   }
   if(!valid||c!==actor||m.chat.type!=='private'||m.forward_origin)return
   const charge=data.telegram_payment_charge_id,refund=!!m.refunded_payment
   if(!charge||!refund&&(!data.is_recurring||!data.subscription_expiration_date))return
   const row=db.exec('SELECT v FROM receipts WHERE charge=?',charge)[0]
   if(row&&(!refund||JSON.parse(row.v).refund))return
   db.exec('INSERT OR REPLACE INTO receipts VALUES(?,?)',charge,JSON.stringify({token,chat:invoice.chat,refund,end:data.subscription_expiration_date||0}))
   cfg.end=db.exec("SELECT max(json_extract(v,'$.end')) AS t FROM receipts WHERE json_extract(v,'$.chat')=? AND json_extract(v,'$.refund')=0",invoice.chat)[0].t||0
   if(!refund&&(!invoice.first||data.is_first_recurring))invoice.first=charge
   cfg.invoice=token;cfg.lock=0;db.save(invoice.chat,cfg);db.set('invoice:'+token,invoice)
   await db.remind(invoice.chat,cfg)
   return call('sendMessage',{chat_id:c,text:(refund?'↩':'✅')+' 250 ⭐ · '+invoice.chat})
 }
 const {send,owner,developer,priv,tr}=helpers
 const {cmd,arg}=j.cmd
 if(cmd==='grant'){
   if(!developer||!/^-\d{1,16} [+-]$/.test(arg))return
   const group=+arg.split(' ')[0],cfg=db.cfg(group)
   if(cfg.end>now)return send('Сначала отключите продление.')
   cfg.free=arg.endsWith('+');db.save(group,cfg);return send('✓ '+group)
 }
 if(cmd==='paysupport')return send(db.env.SUPPORT||'Оплата отключена.')
 if(cmd==='terms')return send('250 ⭐ / 30 дней · автопродление · /cancelplan ID · /paysupport')
 if(cmd==='cancelplan'&&priv&&/^-\d+$/.test(arg)){
   const cfg=db.cfg(+arg),inv=db.get('invoice:'+cfg.invoice)
   if(inv?.actor!==actor||!inv?.first||inv.cancelled)return
   await call('editUserStarSubscription',{user_id:actor,telegram_payment_charge_id:inv.first,is_canceled:true})
   inv.cancelled=true;db.set('invoice:'+cfg.invoice,inv)
   return send('Продление отключено.')
 }
 if(!active)return send(tr('Оплата отключена.','Оплату вимкнено.','Billing disabled.'))
 const cfg=db.cfg(c)
 if(cfg.free)return send('∞ · 0 ⭐')
 const until=Math.max(cfg.end||0,cfg.trial||0)
 if(until>now)return send('⏳ '+new Date(until*1000).toISOString())
 if(!cfg.dest||!await owner())return send('250 ⭐ / 30 дней · /terms')
 j.invoice??=crypto.randomUUID()
 db.set('invoice:'+j.invoice,{actor,chat:c,end:now+900})
 const url=await call('createInvoiceLink',{title:'Iriska',description:'250 ⭐ / 30 days · '+c,payload:j.invoice,currency:'XTR',provider_token:'',prices:[{label:'Iriska',amount:250}],subscription_period:2592000})
 return send('250 ⭐ / 30 дней · автопродление · /terms · /paysupport',{reply_markup:{inline_keyboard:[[{text:'250 ⭐',url}]]}})
}
