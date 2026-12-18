// Синхронизация через Supabase: общий «код кухни» вместо аккаунтов.
// Все устройства с одним кодом видят один список. Конфликты решаются по записи: побеждает более свежее изменение.
const URL_='https://feclfbtzyhulibupzizr.supabase.co';
const KEY='sb_publishable_i5rWV_DJ6MqZygZFSeJi_Q_8TJmDcpX'; // публичный ключ: доступ к данным только через функции и по коду кухни

async function rpc(fn,args){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
  try{
    const r=await fetch(URL_+'/rest/v1/rpc/'+fn,{method:'POST',signal:ctrl.signal,headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(args)});
    if(!r.ok)throw new Error('Сервер ответил '+r.status);
    return await r.json();
  }finally{clearTimeout(timer)}
}
export const pushItems=(kitchen,items)=>rpc('zl_push',{p_kitchen:kitchen,p_items:items});
export const pullItems=(kitchen,since)=>rpc('zl_pull',{p_kitchen:kitchen,p_since:since});
export const whoami=code=>rpc('zl_whoami',{p_code:code});
export const issueCodes=(admin,codes)=>rpc('zl_issue',{p_admin:admin,p_codes:codes});
export const getCodes=admin=>rpc('zl_codes',{p_admin:admin});
