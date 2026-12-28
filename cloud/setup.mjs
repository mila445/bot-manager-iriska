// Deliberately separate from normal webhook handling. No automatic registration.
export async function setup(req,env,allowed,transport=fetch){
 const origin=new URL(req.url).origin
 if(!env.SETUP_KEY||env.SETUP_KEY.length<32||env.SETUP_ORIGIN!==origin||
   !origin.startsWith('https://')||!origin.endsWith('.workers.dev')||env.IMPORT_MODE==='1')
   return new Response('',{status:404})
 const headers={'Cache-Control':'no-store','Referrer-Policy':'same-origin',
   'Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'"}
 if(req.method==='GET')return new Response(
   '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ириска</title><h1>🍬 Ириска 0.5</h1>'+
   '<p>Только для отдельного тестового бота. Подключение прервёт получение обновлений через getUpdates.</p>'+
   '<form method="post"><label>Имя тестового бота без @<br><input name="name" required></label><p><label>Ключ установки SETUP_KEY<br><input name="key" type="password" autocomplete="off" required></label></p>'+
   '<button>Подключить тестовый вебхук</button></form></html>',{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}})
 const reply=(s,status=200)=>new Response(s,{status,headers:{...headers,'Content-Type':'text/plain;charset=utf-8'}})
 if(req.method!=='POST'||req.headers.get('Origin')!==origin)return reply('Недоступно',403)
 let refusal
 try{
   const form=await req.formData()
   if(form.get('key')!==env.SETUP_KEY||!env.BOT_TOKEN||!env.BOT_USERNAME||
      form.get('name')!==env.BOT_USERNAME||!env.WEBHOOK_SECRET||env.SETUP_KEY===env.WEBHOOK_SECRET||
      !/^[a-zA-Z0-9_-]{32,256}$/.test(env.WEBHOOK_SECRET))return reply('Проверьте настройки и ключ',403)
   const api=async(method,data={})=>{
     const response=await transport('https://api.telegram.org/bot'+env.BOT_TOKEN+'/'+method,{
       method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
     const body=await response.json()
     if(!body.ok){
       refusal=String(body.description||body.error_code||'').replaceAll(env.BOT_TOKEN,'***')
         .replaceAll(encodeURIComponent(env.BOT_TOKEN),'***').replaceAll(env.WEBHOOK_SECRET,'***')
         .replaceAll(env.SETUP_KEY,'***').slice(0,500)
       throw Error()
     }
     return body.result
   }
   const me=await api('getMe')
   if(me.username!==env.BOT_USERNAME||String(me.id)!==env.BOT_ID)return reply('Имя или ID не совпадает',409)
   if((await api('getWebhookInfo')).url)return reply('У бота уже есть вебхук. Изменений нет.',409)
   await api('setWebhook',{url:origin+'/telegram',secret_token:env.WEBHOOK_SECRET,
     allowed_updates:allowed,drop_pending_updates:false,max_connections:20})
   return reply('Подключено. Удалите SETUP_KEY и SETUP_ORIGIN в Cloudflare. Напишите тестовому боту /start.')
 }catch{return reply(refusal?'Telegram · '+refusal:'Не удалось подтвердить подключение. Проверьте настройки.',502)}
}
