const $=s=>document.querySelector(s);
const UNITS=['','кг','л','шт','порц'];
const GROUPS=['Кулинарные заготовки','Мясные заготовки'];
const GOOGLE_CLIENT_ID='331280118803-big6gc6195jobj7emabr3mcfp2v4cf21.apps.googleusercontent.com';
const SHEET_ID='1NzG3MiVXOf8x8K8PfwwfCRLXBsrFHhum';
const SHEET_URL='https://docs.google.com/spreadsheets/d/'+SHEET_ID+'/edit';
const SCOPE='https://www.googleapis.com/auth/spreadsheets';
const SEED=(()=>{
  const c=[['Кур бульон',1],['Луковый суп',1],['Голландский',.3],['Мусс пармезан',.6],['Грибной соус',.6],['Биск',1],['Мусс грибной',1],['Джем',.5],['Томатный ббк',.3],['Соус бургер',.3],['Д/м',2],['Прованское масло',''],['Нуазетт',4],['Крем пончики',1],['Масса творог',1],['Пюре корнеплод',.5],['Паштет',1],['Улитки',1],['Начинка на блины',.5],['Лук мармелад',.2]];
  const m=[['Бавет стейк',1],['Фарш гов',2],['Фарш индейка',1],['Куриное филе',3],['Лосось',1.5],['Креветки',3],['Креветки панцирь',3],['Краб',1],['Тунец',2],['Бавет Тт',3],['Лосось Тт',3]];
  let id=0;const mk=(a,g)=>a.map(([n,min])=>({id:++id,name:n,unit:'',min,group:g}));
  return [...mk(c,'Кулинарные заготовки'),...mk(m,'Мясные заготовки')];
})();
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let cat=load('zl_cat',SEED), list=load('zl_list',[]), sent=load('zl_sent',false), cur=null, edit=null, gtok=load('zl_gtok',null), busy=false, gmsg='';
const nid=()=>Math.max(0,...cat.map(c=>c.id))+1;
const fmt=n=>String(+(+n).toFixed(2)).replace('.',',');
const num=s=>parseFloat(String(s).replace(',','.'));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hasTok=()=>gtok&&gtok.exp>Date.now();
function toast(t,ms=2400){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),ms)}
const openS=id=>$('#'+id).classList.add('on'), closeS=id=>$('#'+id).classList.remove('on');
window.closeS=closeS;
function dateStr(){return new Date().toLocaleDateString('ru-RU')}
function timeStr(){return new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}
function longDate(){const s=new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});return s.charAt(0).toUpperCase()+s.slice(1)}
const groupOf=l=>(cat.find(c=>c.id==l.id)||{group:GROUPS[0]}).group;
const changed=()=>{sent=false;save('zl_sent',false);save('zl_list',list)};

/* ---------- экраны ---------- */
function show(v){$('#home').classList.toggle('hidden',v!='home');$('#catalog').classList.toggle('hidden',v!='cat');$('#bar').classList.toggle('hidden',v!='home');window.scrollTo(0,0);if(v=='cat')renderCat()}
function render(){
  $('#today').textContent=longDate();
  $('#sCount').textContent=list.length;
  const s=$('#sSent');s.textContent=sent?'Записано':'Нет';s.style.color=sent?'var(--good)':'';
  $('#list').innerHTML=list.length?list.map((l,i)=>`<div class="row"><div class="n">${esc(l.name)}<small>${esc(groupOf(l).split(' ')[0])}</small></div><span class="q">${fmt(l.qty)} ${esc(l.unit)}</span><button class="x" data-del="${i}" aria-label="Удалить">×</button></div>`).join(''):'<div class="empty">Список пуст.<br>Нажмите «Добавить заготовку».</div>';
  $('#list').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{list.splice(+b.dataset.del,1);changed();render()});
  $('#share').disabled=!list.length;
  const g=$('#gbtn');g.classList.toggle('ok',hasTok());g.classList.toggle('busy',busy);
  $('#gtxt').textContent=hasTok()?'Google ✓':'Google';
  $('#gstatus').textContent=gmsg||(hasTok()?'Google подключён. Данные уходят в таблицу при отправке.':'Подключите Google, чтобы записывать данные в таблицу.');
}
function renderCat(){
  $('#cat').innerHTML=GROUPS.map(g=>`<div class="csec">${g}<button class="plus" data-add="${g}" aria-label="Добавить">+</button></div><div class="panel">${
    cat.filter(c=>c.group==g).map(c=>`<button class="pick" data-e="${c.id}"><div>${esc(c.name)}</div><span>${c.min!==''?'мин '+fmt(c.min)+' '+esc(c.unit):esc(c.unit)}</span></button>`).join('')||'<div class="empty">Пусто</div>'}</div>`).join('');
  $('#cat').querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>openItem(null,b.dataset.add));
  $('#cat').querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>openItem(cat.find(c=>c.id==b.dataset.e)));
}
$('#toCat').onclick=()=>show('cat');$('#back').onclick=()=>{show('home');render()};
$('#toSheet').onclick=()=>window.open(SHEET_URL,'_blank');

