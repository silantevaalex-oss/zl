const C='zl-v10';
const FILES=['./','index.html','style.css?v=10','app.js?v=10','js/core.js','js/sync.js','manifest.json','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(C);
    await Promise.all(FILES.map(async u=>{try{const r=await fetch(u,{cache:'no-store'});if(r.ok)await c.put(u,r)}catch{}}));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==C)await caches.delete(k);
  await self.clients.claim();
})()));
// Сеть в приоритете (чтобы обновления приходили сразу), без сети — из кэша. Запросы к серверу синхронизации не трогаем.
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(C);
    try{
      const res=await Promise.race([fetch(r,{cache:'no-store'}),new Promise((_,j)=>setTimeout(()=>j(new Error('timeout')),4000))]);
      if(res&&res.ok)c.put(r,res.clone());
      return res;
    }catch{
      return (await c.match(r))||(await c.match('index.html'))||new Response('Нет сети. Откройте приложение один раз с интернетом.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