/* ---------- выбор и количество ---------- */
function fillUnits(sel,v){sel.innerHTML=UNITS.map(u=>`<option value="${u}">${u||'—'}</option>`).join('');sel.value=v||''}
$('#add').onclick=()=>{$('#q').value='';drawPick();openS('pickS')};
function drawPick(){
  const q=$('#q').value.trim().toLowerCase();
  let h=cat.filter(c=>c.name.toLowerCase().includes(q)).map(c=>`<button class="pick" data-p="${c.id}"><div>${esc(c.name)}</div><span>${esc(c.group.split(' ')[0])}</span></button>`).join('');
  if(q&&!cat.some(c=>c.name.toLowerCase()==q))h+=`<button class="pick" data-new="1"><div>+ Добавить «${esc($('#q').value.trim())}»</div></button>`;
  $('#pl').innerHTML=h||'<div class="empty">Ничего нет</div>';
  $('#pl').querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{closeS('pickS');openQty(cat.find(c=>c.id==b.dataset.p))});
  const n=$('#pl').querySelector('[data-new]');if(n)n.onclick=()=>{closeS('pickS');openItem(null,GROUPS[0],$('#q').value.trim(),true)};
}
$('#q').oninput=drawPick;
function openQty(c){cur=c;$('#qn').textContent=c.name;$('#qm').textContent=c.min!==''?'Мин. остаток: '+fmt(c.min)+' '+c.unit:'';fillUnits($('#qu'),c.unit);$('#qv').value='';openS('qtyS');setTimeout(()=>$('#qv').focus(),250)}
const step=d=>{const v=(num($('#qv').value)||0)+d;$('#qv').value=v>0?fmt(v):''};
$('#mi').onclick=()=>step(-.5);$('#pl2').onclick=()=>step(.5);
$('#qok').onclick=()=>{
  const q=num($('#qv').value);if(!(q>0)){toast('Введите количество');return}
  const u=$('#qu').value, ex=list.find(l=>l.id==cur.id&&l.unit==u);
  if(ex)ex.qty+=q;else list.push({id:cur.id,name:cur.name,qty:q,unit:u});
  if(u!==cur.unit){cur.unit=u;save('zl_cat',cat)}
  changed();closeS('qtyS');show('home');render();
};

/* ---------- справочник: добавить / изменить ---------- */
function openItem(c,group,name='',thenQty=false){
  edit=c;$('#itT').textContent=c?'Заготовка':'Новая заготовка';
  $('#in').value=c?c.name:name;fillUnits($('#iu'),c?c.unit:'');
  $('#im').value=c&&c.min!==''?fmt(c.min):'';$('#ig').value=c?c.group:group;
  $('#idel').style.display=c?'':'none';openS('itemS');
  $('#iok').onclick=()=>{
    const n=$('#in').value.trim();if(!n){toast('Введите название');return}
    const o={name:n,unit:$('#iu').value,min:$('#im').value.trim()===''?'':num($('#im').value),group:$('#ig').value};
    let it=edit;if(it)Object.assign(it,o);else{it={id:nid(),...o};cat.push(it)}
    save('zl_cat',cat);closeS('itemS');
    if(thenQty)openQty(it);else{renderCat();render()}
  };
}
$('#idel').onclick=()=>{if(edit&&confirm('Удалить «'+edit.name+'» из справочника?')){cat=cat.filter(c=>c!==edit);save('zl_cat',cat);closeS('itemS');renderCat()}};

/* ---------- Google Sheets ---------- */
let gisP=null;
function loadGis(){
  if(window.google?.accounts?.oauth2)return Promise.resolve();
  return gisP||(gisP=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=()=>{gisP=null;no(new Error('Не удалось загрузить вход Google'))};document.head.appendChild(s)}));
}
function connectGoogle(){
  return new Promise(async(ok,no)=>{
    try{await loadGis()}catch(e){return no(e)}
    try{
      google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SCOPE,
        callback:r=>{
          if(r.error){no(new Error('Ошибка входа Google: '+r.error));return}
          gtok={t:r.access_token,exp:Date.now()+(+r.expires_in||3600)*1000-60000};save('zl_gtok',gtok);ok();
        },
        error_callback:e=>no(new Error('Вход Google отменён'))
      }).requestAccessToken({prompt:''});
    }catch(e){no(e)}
  });
}
async function appendRows(){
  const d=dateStr(),t=timeStr();
  const values=list.map(l=>{const c=cat.find(x=>x.id==l.id)||{};return [d,t,groupOf(l),l.name,l.qty,l.unit,c.min===undefined?'':c.min]});
  const r=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+SHEET_ID+'/values/A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS',{
    method:'POST',headers:{Authorization:'Bearer '+gtok.t,'Content-Type':'application/json'},body:JSON.stringify({values})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){
    if(r.status==401){gtok=null;save('zl_gtok',null)}
    const m=j.error?.message||('HTTP '+r.status);
    throw new Error(/not supported for this document/i.test(m)?'Файл — Excel. Откройте его в Google Таблицах: Файл → Сохранить как Google Таблицу.':m);
  }
}
$('#gbtn').onclick=async()=>{
  if(busy)return;busy=true;render();
  try{await connectGoogle();gmsg='';toast('Google подключён')}catch(e){gmsg=e.message;toast(e.message,4000)}
  busy=false;render();
};

/* ---------- отправка: таблица + Telegram ---------- */
function tableText(){
  let t='ЗАГОТОВОЧНЫЙ ЦЕХ\nДата: '+dateStr()+'\n';
  for(const g of GROUPS){const ls=list.filter(l=>groupOf(l)==g);if(ls.length)t+='\n'+g+':\n'+ls.map(l=>'• '+l.name+' — '+fmt(l.qty)+(l.unit?' '+l.unit:'')).join('\n')+'\n'}
  return t.trim();
}
function tableImage(){
  const W=720,P=28,RH=52,rows=[];
  for(const g of GROUPS){const ls=list.filter(l=>groupOf(l)==g);if(ls.length){rows.push({h:g});ls.forEach(l=>rows.push(l))}}
  const H=P*2+96+rows.length*RH+8,S=2,c=document.createElement('canvas');c.width=W*S;c.height=H*S;
  const x=c.getContext('2d');x.scale(S,S);x.fillStyle='#fff';x.fillRect(0,0,W,H);
  const F='-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
  x.fillStyle='#e8b916';x.fillRect(P,P+4,6,28);
  x.fillStyle='#202020';x.font='800 28px '+F;x.textBaseline='middle';x.fillText('Заготовочный цех',P+18,P+18);
  x.fillStyle='#7b7b75';x.font='500 18px '+F;x.fillText(dateStr()+'  ·  '+timeStr(),P,P+62);
  let y=P+96;
  rows.forEach(r=>{
    if(r.h){x.fillStyle='#f4f4f1';x.fillRect(P,y,W-2*P,RH-6);x.fillStyle='#7b7b75';x.font='700 15px '+F;x.textAlign='left';x.fillText(r.h.toUpperCase(),P+14,y+(RH-6)/2)}
    else{x.fillStyle='#202020';x.font='600 22px '+F;x.textAlign='left';x.fillText(r.name,P+14,y+RH/2-2);
      x.textAlign='right';x.font='800 22px '+F;x.fillText(fmt(r.qty)+(r.unit?' '+r.unit:''),W-P-14,y+RH/2-2);
      x.fillStyle='#e5e5df';x.fillRect(P,y+RH-1,W-2*P,1)}
    y+=RH;
  });
  return new Promise(ok=>c.toBlob(ok,'image/png'));
}
async function shareTg(){
  const text=tableText()+'\n\nТаблица: '+SHEET_URL;
  try{
    const blob=await tableImage();
    const file=new File([blob],'zagotovki-'+dateStr().replace(/\./g,'-')+'.png',{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text});return}
  }catch(e){if(e&&e.name=='AbortError')return}
  location.href='https://t.me/share/url?url='+encodeURIComponent(SHEET_URL)+'&text='+encodeURIComponent(tableText());
  try{navigator.clipboard.writeText(text)}catch{}
}
$('#share').onclick=async()=>{
  if(busy||!list.length)return;
  if(!hasTok()&&!sent){ // нужен вход Google (окно требует нажатия)
    busy=true;render();
    try{await connectGoogle();toast('Google подключён. Нажмите «Поделиться» ещё раз.',3500)}catch(e){gmsg=e.message;toast(e.message,4500)}
    busy=false;render();return;
  }
  if(!sent){
    busy=true;$('#share').classList.add('busy');render();
    // сначала Telegram (нужно нажатие), запись в таблицу идёт параллельно
    const w=appendRows().then(()=>{sent=true;save('zl_sent',true);gmsg='Записано в таблицу '+timeStr();toast('Записано в таблицу');},e=>{gmsg='Таблица: '+e.message;toast('Не записано в таблицу: '+e.message,5000)});
    const s=shareTg();
    await Promise.allSettled([w,s]);
    busy=false;$('#share').classList.remove('busy');render();
  }else{await shareTg()}
};

show('home');render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
